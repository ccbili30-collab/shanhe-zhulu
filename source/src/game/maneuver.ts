import {isBoat,isHero,isStructure,mobile} from './catalog'
import {dist2} from './land'
import {moveBy} from './movement'
import {cos,sin} from './numeric'
import {award} from './service'
import {riding,type Entity,type World} from './world'

export type Bonus='reply'|'surge'|'both'
export const bonusNames={reply:'回击',surge:'驰阵',both:'乘势回击'} as const
export type Gesture='guard'|'move'
export type Rhythm={
 protect?:number,guardReady?:number,perfect?:number,reply?:number,
 moveReady?:number,burst?:{until:number,yaw:number,gallop:boolean,distance:number},
 surge?:number,evade?:number
}
export const restored=(e:Entity,tick:number)=>Math.min(100,(e.vigor??100)+Math.max(0,tick-(e.rest??0))*1.25)
export const active=(until:number|undefined,tick:number)=>until!==undefined&&tick<=until
export const artOf=(e:Entity,k:Gesture)=>k==='guard'?'guard':e.kind==='liang'?'rescue':riding(e)?'gallop':'step'
export const arts={
 guard:{name:'守势',cost:22,cool:54,desc:'1.2 秒内减免六成来自敌方单位的伤害。前半秒挡下首次交锋，恢复 12 气力，3 秒内下一次对人交战或医治增强。'},
 gallop:{name:'驰阵',cost:30,cool:46,desc:'沿行进方向疾行 0.6 秒。行满 1.8 格后，2 秒内下一次对人交战增强。遇阻停下，不能穿过城墙。'},
 step:{name:'疾步',cost:24,cool:34,desc:'沿行进方向快步 0.4 秒。迈步时减免七成来自敌方单位的伤害。'},
 rescue:{name:'救急',cost:30,cool:66,desc:'为 5 格内最多五名受伤同伴各恢复 24 点体力，优先照顾伤势最重者。'}
} as const

const costs=(e:Entity,k:Gesture)=>arts[artOf(e,k)]
export const waitFor=(w:World,e:Entity,k:Gesture)=>Math.max(0,((k==='guard'?e.rhythm?.guardReady:e.rhythm?.moveReady)??0)-w.tick)
function ready(w:World,e:Entity,k:Gesture){
 const a=costs(e,k),wait=waitFor(w,e,k)
 if(wait)return a.name+'还需 '+(wait/10).toFixed(1)+' 秒'
 if(restored(e,w.tick)<a.cost)return '需要 '+a.cost+' 气力'
}
function wounded(w:World,e:Entity){
 const list:Entity[]=[]
 w.nearby(e,5,a=>{
  if(a.side===e.side&&a!==e&&mobile(a.kind)&&!isBoat(a.kind)&&a.kind!=='engine'&&a.hp<w.max(a.side,a.kind))list.push(a)
 })
 const fraction=(a:Entity)=>a.hp/w.max(a.side,a.kind)
 return list.sort((a,b)=>fraction(a)-fraction(b)||a.id-b.id).slice(0,5)
}
// An ordinary soldier can be piloted only in an independent practice
// branch. The permission follows its initial replay snapshot, never a
// per-player input. Network tables and campaign maps keep the usual rules.
export function canPilot(w:World,e:Entity){
 if(isHero(e.kind))return true
 const o=w.options
 if(!o.sparring||o.table||o.mode!=='free'||e.side!==1)return false
 switch(e.kind){
  case 'guard':case 'pike':case 'rider':case 'scout':case 'ranger':case 'archer':case 'horsebow':return true
  default:return false
 }
}
export function maneuver(w:World,e:Entity,key:Gesture,yaw:number){
 if(!canPilot(w,e)||e.host||e.hp<=0||!w.controlled(e.id)||!Number.isFinite(yaw)||key!=='guard'&&key!=='move')return '需要亲临'
 const reason=ready(w,e,key)
 if(reason)return reason
 const type=artOf(e,key),a=arts[type]
 const friends=type==='rescue'?wounded(w,e):[]
 if(type==='rescue'&&!friends.length)return '五格内没有需要救援的同伴'
 const k=e.rhythm??(e.rhythm={})
 e.vigor=restored(e,w.tick)-a.cost;e.rest=w.tick+11
 if(type==='guard'){
  k.guardReady=w.tick+a.cool;k.protect=w.tick+12;k.perfect=w.tick+5
 }else{
  k.moveReady=w.tick+a.cool
  if(type==='rescue'){
   const points=24+aidBonus(w,e)
   for(const b of friends){
    const before=b.hp
    b.hp=Math.min(w.max(b.side,b.kind),b.hp+points)
    w.fx('heal',e,b,e.side,'+'+Math.ceil(b.hp-before))
   }
   award(w,e,4+friends.length*2)
  }else{
   const gallop=type==='gallop'
   k.burst={until:w.tick+(gallop?6:4),yaw,gallop,distance:0}
   if(!gallop)k.evade=w.tick+4
  }
 }
 w.fx('rise',e,e,e.side,a.name)
 return ''
}
/** A burst travels on the existing navigation grid in sub-cell steps.
 * The same travel completes after an immediate camera exit, save or switch. */
export function dash(w:World,e:Entity){
 const k=e.rhythm,b=k?.burst
 if(!k||!b)return false
 if(w.tick>b.until){delete k.burst;return false}
 const d=b.gallop?.645:.503
 const from={x:e.x,z:e.z}
 const moved=moveBy(w,e,sin(b.yaw)*d,cos(b.yaw)*d)
 const delta=Math.sqrt(dist2(from,e)),before=b.distance
 b.distance+=delta
 if(b.gallop&&before<1.8&&b.distance>=1.8){
  k.surge=w.tick+20
  w.fx('rise',e,e,e.side,'乘势')
 }
 if(!moved||delta<.021||w.tick===b.until){
  if(!b.gallop&&!moved)delete k.evade
  delete k.burst
 }
 return true
}
export function aidBonus(w:World,e:Entity){
 const k=e.rhythm
 if(!k||!active(k.reply,w.tick))return 0
 delete k.reply
 return 12
}
export function impact(w:World,e:Pick<Entity,'kind'|'rhythm'>,b:Entity,base:number):{amount:number,bonus?:Bonus}{
 const k=e.rhythm,t=b.rhythm
 let value=base,bonus:Bonus|undefined
 // Only the next ordinary engagement is enhanced. Buildings never receive
 // the hero bonuses and cannot trigger a timed guard.
 if(k&&mobile(b.kind)&&!isBoat(b.kind)&&b.kind!=='engine'){
  const reply=active(k.reply,w.tick),surge=active(k.surge,w.tick)
  if(reply||surge){
   bonus=reply&&surge?'both':surge?'surge':'reply'
   value=Math.round(base*(reply&&surge?2.1:surge?1.7:1.5))
   delete k.reply;delete k.surge
  }
 }
 if(!t||isStructure(e.kind))return {amount:value,bonus}
 if(active(t.perfect,w.tick)){
  delete t.perfect
  t.reply=w.tick+30
  b.vigor=Math.min(100,restored(b,w.tick)+12)
  b.rest=Math.max(b.rest??0,w.tick)
  w.fx('rise',b,b,b.side,'守正 · +12 气力')
  return {amount:0}
 }
 const scale=active(t.evade,w.tick)?.3:active(t.protect,w.tick)?.4:1
 return {amount:Math.max(1,Math.round(value*scale)),bonus}
}
