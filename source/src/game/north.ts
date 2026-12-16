import {columns,techs,type Hero,type Unit} from './catalog'
import {type NorthRegion as Region,isNorthRegion as isRegion,northlands as regions} from './geography'
import {cell,dist2,spiral} from './land'
import {secured,foundation} from './match'
import {empty,rank,talents,type Service} from './service'
import {TICK,type World,type Side,type Options} from './world'

/** One expedition travels inside its battle save. Winning takes an immutable
 * snapshot of the march. No campaign currency is ever credited to a global
 * profile, so restoring a save or revisiting a replay cannot give it twice. */
export const trials={
 chengdu:{title:'据蜀',tag:'成都',site:0,age:0,mode:'rule',terrain:'plain',first:'summer',seed:214,strategy:'mixed',
  story:'成都初定，府库已有积谷。雒县赤旗未降，郫县父老来问，今秋可还要交两次租？',
  objective:'攻下雒县的全部府衙，或守成九重台。',reward:'打通东、西两路，后续每战军资 +1。'},
 fu:{title:'通商',tag:'涪县',site:3,age:1,mode:'wealth',terrain:'groves',first:'autumn',seed:2214,strategy:'court',
  story:'绵竹县市易日盛，行商却把车马停在桥下。梓潼县也在招徕四方货主，先让车轮转起来的一方会赢得乡里。',
  objective:'商贸先入库 2,500，或攻下梓潼县。',reward:'商路每战再增军资 1，入汉中可牵制对方增援。'},
 jian:{title:'扼关',tag:'剑阁',site:4,age:1,mode:'lands',terrain:'quarry',first:'winter',seed:3015,strategy:'raids',
  story:'涪县以北，数条山道在林间交错。剑阁的来骑已抵江油戍。守得县中人心，山路就能连成一片。',
  objective:'安定至少三县 120 秒，或攻下剑阁。',reward:'每战可多带 4 名旧部，入汉中可牵制对方增援。'},
 han:{title:'越岭',tag:'南郑',site:0,age:1,mode:'seals',terrain:'plain',first:'spring',seed:4133,strategy:'mixed',
  story:'汉中的书吏带来一份旧册，四处印信流落民间。北面的山路上，阳平关的人马也在探询下落。',
  objective:'将三枚汉印入藏 120 秒，或攻下阳平关。',reward:'可进关中，下一战可额外携带一门技艺。'},
 wei:{title:'定都',tag:'长安',site:4,age:2,mode:'rule',terrain:'open',first:'autumn',seed:5231,strategy:'fortify',
  story:'武功城外，北风起于渭水。长安的烽火连到天际。最后一封家书从成都送来，仍夹着一把稻种。',
  objective:'攻下长安的全部府衙，或守成九重台。',reward:'克定关中，北征功成。'}
} as const
export const challenge={calm:'从容',normal:'进取',bold:'险途'} as const
export type Challenge=keyof typeof challenge
export const packages={
 farmers:{name:'迁户',cost:1,limit:2,about:'百姓 2 人，木材 60'},
 cart:{name:'辎重',cost:1,limit:3,about:'粮 150，木 100，石 60，金 60'},
 archers:{name:'弓队',cost:1,limit:2,about:'弓手 2 人，长戟卫 1 人'},
 horse:{name:'轻骑',cost:2,limit:2,about:'骑军 3 人，斥候 1 人'},
 heal:{name:'医官',cost:1,limit:2,about:'方士 1 人，粮食 60'}
} as const
export type Parcel=keyof typeof packages
export const goods=Object.keys(packages) as Parcel[]
export type Load=Record<Parcel,number>
export const freshLoad=():Load=>({farmers:0,cart:0,archers:0,horse:0,heal:0})
export const retainers=['rider','healer','archer','pike','guard','scout'] as const
type Veteran=typeof retainers[number]
// Only independent technologies can be inherited. A prerequisite chain can
// still be researched normally in the local city.
export const heritage=['till','saw','mine','carry','drill','craft','armor','canals','silk','hospice','sight','horse','medicine','masonry','census','beacon'] as const
type Learning=typeof heritage[number]
export type Leg={
 region:Region,tick:number,towns:number,lost:number,kills:number,wealth:number,merit:number
}
export type Route={
 difficulty:Challenge,legs:Leg[],retinue:Veteran[],services:Record<Hero,Service>,library:Learning[],losses:number
}
export type Expedition={route:Route,region:Region,load:Load,books:Learning[]}
export const openRoute=(difficulty:Challenge='normal'):Route=>({
 difficulty,legs:[],retinue:[],library:[],losses:0,
 services:{liubei:empty(),zhao:empty(),liang:empty(),zhang:empty()}
})
export const held=(r:Route,f:Region)=>r.legs.some(g=>g.region===f)
export const finished=(r:Route)=>held(r,'wei')
export function access(r:Route,f:Region){
 if(held(r,f))return '已经平定'
 if(finished(r))return '北征已经结束'
 if(f==='chengdu')return ''
 if(!held(r,'chengdu'))return '先据成都'
 if(f==='han'&&!held(r,'fu')&&!held(r,'jian'))return '先通涪县或剑阁'
 if(f==='wei'&&!held(r,'han'))return '先平汉中'
 return ''
}
export function nextFront(r:Route){
 const active=regions.filter(k=>!access(r,k))
 return active.includes('wei')?'wei':active.includes('han')?'han':active[0]??'wei'
}
export const rosterCap=(r:Route)=>4+(held(r,'jian')?4:0)
export const bookCap=(r:Route)=>held(r,'han')?2:1
export const knownBooks=(r:Route,f:Region)=>r.library.filter(k=>techs[k].age<=trials[f].age)
export const total=(r:Route)=>2+r.legs.length+(held(r,'fu')?1:0)+(r.legs.at(-1)?.merit??0)+(r.difficulty==='calm'?1:0)
export const used=(a:Load)=>goods.reduce((n,k)=>n+a[k]*packages[k].cost,0)
export function suggested(route:Route,region=nextFront(route)):Expedition{
 const load=freshLoad()
 const priorities:Parcel[]=region==='han'?['heal','cart','archers','farmers','horse','cart']:
 region==='jian'?['horse','archers','cart','heal','farmers']:['farmers','cart','archers','heal','horse','cart']
 for(const k of priorities.concat(goods))if(load[k]<packages[k].limit&&used(load)+packages[k].cost<=total(route))load[k]++
 return {route,region,load,books:knownBooks(route,region).slice(0,bookCap(route))}
}
export function provision(e:Expedition,parcel:Parcel,by:1|-1){
 const n=e.load[parcel]+by,p=packages[parcel]
 if(n<0||n>p.limit||used(e.load)+by*p.cost>total(e.route))return false
 e.load[parcel]=n
 return true
}
export function volume(e:Expedition,i:number){
 const k=knownBooks(e.route,e.region)[i]
 if(!k)return false
 if(e.books.includes(k))e.books=e.books.filter(v=>v!==k)
 else{
  if(e.books.length>=bookCap(e.route))e.books.shift()
  e.books.push(k)
 }
 return true
}
export function march(e:Expedition):Partial<Options>{
 if(!validExpedition(e))throw Error('这份北征计划不可用')
 const a=trials[e.region]
 return {region:e.region,seed:a.seed,difficulty:e.route.difficulty,opening:a.age,mode:a.mode,
  strategy:a.strategy,terrain:a.terrain,climate:'living',first:a.first,glory:a.mode==='rule',cap:240,reveal:false,north:structuredClone(e)}
}
export function returnFrom(w:World):Route{
 const march=w.options.north!
 const route=structuredClone(march.route)
 if(!w.result)return route
 if(w.result.side!==1){route.losses++;return route}
 const t=w.teams[1]
 const towns=secured(w,1)
 const wealth=Math.floor(Object.values(t.stock).reduce((a,b)=>a+b,0))
 route.legs.push({region:march.region,tick:w.result.tick,towns,kills:t.stats.kills,lost:t.stats.lost,wealth,
  merit:+(towns>=2)+ +(wealth>=2400)})
 const living=w.units.filter(e=>e.side===1&&e.hp>0)
 route.retinue=[]
 const room=rosterCap(route)
 const byType=retainers.map(k=>living.filter(e=>e.kind===k))
 // Take a cross-section of the surviving companies. A large group of one
 // profession won't crowd out every other unit in the next opening.
 for(let i=0;i<room;i++)for(let j=0;j<byType.length;j++){
  if(route.retinue.length<room&&byType[j][i])route.retinue.push(retainers[j])
 }
 for(const k of columns){
  const s=t.roster?.[k]
  if(s)route.services[k]={earned:s.earned,talents:s.talents.slice()}
 }
 route.library=heritage.filter(k=>t.tech.includes(k)||route.library.includes(k))
 return route
}
export function validExpedition(a:Expedition){
 const count=(n:number,max=1e9)=>Number.isSafeInteger(n)&&n>=0&&n<=max
 try{
  if(!a||!a.route||!isRegion(a.region))return false
  const r=a.route,prior=openRoute()
  if(typeof r.difficulty!=='string'||!Object.hasOwn(challenge,r.difficulty)||!count(r.losses))return false
  if(!Array.isArray(r.legs)||r.legs.length>4)return false
  for(const leg of r.legs){
   if(!isRegion(leg.region)||access(prior,leg.region))return false
   if(!count(leg.tick)||!count(leg.lost)||!count(leg.kills)||!count(leg.towns,4)||!count(leg.wealth,1e12))return false
   if(leg.merit!==+(leg.towns>=2)+ +(leg.wealth>=2400))return false
   prior.legs.push(leg)
  }
  if(access(r,a.region))return false
  if(!Array.isArray(r.retinue)||r.retinue.length>rosterCap(r)||!r.retinue.every(k=>retainers.includes(k)))return false
  if(!r.legs.length&&(r.retinue.length||r.library.length))return false
  for(const k of columns){
   const v=r.services[k]
   if(!v||!Number.isFinite(v.earned)||v.earned<0||v.earned>300||(!r.legs.length&&v.earned>0))return false
   if(v.wounded!==undefined||v.resume!==undefined||!Array.isArray(v.talents)||v.talents.length>rank(v)||v.talents.length!==new Set(v.talents).size)return false
   if(!v.talents.every(t=>typeof t==='string'&&Object.hasOwn(talents,t)))return false
  }
  if(!Array.isArray(r.library)||r.library.length>heritage.length||new Set(r.library).size!==r.library.length||!r.library.every(k=>heritage.includes(k)))return false
  if(!Array.isArray(a.books)||a.books.length>bookCap(r)||new Set(a.books).size!==a.books.length||!a.books.every(k=>knownBooks(r,a.region).includes(k)))return false
  return goods.every(k=>count(a.load[k],packages[k].limit))&&used(a.load)<=total(r)
 }catch{return false}
}

/** At the hall, quartermasters and returning companies use separate reachable
 * cells in the same ground component. Never place reinforcements in a village,
 * on a bridge, or on the far side of a newly closed gate. */
function muster(w:World,s:Side,group:readonly Unit[],rally=false){
 const p=w.structures.find(b=>b.side===s&&b.kind==='hall'&&b.build>=1)
 if(!p)return 0
 const anchor=w.nav.nearest(p,s)
 if(anchor<0)return 0
 const net=w.nav.network(s),a=net[anchor]
 if(!a)return 0
 const slots=new Set<number>()
 const enemy=w.capital(s===1?2:1)
 let joined=0
 for(const k of group){
  const i=spiral(p,17,i=>net[i]===a&&!w.nav.occupied[i]&&!w.geo.bridge[i]&&!w.villages[i]&&!slots.has(i)&&w.units.every(u=>u.host||dist2(u,cell(i))>.53))
  if(i===-1)break
  slots.add(i)
  const e=w.spawn(s,k,cell(i))
  if(rally)e.orders=[{act:'march',to:{x:enemy.x,z:enemy.z}}]
  joined++
 }
 return joined
}
export const reinforcements=(e:Expedition)=>{
 const r=e.route,steady=r.difficulty==='normal',hard=r.difficulty==='bold'
 const allies=+(held(r,'fu')&&held(r,'jian'))
 const forces={chengdu:0,fu:3,jian:5,han:12-allies*6,wei:19-allies*5}
 const seconds={chengdu:0,fu:225,jian:183,han:185,wei:230}
 const n=forces[e.region]
 return {turn:seconds[e.region],number:n+(n?(hard?6:steady?0:-3):0)}
}
export function dispatchColumn(w:World){
 const e=w.options.north
 if(!e)return
 const t=w.teams[1],other=w.teams[2],r=e.route,l=e.load
 for(const k of columns)t.roster={...t.roster,[k]:structuredClone(r.services[k])}
 t.tech.push(...e.books)
 const own:Unit[]=[...r.retinue]
 for(let i=0;i<l.farmers;i++)own.push('worker','worker')
 for(let i=0;i<l.archers;i++)own.push('archer','archer','pike')
 for(let i=0;i<l.horse;i++)own.push('rider','rider','rider','scout')
 for(let i=0;i<l.heal;i++)own.push('healer')
 t.stock.food+=150*l.cart+60*l.heal
 t.stock.wood+=60*l.farmers+100*l.cart
 t.stock.stone+=60*l.cart
 t.stock.gold+=60*l.cart
 // Match the campaign's later openings with prepared opposition.
 const rank=trials[e.region].age
 if(rank>=1){
  other.tech.push('saw','till')
  other.stock.food+=180*rank;other.stock.wood+=125*rank;other.stock.gold+=80*rank
 }
 if(e.region==='wei'){
  other.tech.push('masonry','drill','armor','carry')
  foundation(w,2,w.geo.RIVAL,'tower')
  foundation(w,2,w.geo.RIVAL,'camp')
 }
 for(const a of w.people)a.hp=w.max(a.side,a.kind)
 const rivals:Unit[]=rank===0?[]:rank===1?['pike','guard','archer','archer','rider','worker']:
  ['rider','rider','rider','pike','pike','guard','guard','archer','archer','archer','archer','healer','worker','worker','worker']
 if(rank&&r.difficulty==='bold')rivals.push('rider','rider','worker','worker')
 for(const s of [1,2] as const){
  const army=s===1?own:rivals
  for(let i=0;i<Math.floor(army.length/8);i++)foundation(w,s,w.capital(s),'house')
  if(muster(w,s,army)!==army.length)throw Error('北征整队地点不足')
 }
 w.recount();w.reindex();w.reveal()
}
export const tribute=(e:Expedition)=>{
 const r=e.route
 return {food:r.legs.length*45,wood:held(r,'jian')?110:0,gold:(held(r,'fu')?100:0)+(held(r,'han')?110:0)}
}
export function northEvents(w:World){
 const e=w.options.north
 if(!e||w.result)return
 const {turn,number}=reinforcements(e),t=w.tick/TICK
 if(number>0&&t===turn-45)w.note('斥候来报 · '+w.geo.RIVAL.name+' 将在 45 秒后迎来援军',w.geo.RIVAL,'danger')
 if(number>0&&t===turn){
  w.recount()
  const types:Unit[]=e.region==='wei'?['guard','rider','archer','engine','pike']:['guard','rider','pike','archer']
  const n=muster(w,2,Array.from({length:Math.max(0,Math.min(number,w.options.cap-w.counts[2]))},(_,i)=>types[i%types.length]),true)
  if(n){w.recount();w.note(w.geo.RIVAL.name+' 援军已至 · '+n+' 人',w.geo.RIVAL,'danger')}
 }
 if(e.route.legs.length&&t%120===0&&w.structures.some(b=>b.side===1&&b.kind==='hall'&&b.build>=1)){
  const income=tribute(e)
  w.gain(1,'food',income.food);w.gain(1,'wood',income.wood);w.gain(1,'gold',income.gold)
  w.note('后方转运 · 粮 '+income.food+(income.wood?'　木 '+income.wood:'')+(income.gold?'　金 '+income.gold:''),w.geo.HOME,'done')
 }
}
