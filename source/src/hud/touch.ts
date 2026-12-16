import {gesturePad} from './arts'
import {spec} from '../game/catalog'
import {clamp} from '../game/land'
import {icon,type Icon} from './icons'
import type {Client} from './state'

const small=(action:string,label:string,mark:Icon)=>'<button data-cmd="touch:'+action+'" aria-label="'+label+'">'+icon(mark,17)+'<span>'+label+'</span></button>'
export const touchTools='<div class="touchTools lacquer">'+small('box','框选','Expand')+small('append','追加','Plus')+small('rotate','转向','RotateCw')+small('clear','取消','X')+'</div>'

/** These buttons stay mounted as the deck changes every tick. Captured
 * pointers are independent of the look gesture handled by the field. */
export const thumbs='<div id="thumbs"><div id="stick" role="group" aria-label="移动摇杆，推到外圈疾行">'+
 '<i></i>'+icon('ChevronsUp',18)+'<b></b></div>'+
 '<button id="touchHit" aria-label="按住交战或医治"><span>'+icon('Swords',24)+'交战</span><span>'+icon('HeartPulse',24)+'医治</span></button>'+
 gesturePad+'<button data-cmd="lock" id="touchLock">'+icon('Focus',19)+'<span>锁定</span></button></div>'

export class Touch{
 x=0
 forward=0
 sprint=false
 attack=false
 box=false
 append=false
 private stick:HTMLElement
 private hit:HTMLElement
 private lock:HTMLElement
 private pointer=-1
 private action=-1
 private cx=0
 private cy=0
 private radius=1
 private seat=0
 private initialized=false
 private held?:{key:string,id:number,x:number,y:number,start:number}
 private ignore=''
 private until=0
 constructor(private u:Client,private send:(cmd:string,append?:boolean)=>void){
  this.stick=document.getElementById('stick')!
  this.hit=document.getElementById('touchHit')!
  this.lock=document.getElementById('touchLock')!
  this.use(matchMedia('(pointer:coarse)').matches)
  const clear=(ev:PointerEvent)=>{
   if(this.pointer===ev.pointerId)this.stopStick()
   if(this.action===ev.pointerId)this.stopHit()
  }
  // Only the primary pointer generates a compatibility click on some
  // browsers. Take secondary fingers on these mounted buttons at press time.
  for(const b of document.querySelectorAll<HTMLButtonElement>('#thumbs [data-cmd]')){
   b.addEventListener('pointerdown',ev=>{
    if(ev.pointerType!=='touch'||!u.follow||u.menu!=='none')return
    ev.preventDefault();b.setPointerCapture(ev.pointerId)
    this.send(b.dataset.cmd!,false)
   })
   b.addEventListener('click',ev=>{if(u.isTouch&&ev.detail)ev.stopPropagation()})
  }
  this.stick.addEventListener('pointerdown',ev=>{
   if(this.pointer!==-1||!u.follow)return
   const r=this.stick.getBoundingClientRect()
   ev.preventDefault()
   this.cx=r.x+r.width/2;this.cy=r.y+r.height/2;this.radius=r.width*.36
   this.pointer=ev.pointerId;this.stick.setPointerCapture(this.pointer)
   this.stick.classList.add('down')
   this.move(ev)
  })
  this.stick.addEventListener('pointermove',ev=>this.move(ev))
  this.hit.addEventListener('pointerdown',ev=>{
   if(this.action!==-1||!u.follow)return
   ev.preventDefault()
   this.action=ev.pointerId;this.hit.setPointerCapture(this.action)
   this.hit.classList.add('down');this.attack=true
   u.jumpOrder=performance.now()+165
  })
  for(const el of [this.hit,this.stick]){
   for(const k of ['pointerup','pointercancel','lostpointercapture'] as const)el.addEventListener(k,clear)
  }
  window.addEventListener('blur',()=>this.rest())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.rest()})
  window.addEventListener('pointerdown',ev=>{
   const touch=ev.pointerType==='touch'
   if(touch||ev.pointerType==='mouse')this.use(touch)
   if(!touch||u.menu!=='none'||u.follow||u.workshop?.active)return
   const btn=(ev.target as Element).closest<HTMLButtonElement>('button[data-cmd]')
   const key=btn?.dataset.cmd
   this.ignore=''
   if(!btn||btn.disabled||!key||!/^(workers:|water:|queue:|idle$|all$|rally$|home$)/.test(key))return
   if(key.startsWith('queue:')&&!Object.hasOwn(spec,key.slice(6)))return
   this.held={key,id:ev.pointerId,x:ev.clientX,y:ev.clientY,start:performance.now()}
  },true)
  window.addEventListener('pointercancel',ev=>{if(ev.pointerId===this.held?.id)this.held=undefined},true)
  window.addEventListener('pointerup',ev=>{
   const h=this.held
   if(!h||h.id!==ev.pointerId)return
   this.held=undefined
   if(u.menu!=='none'||!u.isTouch||performance.now()-h.start<425||Math.hypot(ev.clientX-h.x,ev.clientY-h.y)>16)return
   this.ignore=h.key;this.until=performance.now()+700
   const [a,b]=h.key.split(':')
   if(a==='workers')this.send('gather:'+b,this.append)
   else if(a==='queue')this.send('loop:'+b)
   else if(a==='rally')this.send('clearRally')
   else this.send(h.key,true)
  },true)
 }
 private use(enabled:boolean){
  if(this.initialized&&enabled===this.u.isTouch)return
  this.initialized=true
  this.u.isTouch=enabled
  document.body.classList.toggle('touching',enabled)
  if(!enabled)this.rest()
 }
 private move(ev:PointerEvent){
  if(ev.pointerId!==this.pointer)return
  const dx=ev.clientX-this.cx,dy=ev.clientY-this.cy
  const magnitude=Math.hypot(dx,dy),fraction=magnitude/this.radius
  const norm=clamp((fraction-.12)/.76,0,1)/Math.max(.001,magnitude)
  this.x=dx*norm;this.forward=-dy*norm
  this.sprint=fraction>=(this.sprint?.97:1.14)
  this.stick.classList.toggle('fast',this.sprint)
  const thumb=this.stick.querySelector('b')!
  thumb.style.transform='translate('+this.x*this.radius+'px,'+(-this.forward)*this.radius+'px)'
 }
 private stopStick(){
  this.pointer=-1;this.x=this.forward=0;this.sprint=false
  this.stick.classList.remove('fast','down');this.stick.querySelector('b')!.style.transform=''
 }
 private stopHit(){
  this.action=-1;this.attack=false;this.hit.classList.remove('down')
 }
 rest(){
  if(this.pointer!==-1)this.stopStick()
  if(this.action!==-1)this.stopHit()
  this.held=undefined;this.box=this.append=false
  this.u.jumpOrder=0
 }
 skip(key:string){
  if(key===this.ignore&&performance.now()<this.until){this.ignore='';return true}
  return false
 }
 click(k:string){
  const u=this.u
  if(k==='box'){
   this.box=!this.box
   u.cancel()
   if(this.box)u.toast('拖框选择，松手后恢复平移',1300)
  }
  if(k==='append'){
   this.append=!this.append
   u.toast(this.append?'追加已开启，可多选或连续下令':'已关闭追加',1300)
  }
  if(k==='rotate'&&u.build){u.turn=(u.turn+1)%4;u.dirty++}
  if(k==='clear'){
   const ready=u.intent==='smart'&&!u.build&&u.sub==='main'&&!this.box&&!this.append
   if(ready)u.select([])
   else u.cancel()
   this.box=this.append=false
  }
 }
 update(){
  const u=this.u
  if(!u.isTouch)return
  const hero=u.follow,seat=hero?.id??0
  if(seat!==this.seat||u.menu!=='none'||u.film||u.workshop?.active||u.net.watching){
   this.seat=seat;this.rest()
  }
  if(u.intent!=='smart'||u.build)this.box=false
  const body=document.body.classList
  body.toggle('boxTouch',this.box);body.toggle('moreTouch',this.append)
  body.toggle('rotateTouch',!!u.build)
  body.toggle('spectateTouch',!!u.net.watching)
  if(hero){
   const locked=!!u.game.manual?.lock
   this.hit.classList.toggle('healing',hero.kind==='liang')
   if(locked!==this.lock.classList.contains('locked')){
    this.lock.classList.toggle('locked',locked)
    this.lock.querySelector('span')!.textContent=locked?'解除':'锁定'
   }
  }
 }
}
