import {spec,type Building,type Res} from './catalog'
import {nearestWork,returnGoods,workOrder} from './economy'
import {align,cell,dist2,index,N,spiral,type Point} from './land'
import {atMarket,exchange,quote} from './market'
import {issue,make,place,setOrder} from './orders'
import {idle,resOf,TICK,type Side,type World,type Entity} from './world'

export const mandates={
 balanced:{name:'均衡',note:'兼顾采集和发展，缺少人口时优先建民舍。'},
 expand:{name:'开拓',note:'派百姓到安全地带另立府衙，分散招募，就近开田。'},
 granary:{name:'屯田',note:'增加农户和伐木工，优先补种与兴建稻田。'},
 bastion:{name:'守备',note:'发展石作，在城外建望楼，靠近府衙加派修缮人手。'}
} as const
export type Mandate=keyof typeof mandates
export function isMandate(k:unknown):k is Mandate{
 return typeof k==='string'&&Object.hasOwn(mandates,k)
}
export function mandate(w:World,s:Side):Mandate{
 const choice=w.teams[s].mandate
 if(choice)return choice
 if(s===2&&w.options.strategy==='fortify')return 'bastion'
 if(w.options.mode==='free')return 'expand'
 return 'balanced'
}
export const emergency=(w:World,s:Side,at:Point,r:number)=>{
 if(!w.enemies(at,r,s))return false
 const live=(e:Entity)=>e.side!==s&&!e.host&&e.hp>0&&dist2(at,e)<r*r&&w.visible(e,s)&&spec[e.kind].power>0
 return w.units.some(live)||w.structures.some(live)
}
function builders(w:World,s:Side,workers:Entity[],p:Point,k:Building){
 const span=spec[k].size
 return workers.filter(e=>!e.orders.some(o=>o.act==='shelter')&&w.nav.canApproach(e,p,s,span,.91))
  .sort((a,b)=>dist2(p,a)-dist2(p,b)||a.id-b.id)
}
/** Choose settled land that is actually lit by this faction. Test the navmesh
 * only after cheaper exclusions. Avoid cutting off either bank with a hall. */
function findSite(w:World,s:Side,kind:Building,workers:Entity[],origin:Point,r:number,away?:Entity[]){
 const size=spec[kind].size
 let site:{p:Point,crew:Entity[]}|undefined
 let attempts=0
 spiral(origin,r,k=>{
  const p=align(cell(k),size)
  if(!w.visible(p,s)||w.canPlace(kind,p,s))return false
  if(away?.some(h=>dist2(h,p)<23**2))return false
  if(emergency(w,s,p,14))return false
  const crew=builders(w,s,workers,p,kind)
  if(!crew.length)return false
  if(attempts++>=6)return true
  if(w.nav.divides(p,size,s)||w.nav.divides(p,size,s===1?2:1))return false
  site={p,crew}
  return true
 })
 return site
}
function resume(w:World,s:Side,site:Entity,workers:Entity[],count:number){
 const work=workers.filter(e=>e.orders.some(o=>o.act==='build'&&o.target===site.id))
 if(work.length>=count)return
 const other=workers.filter(e=>!work.includes(e)&&!e.orders.some(o=>o.act==='build'&&w.item(o.target)))
 for(const e of builders(w,s,other,site,site.kind as Building).slice(0,count-work.length))setOrder(e,make('build',site,site.id))
}
function finance(w:World,s:Side,need:'wood'|'stone'){
 if(w.tick%100||!atMarket(w,s))return
 const stock=w.teams[s].stock,limits=w.exchange?.desks[s].limits
 if(limits?.[need])return
 if(stock.gold>=quote(w,need,true).total){exchange(w,s,need,true,1,true);return}
 const sellable=(['food','wood','stone'] as const).find(k=>!limits?.[k]&&k!==need&&stock[k]>(k==='food'?220:k==='wood'?370:240))
 if(sellable)exchange(w,s,sellable,false,1,true)
}
/** A destroyed last hall still loses a competitive match. Free worlds can be
 * rebuilt from surviving workers and their actual stores. No assets are gifted. */
export function rebuild(w:World,s:Side,own:Entity[],workers:Entity[]){
 if(!workers.length)return
 const hall=own.find(e=>e.kind==='hall')
 if(hall){resume(w,s,hall,workers,5);return}
 if(w.options.mode!=='free')return
 const c=w.capital(s),stock=w.teams[s].stock
 const depot=own.find(e=>e.kind==='depot'&&e.build>=1)
 const possible=w.afford(s,spec.hall.cost)
 const kind=possible?'hall':'depot'
 if(!possible){
  const site=own.find(e=>e.kind==='depot'&&e.build<1)
  if(!depot&&site){resume(w,s,site,workers,3);return}
  const missing=(['wood','stone'] as const).filter(k=>stock[k]<(spec.hall.cost[k]??0))
  if(missing.length)finance(w,s,missing[0])
  if(depot){
   let requested=0
   for(const e of workers){
    if(e.orders.some(o=>o.act==='shelter'||o.act==='build'&&w.item(o.target)))continue
    const current=e.orders.find(o=>o.act==='work')?.resource
    if(current&&missing.some(r=>r===current))continue
    if(!idle(e)&&requested>=Math.ceil(workers.length*.42))continue
    const need=missing[e.id%missing.length]
    if(!need)break
    const source=nearestWork(w,e,need,depot,80)
    if(source){setOrder(e,workOrder(source));requested++}
    else if(e.load&&idle(e))returnGoods(w,e)
   }
   return
  }
  if(!w.afford(s,spec.depot.cost))return
 }
 const safe=workers.filter(e=>!emergency(w,s,e,10))
 if(!safe.length)return
 const centers=[c,depot,...own.filter(e=>e.kind==='market'||e.kind==='keep'),safe[0],safe.at(-1)]
 for(const p of centers){
  if(!p||emergency(w,s,p,10))continue
  const site=findSite(w,s,kind,safe,p,12)
  if(!site)continue
  if(!place(w,s,kind,site.p,site.crew.slice(0,5))){
   w.tell(s,kind==='hall'?'百姓重建府衙':'先建仓廪，筹备重建府衙',site.p,'done')
   return
  }
 }
}

export const laborGoals:Record<Mandate,Record<Res,number>>={
 balanced:{food:.39,wood:.30,gold:.20,stone:.11},
 expand:{food:.35,wood:.32,gold:.18,stone:.15},
 granary:{food:.48,wood:.33,gold:.13,stone:.06},
 bastion:{food:.31,wood:.32,gold:.17,stone:.20}
}
export function townLimit(w:World,s:Side){
 const age=w.teams[s].age
 return mandate(w,s)==='expand'?(age<1?1:age<3?2:3):1
}
/** Score visible resource districts, not unknown mineral positions. A worker
 * may be sent to survey a likely clearing if the survey returns no candidates. */
export function foundTown(w:World,s:Side,workers:Entity[],halls:Entity[]){
 const t=w.teams[s]
 if(w.tick%(12*TICK)||!halls.length||halls.some(b=>b.build<1)||halls.length>=townLimit(w,s))return
 if(t.stock.wood<390||t.stock.stone<180||t.stock.food<260||workers.length<15+5*(halls.length-1))return
 if(halls.some(b=>emergency(w,s,b,20)))return
 const crew=workers.filter(e=>!e.orders.some(o=>o.act==='build'||o.act==='repair'||o.act==='shelter'))
 if(crew.length<6)return
 const choices=new Map<number,{p:Point,score:number}>()
 const center=halls[0],home=w.capital(s)
 const score=(p:Point,add:number)=>{
  const d=dist2(home,p)
  if(d>76**2||halls.some(e=>dist2(p,e)<19**2))return
  const k=index(Math.floor(p.x/10),Math.floor(p.z/10))
  const v=choices.get(k)
  if(v)v.score+=add
  else choices.set(k,{p,score:add})
 }
 for(const n of w.nodes.values())if(w.known(n,s)&&n.kind!=='relic'&&n.kind!=='fish'&&n.left>0){
  const r=resOf(n)
  score(n,r==='wood'?1:r==='gold'?6:r==='stone'?4:3)
 }
 for(const e of crew)score(e,7)
 for(const p of w.towns)if(p.side===s&&!p.civic.debated)score(p,56)
 const sites=[...choices.values()].filter(v=>!emergency(w,s,v.p,16))
 sites.sort((a,b)=>b.score-a.score+(dist2(center,a.p)-dist2(center,b.p))*.006)
 for(const {p} of sites.slice(0,9)){
  const site=findSite(w,s,'hall',crew,p,10,halls)
  if(!site)continue
  if(!place(w,s,'hall',site.p,site.crew.slice(0,4))){
   w.tell(s,'开拓新邑 · '+Math.min(4,site.crew.length)+' 名百姓兴建府衙',site.p,'done')
   return
  }
 }
 if(w.tick%(24*TICK)||crew.some(e=>e.orders.some(o=>o.act==='walk')))return
 const ring=Array.from({length:16},(_,i)=>{
  const x=(i%5)-2,z=(i<5?-2:i<10?2:i%2?-1:1)
  return {x:Math.round(center.x+x*16),z:Math.round(center.z+z*16)}
 })
 const visible=sites.map(a=>a.p)
 const candidates=[...visible,...w.towns.filter(t=>!t.side),...ring]
 for(const p of candidates){
  if(p.x<5||p.z<5||p.x>N-6||p.z>N-6||halls.some(b=>dist2(p,b)<24**2)||emergency(w,s,p,16))continue
  const selected=crew.filter(e=>!e.load).sort((a,b)=>dist2(p,a)-dist2(p,b))[0]
  if(!selected)return
  const k=w.nav.reachable(selected,p,s,7)
  if(k<0||w.visible(cell(k),s))continue
  if(issue(w,[selected],cell(k),undefined,'walk'))break
 }
}
