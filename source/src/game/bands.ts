import {isBoat,isSpecial,mounted,spec,techs,type Building,type Job,type Kind,type Special,type Tech} from './catalog'
import {dist2} from './land'
import type {Region} from './geography'
import type {World,Entity,Side,Options} from './world'
import {TICK} from './time'

export type Company={name:string,perk:string,unit:Special,book:Tech,style:string}
export const bands:Record<Region,Company>={
 chengdu:{name:'锦官商行',style:'行商',unit:'escort',book:'contracts',perk:'商队移速提高 25%，从市集招募商队快 25%。'},
 fu:{name:'涪水田社',style:'屯田',unit:'farmer',book:'polders',perk:'稻田采粮加快 12%，每次补种少用 10 木。'},
 jian:{name:'剑门山营',style:'登高',unit:'ranger',book:'uplands',perk:'百姓伐木加快 14%。山弩手在高处作战更强。'},
 han:{name:'汉中边屯',style:'筑城',unit:'sapper',book:'redoubt',perk:'修建城垣、城门、望楼和城塞快 25%。'},
 wei:{name:'渭北马场',style:'骑行',unit:'horsebow',book:'grazing',perk:'骑乘单位移动加快 8%，含骑乘中的将领。'},
 xia:{name:'峡江舟师',style:'水运',unit:'clipper',book:'slipway',perk:'渔舟运量增加 12，所有船只建造快 20%。'}
}
const byJob=new Map<Job,Region>()
for(const [r,f] of Object.entries(bands)){
 byJob.set(f.unit,r as Region)
 byJob.set(f.book,r as Region)
}
export const forceFor=(o:Options,s:Side)=>s===1?o.retinue:o.rivalBand
export function compact(o:Options,s:Side=1){
 const r=forceFor(o,s)
 return r?bands[r]:undefined
}
export const houseOf=(j:Job)=>byJob.get(j)
export function permits(o:Options,s:Side,j:Job){
 const r=byJob.get(j)
 return !r||forceFor(o,s)===r
}
export function barracks(k:Special){
 const r=byJob.get(k)!
 return r==='fu'||r==='han'?'camp':techs[bands[r].book].at
}
export function recruits(o:Options,s:Side,b:Kind){
 const base=spec[b].train,f=compact(o,s)
 return f&&barracks(f.unit)===b?[...base,f.unit]:base
}
export const fortified=(k:Kind)=>k==='gate'||k==='wall'||k==='tower'||k==='keep'
export const bowFoot=(k:Kind)=>k==='archer'||k==='ranger'
export function canQueue(o:Options,s:Side,venue:Building,k:Kind){
 return isSpecial(k)?barracks(k)===venue&&permits(o,s,k):spec[venue].train.some(j=>j===k)
}
export function specialtySpeed(w:World,e:Entity){
 if(e.kind==='trader'&&forceFor(w.options,e.side)==='chengdu')return 1.25
 if(mounted(e.kind)&&!e.foot&&forceFor(w.options,e.side)==='wei')return 1.08
 if(bowFoot(e.kind)&&w.tech(e.side,'uplands'))return 1.18
 return 1
}
export function bandPulse(w:World){
 for(const s of [1,2] as const){
  const f=compact(w.options,s)
  if(!f)continue
  const trade=f.unit==='escort',farming=f.unit==='farmer'
  const grass=w.tech(s,'grazing'),dock=w.tech(s,'slipway')
  if(!trade&&!farming&&!grass&&!dock)continue
  const homes=w.structures.filter(b=>b.side===s&&b.hp>0&&b.build>=1&&(trade&&b.kind==='market'||farming&&b.kind==='field'||dock&&b.kind==='dock'))
  const carts=trade?w.units.filter(a=>a.side===s&&!a.host&&a.kind==='trader'):undefined
  for(const e of w.units){
   if(e.side!==s||e.hp<=0||e.host)continue
   if(trade&&e.kind==='escort'){
    e.supported=homes.some(a=>dist2(e,a)<=25)||carts!.some(a=>dist2(e,a)<=25)
    continue
   }
   if(e.hp>=w.max(s,e.kind))continue
   let regen=0
   if(farming&&e.kind==='farmer'&&homes.some(a=>dist2(e,a)<=25))regen=4
   if(dock&&isBoat(e.kind)&&homes.some(a=>dist2(e,a)<=64))regen=6
   if(grass&&mounted(e.kind)&&!e.foot&&!e.aim&&!e.cool&&!e.working&&w.tick-e.hit>=8*TICK)regen=2
   if(regen)e.hp=Math.min(w.max(s,e.kind),e.hp+regen)
  }
 }
}
