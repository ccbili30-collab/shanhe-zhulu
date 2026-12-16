import {openLetter} from './envoys'
import {Gallery} from './gallery'
import type {Exercise} from '../game/rehearsal'
import {chosenGuide,collectInPerson,driveHerd,enterPasture,flockAt} from './pasture'
import {Touch} from './touch'
import {recall,regroup} from './groups'
import {accompany} from '../view/observer'
import {focusQueue} from './production'
import {prizeLocation} from '../game/match'
import {direct} from './ride'
import {tracking} from '../game/ride'
import {columns} from '../game/catalog'
import {tapeAction} from './theater'
import {actions,type Operation} from '../game/dispatch'
import {annalAction} from './annals'
import {brush,editAction} from './editor'
import {Client,speeds,type Sub} from './state'
import {Overlay} from './overlay'
import {Hud,$} from './hud'
import {commands} from './deck'
import {N,align,clamp,type Point} from '../game/land'
import {mobile,spec,type Building,type Job} from '../game/catalog'
import {idle,soldier,resOf,type Formation,type Action} from '../game/world'
import {waterAction} from './water'
import {handleMenu} from './menus'
type XY={x:number,y:number}
type Down=XY&{btn:number,id:number,moving:boolean,wasAt:number,touch:boolean}
export class Input{
 keys=new Set<string>()
 down?:Down
 lastClick={id:0,time:0}
 lastGroup={id:-1,time:0}
 mapDown=false
 usingTouch=new Map<number,XY>()
 pinch=0
 touch:Touch
 gallery:Gallery
 lastWorld:unknown
 previousView?:{x:number,z:number,yaw:number,goal:number}
 constructor(public u:Client,public hud:Hud,public overlay:Overlay){
  this.gallery=new Gallery(u)
  const field=$('field'),map=$('map')
  this.touch=new Touch(u,(cmd,append)=>this.command(cmd,append))
  const unlock=()=>u.sound.unlock()
  window.addEventListener('pointerdown',unlock,{capture:true})
  window.addEventListener('keydown',unlock,{capture:true})
  window.addEventListener('keydown',ev=>this.key(ev))
  window.addEventListener('keyup',ev=>this.keys.delete(ev.code))
  window.addEventListener('blur',()=>{this.keys.clear();this.down=undefined;u.drag=undefined;u.aiming=undefined;this.usingTouch.clear();this.mapDown=false})
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&!this.gallery.active&&!u.net.member&&(!u.held||u.workshop?.active)){
    u.pause=true;void u.save('auto');u.dirty++
   }
  })
  window.addEventListener('contextmenu',ev=>{
   ev.preventDefault()
   if(u.isTouch||ev.pointerType==='touch')return
   const cmd=(ev.target as Element)?.closest?.<HTMLElement>('[data-cmd]')?.dataset.cmd
   if(!cmd||u.menu!=='none'||u.workshop?.active)return
   const [op,key]=cmd.split(':')
   if(op==='water'&&/^\d$/.test(key)){this.command('water:'+key,true);return}
   if(op==='queue'&&Object.hasOwn(spec,key))this.command('loop:'+key)
   if(op==='workers')this.command('gather:'+key,ev.shiftKey)
   if(op==='rally')this.command('clearRally')
  })
  field.addEventListener('pointerdown',ev=>{
   if(u.menu!=='none')return
   ev.preventDefault()
   const x=ev.clientX,y=ev.clientY,id=ev.pointerId
   if(u.isTouch){
    this.usingTouch.set(id,{x,y})
    if(this.usingTouch.size===2){
     const [a,b]=[...this.usingTouch.values()];this.pinch=Math.hypot(a.x-b.x,a.y-b.y)
     this.down=undefined;u.drag=undefined;this.touch.box=false
    }
   }
   field.setPointerCapture(id)
   if(this.usingTouch.size>=2)return
   u.mouse={x,y}
   this.down={x,y,btn:ev.button,id,moving:false,wasAt:performance.now(),touch:u.isTouch}
   if(u.workshop?.active&&ev.button===0&&!ev.altKey)brush(u,true)
  })
  field.addEventListener('pointermove',ev=>{
   if(u.menu!=='none')return
   const x=ev.clientX,y=ev.clientY,u0=u.mouse
   if(this.usingTouch.has(ev.pointerId))this.usingTouch.set(ev.pointerId,{x,y})
   if(this.usingTouch.size===2){
    const [a,b]=[...this.usingTouch.values()],d=Math.hypot(a.x-b.x,a.y-b.y)
    if(this.pinch>0&&d>0)u.lens.zoom(960*Math.log(this.pinch/d))
    this.pinch=d;return
   }
   u.mouse={x,y}
   const p=this.down
   if(!p){
    u.hover=u.follow||u.build?0:this.overlay.pick(x,y)
    return
   }
   if(Math.hypot(x-p.x,y-p.y)>(p.touch?10:4))p.moving=true
   if(!p.moving)return
   const dx=x-u0.x,dy=y-u0.y
   if(u.follow){if(u.game.manual)u.game.manual.lock=0;u.lens.azimuth-=dx*.007;u.lens.inclination=clamp(u.lens.inclination+dy*.006,-.1,1.2)}
   else if(!u.workshop?.active&&!u.build&&!p.touch&&((p.btn===0&&['walk','march','patrol'].includes(u.intent))||(p.btn===2&&(ev.shiftKey||u.aiming)&&u.intent==='smart'))){
    const target=u.lens.point(p.x,p.y),toward=u.lens.point(x,y)
    u.aiming={target,angle:Math.atan2(toward.x-target.x,toward.z-target.z)};u.hover=0
   }
   else if(p.btn===1&&ev.shiftKey||p.btn===2&&ev.altKey||p.touch&&u.closeView&&!this.touch.box){
    u.lens.yaw-=dx*.008;u.lens.tilt=clamp(u.lens.tilt+dy*.006,.33,1.49)
   }else if(p.btn===1||p.btn===2||ev.altKey||p.touch&&!this.touch.box&&!this.keys.has('ShiftLeft')){if(u.session)u.session.tracking=false;u.wagon=undefined;u.viewLead=0;u.lens.pan(-dx,-dy)}
   else if(u.workshop?.active)brush(u)
   else if(u.intent==='smart'&&!u.build)u.drag={x:p.x,y:p.y}
  })
  field.addEventListener('pointerleave',()=>{if(!this.down){u.hover=0;u.mouse={x:-100,y:-100}}})
  field.addEventListener('pointercancel',e=>{this.usingTouch.delete(e.pointerId);this.down=undefined;u.drag=undefined;u.aiming=undefined})
  field.addEventListener('pointerup',ev=>{
   const p=this.down
   this.usingTouch.delete(ev.pointerId)
   if(!p||p.id!==ev.pointerId)return
   this.down=undefined
   const x=ev.clientX,y=ev.clientY
   if(u.menu!=='none')return
   if(u.workshop?.active)return
   const add=ev.shiftKey||p.touch&&this.touch.append
   if(u.aiming){
    const {target,angle}=u.aiming;u.aiming=undefined
    this.order(target,0,ev.shiftKey,angle)
    return
   }
   if(u.drag){
    const drawn=u.game.units.filter(e=>{
     if(e.host||e.side!==1)return false
     const q=this.overlay.unitPoint(e)
     if(q.d>1||q.d< -1)return false
     return (q.x-x)*(q.x-p.x)<=0&&(q.y-y)*(q.y-p.y)<=0
    })
    const forces=drawn.filter(soldier)
    u.drag=undefined
    if(drawn.length)u.select(forces.length&&!ev.ctrlKey?forces:drawn,add)
    this.touch.box=false
    return
   }
   if(p.touch&&this.touch.box){this.touch.box=false;return}
   if(p.moving||p.btn===1)return
   if(u.follow){if(p.btn===2)this.command('lock');else if(u.game.manual){u.game.manual.attack=true;u.jumpOrder=performance.now()+235}return}
   const id=this.overlay.pick(x,y),spot=u.lens.point(x,y)
   const right=p.btn===2||p.touch&&performance.now()-p.wasAt>370
   if(right&&(u.build||u.intent!=='smart')){u.cancel();return}
   if(u.build){this.build(spot,add);return}
   const thing=u.game.item(id)
   if(u.game.pasture&&u.intent==='smart'&&!u.workshop?.active){
    const i=flockAt(u,x,y,spot,!!thing)
    if(i>=0){
     const f=u.game.pasture.flocks[i]
     const guide=chosenGuide(u,f)
     if(!f.side&&guide&&(right||p.touch)&&!u.session){driveHerd(u,i,guide,add);return}
     if(!right){enterPasture(u,i);return}
    }
   }
   if(right||u.intent!=='smart'||p.touch&&u.own.length&&(!thing||!('side'in thing)||thing.side===2)){
    this.order(spot,id,add);return
   }
   const district=this.overlay.countyAt(x,y)
   if(district>=0){u.county=district;u.open('counties');return}
   if(thing){
    const double=this.lastClick.id===id&&performance.now()-this.lastClick.time<360
    if((double||ev.metaKey||ev.ctrlKey)&&'side'in thing&&thing.side===1){
     u.select(u.game.people.filter(e=>e.kind===thing.kind&&!e.host&&e.side===1&&(ev.ctrlKey||ev.metaKey||u.lens.inView(e.x,u.game.geo.height(e.x,e.z),e.z,.2))),add)
    }else u.select([thing],add)
    this.lastClick={id,time:performance.now()}
   }else if(!add)u.select([])
  })
  field.addEventListener('wheel',ev=>{ev.preventDefault();u.lens.zoom(clamp(ev.deltaY*(ev.deltaMode?28:1),-270,270))},{passive:false})
  const mapAt=(e:PointerEvent)=>{
   const r=map.getBoundingClientRect()
   return {x:clamp((e.clientX-r.left)/r.width*N,0,N-1),z:clamp((e.clientY-r.top)/r.height*N,0,N-1)}
  }
  map.addEventListener('pointerdown',e=>{
   e.preventDefault()
   if(e.altKey&&e.button===0&&u.net.cooperative&&!u.net.watching){u.net.beacon(mapAt(e));return}
   if(u.follow)u.toggleRide()
   if(u.session)u.session.tracking=false
   u.wagon=undefined;u.viewLead=0
   const p=mapAt(e)
   if(e.button===2||u.intent!=='smart')this.order(p,0,e.shiftKey||u.isTouch&&this.touch.append)
   else {u.lens.jump(p);if(u.lens.goal>150)u.lens.goal=24;this.mapDown=true;map.setPointerCapture(e.pointerId)}
  })
  map.addEventListener('pointermove',e=>{if(this.mapDown)u.lens.jump(mapAt(e))})
  map.addEventListener('lostpointercapture',()=>{this.mapDown=false})
  $('app').addEventListener('click',ev=>{
   const b=(ev.target as HTMLElement).closest<HTMLButtonElement>('[data-cmd]')
   if(!b||b.disabled)return
   const key=b.dataset.cmd!
   if(this.touch.skip(key))return
   if(key.startsWith('touch:')){this.touch.click(key.slice(6));return}
   const more=this.u.isTouch&&this.touch.append&&/^(water:|workers:|queue:|gather:)/.test(key)
   this.command(key,ev.shiftKey||more)
  })
 }
 build(p:Point,shift:boolean){
  const {u}=this,k=u.build!
  if(k==='wall'&&!u.wall){u.wall=align(p,1);u.dirty++;return}
  const {n:i}=u.dispatch({op:'build',ids:[...u.selected],kind:k,plan:u.ghostAt(p).map(a=>a.p),append:shift,turn:u.turn})
  if(i){u.start();u.mark(p);if(!shift)u.cancel();else u.wall=undefined}
 }
 order(p:Point,id=0,shift=false,heading?:number){
  const u=this.u,w=u.game,obj=w.item(id),list=u.own
  if(!list.length){u.toast('先选择己方单位');return}
  const intent=u.intent
  const {n}=u.dispatch({op:'order',ids:[...u.selected],p,id,intent,append:shift,formation:u.formation,heading,keepPace:u.keepPace})
  if(n){
   u.start();u.mark(p,!!obj&&'side'in obj&&obj.side===2||intent==='march')
   if(!shift)u.cancel()
  }
 }
 group(id:number,create=false,add=false,subtract=false){
  const u=this.u
  if(create||subtract){
   regroup(u,id,subtract?'subtract':add?'add':'replace')
   this.lastGroup={id:-1,time:0}
  }else{
   recall(u,id,add,this.lastGroup.id===id&&performance.now()-this.lastGroup.time<400)
   if(u.session)u.session.tracking=false
   this.lastGroup={id,time:performance.now()}
  }
 }
 openGallery(mode?:Exercise,close=''){
  const prior=this.u.leaveExercise()
  const next=prior?.scene??mode??this.u.session?.drill?.mode
  if(!next)return
  this.touch.rest();this.down=undefined;this.mapDown=false;this.usingTouch.clear();this.keys.clear()
  this.u.drag=undefined;this.u.aiming=undefined
  this.gallery.open(next,close)
  if(prior)this.gallery.restore(prior)
 }
 command(str:string,shift=false){
  if(this.gallery.active)return
  const {u}=this,w=u.game,l=u.lens,list=u.own,e=list[0],team=u.player
  u.dirty++
  let [cmd,x]=str.split(':')
  if(u.menu!=='none'){handleMenu(u,str);return}
  u.sound.pick()
  if(cmd==='tape'){void tapeAction(u,x);return}
  if(cmd==='drill'){u.drill(x);return}
  if(cmd==='gallery'){this.openGallery();return}
  if(!['play','speed','mute'].includes(cmd))u.wagon=undefined
  if(['phase','far','rival','note','ping','ride','group','destination','hero','idle','home'].includes(cmd))u.viewLead=0
  if(u.session&&['phase','home','north','far','rival','note','hero','focus','idle','ping','group'].includes(cmd))u.session.tracking=false
  if(cmd==='envoys'){openLetter(u);return}
  if(cmd==='hall'){u.open('hall');return}
  if(cmd==='calendar'){u.open('calendar');return}
  if(cmd==='edit'){editAction(u,x);return}
  if(u.workshop?.active&&!['play','speed','mute','menu','help','far','north','ping','tree','mission','goal','save','log'].includes(cmd))return
  if(cmd==='pasture'&&w.pasture){if(x==='take')collectInPerson(u);else enterPasture(u);return}
  if(cmd==='rivals'&&w.options.rivals){u.open('rivals');return}
  if(cmd==='annals'&&w.renewal){if(x)annalAction(u,x);else u.open('annals');return}
  if(cmd==='office'){if(!u.film){if(x)u.office=+x;u.open('office')}return}
  // A direction key and the dash shortcut can arrive between the same
  // two frames. Use the keyboard and thumbstick state at the button edge.
  if(u.follow&&direct(u,cmd,x,cmd==='maneuver'?this.direction({x:0,z:0}):undefined))return
  if(u.follow&&!['ride','play','speed','mute','menu','help','gift'].includes(cmd))u.toggleRide()
  if(cmd==='work'){focusQueue(u,x as Job,shift);return}
  if(cmd==='cancel'&&shift)cmd='priority'
  if(actions.includes(cmd as Operation)){
   const {n}=u.dispatch({op:'action',ids:[...u.selected],name:cmd as Operation,x,shift})
   if(!n)return
   if(['stance','stop','clearRally'].includes(cmd)||cmd==='out'&&!e?.inside.length)u.cancel()
   if(!['stance','clearRally','cancel','priority','trim','reseed'].includes(cmd))u.start()
   return
  }
  const all=w.units.filter(a=>a.side===1&&!a.host)
  const workers=all.filter(a=>a.kind==='worker')
  switch(cmd){
   case 'resumeAuto':void u.load('auto');return
   case 'menu':u.open('main');return
   case 'road':case 'market':case 'campaign':case 'counties':case 'review':case 'tree':case 'goal':case 'help':case 'save':case 'log':u.open(cmd);return
   case 'mission':u.mission=!u.mission;u.prefs(true);return
   case 'play':u.toggleRun();return
   case 'speed':if(u.net.member){u.net.rate();return}u.speed=(u.speed+1)%speeds.length;return
   case 'mute':u.sound.toggle();u.prefs(true);return
   case 'north':l.yaw=0;l.tilt=.788;return
   case 'far':
    if(l.goal>150){
     Object.assign(l,this.previousView??{x:w.geo.HOME.x,z:w.geo.HOME.z,yaw:.54,goal:19})
     this.previousView=undefined
    }else{
     this.previousView={x:l.x,z:l.z,yaw:l.yaw,goal:l.goal}
     l.jump({x:N/2,z:N/2+11});l.yaw=0;l.goal=Math.max(230,177/l.cam.aspect)
    }return
   case 'watch':u.closeUp();return
   case 'focus':{
    const bind=shift&&!!e&&mobile(e.kind)&&e.id!==u.viewLead&&!u.film
    u.viewLead=bind?e.id:0
    if(shift)u.toast(bind?'随行镜头 · 拖动地图即可解除':'已解除随行')
    u.focus()
    if(bind&&u.lens.goal>48)u.lens.goal=25
    return
   }
   case 'phase':{
    const o=e?.orders[+x]
    if(o){
     const t=w.item(o.target)
     l.jump(t&&('side'in t?t.side===1||w.visible(t):w.visible(t))?t:o.to)
     u.routeUntil=performance.now()+2900
     if(l.goal>100)l.goal=33
    }
    return
   }
   case 'water':waterAction(u,x,shift);return
   case 'destination':l.jump(prizeLocation(w));l.goal=22;return
   case 'rival':l.jump(w.geo.RIVAL);l.goal=22;return
   case 'ping':case 'note':{
    const n=w.notices[+x||0]
    if(n)l.jump(n);else u.toast('还没有战报')
    return
   }
   case 'group':this.group(Number(x),false,shift);return
   case 'home':{
    const halls=w.structures.filter(a=>a.side===1&&a.kind==='hall')
    if(halls.length){u.select(shift?halls:[halls[u.centerCycle++%halls.length]],false,true);l.goal=19}
    return
   }
   case 'hero':{
    const a=u.heroes.find(a=>a.kind===x)
    if(a)u.select([w.all.get(a.host)??a],shift,true)
    else if(!u.film){u.office=0;u.open('office')}
    if(l.size>41)l.goal=18
    return
   }
   case 'only':u.select(list.filter(a=>shift?a.kind!==x:a.kind===x));return
   case 'all':case 'resting':{
    const roster=all.filter(soldier)
    if(cmd==='all'&&!shift){u.select(roster);return}
    const pool=roster.filter(idle)
    if(!pool.length)return u.toast('暂无待命部队')
    u.select(shift?pool:[pool[u.army++%pool.length]],false,true)
    return
   }
   case 'idle':{
    const lazy=workers.filter(idle)
    if(!lazy.length)return u.toast('百姓都在忙碌')
    u.select(shift?lazy:[lazy[u.idler++%lazy.length]],false,true);return
   }
   case 'workers':{
    const found=workers.filter(e=>{const o=w.item(e.orders.find(a=>a.act==='work')?.target);return o&&resOf(o)===x})
    if(found.length)u.select(found,shift,true);else u.toast('暂无人采集此资源')
    return
   }
   case 'ride':u.toggleRide();return
   case 'back':u.cancel();return
   case 'page':u.page=Number(x);return
   case 'sub':u.cancel();u.sub=x as Sub;return
   case 'pace':u.keepPace=!u.keepPace;u.prefs(true);u.toast(u.keepPace?'已启用齐步，下一次调动生效':'已恢复各自速度');return
   case 'formation':u.formation=x as Formation;u.cancel();return
   case 'rally':u.intent='walk';return
   case 'act':u.intent=x as Action;return
   case 'build':{
    const k=x as Building,s=spec[k]
    if(s.age>team.age||!w.afford(1,s.cost))return u.toast('尚未解锁或资源不足')
    u.build=k;u.wall=undefined;return
   }
   case 'demolish':u.open('delete');return
   default:return
  }
 }
 key(ev:KeyboardEvent){
  if(this.gallery.active){this.gallery.key(ev);return}
  const u=this.u,k=ev.code,shift=ev.shiftKey
  if(k==='Escape'){
   ev.preventDefault()
   if(u.menu!=='none'){handleMenu(u,'close');return}
   if(u.intent!=='smart'||u.build||u.sub!=='main')u.cancel()
   else if(u.follow)u.toggleRide()
   else if(u.closeView)u.closeUp()
   else u.open('main')
   return
  }
  if(u.menu!=='none'||ev.target instanceof HTMLInputElement||ev.target instanceof HTMLSelectElement)return
  if(u.follow&&k.startsWith('Digit')){ev.preventDefault();if(!ev.repeat)this.command('division:'+(+k.slice(-1)-1));return}
  if(k.startsWith('Digit')){
   ev.preventDefault();if(!ev.repeat)this.group(+k.slice(-1),ev.metaKey||ev.ctrlKey,shift,ev.altKey);return
  }
  if(k==='AltLeft'||k==='AltRight'){this.keys.add(k);ev.preventDefault();return}
  if(ev.ctrlKey||ev.metaKey||ev.altKey)return
  this.keys.add(k)
  if(['Tab','Space','Backspace','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','F1','F2','F3','F4','F5','F9','F10'].includes(k))ev.preventDefault()
  if(ev.repeat)return
  if(k==='Space'){u.toggleRun();return}
  if(k==='KeyI'&&u.session?.drill){this.openGallery();return}
  if(k==='F10'){u.open('hall');return}
  if(u.net.member&&['KeyO','KeyU','F5','F8','F9'].includes(k)){ev.preventDefault();return}
  if(k==='KeyO'){if(u.workshop?.active)u.leaveEdit();else u.edit();return}
  if(u.workshop?.active){if(k==='KeyR')editAction(u,'rotate');if(k==='Tab')this.command('far');return}
  if(k==='Backquote'){this.command('ride');return}
  if(k==='KeyI'&&u.sub==='main'){u.ui=!u.ui;return}
  if(k==='Slash'){u.open('help');return}
  if(u.film&&(k==='F5'||k==='F9'))return
  if(k==='KeyU'&&!u.session){u.open('road');return}
  if(shift&&k==='KeyL'){this.command('envoys');return}
  if(k==='KeyY'&&u.game.pasture&&(shift||u.follow)){this.command(shift?'pasture':'pasture:take');return}
  if(shift&&k==='KeyJ'&&u.game.renewal){this.command('annals');return}
  if(k==='F7'){ev.preventDefault();if(!u.film)u.open('office');return}
  if(k==='F6'){ev.preventDefault();this.command('counties');return}
  if(k==='F8'){ev.preventDefault();if(!u.session&&!u.workshop?.active)u.open('review');return}
  if(k==='F5'){u.save('1');return}
  if(k==='F9'){void u.load('1');return}
  if(k==='Equal'||k==='Minus'){if(u.net.member){u.net.rate(k==='Equal'?1:-1);return}u.speed=clamp(u.speed+(k==='Equal'?1:-1),0,speeds.length-1);u.dirty++;return}
  if(u.follow){
   if(/^F[1234]$/.test(k)){this.command('hero:'+columns[+k[1]-1]);return}
   const orders:Record<string,string>={KeyZ:'maneuver:guard',KeyB:'maneuver:move',KeyV:'ride',KeyF:'mount',KeyG:'gift:'+u.follow.id,KeyC:'signal:follow',KeyX:'signal:stand',KeyT:'signal:advance',Tab:'lock'}
   if(orders[k])this.command(orders[k])
   return
  }
  if(u.build){
   if(k==='KeyR'){u.turn=(u.turn+1)%4;u.dirty++}
   return
  }
  if(/^F[1234]$/.test(k)){this.command('hero:'+['liubei','zhao','liang','zhang'][+k[1]-1],shift);return}
  if(k==='KeyQ'&&u.sub==='main'&&u.canWatch){this.command('watch');return}
  if(k==='KeyG'&&shift){this.command('act:cross');return}
  if(k==='Backslash'){this.command('water:'+(shift?'dock':'boats'));return}
  if(k==='Tab'){this.command('far');return}
  if(k==='Backspace'){this.command(shift?'trim':'ping');return}
  if(k==='Comma'){this.command('resting',shift);return}
  if(k==='Period'){this.command('idle',shift);return}
  const cmd=commands(u).find(a=>a.key===ev.key.toUpperCase())
  if(cmd){ev.preventDefault();this.command(cmd.id,shift);return}
  const act=({KeyH:'home',KeyN:'north',KeyL:'market',KeyK:'tree',KeyV:'ride',KeyZ:'all',KeyJ:'log',KeyY:'focus'} as Record<string,string>)[k]
  if(act)this.command(act,shift)
 }
 private direction(to:Point){
  const key=(k:string)=>Number(this.keys.has(k)),a=this.u.lens.azimuth
  const dx=key('KeyD')-key('KeyA')+this.touch.x,dz=key('KeyW')-key('KeyS')+key('ArrowUp')-key('ArrowDown')+this.touch.forward,n=Math.max(1,Math.hypot(dx,dz))
  to.x=(Math.sin(a)*dz-Math.cos(a)*dx)/n
  to.z=(Math.cos(a)*dz+Math.sin(a)*dx)/n
  return to
 }
 track(dt:number,alpha:number){
  const u=this.u
  if(!u.viewLead)return
  const leader=u.game.all.get(u.viewLead)
  if(!leader||leader.hp<=0||leader.side!==1||leader.host||!u.selected.has(leader.id)||u.workshop?.active||u.follow||u.film)u.viewLead=0
  else if(u.menu==='none')accompany(u.lens,u.game,leader,!!u.closeView,dt,alpha)
 }
 update(dt:number){
  const u=this.u,l=u.lens
  this.touch.update()
  if(u.game!==this.lastWorld){this.touch.rest();this.previousView=undefined;this.lastWorld=u.game}
  if(u.menu!=='none'){this.keys.clear();u.inspecting=false;u.showRoutes=false;return}
  u.inspecting=this.keys.has('AltLeft')||this.keys.has('AltRight')
  u.showRoutes=this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||u.inspecting
  const key=(k:string)=>Number(this.keys.has(k))
  const v=(key('ShiftLeft')?1.75:1)*dt
  const m=u.film?undefined:u.game.manual
  if(m){
   const turn=key('KeyQ')-key('KeyE')+key('ArrowLeft')-key('ArrowRight')
   if(turn){m.lock=0;l.azimuth+=turn*dt*2.37}
   if(m.lock&&u.follow){
    const e=u.follow,b=tracking(u.game,e,m.lock)
    if(b){
     const a=Math.atan2(b.x-e.x,b.z-e.z)-l.azimuth
     l.azimuth+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*8))
    }else m.lock=0
   }
   this.direction(m)
   m.sprint=this.touch.sprint||!!(key('ShiftLeft')||key('ShiftRight'))
   m.yaw=l.azimuth
   m.attack=this.touch.attack||u.jumpOrder>performance.now()||this.down?.btn===0&&!this.down.touch&&!this.down.moving||!!key('KeyR')
  }else{
   let x=key('ArrowRight')-key('ArrowLeft'),y=key('ArrowDown')-key('ArrowUp')
   if(u.edge&&!u.isTouch&&!this.down&&u.mouse.x>=0&&u.mouse.y>=0){
    if(u.mouse.x<9)x--;else if(u.mouse.x>l.width-9)x++
    if(u.mouse.y<9)y--;else if(u.mouse.y>l.height-9)y++
   }
   if(x||y){u.wagon=undefined;u.viewLead=0}
   if((x||y)&&u.session)u.session.tracking=false
   if(x||y)l.pan(x*l.height*v*.81,y*l.height*v*.81)
   l.yaw+=(key('BracketLeft')-key('BracketRight'))*v*1.25
   if(u.hover&&!u.game.item(u.hover))u.hover=0
  }
  $('field').className=u.intent!=='smart'||u.build?'order':u.hover?'hover':''
 }
}
