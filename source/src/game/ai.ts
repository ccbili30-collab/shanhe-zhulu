import {staff} from './captains'
import {foundTown,laborGoals,mandate,rebuild} from './settlement'
import {objectiveFor,search} from './intel'
import {passage} from './ferries'
import {flagRadius} from './river'
import {governWater,prepareShipyard} from './fleet'
import {connect,decree} from './counties'
import {barracks,compact} from './bands'
import {requirements,isBoat,ageCosts,describe,resources,spec,type Building,type Cost,type Unit,type Res,type Tech,type Job} from './catalog'
import {nearestWork,workOrder,dropOff} from './economy'
import {align,dist2,dist,pos,type Point} from './land'
import {blocked,closest,full,issue,make,place,queue,replace,setOrder} from './orders'
import {World,TICK,idle,soldier,resOf,type Side,type Entity} from './world'
import {ability} from './heroes'

function danger(w:World,at:Point,r:number,s:Side){
 return w.enemies(at,r,s)&&w.units.some(e=>e.side!==s&&!e.host&&e.hp>0&&dist2(e,at)<=r*r&&w.visible(e,s))
}
function plot(w:World,s:Side,base:Point,k:Building,worker:Entity,radius=15){
 const size=spec[k].size
 // Leave alleys between foundations. Workers must be able to reach a plot
 // before the governor reserves construction materials.
 const options:Point[]=[]
 for(let i=0;i<155;i++){
  const q=align({x:base.x+w.rand()*2*radius-radius,z:base.z+w.rand()*2*radius-radius},size)
  if(Math.abs(q.x-base.x)<size*.5+.9||Math.abs(q.z-base.z)<size*.5+.9)continue
  if(!w.visible(q,s)||w.canPlace(k,q,s)||!w.nav.canApproach(worker,q,s,size,.91))continue
  if(w.structures.some(b=>Math.max(Math.abs(q.x-b.x),Math.abs(q.z-b.z))<(spec[b.kind].size+size)*.5+1))continue
  options.push(q)
 }
 options.sort((a,b)=>dist2(a,base)-dist2(b,base))
 return options.find(p=>k==='field'||!w.nav.divides(p,size,s))
}
function economicWorker(e:Entity){return e.kind==='worker'&&!e.alarm&&!e.host&&e.hp>0}
function available(e:Entity){return !e.orders.some(o=>o.act==='build'||o.act==='repair'||o.act==='shelter')}
function tasks(w:World,s:Side,workers:Entity[],base:Entity,planning:boolean){
 const t=w.teams[s]
 const rolePreference=laborGoals[mandate(w,s)]
 const count={food:0,wood:0,gold:0,stone:0},mine=new Map<Entity,Res>()
 for(const e of workers){
  const source=w.item(e.orders.find(o=>o.act==='work')?.target)
  if(source){const r=resOf(source);count[r]++;mine.set(e,r)}
 }
 const weight=(r:Res)=>count[r]/rolePreference[r]+Math.min(1700,t.stock[r])*.012
 const assign=(e:Entity,rs:Res[])=>{
  for(const r of rs){
   const n=nearestWork(w,e,r,mandate(w,s)==='expand'?e:base,56)
   if(!n)continue
   setOrder(e,workOrder(n));count[r]++
   return true
  }
  return false
 }
 // Only reassign an active worker when a serious shortfall persists.
 if(!(w.tick%200)&&workers.length>=9){
  const order=[...resources].sort((a,b)=>weight(a)-weight(b))
  const need=order.find(r=>count[r]===0||t.stock[r]<80||planning&&r==='gold'&&t.stock.gold<280)
  const spare=order.at(-1)!
  if(need&&spare!==need&&count[spare]>1&&weight(need)+6<weight(spare)){
   const worker=workers.find(a=>a.load<4&&mine.get(a)===spare&&available(a))
   if(worker&&assign(worker,[need]))count[spare]--
  }
 }
 for(const e of workers)if(idle(e)&&dropOff(w,e))assign(e,[...resources].sort((a,b)=>weight(a)-weight(b)))
}
function recoverTown(w:World,s:Side,own:Entity[],workers:Entity[]){
 for(const e of own){
  const repairing=e.build>=1,protect=mandate(w,s)==='bastion'&&['tower','hall','gate','keep'].includes(e.kind)
  if(repairing&&(e.hp>w.max(s,e.kind)*(protect?.9:.73)||w.teams[s].stock.wood<100||e.kind==='wall'||danger(w,e,6,s)))continue
  const assigned=workers.filter(u=>u.orders.some(o=>o.target===e.id&&(o.act==='build'||o.act==='repair'))).length
  if(assigned>=(protect?3:e.kind==='hall'?4:1))continue
  const worker=closest(e,workers,u=>available(u)&&w.nav.canApproach(u,e,s,spec[e.kind].size,.91),30)
  if(worker){setOrder(worker,make(repairing?'repair':'build',e,e.id));if(repairing)break}
 }
}
function economy(w:World,s:Side,own:Entity[],base:Entity,workers:Entity[],force:Entity[]){
 const t=w.teams[s],age=t.age
 const program=mandate(w,s),store=program==='granary',guard=program==='bastion'
 const of=(k:Building)=>own.filter(e=>e.kind===k)
 const free=w.limits[s]-w.counts[s]-w.reserved[s]
 const human=(s===1||w.options.table==='duel')&&!w.options.pilot
 const style=s===2?w.options.strategy:'mixed'
 const easy=!human&&w.options.difficulty==='calm'
 const min=([8,15,26,36][age])
 const at=(easy?[55,415,810]:[0,175,410])[age]??Infinity
 const saving=age<3&&w.tick>=at*TICK&&workers.length>=min&&!own.some(b=>b.queue.some(q=>q.job==='advance'))
 const goal=saving?ageCosts[age]:{}
 const spare=(c:Cost)=>resources.every(r=>!c[r]||t.stock[r]>=(goal[r]??0)+(c[r]??0))
 // Reaching an age takes precedence over optional upgrades and expensive troops.
 if(saving&&!blocked(w,base,'advance'))queue(w,base,'advance')
 const halls=of('hall').filter(b=>b.build>=1)
 const extra=(store?10:0)+Math.min(2,halls.length-1)*9
 const target=Math.min(easy?22:40+extra,Math.ceil(w.options.cap*(store?.52:.41)),(age===0?15:age===1?23:age===2?34:40)+extra)
 let total=workers.length+halls.reduce((n,b)=>n+b.queue.filter(q=>q.job==='worker').length,0)
 for(const site of halls)if(!site.queue.length&&total<target&&(total<min||spare(spec.worker.cost))&&!queue(w,site,'worker'))total++
 if(store)for(const e of of('field'))if(!e.left&&e.build>=1&&t.stock.wood>110&&t.replant)replace(w,e)
 const need=(k:Building)=>!of(k).length&&spec[k].age<=age
 const fields=of('field').filter(f=>f.left>0||f.build<1).length
 const wants=Math.min(store?19:10+Math.min(2,halls.length-1)*3,Math.floor(workers.length/(store?2.8:4)))
 const house=free<6&&!of('house').some(e=>e.build<1)&&w.limits[s]<w.options.cap
 const build:Building|undefined=house?'house':
  need('camp')?'camp':need('depot')?'depot':
  (w.options.mode==='wealth'||style==='court'||w.options.mode!=='rule'&&w.banner(s)==='chengdu')&&need('market')?'market':
  w.options.mode==='seals'&&need('school')?'school':
  (style==='raids'||w.options.mode!=='rule'&&w.banner(s)==='wei')&&need('stable')?'stable':
  w.banner(s)==='han'&&age>=1&&!need('range')&&of('tower').length===0?'tower':
  store&&fields<wants?'field':
  guard&&age>0&&of('tower').length<5&&w.afford(s,spec.tower.cost)?'tower':
  need('range')?'range':
  w.options.mode==='rule'&&(w.options.retinue||w.options.rivalBand)&&need('market')?'market':
  need('stable')?'stable':need('smith')?'smith':
  fields<wants?'field':need('school')?'school':
  need('market')?'market':need('keep')?'keep':
  !human&&w.options.glory!==false&&w.options.mode!=='free'&&age===3&&need('wonder')?'wonder':!human&&force.length>28&&of('camp').length<2?'camp':undefined
 const pending=own.filter(e=>e.build<1)
 const crew=workers.filter(available)
 if(!house&&!saving&&pending.length<2)foundTown(w,s,workers,of('hall'))
 if(crew.length&&pending.length<2){
  const construct=(k:Building,where:Point,r:number)=>{
   const eligible=crew.filter(available)
   if(!eligible.length)return false
   const p=plot(w,s,where,k,eligible[0],r)
   if(!p)return false
   const list=eligible.filter(u=>w.nav.canApproach(u,p,s,spec[k].size,.91)).sort((a,b)=>dist2(a,p)-dist2(b,p)).slice(0,k==='wonder'?6:k==='keep'?4:2)
   return !!list.length&&!place(w,s,k,p,list)
  }
  if(build&&w.afford(s,spec[build].cost)&&(house||build==='field'||spare(spec[build].cost))){
   const home=halls.length===1?base:halls[of(build).length%halls.length]
   if(!construct(build,home,16)&&home!==base)construct(build,base,16)
  }
  else if(crew.length>15&&of('depot').length<4&&t.stock.wood>255&&w.tick%100===0){
   const stores=[...halls,...of('depot')]
   const remote=crew.filter(a=>a.orders.some(o=>o.act==='work')&&stores.every(b=>dist2(a,b)>130))
   const p=remote.find(e=>remote.filter(a=>dist2(e,a)<64).length>=3)
   if(p)construct('depot',p,6)
  }
 }
 recoverTown(w,s,own,workers)
 tasks(w,s,workers,base,saving)
 const train=(e:Entity,j:Job,force=false)=>{
  const cost=describe(j,age).cost
  if(!e.queue.length&&e.build===1&&(force||spare(cost))&&!blocked(w,e,j))return !queue(w,e,j)
  return false
 }
 const research:Tech[]=['saw','till','carry','mine','drill','craft','armor','sight','horse','masonry','medicine','levy']
 if(w.options.mode==='wealth'||style==='court')research.unshift('silk')
 if(style==='fortify')research.unshift('masonry','beacon')
 if(style==='raids')research.unshift('horse')
 if(t.age===3)research.push('canals','census','veterans','cavaliers','archers','phalanx','beacon','hospice','script','siege','silk','court','levyTraining')
 const book=compact(w.options,s)?.book
 if(book&&t.age>=2&&!t.tech.includes(book))research.unshift(...(requirements[book]??[]),book)
 if((!easy||w.tick>4350)&&workers.length>=13&&w.tick%60===0&&t.stock.food>140){
  for(const j of research){
   if(t.tech.includes(j))continue
   if(own.some(b=>train(b,j)))break
  }
 }
 return train
}
function objectives(w:World,s:Side,own:Entity[],base:Entity,force:Entity[],train:(e:Entity,j:Job,force?:boolean)=>boolean){
 const mode=w.options.mode,t=w.teams[s],commerce=mode==='wealth'||w.banner(s)==='chengdu'||s===2&&w.options.strategy==='court'
 const local=!!(w.options.retinue||w.options.rivalBand||w.options.concord)&&mode==='rule'||w.armistice
 if(!commerce&&!local&&!['lands','race','seals'].includes(mode))return
 // Flag locations are known to both players. Scout before picking up seals.
 const flags=w.towns.map((a,i)=>({a,i,d:dist2(base,a)})).sort((a,b)=>a.d-b.d)
 if(!w.armistice&&w.tick%250===0&&force.length>=6){
  const focus=flags.find(q=>q.a.side!==s&&!force.some(u=>dist2(u,q.a)<17||u.orders.some(o=>dist2(o.to,q.a)<15)))
  if(focus){
   const pool=force.filter(a=>idle(a)&&spec[a.kind].power&&a.kind!=='engine'&&dist2(base,a)<576).sort((a,b)=>w.speed(b)-w.speed(a))
   if(pool.length>=3)issue(w,pool.slice(0,mode==='lands'?3:2),focus.a,undefined,'march')
  }
 }
 if(w.tick%200===0&&t.stock.food>=230&&t.stock.wood>90){
  const flag=flags.find(q=>q.a.side!==s&&(!w.armistice||!q.a.side)&&q.a.civic.diplomatic[s]<=w.tick&&!q.a.civic.debated)
  if(flag)decree(w,s,flag.i,'envoy')
  else if((local||commerce)&&t.stock.stone>200){
   const home=flags.find(q=>q.a.side===s&&q.a.civic.improvements<2)
   if(home)decree(w,s,home.i,'improve')
  }
 }
 if(commerce||local){
  const market=own.find(b=>b.kind==='market'&&b.build===1)
  if(market){
   const carts=w.units.filter(a=>a.side===s&&a.kind==='trader'&&!a.host)
   if(carts.length<(mode==='wealth'?5:2))train(market,'trader')
   const abroad=w.armistice?flags.filter(q=>q.a.side&&q.a.side!==s):[]
   const candidates=flags.filter(q=>q.a.side===s||q.a.side===0)
   for(const [i,cart] of carts.entries()){
    const order=cart.orders[0]
    if(!i&&abroad.length&&(!order||order.act==='exchange'&&w.towns[order.other!]?.side!==abroad[0].a.side))connect(w,s,abroad[0].i,[cart])
    else if(idle(cart)&&candidates.length)connect(w,s,candidates[cart.id%candidates.length].i,[cart])
   }
  }
 }
 if(mode==='seals'&&t.relics<3&&own.some(b=>b.kind==='school'&&b.build>=1)){
  const preparing=force.filter(e=>e.kind==='healer'||e.kind==='liang'||e.kind==='shao')
  const busy=new Set(preparing.flatMap(a=>a.orders.map(o=>o.target)))
  const visible=[...w.nodes.values()].filter(n=>n.kind==='relic'&&w.visible(n,s))
  for(const a of preparing)if(idle(a)){
   const seal=closest(a,visible,n=>!busy.has(n.id)&&w.nav.canApproach(a,n,s,0,1))
   if(a.relic||seal){setOrder(a,make('relic',seal??base,seal?.id));if(seal)busy.add(seal.id)}
  }
 }
}
function campaign(w:World,s:Side,own:Entity[],base:Entity,force:Entity[],train:(e:Entity,j:Job,force?:boolean)=>boolean){
 const t=w.teams[s],d=w.options.difficulty,wave=t.wave
 const style=s===2?w.options.strategy:'mixed',raiding=style==='raids',defending=style==='fortify'
 const threshold=raiding?8:defending?19:d==='bold'?10:d==='calm'?11:13
 if(w.options.rivals)staff(w,s,own,force,train)
 objectives(w,s,own,base,force,train)
 const militaryCap=d==='calm'?Math.min(48,16+wave*5):Math.min(160,threshold+wave*6+11)
 const urgent=force.length<7&&danger(w,base,20,s)
 const n=(k:Unit)=>force.filter(e=>e.kind===k).length
 const local=compact(w.options,s)?.unit
 const wantLocal=local&&local!=='clipper'&&n(local)<Math.min(10,Math.ceil(force.length/4)+1)
 if(local==='sapper'&&!urgent){
  const help=force.find(a=>a.kind==='sapper'&&idle(a)&&dist2(a,base)<256)
  const ruined=help&&closest(help,own,b=>b.build>=1&&b.hp<w.max(s,b.kind)*.83&&w.nav.canApproach(help,b,s,spec[b.kind].size,.91),13)
  if(help&&ruined&&t.stock.wood>100)setOrder(help,make('repair',ruined,ruined.id))
 }
 if(!full(w,s)&&force.length<militaryCap){
  for(const b of own)if(!b.queue.length&&b.build===1){
   if(wantLocal&&b.kind===barracks(local)&&train(b,local,urgent))continue
   const job:Unit|undefined=b.kind==='camp'?(w.rand()<.29?'pike':'guard'):b.kind==='range'?'archer':
    b.kind==='stable'?(n('scout')<1&&w.tick<2000?'scout':'rider'):b.kind==='smith'&&n('engine')<Math.min(6,2+wave)?'engine':b.kind==='school'&&n('healer')<3?'healer':undefined
   if(job)train(b,job,urgent)
  }
 }
 if(!w.armistice&&w.tick%600===0&&d!=='calm'&&t.stock.food>450&&t.stock.wood>275){
  const i=w.towns.findIndex((a,i)=>a.side!==s&&!a.civic.debated&&a.civic.diplomatic[s]<=w.tick&&!w.traffic.some(q=>q.town===i&&q.side===s))
  if(i>=0)decree(w,s,i,'envoy')
  else if(t.stock.stone>480&&t.age>=2){
   const home=w.towns.findIndex(a=>a.side===s&&a.civic.improvements<2)
   if(home>=0)decree(w,s,home,'improve')
  }
 }
 if(s===1)for(const hero of force){
  if(hero.kind==='liang'&&w.tick>180)ability(w,hero)
  if(hero.kind==='liubei'&&hero.hp<w.max(s,hero.kind)*.8)ability(w,hero)
  if(hero.kind==='zhang'&&danger(w,hero,6,s))ability(w,hero)
 }
 if(w.armistice)return
 const invasion=closest(base,w.units,e=>e.side!==s&&e.hp>0&&!e.host&&w.visible(e,s),18)
 if(invasion){
  const responders=force.filter(e=>idle(e)&&dist(e,base)<24)
  if(responders.length)issue(w,responders,invasion,undefined,'march')
 }else if(!(w.tick%300)&&w.tick>=900&&force.length>=12){
  // A vanguard competes for nearby county seats. City guards do not march to
  // distant points while the main force is needed at home.
  const town=closest(base,w.towns,t=>t.side!==s&&!force.some(e=>e.orders.some(o=>dist2(t,o.to)<36)),92)
  if(town){
   const group=force.filter(e=>idle(e)&&dist2(e,base)<450&&['scout','rider','guard'].includes(e.kind))
   group.sort((a,b)=>w.speed(b)-w.speed(a))
   if(group.length>=4)issue(w,group.slice(0,d==='bold'?3:2),town,undefined,'march')
  }
 }
 if(w.tick>=t.nextWave&&!invasion){
  const available=force.filter(e=>idle(e))
  const group=available.slice(defending?Math.min(12,Math.ceil(available.length*.44)):Math.min(4,Math.ceil(available.length/6)))
  const enemy=objectiveFor(w,s,base)
  if(!enemy){search(w,s,available);t.nextWave=w.tick+15*TICK;return}
  if(group.length>=Math.min(threshold-3+wave*2,22,w.options.cap*.23)&&enemy){
   const zhao=group.find(e=>e.kind==='zhao'||e.kind==='huan')
   if(zhao)ability(w,zhao)
   const frontier=raiding&&closest(base,w.units,e=>e.kind==='worker'&&e.side!==s&&!e.host&&w.visible(e,s))
   if(style==='fleet'||w.beacons||w.geo.id==='xia'){
    const transport=w.units.find(e=>e.side===s&&e.kind==='ferry'&&idle(e)&&!e.inside.length&&
     !w.beacons?.some(p=>dist2(e,p)<=flagRadius**2&&!w.units.some(a=>a!==e&&a.side===s&&a.hp>0&&isBoat(a.kind)&&dist2(a,p)<=flagRadius**2)))
    if(transport&&group.length>=8){
     const party=group.slice(0,Math.min(9,Math.ceil(group.length*.42)))
     if(passage(w,party,enemy.at,false,transport)){
      const land=transport.orders[1]
      if(land?.act==='unload'){land.repeat=true;land.slot=pos(enemy.at)}
     }
    }
   }
   const foot=group.filter(e=>!e.orders.some(o=>o.act==='shelter'))
   issue(w,foot,frontier||enemy.at,undefined,'march',false,raiding?'wedge':'line')
   if(enemy.target)for(const e of foot)if(spec[e.kind].power)setOrder(e,make('fight',enemy.at,enemy.target.id),true)
   t.wave++;t.nextWave=w.tick+Math.round(TICK*({learn:1e9,calm:245,normal:145,bold:105}[d])*(raiding?.57:defending?1.44:1))
   w.note(w.capital(s).name+(s===1?'军出发':'方向有军队出动'),w.capital(s),s===1?'info':'danger')
  }
 }
}
export function govern(w:World,s:Side){
 const own=w.structures.filter(e=>e.side===s&&e.hp>0)
 const base=own.find(e=>e.kind==='hall'&&e.build===1)
 const workers=w.units.filter(e=>e.side===s&&economicWorker(e))
 if(!base){rebuild(w,s,own,workers);return}
 const force=w.units.filter(e=>e.side===s&&soldier(e)&&!isBoat(e.kind)&&!e.host&&e.hp>0&&!w.controlled(e.id))
 const general=!!(s!==1||w.options.pilot)&&w.options.difficulty!=='learn'
 if(general&&w.banner(s)==='xia'&&!own.some(e=>e.kind==='dock'))prepareShipyard(w,s,base,workers)
 const train=economy(w,s,own,base,workers,force)
 governWater(w,s,own,base,workers,train,general)
 if(general)campaign(w,s,own,base,force,train)
}
