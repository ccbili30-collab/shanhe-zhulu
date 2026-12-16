/** Optional village migration for single-player free worlds. Towns own their
 * granaries and households. A sponsor can finance a defeated side's return
 * but never waives construction costs or changes an ordinary victory. */
import {isBoat,resources,spec,type Stock} from './catalog'
import {influence} from './counties'
import {boxDistance,cell,clamp,dist2,index,pos,spiral,type Point} from './land'
import {direction,length2} from './numeric'
import {place} from './orders'
import {TICK,soldier,type Side,type Town,type World} from './world'

export type Household=Point&{id:number,from:number,to:number,number:number,angle:number,walk:number,wait:number,previous:Point,began:number,returning?:boolean}
export type Account={store:Stock,sent:number,received:number,grants:number,last:number}
export type EntryKind='settle'|'leave'|'return'|'exile'|'charter'|'restore'|'change'
export type Annal=Point&{tick:number,kind:EntryKind,side:Side|0,from:number,to:number,count:number}
export type Dynasty={lost?:number,charter?:number,round:number,capital?:number,outside?:boolean}
export type Renewal={
 started:number,id:number,accounts:Account[],families:Household[],annals:Annal[],lines:Record<Side,Dynasty>
}
export const householdCost=8
export const charterDelay=90*TICK
export const dispatchGap=36*TICK
export const allowance:Stock={food:190,wood:365,stone:145,gold:65}
const storeOf=(t:Town):Stock=>{
 const n=Math.floor(t.civic.households)
 return {food:Math.min(n*4,allowance.food*2),wood:n*5,stone:n*2,gold:n}
}
const stocked=(a:Account)=>resources.every(r=>a.store[r]>=allowance[r])
export function renewal(w:World,enable:boolean){
 if(!enable){
  for(const v of w.renewal?.families??[]){
   const t=w.towns[v.from]
   t.civic.households=Math.min(90,t.civic.households+v.number)
  }
  delete w.renewal;delete w.options.renewal
  return
 }
 if(w.options.mode!=='free'||w.options.table||w.options.chapter||w.options.north)throw Error('乡里兴替仅限单人沙盒')
 if(w.renewal)return
 w.options.renewal=true
 w.options.reveal=true;w.reveal()
 w.renewal={started:w.tick,id:0,
  accounts:w.towns.map(t=>({store:storeOf(t),sent:0,received:0,grants:0,last:0})),
  families:[],annals:[],lines:{1:{round:1},2:{round:1}}}
}
function record(w:World,p:Point,kind:EntryKind,side:0|Side,from=-1,to=-1,count=0){
 const list=w.renewal!.annals
 list.unshift({...pos(p),kind,side,from,to,count,tick:w.tick})
 if(list.length>160)list.length=160
}
export function countyChange(w:World,t:Town,side:0|Side){
 if(w.renewal)record(w,t,'change',side,w.towns.indexOf(t))
}
function replenish(w:World,i:number){
 const t=w.towns[i],c=t.civic
 if(c.debated)return
 const stock=w.renewal!.accounts[i].store
 const amount=Math.floor(c.households*(c.policy==='tribute'?.61:1))+c.improvements*6
 for(const k of resources){
  const rate={food:.27,wood:.39,stone:.16,gold:.085}[k]
  stock[k]=Math.min(allowance[k]*2,stock[k]+Math.floor(amount*rate))
 }
}
function nearForce(w:World,at:Point,s:Side,radius:number){
 let found=false
 w.nearby(at,radius,(e,d2)=>{
  if(found||e.side===s||e.host||e.hp<=0||!spec[e.kind].power)return
  // Laborers never exert military control. Fortifications and boats are
  // relevant only where they can reach a new site's outer wall.
  if(isBoat(e.kind)||spec[e.kind].size){
   if(d2<=(w.range(e)+3.6)**2&&e.build>=1)found=true
  }else if(soldier(e))found=true
 })
 return found
}
/** Settlers prefer stable policies, unfought land and towns with spare room.
 * The strongest outflow is from tribute, overcrowding and disputed towns. */
export function capacity(w:World,t:Town){
 let seats=90
 if(w.renewal)for(const a of w.renewal.families){
  if(t===w.towns[a.from]||t===w.towns[a.to]&&!a.returning)seats-=a.number
 }
 return seats
}
function moveOut(w:World){
 const r=w.renewal!
 if(r.families.length>=4)return
 let best=0,from=-1,to=-1
 for(const [i,t] of w.towns.entries()){
  const c=t.civic
  if(c.households<18||r.families.some(f=>f.from===i))continue
  for(const [j,d] of w.towns.entries()){
   if(i===j||d.civic.debated||d.civic.policy==='tribute')continue
   const onRoad=r.families.filter(v=>v.to===j).reduce((a,v)=>a+v.number,0)
   const plenty=capacity(w,d)-d.civic.households
   if(plenty<4)continue
   const push=c.households-d.civic.households-onRoad+(c.debated?40:c.policy==='tribute'?33:c.policy==='settle'?-14:0)
   const pull=(d.civic.policy==='settle'?24:0)+5*(d.civic.improvements-c.improvements)
   const score=push+pull-3-Math.sqrt(dist2(t,d))*.041
   if(score>best&&w.nav.canApproach(t,d,1,0,1.2)){best=score;from=i;to=j}
  }
 }
 if(from<0)return
 const t=w.towns[from],d=w.towns[to]
 const k=spiral(t,4,k=>w.nav.pass(k,1)&&!w.buckets[k].length&&w.nav.canApproach(cell(k),d,1,0,1.2))
 if(k<0)return
 const count=clamp(Math.floor(best/8)+2,2,4),point=cell(k)
 t.civic.households-=count;r.accounts[from].sent+=count
 r.families.push({...point,id:++r.id,number:count,from,to,previous:pos(point),angle:direction(d.x-t.x,d.z-t.z),walk:0,wait:0,began:w.tick})
 record(w,point,'leave',0,from,to,count)
}
function arrive(w:World,a:Household,back:boolean){
 const r=w.renewal!,i=back?a.from:a.to,d=w.towns[i]
 const available=Math.floor(90-d.civic.households+.00001)
 const accepted=Math.max(0,Math.min(available,a.number))
 if(!accepted&&!back)return false
 if(accepted){
  d.civic.households+=accepted
  r.accounts[i].received+=accepted
  record(w,d,back?'return':'settle',d.side,a.from,i,accepted)
  w.fx('rise',d,d,d.side||1,'+'+accepted+' 户')
  a.number-=accepted
 }
 return a.number<=0
}
function travel(w:World,a:Household){
 a.previous=pos(a)
 if(a.wait>=180||w.tick-a.began>180*TICK){
  // With both ends closed by a terrain edit, account for the returning
  // families at their origin. Places at both ends were reserved on departure.
  if(a.returning)return !arrive(w,a,true)
  a.returning=true;a.wait=0;a.began=w.tick
 }
 const goal=w.towns[a.returning?a.from:a.to]
 if(dist2(a,goal)<1.3**2&&(a.returning||!goal.civic.debated)&&arrive(w,a,!!a.returning))return false
 const next=w.nav.next(a,goal,1,0,1.2)
 if(!next||!a.returning&&goal.civic.debated&&dist2(a,goal)<36){a.wait++;return true}
 const dx=next.x-a.x,dz=next.z-a.z,length=length2(dx,dz)
 if(!length){a.wait++;return true}
 const n=Math.min(.14/length,1),x=a.x+dx*n,z=a.z+dz*n
 if(!w.nav.canStep(a,x,z,1)){a.wait++;return true}
 a.x=x;a.z=z;a.angle=direction(dx,dz);a.walk+=n*length;a.wait=0
 return true
}
export function migrate(w:World){
 const data=w.renewal
 if(data?.families.length)data.families=data.families.filter(a=>travel(w,a))
}

function chooseGround(w:World,town:Town,s:Side){
 const size=spec.hall.size
 const comp=w.nav.network(s)[index(town.x,town.z)]
 if(!comp)return
 const site=spiral(town,16,k=>{
  const p=cell(k)
  return dist2(town,p)>6**2&&!w.canPlace('hall',p,s)&&!nearForce(w,p,s,14)&&
   w.nav.canApproach(town,p,s,size,.91)&&!w.nav.divides(p,size,s)&&!w.nav.divides(p,size,s===1?2:1)
 })
 if(site<0)return
 const p=cell(site),start:Point[]=[]
 const net=w.nav.network(s)
 spiral(town,6,k=>{
  if(net[k]===comp&&!w.buckets[k].length&&!w.nav.occupied[k]&&!w.villages[k]&&boxDistance(cell(k),p,size)>1)start.push(cell(k))
  return start.length>=householdCost
 })
 if(start.length===householdCost)return {p,start}
}
function barrier(w:World,i:number,s:Side,lost:number){
 const t=w.towns[i],a=w.renewal!.accounts[i]
 if(t.civic.debated)return '两军争夺'
 if(t.civic.households<30)return '不足三十户'
 if(!stocked(a))return '仓储不足'
 if(nearForce(w,t,s,11))return '县城有敌军'
 if(a.grants&&w.tick-a.last<300*TICK)return '休养 '+Math.ceil((a.last+300*TICK-w.tick)/TICK)+' 秒'
 if(t.side&&t.side!==s&&w.tick-lost<180*TICK)return '异地观望 '+Math.ceil((lost+180*TICK-w.tick)/TICK)+' 秒'
 return ''
}
export function charterStatus(w:World,i:number,s:Side){
 const lost=w.renewal?.lines[s].lost
 if(lost===undefined)return ''
 if(w.structures.some(b=>b.side===s&&b.kind==='hall'&&b.hp>0))return '府衙已开工'
 if(w.tick-lost<charterDelay)return '筹议 '+Math.ceil((lost+charterDelay-w.tick)/TICK)+' 秒'
 if(w.units.length+householdCost>20000||w.counts[s]+householdCost>w.options.cap)return '人口已满'
 return barrier(w,i,s,lost)||(chooseGround(w,w.towns[i],s)?'可出资':'缺安全空地')
}
function charter(w:World,side:Side,line:Dynasty){
 const a=w.renewal!
 if(line.lost===undefined||w.tick-line.lost<charterDelay||w.tick%100)return
 if(w.units.length+householdCost>20000||w.counts[side]+householdCost>w.options.cap)return
 const seats=w.towns.map((t,i)=>({i,t,pool:a.accounts[i]})).filter(({i})=>!barrier(w,i,side,line.lost!))
 const weight=(t:Town)=>t.civic.households+(t.side===side?500:t.side===0?250:0)-dist2(t,w.capital(side))*.002
 seats.sort((a,b)=>weight(b.t)-weight(a.t))
 for(const {t,i,pool} of seats){
  const site=chooseGround(w,t,side)
  if(!site)continue
  const team=w.teams[side]
  t.civic.households-=householdCost;pool.grants++;pool.last=w.tick
  for(const k of resources){
   pool.store[k]-=allowance[k]
   w.gain(side,k,allowance[k])
  }
  const group=site.start.map(p=>w.spawn(side,'worker',p))
  const why=place(w,side,'hall',site.p,group)
  if(why)throw Error('乡里兴替 · '+why)
  const foundation=w.structures.at(-1)!
  line.round++;line.charter=i;line.capital=foundation.id;line.outside=true
  delete line.lost
  influence(w,t,side===1?24:-24)
  team.nextWave=Math.max(team.nextWave,w.tick+150*TICK)
  team.wave=0
  w.reindex();w.recount();w.reveal()
  record(w,site.p,'charter',side,i,-1,householdCost)
  w.note(t.name+'迁出八户，重立'+w.capital(side).name+'一方',site.p,'done')
  return
 }
}
function history(w:World,s:Side){
 const line=w.renewal!.lines[s]
 const halls=w.structures.filter(e=>e.side===s&&e.kind==='hall'&&e.hp>0)
 const completed=halls.find(e=>e.build===1)
 if(completed){
  if(line.outside||line.lost!==undefined){
   record(w,completed,'restore',s,line.charter??-1,-1,line.round)
   w.note(w.capital(s).name+'一方重建府衙',completed,'done')
   delete line.outside;delete line.lost
  }
  if(!halls.some(e=>e.id===line.capital))line.capital=completed.id
  return
 }
 if(halls.length)return
 if(line.lost===undefined){
  line.lost=w.tick;delete line.charter;delete line.outside
  record(w,w.capital(s),'exile',s)
  w.note(w.capital(s).name+'一方失去全部府衙，乡里开始筹议',w.capital(s),'danger')
 }
 charter(w,s,line)
}
export function chronicleYear(w:World){
 const r=w.renewal
 return r?Math.floor((w.tick-r.started)/(360*TICK))+1:1
}
export function succession(w:World){
 const r=w.renewal
 if(!r||w.options.mode!=='free'||w.options.table)return
 const t=w.tick-Math.floor(r.started/TICK)*TICK
 if(t%100===0)for(let i=0;i<w.towns.length;i++)replenish(w,i)
 if(t%dispatchGap===0)moveOut(w)
 for(const s of [1,2] as const)history(w,s)
}
