import {describe,spec,type Job} from './catalog'
import {progressRate} from './economy'
import {blocked} from './orders'
import {TICK,type Entity,type World} from './world'

/** Estimate work at current speeds. Queue time is cumulative and measured in
 * whole simulation ticks because a building completes only one job per tick. */
export function estimate(w:World,b:Entity,job:Job,done=0){
 return Math.max(1,Math.ceil((describe(job,w.teams[b.side].age).time*TICK-done)/progressRate(w,b,job)))
}
export type Delay='人口已满'|'出口受阻'|''
export function queuePlan(w:World,b:Entity){
 let due=0
 let delay:Delay=''
 const age=w.teams[b.side].age
 return b.queue.map(({job,done},i)=>{
  const end=describe(job,age).time*TICK
  if(!i&&job in spec&&done>=end)delay=w.counts[b.side]>=w.limits[b.side]?'人口已满':'出口受阻'
  due+=estimate(w,b,job,done)
  return {job,done,i,due,delay,fraction:Math.min(1,done/end)}
 })
}
export function bestSite(w:World,pool:Entity[],job:Job){
 let best:Entity|undefined,total=Infinity
 for(const b of pool){
  if(blocked(w,b,job))continue
  const last=queuePlan(w,b).at(-1)
  const expected=(last?.due??0)+estimate(w,b,job)+(last?.delay?1e6:0)
  if(expected<total){best=b;total=expected}
 }
 return best
}
export function prioritize(b:Entity,i:number){
 if(!Number.isInteger(i)||i<1||i>=b.queue.length)return false
 const [focus]=b.queue.splice(i,1)
 b.queue.unshift(focus)
 return true
}
