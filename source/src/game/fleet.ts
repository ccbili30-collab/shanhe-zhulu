import {warship,isBoat,spec,type Job} from './catalog'
import {cell,dist2,spiral} from './land'
import {wharves,wharfSite,flagRadius,type CrossingFlag} from './river'
import {idle,TICK,type World,type Side,type Entity} from './world'
import {nearestWork,returnGoods,workOrder} from './economy'
import {issue,place,setOrder} from './orders'

/** Fleet decisions use the same ownership, movement, production and settlement
 * rules as human commands. Both sides know the river course and flag state. */
export function prepareShipyard(w:World,s:Side,base:Entity,workers:Entity[]){
 // A maritime retinue sends a surveyor before its first age-up. A dock still
 // needs fully visible ground, land access, a builder and the full cost.
 if(workers.length>=6&&w.limits[s]>w.counts[s])harbor(w,s,base,workers,true)
}
function harbor(w:World,s:Side,base:Entity,workers:Entity[],maritime=false){
 if(!workers.length||!maritime&&!w.afford(s,spec.dock.cost))return
 const crew=workers.filter(e=>!e.orders.some(o=>['build','repair','shelter'].includes(o.act)))
 if(!crew.length)return
 const plot=wharfSite(w,s,base,true,90)
 if(plot){
  if(!w.afford(s,spec.dock.cost))return
  const builders=crew.filter(e=>w.nav.canApproach(e,plot,s,2,.91)).sort((a,b)=>dist2(a,plot)-dist2(b,plot))
  if(builders.length)place(w,s,'dock',plot,builders.slice(0,2))
  return
 }
 // The map itself is public, but a builder has to see a vacant site to use it.
 if((maritime?w.tick!==20&&w.tick%(10*TICK):w.tick%(15*TICK))||workers.length<7||crew.some(e=>e.orders[0]?.act==='walk'))return
 const rank=wharves(w.geo).filter(p=>!w.known(p,s)&&dist2(p,base)<85**2).sort((a,b)=>dist2(a,base)-dist2(b,base))
 for(const p of rank){
  const scout=crew.filter(e=>maritime||!e.load).sort((a,b)=>dist2(a,p)-dist2(b,p)+(a.load-b.load)*4)[0]
  if(!scout)return
  const k=w.nav.reachable(scout,p,s,4)
  if(k>=0&&issue(w,[scout],cell(k),undefined,'walk'))return
 }
}
type Train=(e:Entity,j:Job,force?:boolean)=>boolean
function fish(w:World,e:Entity){
 if(!idle(e))return
 if(e.load){returnGoods(w,e);return}
 const n=nearestWork(w,e,'food',e,33)
 if(n)setOrder(e,workOrder(n))
}
function assign(w:World,s:Side,support:Entity[],ships:Entity[]){
 const posts=w.beacons!
 const assigned=new Map<CrossingFlag,number>()
 for(const p of posts)assigned.set(p,0)
 const spot=(e:Entity)=>{
  const p=e.orders[0]?.to??e
  return posts.find(f=>dist2(f,p)<flagRadius**2)
 }
 for(const e of [...support,...ships]){
  const at=spot(e)
  if(at)assigned.set(at,assigned.get(at)!+1)
 }
 const target=(e:Entity,p:CrossingFlag)=>{
  const count=assigned.get(p)!
  const distance=Math.sqrt(dist2(e,p))
  const rescue=p.debated&&warship(e.kind)
  const value=count*(rescue?16:57)+distance*.58+(p.side===s&&!p.debated?12:0)
  return value+(rescue?-26:0)
 }
 for(const e of [...support,...ships]){
  if(!idle(e))continue
  const here=spot(e)
  if(here){
   if(assigned.get(here)!<=1||here.debated||here.side!==s){
    if(warship(e.kind))e.stance='hold'
    continue
   }
   assigned.set(here,assigned.get(here)!-1)
  }
  const options=posts.slice().sort((a,b)=>target(e,a)-target(e,b))
  const goal=options[0]
  if(here===goal){assigned.set(here,assigned.get(here)!+1);continue}
  const k=spiral(goal,3,k=>!w.geo.bridge[k]&&w.nav.pass(k,3)&&w.buckets[k].length<2)
  if(k<0)continue
  e.stance=warship(e.kind)?'guard':'peace'
  if(issue(w,[e],cell(k),undefined,warship(e.kind)?'march':'walk'))assigned.set(goal,assigned.get(goal)!+1)
 }
}
export function governWater(w:World,s:Side,own:Entity[],base:Entity,workers:Entity[],train:Train,command:boolean){
 const docks=own.filter(e=>e.kind==='dock')
 const river=!!w.beacons,style=w.options.strategy==='fleet'||w.banner(s)==='xia'
 const ships=w.units.filter(e=>e.side===s&&isBoat(e.kind)&&e.hp>0)
 for(const e of ships)if(e.kind==='fisher')fish(w,e)
 if(!command||w.armistice)return
 const willing=river||style||w.geo.id==='xia'||w.geo.id==='wei'&&w.teams[s].age>=2
 if(!willing&&!docks.length)return
 if(w.banner(s)!=='xia'&&!docks.length&&(river||w.tick>=300)&&w.tick%100===0)harbor(w,s,base,workers)
 const t=w.teams[s],easy=w.options.difficulty==='calm'
 const force=ships.filter(e=>warship(e.kind))
 const ferries=ships.filter(e=>e.kind==='ferry')
 const anglers=ships.filter(e=>e.kind==='fisher')
 for(const d of docks)if(d.build>=1&&!d.queue.length){
  const fishCount=[...w.nodes.values()].filter(n=>n.kind==='fish'&&w.known(n,s)&&dist2(n,d)<576).length
  if(w.banner(s)==='xia'&&force.filter(a=>a.kind==='clipper').length<(river?4:2)&&train(d,'clipper',river&&!force.length))continue
  if(river&&!force.length&&train(d,'barge',true))continue
  if(w.banner(s)==='xia'&&t.age>0&&!force.length)continue
  if(!river&&(style||w.geo.id==='xia')&&!ferries.length&&train(d,'ferry'))continue
  if(river&&!ferries.length&&!force.length&&t.age===1&&train(d,'ferry',true))continue
  if(anglers.length<Math.min(3,fishCount)&&train(d,'fisher'))continue
  if(anglers.length>=2&&!w.tech(s,'nets')&&train(d,'nets'))continue
  if(force.length<(easy?3:river?8:5)&&train(d,'barge'))continue
  if(river&&ferries.length<2&&force.length<3&&train(d,'ferry'))continue
  if(!w.tech(s,'sails')&&train(d,'sails'))continue
  if(!w.tech(s,'fleet'))train(d,'fleet')
 }
 if(w.tick<(easy?750:w.options.difficulty==='bold'?80:220))return
 if(river){
  const extra=force.length+ferries.length<2?anglers.slice(-1):[]
  assign(w,s,[...ferries,...extra],force)
 }else if(!river&&force.length&&!(w.tick%100)){
  const nearest=w.geo.bridges.slice().sort((a,b)=>dist2(a,base)-dist2(b,base))
  for(const [i,e] of force.entries())if(idle(e)){
   const t=nearest[(i+1)%nearest.length]
   if(t)issue(w,[e],t,undefined,'patrol')
  }
 }
}
