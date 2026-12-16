import {spec} from './catalog'
import {dist2,index,N,pos,type Point} from './land'
import {closest,issue} from './orders'
import {idle,opposed,type World,type Side,type Entity} from './world'

/** Resolve an enemy objective from direct sight, a remembered location or an
 * unvisited scenario capital. Unknown buildings cannot redirect the army. */
export function objectiveFor(w:World,s:Side,from:Point):{at:Point,target?:Entity}|undefined{
 const opponent=opposed(s)
 const seen=closest(from,w.structures,a=>a.side===opponent&&a.kind==='hall'&&a.hp>0&&w.visible(a,s))
 if(seen)return {at:pos(seen),target:seen}
 const known=s===1?w.records:w.recordsRival
 const memory=closest(from,known.values(),entry=>entry.kind==='hall'&&!w.visible(entry,s))
 if(memory)return {at:pos(memory)}
 const capital=w.capital(opponent)
 if(!w.known(capital,s))return {at:pos(capital)}
 const outbuilding=closest(from,w.structures,a=>a.side===opponent&&w.visible(a,s)&&a.hp>0&&!['wall','gate','field','house'].includes(a.kind))
 if(outbuilding)return {at:pos(outbuilding),target:outbuilding}
 const old=closest(from,known.values(),a=>!['wall','gate','field','house'].includes(a.kind)&&!w.visible(a,s))
 if(old)return {at:pos(old)}
}
export function search(w:World,s:Side,army:Entity[]){
 // Probe unexplored patches rather than querying hostile entities. The group
 // shares a direction but each scout receives a different reachable point.
 const scouts=army.filter(e=>idle(e)&&spec[e.kind].speed>1.6&&spec[e.kind].power>0).sort((a,b)=>w.speed(b)-w.speed(a)).slice(0,4)
 const explored=s===1?w.seen:w.seenRival
 const target=w.capital(opposed(s)),cells:{p:Point,value:number}[]=[]
 for(let z=4;z<N;z+=8)for(let x=4;x<N;x+=8){
  const p={x,z}
  if(!explored[index(x,z)]&&!w.geo.water[index(x,z)]&&!w.geo.cliff[index(x,z)])cells.push({p,value:dist2(p,target)})
 }
 cells.sort((a,b)=>a.value-b.value)
 const goals:Point[]=[]
 for(const scout of scouts){
  const p=cells.find(a=>goals.every(q=>dist2(q,a.p)>196))?.p
  if(!p){issue(w,[scout],scout,undefined,'scout');continue}
  if(issue(w,[scout],p,undefined,'march'))goals.push(p)
 }
 return goals.length
}
