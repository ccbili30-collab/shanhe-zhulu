import {dockTurn} from './river'
import {boardFerry,landOrder,landingSpots,passage} from './ferries'
import {direction,sin,cos} from './numeric'
import {exchange} from './market'
import {recoverable,returning} from './service'
import {canQueue,permits} from './bands'
import {requirements,describe,isBoat,isHero,isStructure,mobile,resources,spec,techs,label,ages} from './catalog'
import type {Building,Cost,Job,Res,Tech,Unit} from './catalog'
import {N,align,cell,clamp,dist2,index,pos,spiral,type Point} from './land'
import {World,layer,resOf,type Side,type Formation,type Entity,type Site,type Order,type Action} from './world'
export const priceText=(c:Cost)=>resources.filter(k=>c[k]).map(k=>label[k]+' '+c[k]).join('  ')
export const make=(act:Action,t:Point,id?:number):Order=>({act,target:id,to:pos(t)})
export const economy=(e:Entity)=>e.kind==='worker'||e.kind==='fisher'
export const assists=(e:Entity)=>e.kind==='healer'||e.kind==='liang'||e.kind==='shao'
export const accepts=(e:Entity,a:Entity)=>e.build>=1&&a.side===e.side&&(a.kind==='fisher'?e.kind==='dock':e.kind==='hall'||e.kind==='depot')
export const full=(w:World,s:Side)=>w.counts[s]+w.reserved[s]>=w.limits[s]
export function closest<T extends Point>(p:Point,list:Iterable<T>,test:(e:T)=>boolean,range=1e6){
 let best:T|undefined,d=range*range
 for(const o of list){const q=dist2(p,o);if(q<d&&test(o)){best=o;d=q}}
 return best
}
export function setOrder(e:Entity,o:Order,add=false){
 if(!add){e.alarm=undefined;e.anchor=undefined;e.until=0;e.orders=[];e.aim=0;e.stuck=0;e.origin=undefined}
 if(e.orders.length<64)e.orders.push(o)
}
export function nextOrder(e:Entity){e.orders.shift();e.until=0;e.aim=0;e.stuck=0;e.origin=undefined}
export function stop(e:Entity){e.alarm=undefined;e.anchor=undefined;e.until=0;e.orders.length=0;e.aim=0;e.stuck=0;e.origin=undefined;e.working=false;e.walking=false}
function missing(w:World,s:Side,cost:Cost){
 return resources.filter(k=>(cost[k]??0)>w.teams[s].stock[k]).map(k=>label[k]+'缺 '+Math.ceil(cost[k]!-w.teams[s].stock[k])).join('，')
}
export function blocked(w:World,e:Entity,job:Job){
 if(e.build<1||!isStructure(e.kind)||e.hp<=0)return '尚未建成'
 const s=e.side,t=w.teams[s],info=describe(job,t.age)
 if(!info)return '无此项目'
 if(!permits(w.options,s,job))return '需要相应地方部曲'
 if(job==='advance'){
  if(e.kind!=='hall'||t.age>=3)return '已达最高阶段'
  if(t.age>=1){
   const need=t.age===1?2:3
   const set=new Set(w.structures.filter(a=>a.side===s&&a.build===1&&spec[a.kind].age>=1).map(a=>a.kind))
   if(set.size<need)return '须有 '+need+' 种郡城'+'及以上建筑（已有 '+set.size+' 种）'
  }
 }else if(job in techs){
  if(techs[job as Tech].at!==e.kind)return '此处无法研习'
  if(t.tech.includes(job as Tech))return '已掌握'
  const pending=(requirements[job as Tech]??[]).filter(k=>!t.tech.includes(k))
  if(pending.length)return '先掌握'+pending.map(k=>techs[k].name).join('、')
 }else{
  const k=job as Unit
  if(isHero(k)){
   if(e.kind!=='hall'||!recoverable(w,s,k))return '将领未退阵'
   if(returning(w,s,k))return '已在迎还队列中'
  }else if(!canQueue(w.options,s,e.kind,k))return '无法招募'
  if(full(w,s))return w.limits[s]>=w.options.cap?'已达人口上限':'人口已满，请建造民舍'
 }
 if(job==='advance'||job in techs)if(w.structures.some(b=>b.side===s&&b.queue.some(q=>q.job===job)))return '已在队列中'
 if(info.age>t.age)return '需要'+ages[info.age]
 if(e.queue.length>=8)return '队列已满'
 return missing(w,s,info.cost)
}
export function queue(w:World,e:Entity,job:Job){
 const reason=blocked(w,e,job)
 if(reason)return reason
 w.pay(e.side,describe(job,w.teams[e.side].age).cost)
 e.queue.push({job,done:0})
 if(job in spec)w.reserved[e.side]++
 return ''
}
export function cancel(w:World,e:Entity,i:number){
 const it=e.queue[i]
 if(!it)return
 w.pay(e.side,describe(it.job,w.teams[e.side].age).cost,-1)
 if(e.loop===it.job)e.loop=undefined
 e.queue.splice(i,1);if(it.job in spec)w.reserved[e.side]--
}
export function replace(w:World,e:Entity){
 if(e.kind!=='field'||e.left>0||!w.pay(e.side,{wood:w.seedCost(e.side)}))return false
 e.left=w.fieldYield(e.side);return true
}
export function deploy(w:World,e:Entity,where?:Point,one?:number){
 let count=0
 const ramp=e.kind==='ferry'?landingSpots(w,e,where):undefined
 for(const id of [...e.inside]){
  if(one&&id!==one)continue
  const u=w.all.get(id);if(!u)continue
  const point=where??{x:e.x,z:e.z+spec[e.kind].size*.5+1}
  const k=ramp?(ramp.length?ramp[count%ramp.length]:-1):spiral(point,6,k=>w.nav.pass(k,u.side)&&dist2(e,cell(k))<=(spec[e.kind].size+3)**2)
  if(k<0)continue
  u.host=0;Object.assign(u,cell(k));u.previous=pos(u);u.until=0
  e.inside.splice(e.inside.indexOf(id),1);count++
  if(u.alarm?.hall===e.id)resumeWork(u)
  else if(e.rally)issue(w,[u],e.rally,w.item(e.rally.id))
 }
 return count
}
export function resumeWork(e:Entity){
 const old=e.alarm
 if(!old)return
 stop(e);e.orders=old.orders
}
export function soundBell(w:World,hall:Entity){
 if(hall.kind!=='hall'||hall.hp<=0||hall.build!==1)return 0
 const workers=w.units.filter(a=>a.kind==='worker'&&a.side===hall.side&&a.hp>0)
 const returning=workers.filter(a=>a.alarm?.hall===hall.id)
 if(returning.length){
  let n=0
  for(const u of returning){
   if(u.host===hall.id)n+=deploy(w,hall,undefined,u.id)
   else if(!u.host){resumeWork(u);n++}
  }
  return -n
 }
 const available=spec[hall.kind].seats-hall.inside.length
 const group=workers.filter(a=>!a.alarm&&!a.host&&dist2(a,hall)<400&&w.nav.canApproach(a,hall,a.side,spec.hall.size,.91))
  .sort((a,b)=>dist2(a,hall)-dist2(b,hall)).slice(0,available)
 for(const u of group){
  const orders=u.orders
  setOrder(u,make('shelter',hall,hall.id))
  u.alarm={hall:hall.id,orders}
 }
 return group.length
}
export function toggleLoop(w:World,buildings:Entity[],job:Job){
 if(!(job in spec))return 0
 const group=buildings.filter(b=>b.build>=1&&isStructure(b.kind)&&canQueue(w.options,b.side,b.kind,job as Unit)&&w.teams[b.side].age>=spec[job as Unit].age)
 const off=group.every(b=>b.loop===job)
 for(const b of group){
  b.loop=off?undefined:job as Unit
  if(b.loop&&!b.queue.length)queue(w,b,b.loop)
 }
 return off?-group.length:group.length
}
export function place(w:World,s:Side,k:Building,p:Point,workers:Entity[],append=false,rotation=0){
 const a=spec[k],t=w.teams[s],q=align(p,a.size)
 if(a.age>t.age)return '需要'+ages[a.age]
 const err=w.canPlace(k,q,s)||missing(w,s,a.cost)
 if(err)return err
 const list=workers.filter(u=>u.side===s&&u.kind==='worker'&&!u.host&&u.hp>0)
 if(!list.length)return '请选择百姓'
 w.pay(s,a.cost)
 const e=w.spawn(s,k,q,0);e.turn=k==='dock'?dockTurn(w.geo,q,rotation):rotation
 if(k==='gate'&&rotation%2)w.mark(e)
 // Units under a new foundation step out to the closest open cell.
 for(const unit of w.units)if(!unit.host&&Math.abs(unit.x-q.x)<=a.size/2&&Math.abs(unit.z-q.z)<=a.size/2){
  const j=w.nav.nearest(unit,layer(unit));if(j>=0){Object.assign(unit,cell(j));unit.previous=pos(unit)}
 }
 for(const u of list)setOrder(u,make('build',e,e.id),append)
 return ''
}
export function sell(w:World,s:Side,r:Res,buy:boolean){
 return exchange(w,s,r,buy)>0
}
export function spots(n:number,formation:Formation,from:Point,to:Point,heading?:number){
 const angle=heading??direction(to.x-from.x,to.z-from.z),c=cos(angle),s=sin(angle)
 const cols=formation==='line'?Math.min(n,Math.max(5,Math.ceil(Math.sqrt(n)*2))):Math.ceil(Math.sqrt(n))
 const gap=formation==='spread'?1.68:n>500?1.064:.92,rows=Math.ceil(n/cols)
 const out=[]
 for(let i=0;i<n;i++){
  let row=Math.floor(i/cols)
  let x=i%cols-(Math.min(cols,n-row*cols)-1)/2,z=(rows-1)*.5-row
  if(formation==='wedge'){row=Math.floor(Math.sqrt(i));x=i-row*row-row;z=(rows-1)*.6-row}
  out.push({x:to.x+gap*(x*c+z*s),z:to.z+gap*(-x*s+z*c)})
 }
 // Shift a formation back into the board as one body. Per-unit clamping
 // would allocate hundreds of identical destinations along the edge.
 let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
 for(const q of out){minX=Math.min(minX,q.x);minZ=Math.min(minZ,q.z);maxX=Math.max(maxX,q.x);maxZ=Math.max(maxZ,q.z)}
 function adjust(v:number,l:number,h:number){
  if(h-l>N-1)return (v-l)*(N-1)/(h-l)
  return clamp(v+Math.max(0,-l)-Math.max(0,h-N+1),0,N-1)
 }
 for(const q of out){q.x=adjust(q.x,minX,maxX);q.z=adjust(q.z,minZ,maxZ)}
 return out
}
export type Intent=Action|'smart'|'cross'
/** The display hint and the actual contextual command share the same priority. */
export function context(w:World,e:Entity,obj?:Entity|Site):Action{
 if(!obj)return 'walk'
 if(!('side'in obj)){
  if(obj.kind==='relic'&&assists(e))return 'relic'
  if(economy(e)&&obj.kind!=='relic'&&((obj.kind==='fish')===(e.kind==='fisher')))return 'work'
  return 'walk'
 }
 const b=obj
 if(b.side!==e.side)return spec[e.kind].power?'fight':'walk'
 if(e.kind==='worker'&&isStructure(b.kind)&&b.build<1)return 'build'
 if(e.kind==='worker'&&b.kind==='field')return 'work'
 if((e.kind==='worker'||e.kind==='sapper'&&b.build===1)&&isStructure(b.kind)&&b.hp<w.max(e.side,b.kind)-.01)return 'repair'
 if(e.kind==='trader'&&b.kind==='market')return 'trade'
 if(e.load&&accepts(b,e))return 'drop'
 if(e.relic&&b.kind==='school')return 'relic'
 if(b.kind==='ferry'&&!isBoat(e.kind))return 'shelter'
 if(assists(e)&&mobile(b.kind))return 'heal'
 if(mobile(b.kind))return 'follow'
 return 'walk'
}
type Assigned=Point&{order:Order}
// Split both clouds along the same axis, keeping nearby people together.
// Do this after obstacle projection, within a single connected component.
function rankAndFile(actors:Assigned[],targets:Point[]){
 if(actors.length===1){actors[0].order.to=targets[0];return}
 let x=0,z=0
 for(const points of [actors,targets]){
  let left=N,right=0,top=N,bottom=0
  for(const p of points){
   left=Math.min(left,p.x);right=Math.max(right,p.x)
   top=Math.min(top,p.z);bottom=Math.max(bottom,p.z)
  }
  x+=right-left;z+=bottom-top
 }
 const byX=x>z
 const compare=(a:Point,b:Point)=>byX?a.x-b.x||a.z-b.z:a.z-b.z||a.x-b.x
 actors.sort(compare);targets.sort(compare)
 const mid=actors.length>>>1
 rankAndFile(actors.slice(0,mid),targets.slice(0,mid))
 rankAndFile(actors.slice(mid),targets.slice(mid))
}
export function issue(w:World,list:Entity[],to:Point,obj?:Site|Entity,intent:Intent='smart',add=false,form:Formation='box',heading?:number,keepPace=false){
 const units=list.filter(e=>mobile(e.kind)&&!e.host&&e.hp>0)
 if(intent==='cross')return passage(w,units,to,add)
 if((intent==='smart'||intent==='shelter')&&obj?.kind==='ferry'&&units.some(e=>e.side===obj.side&&!isBoat(e.kind))){
  return boardFerry(w,obj,units,add)
 }
 const from={x:0,z:0}
 for(const u of units){from.x+=u.x/units.length;from.z+=u.z/units.length}
 const goals=spots(units.length,form,from,to,heading)
 const speeds=[Infinity,Infinity,Infinity,Infinity]
 if(keepPace)for(const e of units)speeds[layer(e)]=Math.min(speeds[layer(e)],w.speed(e))
 const assignments=new Map<number,Assigned[]>()
 const reserved=units.length>1?new Uint8Array(N*N):undefined
 // Pair nearby columns before dispatching large formations. Reduces crossings.
 if(units.length>24&&(!obj||intent==='march')){
  const columns=Math.ceil(Math.sqrt(units.length))
  function sortByColumn<T extends Point>(list:T[]){
   list.sort((a,b)=>a.x-b.x||a.z-b.z)
   for(let i=0;i<list.length;i+=columns){
    const slice=list.slice(i,i+columns).sort((a,b)=>a.z-b.z)
    for(let j=0;j<slice.length;j++)list[i+j]=slice[j]
   }
  }
  sortByColumn(units);sortByColumn(goals)
 }
 const b=obj&&'side'in obj?obj:undefined

 let escort:Point[]|undefined
 let total=0
 for(const e of list)if(isStructure(e.kind)&&spec[e.kind].train.length){
  const res=obj&&(!('side'in obj)||obj.kind==='field')&&obj.kind!=='relic'?resOf(obj):undefined
  e.rally=e===obj?undefined:{...pos(obj??to),id:obj?.id,res}
  total++
 }
 for(const [i,e] of units.entries()){
  if(e===obj)continue
  if(add&&e.orders.length>=64)continue
  let a=intent==='smart'?context(w,e,obj):intent
  if(e.kind==='ferry'&&(a==='unload'||intent==='smart'&&!obj&&!w.geo.water[index(to.x,to.z)]&&(e.inside.length||e.orders[0]?.act==='board'))){
   if(landOrder(w,e,to,add))total++
   continue
  }
  if(a==='march'&&b&&e.side!==b.side&&spec[e.kind].power)a='fight'
  const order=make(a,to,obj?.id)
  if(['walk','patrol','march','scout','unload'].includes(a)){
   const q=goals[i]
   let j=w.nav.reachable(e,q,layer(e),a==='unload'?5:units.length>64?40:12)
   if(j>=0&&reserved){
    const network=w.nav.network(layer(e)),comp=network[j]
    // Several sub-cell posts can share a cell but still be a full stride
    // apart. Preserve clear, fractional positions for small drill formations.
    const exact=units.length<=64&&j===index(q.x,q.z)
    if(reserved[j]&&!exact){
     // Give each rank its own reachable landing cell. A large rotated
     // formation can cover a cliff, a settlement, or the river. A short
     // radius here would funnel hundreds of assigned slots to one cell.
     const span=units.length>64?Math.min(N,Math.max(16,Math.ceil(Math.sqrt(units.length)))):5
     const open=spiral(q,span,k=>network[k]===comp&&!reserved[k])
     if(open>=0)j=open
     else if(reserved[j]>=2){
      const shared=spiral(q,Math.max(14,span),k=>network[k]===comp&&reserved[k]<2)
      if(shared>=0)j=shared
     }
    }
    reserved[j]++
   }
   if(j<0)continue
   order.to=units.length<=100&&j===index(q.x,q.z)?q:cell(j)
   order.target=undefined;order.facing=heading
   if(units.length>64){
    order.grouped=true
    const s=layer(e),key=w.nav.network(s)[j]*4+s
    let ranks=assignments.get(key)
    if(!ranks)assignments.set(key,ranks=[])
    const p=add?e.orders.at(-1)?.to??e:e
    ranks.push({x:p.x,z:p.z,order})
   }
   if(keepPace&&units.length>1&&a!=='unload')order.pace=speeds[layer(e)]
   if(a==='patrol'){
    const last=add?e.orders.at(-1):undefined
    if(last?.act!=='patrol')order.origin=pos(last?.to??e)
   }
   if(a==='unload')order.origin=pos(to)
  }else if(a==='shelter'){
   if(!b||e.side!==b.side||!spec[b.kind].seats||isBoat(e.kind)||b.build<1||b.inside.length>=spec[b.kind].seats)continue
  }else if(a==='repair'||a==='build'){
   if(!b||e.side!==b.side||!isStructure(b.kind)||e.kind!=='worker'&&!(e.kind==='sapper'&&a==='repair'&&b.build===1))continue
  }else if(a==='fight'&&(w.armistice||!b||e.side===b.side||!spec[e.kind].power))continue
  else if(a==='convert'&&(w.armistice||!b||b.side===e.side||!mobile(b.kind)||isHero(b.kind)||!assists(e)))continue
  else if(a==='follow'&&(!b||e.side!==b.side))continue
  if(a==='heal'&&(!assists(e)||!b||b.side!==e.side||!mobile(b.kind)))continue
  if(a==='trade'&&(!b||b.side!==e.side||b.kind!=='market'||b.build<1||e.kind!=='trader'))continue
  if(a==='unload'&&e.kind!=='ferry')continue
  if(a==='trade'&&b){
   const source=closest(e,w.structures,x=>x.side===e.side&&x!==b&&x.kind==='market'&&x.build===1)
   if(!source)continue
   order.other=b.id;order.target=source.id;order.to=pos(source)
  }
  if(a==='follow'&&b&&mobile(b.kind)&&units.length>1){
   if(!escort){
    const center={x:N/2,z:N/2}
    const line=spots(units.length,form,center,center,0)
    let front=0
    for(const p of line)front=Math.max(p.z,front)
    escort=line.map(p=>({x:p.x-center.x,z:p.z-front-1.68}))
   }
   order.escort=escort[i]
   if(units.length>64)order.grouped=true
  }
  if(a==='work'&&obj){order.to=pos(obj);order.resource=resOf(obj)}
  setOrder(e,order,add);total++
 }
 for(const ranks of assignments.values())rankAndFile(ranks,ranks.map(v=>v.order.to))
 return total
}
