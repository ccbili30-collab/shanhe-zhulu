import {direction,sin,cos,length2} from './numeric'
import {dash,restored} from './maneuver'
import {trained} from './service'
import {isBoat,isHero,mobile,mounted,spec} from './catalog'
import {boxDistance,clamp,dist2,pos,type Point} from './land'
import {engage} from './engagement'
import {moveBy} from './movement'
import {assists,issue,stop} from './orders'
import {TICK,riding,soldier,type Entity,type World} from './world'

export type Drive={x:number,z:number,yaw:number,attack:boolean,sprint?:boolean,lock?:number}
export type Manual=Drive&{id:number,pace:number,running:boolean}
export const divisions=['全军','步军','骑军','远程','亲随'] as const
export const signals=['follow','stand','advance'] as const
export type Signal=typeof signals[number]
export {restored}
export function mount(w:World,e:Entity){
 if(!mounted(e.kind)||!isHero(e.kind))return '此人以步行出阵'
 if(e.rhythm?.burst)return '请先完成当前动作'
 if((e.change??0)>w.tick)return '稍候方可再换乘'
 e.foot=!e.foot
 e.change=w.tick+8
 w.fx('rise',e,e,e.side,e.foot?'下马':'上马')
 return ''
}

export function compatible(w:World,e:Entity,b:Entity){
 if(e===b||b.hp<=0||b.host||!w.visible(b,e.side))return false
 if(assists(e))return b.side===e.side&&mobile(b.kind)&&b.hp<w.max(b.side,b.kind)
 return !w.armistice&&b.side!==e.side&&(!isBoat(b.kind)||b.kind==='ferry')
}
export function tracking(w:World,e:Entity,id?:number){
 if(!id)return
 const b=w.all.get(id)
 if(b&&dist2(e,b)<24*24&&compatible(w,e,b))return b
}
/** Select a visible character in front, keeping the simulation independent of
 * frame rate, camera distance and the window's resolution. */
export function ahead(w:World,e:Entity,yaw:number,radius:number,wide=false){
 let chosen:Entity|undefined,weight=Infinity
 const sx=sin(yaw),sz=cos(yaw),heal=assists(e)
 w.nearby(e,radius+4,(b,d)=>{
  if(!compatible(w,e,b)||boxDistance(e,b,spec[b.kind].size)>radius)return
  const near=Math.sqrt(d)
  const dot=((b.x-e.x)*sx+(b.z-e.z)*sz)/Math.max(near,.0001)
  if(!wide&&dot<-.08&&near>.68)return
  const score=near+2.8*(1-dot)+(mobile(b.kind)?0:2)+(b.kind==='field'?8:0)+(heal?b.hp/w.max(b.side,b.kind)*2:0)
  if(score<weight||score===weight&&chosen&&b.id<chosen.id){chosen=b;weight=score}
 })
 return chosen
}
export function steer(w:World,e:Entity,m:Manual){
 const length=length2(m.x,m.z)
 let vigor=restored(e,w.tick-1)
 const burst=dash(w,e)
 const fast=!burst&&!!m.sprint&&length>.1&&vigor>=(m.running?2:24)
 const target=length>0?Math.min(1,length)*(fast?(riding(e)?1.62:1.46):1):0
 // A horse takes a moment to gather pace. Stopping has no residual drift.
 m.pace=target===0?0:clamp(target,m.pace-.42,m.pace+(riding(e)?.32:.55))
 if(burst)m.pace=0
 else if(length>0){
  const speed=w.speed(e)*m.pace/TICK/length
  const x=e.x,z=e.z
  moveBy(w,e,m.x*speed,m.z*speed)
  if(dist2(e,{x,z})<.0001)m.pace=0
 }
 m.running=fast&&m.pace>1
 if(m.running){
  vigor=Math.max(0,vigor-(trained(w,e,'stride')?1.5:2))
  e.rest=w.tick+10
 }else if(w.tick>(e.rest??0)){
  vigor=Math.min(100,vigor+1.25)
  e.rest=w.tick
 }
 e.vigor=vigor
 const targetLock=tracking(w,e,m.lock)
 if(!targetLock)m.lock=0
 if(!e.walking)e.angle=m.yaw
 if(targetLock&&!riding(e))e.angle=direction(targetLock.x-e.x,targetLock.z-e.z)
 if(!m.attack||e.cool>0)return
 const reach=w.range(e)
 const b=targetLock??ahead(w,e,m.yaw,reach)
 if(!b||boxDistance(e,b,spec[b.kind].size)>reach)return
 e.angle=direction(b.x-e.x,b.z-e.z)
 engage(w,e,b,assists(e))
}
export function division(w:World,e:Entity,group:number){
 return w.units.filter(a=>{
  if(a.side!==e.side||a.host||a===e||w.controlled(a.id)||a.hp<=0||!soldier(a)||isBoat(a.kind))return false
  if(group===4)return dist2(a,e)<=14*14||a.orders[0]?.act==='follow'&&a.orders[0]?.target===e.id
  if(group===3)return spec[a.kind].range>2||assists(a)
  if(group===2)return riding(a)
  if(group===1)return !riding(a)&&spec[a.kind].range<=2&&!assists(a)
  return true
 })
}
export function signal(w:World,hero:Entity,group:number,order:Signal,p:Point,yaw:number){
 const army=division(w,hero,group)
 if(!army.length)return {n:0,notice:'暂无可调动的'+divisions[group]}
 let n=0
 if(order==='stand'){
  for(const a of army){stop(a);a.anchor=pos(a);a.stance='hold'}
  n=army.length
 }else{
  for(const a of army)a.stance=order==='follow'?'guard':'free'
  n=order==='follow'?issue(w,army,hero,hero,'follow'):issue(w,army,p,undefined,'march',false,group===2?'wedge':'line',yaw)
 }
 if(!n)return {n:0,notice:'当前部队无法到达此处'}
 const notice=divisions[group]+' '+n+' 人 · '+({stand:'就地坚守',follow:'跟随'+spec[hero.kind].name,advance:'向标记进军'})[order]
 return {n,notice}
}
