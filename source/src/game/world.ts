import type {Embassy} from './envoys'
import {adjoiningWater,type CrossingFlag} from './river'
import type {Bonus,Rhythm} from './maneuver'
import type {Playbook} from './playbook'
import type {Pasture} from './grazing'
import type {Renewal} from './renewal'
import type {Mandate} from './settlement'
import type {Manual} from './ride'
import type {Expedition} from './north'
import {forceFor,fortified,specialtySpeed,bowFoot} from './bands'
import {boardFor,isRegion,type Board,type Region} from './geography'
import {TICK} from './time'
import type {Exchange} from './market'
import type {Calendar} from './seasons'
import type {MatchOptions,Mode} from './match'
import {trained,type Roster} from './service'
import type {Story,Chapter} from './campaign'
import {civic,settle,type Civic,type Caravan} from './counties'
import {shapes,WATER,STRUCTURE,blank,elite,goods,isBoat,isStructure,mobile,mounted,resources,spec} from './catalog'
import type {Building,Cost,Job,Kind,NodeKind,Res,Stock,Tech,Unit} from './catalog'
import {N,align,area,cells,dist2,index,inside,pos} from './land'
import type {Point} from './land'
import {Paths} from './path'
import type {Layer} from './path'

export type Side=1|2
export type Stance='free'|'hold'|'guard'|'peace'
export type Formation='line'|'box'|'wedge'|'spread'
export type Action='tend'|'board'|'walk'|'march'|'fight'|'follow'|'patrol'|'work'|'drop'|'build'|'repair'|'shelter'|'heal'|'trade'|'relic'|'unload'|'scout'|'convert'|'exchange'
export type Order={act:Action,boarders?:number[],to:Point,target?:number,origin?:Point,other?:number,pace?:number,escort?:Point,slot?:Point,repeat?:boolean,grouped?:boolean,facing?:number,resource?:Res}
export type Site=Point&{id:number,kind:NodeKind,left:number,observed?:number,sprout?:number}
export type Sighting=Point&{id:number,kind:Building,side:2,build:number,turn:number,left:number,age:number}
export type Entity=Point&{
 id:number,side:Side,kind:Kind,hp:number,build:number,angle:number,previous:Point,orders:Order[],
 supported?:boolean,supervised?:number,rampart?:number,rhythm?:Rhythm,locked?:boolean,inspired?:number,foot?:boolean,vigor?:number,rest?:number,change?:number,
 aim:number,cool:number,stance:Stance,active?:number,cooldown?:number,morale?:number,shaken?:number,haste?:number,step:number,walking:boolean,working:boolean,hit:number,
 host:number,inside:number[],bag:Res,load:number,relic:boolean,
 queue:{job:Job,done:number}[],loop?:Unit,rally?:Point&{id?:number,res?:Res},alarm?:{hall:number,orders:Order[]},left:number,turn:number,stuck:number,until:number,origin?:Point,anchor?:Point
}
export type Town=Point&{name:string,side:0|Side,control:number,civic:Civic}
export type Notice=Point&{text:string,tick:number,type:'danger'|'done'|'info'}
// Only authoritative games retain these references. A visible trajectory or
// casualty is projected separately, without ids or a hidden target.
export type ExchangeEvent={
 actor:number,kind:Kind,side:Side,target:number,due:number,heal:boolean,
 flight?:{from:Point,launched:number,amount:number,source:number}
}
export type Fallen={kind:Unit,angle:number,horse:boolean,elite:boolean,variant:number}
export type Fx=Point&{fallen?:Fallen,duration?:number,parry?:boolean,bonus?:Bonus,arrow?:true|'bolt',source?:number,destination?:number,extent?:number,type:'flight'|'blow'|'cast'|'dust'|'collapse'|'heal'|'rise'|'yield'|'ping'|'pulse',to:Point,start:number,side:Side,value?:string}
export type Faction={
 stock:Stock,commerce?:number,since?:number,roster?:Roster,harvestUntil?:number,age:number,tech:Tech[],mandate?:Mandate,auto:boolean,replant:boolean,stats:{earned:Stock,kills:number,lost:number,built:number,born:number},wave:number,nextWave:number,relics:number
}
export type Options=MatchOptions&Calendar&{sparring?:boolean,timedCombat?:boolean,swapStarts?:boolean,concord?:boolean,grazing?:boolean,retinue?:Region,rivalBand?:Region,table?:'duel'|'coop',rivals?:boolean,renewal?:boolean,north?:Expedition,region?:Region,seed:number,difficulty:'learn'|'calm'|'normal'|'bold',mode:Mode,cap:number,reveal:boolean,pilot?:boolean,chapter?:Chapter,path?:0|1}
export const normal:Options={timedCombat:true,seed:214,climate:'cycle',first:'summer',difficulty:'normal',mode:'rule',cap:240,reveal:false}
export {TICK} from './time'
export const faction=(opts:Options):Faction=>({
 stock:{food:520,wood:560,stone:290,gold:320},age:0,tech:[],auto:false,replant:true,
 stats:{earned:blank(),kills:0,lost:0,built:0,born:0},wave:0,nextWave:({learn:1e9,calm:385,normal:225,bold:128})[opts.difficulty]*TICK,relics:0
})
export const opposed=(s:Side):Side=>s===1?2:1
export const layer=(e:Entity):Layer=>isBoat(e.kind)?3:e.side
export const riding=(e:Entity)=>mounted(e.kind)&&!e.foot
export const civilian=(k:Kind)=>k==='worker'||k==='trader'||k==='fisher'||k==='ferry'
export const soldier=(e:Entity)=>mobile(e.kind)&&!civilian(e.kind)
export const idle=(e:Entity)=>e.hp>0&&!e.host&&!e.orders.length&&!e.aim
export const pTime=(s:number)=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')
export const siteSize=(s:Site|Entity)=>s.id<0?.85:spec[(s as Entity).kind].size
export const resOf=(s:Site|Entity):Res=>s.kind==='field'?'food':goods[s.kind as NodeKind]
export type Result={side:Side,reason:string,tick:number}
export const seedCount:Record<NodeKind,number>={tree:115,ore:600,rock:410,fruit:180,deer:190,fish:350,relic:1}
export const version='public.214.1'
/** Snapshot contains only simulation state. Spatial indexes, the renderer and UI
 * are deliberately disposable. */
export type Snapshot={
 version:string,exchanges?:ExchangeEvent[],embassy?:Embassy,pasture?:Pasture,playbook?:Playbook,renewal?:Renewal,beacons?:CrossingFlag[],exchange?:Exchange,options:Options,tick:number,rng:number,next:number,lastNode:number,teams:Record<Side,Faction>,towns:Town[],traffic?:Caravan[],story?:Story,people:Entity[],nodes:Site[],seen:number[],seenRival?:number[],sight?:number[],sightRival?:number[],records?:Sighting[],recordsRival?:Sighting[],remnants?:Site[],result?:Result,notices:Notice[],history:number[][]
}
// New and restored units use the same layout in the hot loops. Allocate
// frequently changed slots once. Old recordings hash insertion order, so
// leave their optional slots absent until their original first assignment.
function createEntity(id:number,side:Side,kind:Kind,pt:Point,hp:number,build:number,left:number,timed:boolean){
 const e:Entity={id,kind,side,x:pt.x,z:pt.z,hp,build,
  angle:side===1?.25:Math.PI,previous:pos(pt),orders:[],aim:0,cool:0,stance:'free',step:0,walking:false,working:false,hit:-100,
  host:0,inside:[],bag:'food',load:0,relic:false,queue:[],left,turn:0,stuck:0,until:0}
 if(timed){e.alarm=undefined;e.anchor=undefined;e.origin=undefined;e.foot=undefined;e.rhythm=undefined}
 return e
}
export class World{
 // Bound the cache even for very long games. Larger ids use the same
 // catalogue lookup directly. No cache data enters a snapshot or packet.
 readonly bodyClass=new Uint8Array(cells)
 embassy?:Embassy
 get armistice(){return !!this.embassy&&this.tick<this.embassy.until}
 pasture?:Pasture
 playbook?:Playbook
 renewal?:Renewal
 beacons?:CrossingFlag[]
 manual?:Manual
 partner?:Manual
 controller(seat:Side){return seat===2?this.partner:this.manual}
 control(seat:Side,m?:Manual){if(seat===2)this.partner=m;else this.manual=m}
 controlled(id:number){return id===this.manual?.id||id===this.partner?.id}
 exchange?:Exchange
 options:Options
 teams:Record<Side,Faction>
 geo:Board
 towns:Town[]
 get cityOrder(){return this.geo.reversed?[2,1] as const:[1,2] as const}
 capital(s:Side){return s===1?this.geo.HOME:this.geo.RIVAL}
 story?:Story
 traffic:Caravan[]=[]
 villages=new Uint8Array(cells)
 tick=0
 rng:number
 next=1
 lastNode=-1
 all=new Map<number,Entity>()
 nodes=new Map<number,Site>()
 people:Entity[]=[]
 structures:Entity[]=[]
 units:Entity[]=[]
 nav:Paths
 buckets:Entity[][]=Array.from({length:cells},()=>[])
 activeBuckets:number[]=[]
 bucketSides=new Uint8Array(cells)
 waits=new Map<number,{who:Entity,x:number,z:number}>()
 private quadrants=new Uint8Array(Math.ceil(N/8)**2)
 enemies(p:Point,r:number,side:Side){
  if(this.armistice)return false
  const c=Math.ceil(N/8)
  const x0=Math.max(0,Math.floor((p.x-r)/8)),x1=Math.min(c-1,Math.floor((p.x+r)/8))
  const z0=Math.max(0,Math.floor((p.z-r)/8)),z1=Math.min(c-1,Math.floor((p.z+r)/8))
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)if(this.quadrants[x+z*c]&opposed(side))return true
  return false
 }
 visibilityVersion=0
 sight=new Uint8Array(cells)
 seen=new Uint8Array(cells)
 sightRival=new Uint8Array(cells)
 seenRival=new Uint8Array(cells)
 records=new Map<number,Sighting>()
 recordsRival=new Map<number,Sighting>()
 remnants=new Map<number,Site>()
 discovery=0
 exchanges:ExchangeEvent[]=[]
 effects:Fx[]=[]
 notices:Notice[]=[]
 rivalNotes:Notice[]=[]
 result?:Result
 history:number[][]=[]
 topology=0
 treeVersion=0
 counts=[0,0,0]
 limits=[0,0,0]
 reserved=[0,0,0]
 constructor(opts:Partial<Options>={}){
  if(opts.swapStarts!==undefined&&(typeof opts.swapStarts!=='boolean'||opts.swapStarts&&(opts.north||opts.chapter!==undefined)))throw Error('战记和北征固定起点')
  for(const r of [opts.retinue,opts.rivalBand])if(r!==undefined&&(!isRegion(r)||opts.north||opts.chapter!==undefined))throw Error('战记和北征沿用原有部曲')
  if(opts.rivals&&(opts.table||opts.north||opts.chapter!==undefined))throw Error('赤旗四将只用于单人自定对局')
  if(opts.concord&&(opts.table||opts.north||opts.chapter!==undefined||opts.mode&&opts.mode!=='rule'))throw Error('会盟胜利用于单人逐鹿')
  this.options={...normal,...opts}
  this.geo=boardFor(this.options.region,this.options.swapStarts)
  this.nav=new Paths(this.geo)
  this.towns=this.geo.places.slice(1).filter(t=>t!==this.geo.RIVAL).map((t,i)=>({...pos(t),name:t.name,side:0,control:0,civic:civic(i)}))
  this.teams={1:faction(this.options),2:faction(this.options)}
  this.rng=this.options.seed
 }
 rand(){this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0;return this.rng/4294967296}
 tech(side:Side,t:Tech){return this.teams[side].tech.includes(t)}
 elite(side:Side,k:Kind){
  const level=elite[k]
  return level&&this.tech(side,level.tech)?level:undefined
 }
 name(side:Side,k:Kind){return this.elite(side,k)?.name??spec[k].name}
 banner(s:Side){return forceFor(this.options,s)}
 seedCost(s:Side){return (this.tech(s,'canals')?20:35)-(this.banner(s)==='fu'?10:0)}
 fieldYield(s:Side){return (this.tech(s,'till')?650:450)+(this.tech(s,'polders')?220:0)}
 max(side:Side,k:Kind){
  const s=spec[k]
  if(s.size)return (this.tech(side,'masonry')?Math.round(s.hp*1.3):s.hp)+((k==='wall'||k==='gate')&&this.tech(side,'beacon')?180:0)+(fortified(k)&&this.tech(side,'redoubt')?Math.round(s.hp*.2):0)
  return s.hp+(this.elite(side,k)?.hp??0)+((k==='guard'||k==='pike'||k==='farmer')&&this.tech(side,'drill')?30:0)
 }
 capacity(e:Entity){return e.kind==='fisher'?(this.tech(e.side,'nets')?36:24)+(this.banner(e.side)==='xia'?12:0):(this.tech(e.side,'carry')?18:12)+(this.tech(e.side,'polders')?4:0)}
 speed(e:Entity){
  return spec[e.kind].speed*specialtySpeed(this,e)*(e.foot?.612:1)*(isBoat(e.kind)&&this.tech(e.side,'sails')||e.kind==='engine'&&this.tech(e.side,'siege')?1.2:1)*(trained(this,e,'stride')?1.12:1)*((e.haste??0)>this.tick?1.4:(e.inspired??0)>this.tick?1.2:1)*((e.shaken??0)>this.tick?.655:1)*(riding(e)&&this.tech(e.side,'horse')?1.2:e.kind==='worker'&&this.tech(e.side,'carry')?1.15:1)
 }
 range(e:Entity){return spec[e.kind].range+(this.long(e)?2:0)}
 long(e:Entity){return (e.kind==='tower'||bowFoot(e.kind)||e.kind==='keep')&&this.tech(e.side,'sight')}
 power(e:Entity){
  const n=spec[e.kind]
  return Math.round((n.power+(e.supported&&e.kind==='escort'?4:0)+(this.elite(e.side,e.kind)?.power??0)+(n.power&&soldier(e)&&this.tech(e.side,'craft')?3:0)+(n.power&&n.size?Math.min(12,e.inside.length*2):0))*((e.shaken??0)>this.tick?.65:1))
 }
 armor(e:Entity){return spec[e.kind].def+(e.supported&&e.kind==='escort'?3:0)+((e.rampart??0)>this.tick?3:0)+(this.elite(e.side,e.kind)?.armor??0)+(trained(this,e,'resolve')?2:0)+(soldier(e)&&!isBoat(e.kind)&&this.tech(e.side,'armor')?2:0)}
 pay(s:Side,c:Cost,factor=1){
  if(!this.afford(s,c,factor))return false
  for(const key of resources)this.teams[s].stock[key]-=(c[key]||0)*factor
  return true
 }
 afford(s:Side,c:Cost,factor=1){return resources.every(k=>this.teams[s].stock[k]>=(c[k]||0)*factor)}
 shipment(s:Side,r:Res,v:number){
  const f=this.teams[s]
  const bonus=this.tech(s,'contracts')?Math.floor(v*.2):0
  f.commerce=(f.commerce??0)+v+bonus
  this.gain(s,r,v)
  if(bonus)this.gain(s,'gold',bonus)
  return bonus
 }
 gain(s:Side,r:Res,v:number){this.teams[s].stock[r]+=v;this.teams[s].stats.earned[r]+=v}
 notesFor(side:Side){return side===1?this.notices:this.rivalNotes}
 tell(side:Side,text:string,p:Point,type:Notice['type']='info'){
  if(side===2&&this.options.table!=='duel')return
  const feed=this.notesFor(side)
  if(feed.some(n=>n.text===text&&this.tick-n.tick<60))return
  feed.unshift({text,...pos(p),tick:this.tick,type});feed.length=Math.min(feed.length,60)
 }
 note(text:string,p:Point,type:Notice['type']='info'){this.tell(1,text,p,type)}
 fx(type:Fx['type'],a:Point,b:Point,side:Side,value?:string){
  if(this.effects.length>=400||!this.visible(a)&&!this.visible(b)&&!(this.options.table==='duel'&&(this.visible(a,2)||this.visible(b,2))))return
  const source='kind' in a?spec[a.kind as Kind]:undefined
  const target='kind' in b?spec[b.kind as Kind]:undefined
  const fx:Fx={type,...pos(a),to:pos(b),start:this.tick,side,value,source:source&&source.height*.81,destination:target&&target.height*.58,extent:target?.size}
  if('kind' in b&&'angle' in b){
   const e=b as Entity,k=e.kind
   if(riding(e)&&fx.destination)fx.destination+=.46
   if(type==='collapse'&&!e.host&&mobile(k)&&!isBoat(k)&&k!=='trader'&&k!=='engine'){
    fx.fallen={kind:k as Unit,angle:e.angle,horse:riding(e),elite:!!this.elite(side,k),variant:e.id%7}
   }
  }
  if('kind' in a&&'angle' in a&&riding(a as Entity)&&fx.source)fx.source+=.46
  this.effects.push(fx)
  return fx
 }
 visible(p:Point,side:Side=1){return this.options.reveal||!!(side===1?this.sight:this.sightRival)[index(p.x,p.z)]}
 known(p:Point,side:Side=1){return this.options.reveal||!!(side===1?this.seen:this.seenRival)[index(p.x,p.z)]}
 *landmarks(){
  for(const e of this.structures)if(e.side===1||this.visible(e))yield e
  if(!this.options.reveal)for(const e of this.records.values())if(!this.visible(e))yield e
 }
 *landscape(){
  for(const n of this.nodes.values())if(n.kind==='tree'||this.known(n))yield n
  if(!this.options.reveal)yield* this.remnants.values()
 }
 stockAt(n:Site){return this.visible(n)?n.left:n.observed??seedCount[n.kind]}
 item(id?:number):Entity|Site|undefined{return !id?undefined:id<0?this.nodes.get(id):this.all.get(id)}
 at(p:Point){return this.item(this.nav.occupied[index(p.x,p.z)])}
 mark(e:Entity,on=true){
  const s=spec[e.kind]
  for(const k of area(e,s.size)){
   this.nav.occupied[k]=on?e.id:0
   this.nav.block[k]=Number(on&&e.kind!=='field')
   const doorway=e.kind==='gate'&&!e.locked&&(e.turn%2?Math.floor(k/N)===e.z:k%N===e.x)
   this.nav.gates[k]=doorway&&on?e.side:0
  }
  this.topology++;this.nav.invalidate()
 }
 markNode(n:Site,on=true){
  const k=index(n.x,n.z)
  this.nav.occupied[k]=on?n.id:0
  if(['tree','ore','rock'].includes(n.kind)){this.nav.block[k]=Number(on);this.nav.invalidate()}
  this.treeVersion++
 }
 eraseNode(n:Site){
  if(!this.visible(n)&&this.known(n))this.remnants.set(n.id,{...n,left:this.stockAt(n)})
  this.nodes.delete(n.id);this.markNode(n,false)
 }
 addNode(kind:NodeKind,x:number,z:number,left=seedCount[kind]){
  const k=index(x,z)
  const {cliff,bridge,water}=this.geo
  if(!inside(x,z,1)||this.villages[k]||this.nav.occupied[k]||cliff[k]||bridge[k]||Boolean(water[k])!==(kind==='fish'))return
  const n:Site={kind,x,z,id:this.lastNode--,left}
  this.nodes.set(n.id,n);this.markNode(n);return n
 }
 register(e:Entity){
  if(e.id<this.bodyClass.length)this.bodyClass[e.id]=shapes[e.kind]
  this.all.set(e.id,e);this.people.push(e)
  if(isStructure(e.kind)){this.structures.push(e);this.mark(e)}
  else this.units.push(e)
 }
 spawn(side:Side,kind:Kind,p:Point,build=1){
  const s=spec[kind],pt=s.size?align(p,s.size):pos(p)
  const e=createEntity(this.next++,side,kind,pt,this.max(side,kind)*(.08+.92*build),build,kind==='field'?this.fieldYield(side):0,!!this.options.timedCombat)
  this.register(e);return e
 }
 recount(){
  this.counts.fill(0);this.limits.fill(0);this.reserved.fill(0)
  for(const e of this.units)if(e.hp>0)this.counts[e.side]++
  for(const e of this.structures)if(e.hp>0&&e.build>=1){
   this.limits[e.side]+=spec[e.kind].pop+(e.kind==='house'&&this.tech(e.side,'census')?2:0)
   for(const item of e.queue)if(item.job in spec)this.reserved[e.side]++
  }
  for(const s of [1,2])this.limits[s]=Math.min(this.limits[s],this.options.cap)
 }
 reindex(){
  for(const i of this.activeBuckets)this.buckets[i].length=0
  this.activeBuckets.length=0;this.quadrants.fill(0);this.bucketSides.fill(0);this.nav.load.fill(0);this.waits.clear()
  for(const e of this.people){
   if(e.hp<=0||e.host)continue
   const i=index(e.x,e.z),b=this.buckets[i]
   this.quadrants[Math.floor(e.x/8)+Math.floor(e.z/8)*Math.ceil(N/8)]|=e.side
   const shape=shapes[e.kind]
   if(e.id<this.bodyClass.length)this.bodyClass[e.id]=shape
   if(!(shape&(WATER|STRUCTURE)))this.nav.load[i]++
   this.bucketSides[i]|=e.side
   if(!b.length)this.activeBuckets.push(i)
   b.push(e)
  }
 }
 nearby(p:Point,r:number,callback:(e:Entity,d2:number)=>void){
  const x0=Math.max(0,Math.ceil(p.x-r)),x1=Math.min(N-1,p.x+r),z1=Math.min(N-1,p.z+r)
  for(let z=Math.max(0,Math.ceil(p.z-r));z<=z1;z++)for(let x=x0;x<=x1;x++){
   const b=this.buckets[x+z*N]
   for(let i=0;i<b.length;i++){const e=b[i];if(e.hp>0&&!e.host){const d=dist2(p,e);if(d<=r*r)callback(e,d)}}
  }
 }
 reveal(){
  this.visibilityVersion++
  if(this.options.reveal){
   this.sight.fill(1);this.seen.fill(1);this.sightRival.fill(1);this.seenRival.fill(1)
   this.records.clear();this.recordsRival.clear();this.remnants.clear()
   return
  }
  this.sight.fill(0);this.sightRival.fill(0)
  const uncover=(e:Point,side:Side,radius:number)=>{
   const sight=side===1?this.sight:this.sightRival
   const cx=Math.round(e.x),cz=Math.round(e.z)
   for(let j=Math.max(-cz,-radius);j<=Math.min(N-1-cz,radius);j++){
    const dx=Math.floor(Math.sqrt(radius*radius-j*j)),z=(j+cz)*N
    sight.fill(1,z+Math.max(0,cx-dx),z+Math.min(N,cx+dx+1))
   }
  }
  for(const e of this.people)if(e.hp>0&&!e.host){
   uncover(e,e.side,e.build<1?3:spec[e.kind].vision+((e.kind==='tower'||e.kind==='gate'||e.kind==='keep')&&this.tech(e.side,'beacon')?4:0)+(this.long(e)?2:0)+(bowFoot(e.kind)&&this.tech(e.side,'uplands')?2:0)+((e.kind==='zhao'||e.kind==='huan')&&(e.active??0)>this.tick?5:0))
  }
  for(const t of this.towns)if(t.side)uncover(t,t.side,6+t.civic.improvements)
  for(const a of this.traffic)uncover(a,a.side,4)
  for(let i=0;i<cells;i++){
   if(this.sight[i]&&!this.seen[i]&&this.nav.occupied[i]<0)this.discovery++
   this.seen[i]|=this.sight[i];this.seenRival[i]|=this.sightRival[i]
  }
  for(const n of this.nodes.values())if(this.visible(n))n.observed=n.left
  for(const [id,n] of this.remnants)if(this.visible(n)){this.remnants.delete(id);this.treeVersion++}
  for(const [id,e] of this.records)if(this.visible(e)&&!this.all.has(id)){this.records.delete(id);this.topology++}
  for(const [id,e] of this.recordsRival)if(this.visible(e,2)&&!this.all.has(id))this.recordsRival.delete(id)
  for(const e of this.structures)if(e.side===1&&this.visible(e,2)){
   const {x,z,kind,id,build,turn,left}=e
   // Sighting.side is the display-relative opponent colour for either viewer.
   this.recordsRival.set(id,{x,z,kind:kind as Building,id,side:2,build,turn,left,age:this.teams[1].age})
  }else if(e.side===2&&this.visible(e)){
   const {x,z,kind,id,build,turn,left}=e
   if(!this.records.has(id))this.topology++
   this.records.set(id,{x,z,kind:kind as Building,id,side:2,build,turn,left,age:this.teams[2].age})
  }
 }
 canPlace(k:Building,p:Point,side:Side,checkSight=true):string{
  const {cliff,bridge,water,ground}=this.geo
  const size=spec[k].size,tiles=area(p,size)
  if(tiles.length!==size*size)return '超出地图边界'
  let shore=false
  for(const i of tiles){
   if(checkSight&&!this.options.reveal&&!(side===1?this.sight:this.sightRival)[i])return '请先派人探明此地'
   if(this.villages[i])return '请为县邑街市留出位置'
   if(this.nav.occupied[i])return '此处已有建筑或资源'
   if(water[i]||bridge[i])return '请避开河道和桥梁'
   if(cliff[i]||Math.abs(ground(i%N,Math.floor(i/N))-ground(p.x,p.z))>.44)return '地势过陡'
   if(this.buckets[i].some(e=>e.side!==side&&!e.host&&e.hp>0))return '此处有敌军'
   if(k==='dock'&&adjoiningWater(this.geo,i))shore=true
  }
  return k==='dock'&&!shore?'舟埠须紧靠岸边':''
 }
 snapshot():Snapshot{
  return structuredClone({version,exchanges:this.exchanges.length?this.exchanges:undefined,embassy:this.embassy,pasture:this.pasture,playbook:this.playbook,renewal:this.renewal,beacons:this.beacons,options:this.options,tick:this.tick,rng:this.rng,next:this.next,lastNode:this.lastNode,exchange:this.exchange,teams:this.teams,towns:this.towns,traffic:this.traffic,story:this.story,people:this.people,nodes:[...this.nodes.values()],seen:[...this.seen],seenRival:[...this.seenRival],sight:[...this.sight],sightRival:[...this.sightRival],records:[...this.records.values()],recordsRival:[...this.recordsRival.values()],remnants:[...this.remnants.values()],result:this.result,notices:this.notices,history:this.history})
 }
 restore(input:Snapshot){
  this.visibilityVersion++
  const save=structuredClone(input)
  if(save.version!==version||save.seen.length!==cells)throw Error('存档版本不兼容')
  const {options,tick,rng,next,lastNode,exchange,teams,towns,result,notices,history}=save
  this.exchanges=save.exchanges??[]
  Object.assign(this,{embassy:save.embassy,pasture:save.pasture,playbook:save.playbook,renewal:save.renewal,beacons:save.beacons,options,tick,rng,next,lastNode,exchange,teams,towns,result,notices,history})
  this.geo=boardFor(options.region,options.swapStarts);this.nav=new Paths(this.geo);this.all.clear();this.people=[];this.units=[];this.structures=[];this.nodes.clear();this.effects=[]
  for(const n of save.nodes){this.nodes.set(n.id,n);this.markNode(n)}
  for(const e of save.people){
   if(!options.timedCombat){this.register(e);continue}
   const unit=createEntity(e.id,e.side,e.kind,e,e.hp,e.build,e.left,true)
   if(Object.hasOwn(e,'__proto__'))throw Error('存档单位格式有误')
   this.register(Object.assign(unit,e))
  }
  this.story=save.story;this.traffic=save.traffic??[];settle(this,true)
  this.records=new Map(save.records?.map(e=>[e.id,e]))
  this.recordsRival=new Map(save.recordsRival?.map(e=>[e.id,e]))
  this.remnants=new Map(save.remnants?.map(e=>[e.id,e]))
  this.seen.set(save.seen);this.seenRival.fill(0)
  if(save.seenRival)this.seenRival.set(save.seenRival)
  this.reindex();this.recount()
  if(save.sight&&save.sightRival){this.sight.set(save.sight);this.sightRival.set(save.sightRival)}
  else this.reveal()
 }
}
