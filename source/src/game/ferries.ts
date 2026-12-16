import {isBoat,mobile,spec} from './catalog'
import type {Board} from './geography'
import {N,cell,cells,index,pos,dist2,type Point} from './land'
import {idle,type Side,type World,type Entity,type Order} from './world'
import {make,setOrder} from './orders'

type Landfall={bank:number,berth:number}
const cached=new WeakMap<Board,Landfall[]>()
function landfalls(g:Board){
 const old=cached.get(g)
 if(old)return old
 const result:Landfall[]=[]
 for(let i=0;i<cells;i++)if(g.water[i]&&!g.bridge[i]){
  for(const j of [i+1,i-1,i+N,i-N]){
   if(j<0||j>=cells||Math.abs(i%N-j%N)>1||g.water[j]||g.cliff[j]||g.bridge[j])continue
   result.push({bank:j,berth:i})
  }
 }
 cached.set(g,result)
 return result
}
/** Find an actual meeting point on connected water and land. A long click
 * inland acts as a final destination after disembarkation. */
export function landing(w:World,boat:Entity,to:Point,from?:Entity){
 const water=w.nav.network(3),nav=w.nav.network(boat.side),sail=water[index(boat.x,boat.z)]
 const ground=from?index(from.x,from.z):w.nav.nearest(to,boat.side,18)
 const road=ground<0?0:nav[ground]
 let best:Landfall|undefined,score=Infinity
 for(const place of landfalls(w.geo)){
  const {bank,berth}=place
  if(!nav[bank]||road&&nav[bank]!==road||water[berth]!==sail)continue
  const p=cell(bank)
  let value=dist2(to,p)+(from?dist2(boat,p)*.038:0)
  if(value>=score)continue
  // Prefer open staging ground. A single tile at the abutment of a
  // bridge may be the closest reachable bank, but cannot hold a full party.
  const clear=beach(w,nav,cell(berth),bank,10)
  value+=Math.max(0,10-clear.length)*(from?8:24)
  if(value>=score)continue
  best=place;score=value
 }
 if(!best)return
 return {shore:cell(best.bank),water:cell(best.berth),goal:ground>=0?cell(ground):cell(best.bank)}
}
export function landOrder(w:World,boat:Entity,to:Point,append=false){
 const entry=landing(w,boat,to)
 if(!entry)return false
 const o=make('unload',entry.water);o.origin=entry.shore
 if(!w.geo.water[index(to.x,to.z)]&&dist2(entry.shore,entry.goal)>2.25)o.slot=entry.goal
 const wait=boat.orders[0]?.act==='board'
 if(!append&&wait)boat.orders.splice(1)
 setOrder(boat,o,append||wait)
 return true
}
export function waiting(w:World,boat:Entity,o:Order){
 return (o.boarders??[]).filter(id=>{
  const e=w.all.get(id)
  return e&&!e.host&&e.side===boat.side&&e.hp>0&&e.orders.some(q=>q.act==='shelter'&&q.target===boat.id)
 })
}
function riders(w:World,s:Side,list:Entity[]){
 return list.filter(e=>e.side===s&&mobile(e.kind)&&!isBoat(e.kind)&&!e.host&&e.hp>0&&!w.controlled(e.id))
}
function prepare(w:World,boat:Entity,list:Entity[],append:boolean,round=false){
 const crowd=riders(w,boat.side,list).filter(e=>!append||e.orders.length<64)
 const aboard=round?[]:boat.inside
 const ticket=round?undefined:boat.orders[0]?.act==='board'?boat.orders[0]:undefined
 const booked=ticket?waiting(w,boat,ticket):[]
 const free=spec.ferry.seats-aboard.length-booked.length
 if(!crowd.length||free<=0)return []
 const first=crowd.find(e=>!booked.includes(e.id))
 if(!first)return []
 const at=ticket?.origin?{shore:ticket.origin,water:ticket.to}:landing(w,boat,first,first)
 if(!at)return []
 const land=w.nav.network(boat.side),component=land[index(at.shore.x,at.shore.z)]
 const party=crowd.filter(e=>!booked.includes(e.id)&&land[index(e.x,e.z)]===component)
  .sort((a,b)=>dist2(a,at.shore)-dist2(b,at.shore)||a.id-b.id).slice(0,free)
 if(!party.length)return []
 const pickup=ticket??make('board',at.water)
 pickup.origin=at.shore
 pickup.boarders=booked.concat(party.map(e=>e.id))
 if(!ticket)setOrder(boat,pickup,round)
 for(const e of party){
  const board=make('shelter',at.shore,boat.id);board.origin=pos(at.shore)
  setOrder(e,board,append)
 }
 return party
}
export function boardFerry(w:World,boat:Entity,people:Entity[],append=false){
 if(boat.kind!=='ferry'||boat.hp<=0)return 0
 return prepare(w,boat,people,append).length
}
export function passage(w:World,list:Entity[],to:Point,append=false,preferred?:Entity){
 if(!list.length)return 0
 const s=list[0].side
 const units=riders(w,s,list)
 if(!units.length)return 0
 const available=w.units.filter(e=>(!preferred||preferred===e)&&e.side===s&&e.kind==='ferry'&&idle(e)&&!e.inside.length)
  .sort((a,b)=>dist2(a,units[0])-dist2(b,units[0])||a.id-b.id)
 if(!available.length)return 0
 let remaining=units
 for(let wave=0;wave<32&&remaining.length;wave++){
  let prior=remaining.length
  for(const boat of available){
   if(!remaining.length)break
   if(!landing(w,boat,to))continue
   const group=prepare(w,boat,remaining,append,wave>0)
   if(!group.length)continue
   landOrder(w,boat,to,true)
   const ids=new Set(group.map(e=>e.id))
   remaining=remaining.filter(e=>!ids.has(e.id))
  }
  if(prior===remaining.length)break
 }
 return units.length-remaining.length
}

/** Restrict a landing to the chosen bank. A passenger can spread along
 * contiguous free ground, never appear on the other side of a wall. */
export function landingSpots(w:World,boat:Entity,requested?:Point){
 const nav=w.nav.network(boat.side)
 const origin=requested??boat
 let best=-1,score=Infinity
 for(const {bank,berth} of landfalls(w.geo)){
  if(!nav[bank]||dist2(cell(berth),boat)>1.68**2)continue
  const p=cell(bank),d=dist2(p,origin)
  if(requested&&(requested.x-boat.x)*(p.x-boat.x)+(requested.z-boat.z)*(p.z-boat.z)<=0)continue
  if(d<score&&d<=3**2&&dist2(p,boat)<=2.45**2){best=bank;score=d}
 }
 if(best<0)return []
 const open=beach(w,nav,boat,best)
 const allow=open.filter(k=>!w.buckets[k].some(e=>e.side!==boat.side&&e.hp>0&&!e.host))
 const scoreOf=(k:number)=>w.nav.load[k]*30+dist2(cell(k),origin)
 return allow.sort((a,b)=>scoreOf(a)-scoreOf(b)||a-b)
}
function beach(w:World,nav:ArrayLike<number>,boat:Point,best:number,limit=48){
 const open=[best],seen=new Set(open)
 for(let j=0;j<open.length;j++){
  const i=open[j]
  for(const k of [i-1,i+1,i-N,i+N]){
   if(seen.has(k)||!nav[k]||w.geo.water[k]||w.geo.bridge[k]||dist2(cell(k),boat)>4.51**2)continue
   seen.add(k);open.push(k);if(open.length>=limit)return open
  }
 }
 return open
}
