import {mounted,spec} from '../game/catalog'
import {ahead,division,divisions,restored,tracking,type Signal} from '../game/ride'
import {riding,type Entity} from '../game/world'
import {gift,remaining} from '../game/heroes'
import {N,boxDistance,clamp,dist,mix,pos,type Point} from '../game/land'
import {art,button,icon,keycap,tip,corner} from './icons'
import type {Client} from './state'

export function rideDeck(u:Client,hero:Entity){
 const w=u.game,info=gift(hero.kind),max=w.max(1,hero.kind),cd=remaining(w,hero)
 const vigor=restored(hero,w.tick)
 const ability=info?'<button class="blessing" data-cmd="gift:'+hero.id+'" '+tip(info.name,info.desc,'G')+'>'+icon('Crown',19)+(cd?cd+' 秒':info.name)+keycap('G')+'</button>':button('ride','切回指挥','Formation','切换到俯瞰，选择其他青军再按 V 接手。','V','swapMount')
 const foot=!riding(hero)
 const mode=info&&mounted(hero.kind)?button('mount',foot?'上马':'下马',foot?'Horse':'Footprints','下马时速度降低，转身更灵活。','F','swapMount'):''
 const n=division(w,hero,u.division).length
 const attached=tracking(w,hero,w.manual?.lock)
 const command=(id:string,k:string,s:string,desc:string)=>'<button data-cmd="signal:'+id+'" '+tip(s,desc,k)+'>'+keycap(k)+s+'</button>'
 const divisionMenu=divisions.map((s,i)=>'<button data-cmd="division:'+i+'" class="'+(u.division===i?'active':'')+'" '+tip(s,i===4?'身边 14 格以内及已跟随的部队。':'对这组陆军下达指令。',String(i+1))+'>'+keycap(String(i+1))+s+'</button>').join('')
 const flag=attached?'解除锁定':'锁定'
 return '<div class="saddle lacquer">'+corner+
 '<div class="rider">'+art(hero.kind)+'<div class="vital"><b>'+spec[hero.kind].name+'</b><small>'+(w.manual?.running?'疾行':foot?'步行':'骑行')+'</small><div class="life"><i style="width:'+hero.hp*100/max+'%"></i><b>'+Math.ceil(hero.hp)+' / '+max+'</b></div><div class="vigor" '+tip('气力','按住 Shift 疾行。气力耗尽后，放缓速度便会逐渐恢复。','Shift')+'><i style="width:'+vigor+'%"></i></div></div>'+mode+ability+'</div>'+
 '<div class="ordersLine"><section>'+divisionMenu+'</section><section><span>'+n+' 人</span>'+command('follow','C','跟随','近身随行，遇敌支援。')+command('stand','X','坚守','留守当前地点。')+command('advance','T','进军','向准星所指方向进军，最远 26 格。')+'</section></div>'+
 '<div class="rideKeys">'+keycap('WASD')+' 行进　'+keycap('Shift')+' 疾行　'+keycap('拖动')+' 环顾　'+keycap('左键')+(hero.kind==='liang'?' 医治':' 交战')+'　<button data-cmd="lock">'+keycap('Tab')+' '+flag+'</button>'+(mode?'　'+keycap('F')+(foot?' 上马':' 下马'):'')+'</div></div>'
}
export function ridePoint(u:Client){
 const e=u.follow!,l=u.lens
 const aim=tracking(u.game,e,u.game.manual?.lock)
 if(aim)return pos(aim)
 const p=l.point(l.width*.5,l.height*.5)
 const s=Math.sin(l.azimuth),c=Math.cos(l.azimuth)
 const length=clamp((p.x-e.x)*s+(p.z-e.z)*c,2.8,26)
 return {x:clamp(e.x+s*length,0,N-1),z:clamp(e.z+c*length,0,N-1)}
}
export function direct(u:Client,cmd:string,x='',input?:Point){
 const w=u.game,m=w.manual,e=u.follow,l=u.lens
 if(!e||!m)return false
 switch(cmd){
 case 'hero':u.toggleRide(x);return true
 case 'division':{
  if(+x>=0&&+x<divisions.length){u.division=+x;u.dirty++}
  return true
 }
 case 'maneuver':{
  const v=input??m
  const yaw=Math.hypot(v.x,v.z)>.12?Math.atan2(v.x,v.z):Math.atan2(Math.sin(l.azimuth),Math.cos(l.azimuth))
  u.dispatch({op:'maneuver',key:x==='guard'?'guard':'move',yaw});u.dirty++
  return true
 }
 case 'gift':if(!gift(e.kind)){u.toast('校场普通兵可用守势与疾步，骑兵可用驰阵');return true}return false
 case 'mount':if(u.dispatch({op:'mount'}).n)u.sound.saddle();return true
 case 'signal':{
  const p=ridePoint(u)
  const r=u.dispatch({op:'signal',group:u.division,p,order:x as Signal,yaw:l.azimuth})
  if(r.n){
   if(x==='advance')u.mark(p)
   u.sound.horn()
  }
  return true
 }
 case 'lock':{
  if(m.lock){m.lock=0;u.toast('解除锁定',1100);return true}
  const target=ahead(w,e,l.azimuth,17,true)
  if(target)m.lock=target.id
  else u.toast(e.kind==='liang'?'附近没有需要医治的同伴':'视野内没有可锁定的目标',1250)
  return true
 }
 }
 return false
}

function compass(u:Client,c:CanvasRenderingContext2D,hero:Entity){
 const l=u.lens,w=u.game,theta=l.bearing
 const width=Math.min(l.width*.43,534),half=width/2,rad=half/1.32
 const x=l.width*.5,y=l.width<1000?67:94
 c.save();c.translate(x,y)
 const bg=c.createLinearGradient(-half,0,half,0)
 bg.addColorStop(0,'#11232000');bg.addColorStop(.17,'#11232083');bg.addColorStop(.5,'#101b1ad4');bg.addColorStop(.83,'#11232083');bg.addColorStop(1,'#11232000')
 c.fillStyle=bg;c.fillRect(-half,-16,width,30)
 c.strokeStyle='#ffd9918a';c.lineWidth=1
 c.textAlign='center';c.textBaseline='middle'
 const coord=(a:number)=>rad*Math.atan2(Math.sin(theta-a),Math.cos(theta-a))
 const dirs=['南','东南','东','东北','北','西北','西','西南']
 c.font='bold 13px Songti SC, serif'
 for(let i=0;i<32;i++){
  const dx=coord(i*Math.PI/16)
  if(Math.abs(dx)>half-13)continue
  c.globalAlpha=clamp((half-Math.abs(dx))/45,0,1)
  if(i%4===0){c.fillStyle='#ffebc1';c.fillText(dirs[i/4],dx,1)}
  else{c.fillStyle='#ffe5b69a';c.fillRect(dx,i%2?-2:-4,1,i%2?4:8)}
 }
 c.globalAlpha=1;c.fillStyle='#ffdc96'
 c.beginPath();c.moveTo(-4,-17);c.lineTo(0,-11);c.lineTo(4,-17);c.fill()
 const {HOME,RIVAL}=w.geo
 const candidates=[{p:HOME,name:HOME.name,side:1},{p:RIVAL,name:RIVAL.name,side:2},...w.towns.map(t=>({p:t,name:t.name,side:t.side}))]
 const labels:number[]=[]
 c.font='600 11px PingFang SC,sans-serif'
 for(const {p,name,side} of candidates){
  const dx=coord(Math.atan2(p.x-hero.x,p.z-hero.z))
  if(Math.abs(dx)>half-26||labels.some(v=>Math.abs(v-dx)<65)||dist(hero,p)<4)continue
  const color=side===1?'#98f7cf':side===2?'#ffc09f':'#fff0cb'
  c.strokeStyle='#152626bb';c.lineWidth=3;c.fillStyle=color
  c.beginPath();c.moveTo(dx,8);c.lineTo(dx+4,13);c.lineTo(dx,18);c.lineTo(dx-4,13);c.closePath();c.stroke();c.fill()
  const text=name+' '+Math.round(dist(hero,p))
  c.strokeText(text,dx,29);c.fillText(text,dx,29)
  labels.push(dx)
 }
 c.restore()
}
export function reticle(u:Client,c:CanvasRenderingContext2D,alpha:number){
 const l=u.lens,e=u.follow!,m=u.game.manual!,w=u.game
 if(l.width>=660&&l.height>470)compass(u,c,e)
 c.save()
 const lock=tracking(w,e,m.lock)
 const b=lock??ahead(w,e,l.azimuth,w.range(e))
 let x=l.width*.5,y=l.height*.5,tag=-44
 let ready=false
 if(b){
  const p={x:mix(b.previous.x,b.x,alpha),z:mix(b.previous.z,b.z,alpha)}
  const h=riding(b)?1.71:spec[b.kind].height
  const q=l.project(p,h*.54)
  if(q.d<1&&q.d>0){
   x=clamp(q.x,46,l.width-46);y=clamp(q.y,106,l.height-124)
   const top=l.project(p,h+(riding(b)?.24:.31))
   tag=clamp(top.y-y-36,(l.height>535?129:68)-y,-42)
  }
  ready=boxDistance(e,b,spec[b.kind].size)<=w.range(e)
 }
 const gold='#ffe4a4',color=b?(b.side===1?'#84ffca':ready?'#ff9e6c':gold):'#fff6e8bd'
 c.translate(x,y);c.lineWidth=1.65;c.strokeStyle=color;c.fillStyle=color
 c.shadowColor='#101617';c.shadowBlur=3;c.lineCap='round'
 if(b){
  c.textAlign='center';c.font='bold 13px PingFang SC, sans-serif'
  const text=(lock?'◇ ':'')+w.name(b.side,b.kind)+'  '+Math.ceil(b.hp)
  const r=c.measureText(text).width/2+8
  c.fillStyle='#121e1fe5';c.beginPath();c.roundRect(-r,tag,2*r,22,3);c.fill()
  c.fillStyle=color;c.fillText(text,0,tag+15);c.fillRect(-r,tag+21,2*r*b.hp/w.max(b.side,b.kind),2)
 }
 for(let i=0;i<4;i++){
  c.rotate(Math.PI*.5);c.beginPath()
  if(b){c.moveTo(8,14);c.lineTo(14,14);c.lineTo(14,8)}
  else{c.moveTo(0,4);c.lineTo(0,8)}
  c.stroke()
 }
 if(e.cool>0){
  const ratio=clamp(1-e.cool/Math.round(10*spec[e.kind].interval),0,1)
  c.beginPath();c.arc(0,0,10,-Math.PI/2,ratio*Math.PI*2-Math.PI/2);c.stroke()
 }else if(b&&ready){c.beginPath();c.arc(0,0,2.7,0,Math.PI*2);c.fill()}
 c.restore()
 if(w.tick-e.hit<5){
  const y=l.height*.5,x=l.width*.5
  const g=c.createRadialGradient(x,y,0,x,y,Math.hypot(x,y))
  g.addColorStop(.34,'#73230d00');g.addColorStop(1,'rgba(162,40,15,'+(.53*(1-clamp((w.tick+alpha-e.hit)/5,0,1)))+')')
  c.fillStyle=g;c.fillRect(0,0,l.width,l.height)
 }
}
