import {eligible,canUnite,validEmbassy} from '../game/envoys'
import {allowance} from '../game/renewal'
import {isMandate} from '../game/settlement'
import {validPasture,maxFlocks} from '../game/grazing'
import {validPlaybook} from '../game/playbook'
import {validExpedition,trials} from '../game/north'
import {isRegion,boardFor,type Region} from '../game/geography'
import {batch,isGood,receipts,floor,ceiling,validLimit} from '../game/market'
import {rowSize} from '../game/report'
import {calendars,cycle,skies} from '../game/seasons'
import {rules,supplies,terrainNames,strategies,hosts,times} from '../game/match'
import {talents,rank} from '../game/service'
import {policies} from '../game/counties'
import {validateCommand} from '../game/command'
import {format,type Tape} from '../game/chronicle'
import {canQueue,permits,houseOf} from '../game/bands'
import {requirements,type Tech,officers,isRival,type Unit,type Officer,spec,resources,techs,goods,isHero,mounted,isStructure} from '../game/catalog'
import {area,index,cells,inside,type Point} from '../game/land'
import {version,type Snapshot,type Entity} from '../game/world'
export type Slot={title:string,date:string,state:Snapshot,camera:{x:number,z:number,size:number,yaw:number,tilt:number},groups:number[][],sel:number[],ready:boolean,experiment?:string,backup?:string,editing?:boolean}
export type Meta={date:string,swapStarts?:boolean,region?:Region,age:number,tick:number,experiment?:string,backup?:string}
const ids=['1','2','3','auto','origin','experiment','replay','north'] as const
const prefix='zhulu-public-v1/'
const actions=['tend','board','walk','march','fight','follow','patrol','work','drop','build','repair','shelter','heal','trade','relic','unload','scout','convert','exchange']
function ok(v:unknown):asserts v{if(!v)throw new Error('对局文件不完整或版本不兼容')}
function array(v:unknown,n:number):asserts v is any[]{ok(Array.isArray(v)&&v.length<=n)}
function finite(...v:number[]){ok(v.every(k=>Number.isFinite(k)&&Math.abs(k)<1e12))}
function point(p:Point){finite(p.x,p.z);ok(inside(p.x,p.z,-.51))}
function string(s:string){ok(typeof s==='string'&&s.length<240&&!/[<>"&]/.test(s))}
function integer(...v:number[]){ok(v.every(i=>Number.isSafeInteger(i)&&Math.abs(i)<1e9))}
function entity(e:Entity,options:Snapshot['options']){
 integer(e.id,e.turn,e.host,e.aim);ok(e.id>0&&(e.side===1||e.side===2))
 ok(typeof e.kind==='string'&&Object.hasOwn(spec,e.kind))
 point(e);point(e.previous)
 if(e.supported!==undefined)ok(e.kind==='escort'&&typeof e.supported==='boolean'&&(!e.supported||permits(options,e.side,e.kind)))
 if(e.supervised!==undefined){integer(e.supervised);ok(e.kind==='worker'&&e.supervised>=0)}
 if(e.locked!==undefined)ok(e.kind==='gate'&&typeof e.locked==='boolean')
 if(e.foot!==undefined)ok(typeof e.foot==='boolean'&&isHero(e.kind)&&mounted(e.kind))
 if(e.rhythm!==undefined){
  const r=e.rhythm
  ok(isHero(e.kind)&&r&&typeof r==='object'&&!Array.isArray(r))
  for(const t of [r.protect,r.guardReady,r.perfect,r.reply,r.moveReady,r.surge,r.evade])if(t!==undefined){integer(t);ok(t>=0)}
  if(r.burst!==undefined){
   const b=r.burst
   integer(b.until);finite(b.yaw,b.distance)
   ok(typeof b.gallop==='boolean'&&b.gallop===(mounted(e.kind)&&!e.foot)&&e.kind!=='liang')
   ok(Math.abs(b.yaw)<=Math.PI+.00001&&b.distance>=0&&b.distance<=4&&b.until>=0)
  }
 }
 if(e.vigor!==undefined){finite(e.vigor);ok(e.vigor>=0&&e.vigor<=100)}
 for(const n of [e.change,e.rest])if(n!==undefined)integer(n)
 finite(e.hp,e.left,e.angle,e.step,e.hit,e.cool,e.load,e.build,e.stuck,e.until)
 ok(e.hp>0&&e.build>=0&&e.build<=1&&e.turn>=0&&e.turn<=3&&resources.includes(e.bag))
 if(e.rally){point(e.rally);integer(e.rally.id??0);if(e.rally.res)ok(resources.includes(e.rally.res))}
 if(e.loop!==undefined)ok(isStructure(e.kind)&&canQueue(options,e.side,e.kind,e.loop))
 if(e.alarm){integer(e.alarm.hall);ok(e.kind==='worker');array(e.alarm.orders,70)}
 for(const v of [e.supervised,e.rampart,e.inspired,e.haste,e.cooldown,e.morale,e.shaken,e.active])if(v!==undefined)finite(v)
 for(const v of [e.relic,e.working,e.walking])ok(typeof v==='boolean')
 if(e.kind==='school'){integer(e.left);ok(e.left>=0&&e.left<=cells)}
 if(e.kind==='field')ok(e.left>=0&&e.left<=730)
 if(e.host)ok(!e.inside.length)
 if(e.origin)point(e.origin);if(e.anchor)point(e.anchor)
 array(e.inside,30);array(e.orders,70);array(e.queue,10);integer(...e.inside)
 ok(e.inside.length<=spec[e.kind].seats&&new Set(e.inside).size===e.inside.length&&e.inside.every(id=>id!==e.id))
 if(isStructure(e.kind))ok(!e.host)
 ok(['free','guard','hold','peace'].includes(e.stance))
 for(const o of e.alarm?[...e.orders,...e.alarm.orders]:e.orders){
  if(o.act==='board'){array(o.boarders,10);integer(...o.boarders);ok(e.kind==='ferry'&&o.boarders.length>0&&o.origin)}
  if(o.escort){finite(o.escort.x,o.escort.z);ok(o.act==='follow'&&Math.abs(o.escort.x)<=170&&Math.abs(o.escort.z)<=170)}
  if(o.pace!==undefined){finite(o.pace);ok(o.pace>0&&o.pace<=50)}
  if(o.facing!==undefined)finite(o.facing)
  if(o.resource!==undefined)ok(resources.includes(o.resource))
  point(o.to);if(o.origin)point(o.origin);if(o.slot)point(o.slot)
  ok(actions.includes(o.act));integer(o.target??0,o.other??0)
  if(o.act==='tend')ok(options.grazing===true&&o.other!==undefined&&o.other>=0&&o.other<maxFlocks)
 }
 for(const q of e.queue){
  finite(q.done)
  ok(q.done>=0&&typeof q.job==='string'&&isStructure(e.kind))
  ok(permits(options,e.side,q.job))
  if(q.job==='advance')ok(e.kind==='hall')
  else if(Object.hasOwn(techs,q.job))ok(techs[q.job as keyof typeof techs].at===e.kind)
  else ok(canQueue(options,e.side,e.kind,q.job as Unit)||e.kind==='hall'&&officers.includes(q.job as Officer))
 }
}
export function validate(v:unknown):Slot{
 const slot=v as Slot
 const s=slot.state
 ok(s.version===version)
 for(const v of [slot.experiment,slot.backup])if(v!==undefined){string(v);ok(/^[a-f0-9-]{20,80}$/.test(v))}
 if(slot.editing!==undefined)ok(typeof slot.editing==='boolean')
 ok(!(slot.experiment&&slot.backup))
 string(slot.title);string(slot.date);ok(typeof slot.ready==='boolean')
 point(slot.camera);finite(slot.camera.yaw,slot.camera.tilt,slot.camera.size)
 ok(slot.camera.size>=4&&slot.camera.size<=900&&slot.camera.tilt>=.25&&slot.camera.tilt<=1.55)
 array(slot.groups,10);ok(slot.groups.length===10)
 array(slot.sel,30000);for(const group of [...slot.groups,slot.sel]){array(group,30000);ok(group.every(Number.isSafeInteger))}
 array(s.people,50000);array(s.nodes,cells);array(s.towns,128);array(s.history,150000);array(s.notices,100)
 integer(s.tick,s.next,s.lastNode);finite(s.rng);ok(s.tick>=0)
 for(const a of [s.seen,s.sight??s.seen,s.seenRival??s.seen,s.sightRival??s.seen]){
  array(a,cells);ok(a.length===cells&&a.every(v=>v===0||v===1))
 }
 for(const list of [s.records,s.recordsRival])if(list!==undefined){
  array(list,cells)
  for(const e of list){point(e);integer(e.id,e.turn,e.age);finite(e.build,e.left);ok(e.side===2&&e.id>0&&isStructure(e.kind)&&e.age>=0&&e.age<=3)}
 }
 if(s.remnants!==undefined){
  array(s.remnants,cells)
  for(const e of s.remnants){point(e);integer(e.id);finite(e.left);ok(e.id<0&&typeof e.kind==='string'&&Object.hasOwn(goods,e.kind))}
 }
 ok(['learn','normal','calm','bold'].includes(s.options.difficulty)&&Object.hasOwn(rules,s.options.mode))
 const opts=s.options
 if(opts.timedCombat!==undefined)ok(typeof opts.timedCombat==='boolean')
 if(s.exchanges!==undefined){
  ok(opts.timedCombat)
  array(s.exchanges,50000)
  const once=new Set<number>()
  for(const a of s.exchanges){
   integer(a.actor,a.target,a.due)
   ok(a.actor>0&&a.actor<s.next&&a.target>0&&a.target<s.next&&a.actor!==a.target)
   ok(!once.has(a.actor));once.add(a.actor)
   ok(a.side===1||a.side===2)
   ok(a.due>s.tick&&a.due<=s.tick+5&&typeof a.kind==='string'&&Object.hasOwn(spec,a.kind))
   ok(a.heal===true?['healer','shao','liang'].includes(a.kind):a.heal===false&&spec[a.kind].power>0)
   if(a.flight!==undefined){
    const f=a.flight
    ok(!a.heal&&spec[a.kind].range>2)
    point(f.from);integer(f.launched);finite(f.amount,f.source)
    ok(f.launched>=0&&f.launched<=s.tick&&a.due-f.launched<=5&&f.amount>0&&f.amount<=1000&&f.source>=0&&f.source<12)
   }else ok(a.due<=s.tick+2)
  }
 }
 for(const r of [opts.retinue,opts.rivalBand])if(r!==undefined)ok(isRegion(r)&&!opts.north&&opts.chapter===undefined&&!s.story)
 if(opts.concord!==undefined)ok(typeof opts.concord==='boolean'&&(!opts.concord||canUnite(opts)))
 if(s.embassy!==undefined||opts.concord)ok(eligible(opts)&&!s.playbook&&!s.story&&!!s.embassy&&validEmbassy(s.embassy,s.tick))
 if(opts.grazing!==undefined)ok(typeof opts.grazing==='boolean')
 if(s.pasture!==undefined||opts.grazing){
  ok(opts.grazing===true&&!opts.table&&!!s.pasture&&validPasture(s.pasture,s.tick,s.next))
 }
 if(s.playbook!==undefined){
  ok(opts.mode==='free'&&!opts.table&&!opts.north&&!s.story&&opts.chapter===undefined)
  ok(validPlaybook(s.playbook,s.tick,s.towns.length))
 }
 if(opts.rivals!==undefined)ok(typeof opts.rivals==='boolean'&&(!opts.rivals||!opts.table&&!opts.north&&opts.chapter===undefined&&!s.story))
 if(opts.table!==undefined){
  ok((opts.table==='duel'||opts.table==='coop')&&!opts.north&&!s.story&&opts.chapter===undefined)
  if(opts.table==='duel')ok(opts.difficulty==='learn')
 }
 if(opts.north!==undefined){
  ok(validExpedition(opts.north)&&opts.region===opts.north.region&&!s.story&&!slot.experiment&&opts.chapter===undefined)
  const act=trials[opts.north.region]
  ok(opts.mode===act.mode&&opts.seed===act.seed&&opts.difficulty===opts.north.route.difficulty)
 }
 if(opts.region!==undefined)ok(isRegion(opts.region)&&(!s.story||opts.region==='chengdu'))
 if(opts.swapStarts!==undefined)ok(typeof opts.swapStarts==='boolean'&&(!opts.swapStarts||!opts.north&&!s.story&&opts.chapter===undefined))
 const geo=boardFor(opts.region,opts.swapStarts)
 if(opts.mode==='river'){
  array(s.beacons,3);ok(s.beacons.length===3)
  for(const p of s.beacons){
   point(p);integer(p.control,p.side)
   ok(geo.water[index(p.x,p.z)]&&!geo.bridge[index(p.x,p.z)]&&Math.abs(p.control)<=100&&[1,2,0].includes(p.side)&&typeof p.debated==='boolean')
  }
 }else ok(!s.beacons)
 if(opts.seasonTick!==undefined){integer(opts.seasonTick);ok(opts.seasonTick>=0&&opts.seasonTick<=s.tick)}
 if(opts.fixed!==undefined)ok(typeof opts.fixed==='boolean')
 if(opts.first!==undefined)ok(cycle.includes(opts.first))
 if(opts.climate!==undefined)ok(typeof opts.climate==='string'&&Object.hasOwn(calendars,opts.climate))
 if(opts.weather!==undefined)ok(typeof opts.weather==='string'&&Object.hasOwn(skies,opts.weather))
 for(const [table,value] of [[supplies,opts.supply],[terrainNames,opts.terrain],[strategies,opts.strategy],[hosts,opts.army]] as const)if(value!==undefined)ok(typeof value==='string'&&Object.hasOwn(table,value))
 if(opts.opening!==undefined){integer(opts.opening);ok(opts.opening>=0&&opts.opening<=3)}
 if(opts.minutes!==undefined)ok(times.includes(opts.minutes))
 for(const flag of [opts.glory,opts.governor])if(flag!==undefined)ok(typeof flag==='boolean')
 if(s.options.pilot!==undefined)ok(typeof s.options.pilot==='boolean')
 if(slot.experiment)ok(s.options.mode==='free')
 if(s.story){
  const c=s.story
  if(c.received!==undefined){array(c.received,4);integer(...c.received)}
  if(c.improved!==undefined)ok(typeof c.improved==='boolean')
  integer(c.chapter,c.path,c.last,c.visit??0,c.sealFrom??0)
  ok(c.chapter>=0&&c.chapter<=3&&c.chapter===s.options.chapter&&(c.path===0||c.path===1))
  ok(s.options.mode==='rule'&&(c.visit===undefined||c.visit>=0&&c.visit<=3))
 }
 integer(s.options.cap)
 ok(s.options.cap>0&&s.options.cap<=10000&&Number.isInteger(s.options.seed)&&typeof s.options.reveal==='boolean')
 for(const id of [1,2] as const){
  const f=s.teams[id];integer(f.age,f.stats.built,f.stats.born,f.stats.kills,f.stats.lost,f.wave,f.relics)
  finite(f.nextWave,f.harvestUntil??0,f.commerce??0);integer(f.since??0);ok((f.commerce??0)>=0&&(f.since??0)<=s.tick)
  ok(typeof f.auto==='boolean'&&typeof f.replant==='boolean'&&f.relics>=0)
  if(f.roster)for(const [key,v] of Object.entries(f.roster)){
   ok(officers.includes(key as Officer)&&isRival(key as Officer)===(id===2&&!!opts.rivals));integer(v.earned,v.wounded??0,v.resume??0)
   ok(v.earned>=0&&v.earned<=300)
   array(v.talents,rank(v))
   ok(v.talents.every(a=>Object.hasOwn(talents,a))&&new Set(v.talents).size===v.talents.length)
  }
  if(f.mandate!==undefined)ok(isMandate(f.mandate))
  ok(typeof f.auto==='boolean'&&typeof f.replant==='boolean')
  ok(Object.keys(f.stats.earned).length===resources.length)
  ok(f.age>=0&&f.age<4);array(f.tech,100)
  ok(new Set(f.tech).size===f.tech.length)
  for(const t of f.tech){
   ok(typeof t==='string'&&Object.hasOwn(techs,t)&&permits(opts,id,t))
   if(houseOf(t)&&requirements[t])ok(requirements[t]!.every(k=>f.tech.includes(k)))
  }
  for(const r of resources){finite(f.stock[r],f.stats.earned[r]);ok(f.stock[r]>=-.001)}
 }
 if(s.exchange!==undefined){
  const {rates,desks}=s.exchange
  for(const [k,v] of Object.entries(rates)){
   ok(isGood(k));integer(v.tick,v.delta);ok(v.tick>=0&&v.tick<=s.tick&&v.delta>=floor&&v.delta<=ceiling)
  }
  for(const side of [1,2] as const){
   const d=desks[side]
   integer(d.spent,d.received);ok(d.spent>=0&&d.received>=0)
   array(d.journal,receipts)
   for(const e of d.journal){
    integer(e.tick,e.total);ok(e.tick>=0&&e.tick<=s.tick&&e.total>0&&e.total<=2350&&typeof e.auto==='boolean'&&typeof e.buy==='boolean'&&batch.includes(e.lots)&&isGood(e.key))
   }
   for(const [k,l] of Object.entries(d.limits))ok(isGood(k)&&validLimit(l))
  }
 }
 const roster=new Map<number,Entity>(),taken=new Set<number>()
 const occupy=(k:number)=>{ok(k>=0&&k<cells&&!taken.has(k));taken.add(k)}
 const queued=new Set<string>()
 for(const e of s.people){entity(e,opts);ok(!roster.has(e.id)&&e.id<s.next);roster.set(e.id,e)}
 for(const e of s.people){
  if(isStructure(e.kind)){
   const size=spec[e.kind].size,footprint=area(e,size)
   ok(footprint.length===size*size)
   footprint.forEach(occupy)
  }
  if(isHero(e.kind)){
   ok(isRival(e.kind)===(e.side===2&&!!opts.rivals))
   const key=e.side+'-'+e.kind
   ok(!queued.has(key));queued.add(key)
   ok(s.teams[e.side].roster?.[e.kind]?.wounded===undefined)
  }
  for(const q of e.queue)if(q.job==='advance'||q.job in techs||officers.includes(q.job as Officer)){
   if(officers.includes(q.job as Officer))ok(isRival(q.job as Officer)===(e.side===2&&!!opts.rivals))
   const key=e.side+'-'+q.job
   ok(!queued.has(key));queued.add(key)
   if(q.job==='advance')ok(s.teams[e.side].age<3)
   else if(q.job in techs){
    const tech=q.job as Tech,f=s.teams[e.side]
    ok(!f.tech.includes(tech)&&techs[tech].age<=f.age)
    if(requirements[tech])ok(requirements[tech]!.every(k=>f.tech.includes(k)))
   }
  }
  if(e.host)ok(roster.get(e.host)?.inside.includes(e.id)&&roster.get(e.host)?.side===e.side)
  for(const id of e.inside)ok(roster.get(id)?.host===e.id)
 }
 const nodes=new Set<number>()
 for(const n of s.nodes){
  point(n);integer(n.x,n.z,n.id);ok(n.id<0&&n.id>s.lastNode&&!nodes.has(n.id));nodes.add(n.id)
  if(n.sprout!==undefined){integer(n.sprout);ok(n.sprout>=0&&n.sprout<=s.tick&&n.kind==='tree')}
  occupy(index(n.x,n.z));finite(n.left,n.observed??0);ok(n.left>0&&typeof n.kind==='string'&&Object.hasOwn(goods,n.kind))
 }
 ok(s.towns.length===4)
 const locations=geo.places.slice(1).filter(p=>p!==geo.RIVAL)
 for(const [i,t] of s.towns.entries()){
  ok(t.x===locations[i].x&&t.z===locations[i].z)
  point(t);string(t.name);finite(t.control);ok([0,1,2].includes(t.side)&&Math.abs(t.control)<=12)
  const c=t.civic
  if(!c)continue
  array(c.lots,8);integer(...c.lots,c.improvements)
  ok(c.lots.every(k=>k>=0&&k<cells)&&c.improvements>=0&&c.improvements<=2)
  ok(Object.hasOwn(policies,c.policy)&&typeof c.debated==='boolean')
  array(c.diplomatic,3);ok(c.diplomatic.length===3)
  finite(c.next,c.delivered,c.households,...c.diplomatic);ok(c.households>=0&&c.households<=90)
 }
 if(opts.renewal!==undefined)ok(typeof opts.renewal==='boolean')
 if(opts.renewal){
  ok(opts.mode==='free'&&opts.reveal&&!opts.table&&!s.story&&!opts.north)
  const r=s.renewal
  ok(r);integer(r.id,r.started)
  ok(r.id>=0&&r.started>=0&&r.started<=s.tick)
  array(r.accounts,4);ok(r.accounts.length===4)
  array(r.families,4);array(r.annals,160)
  let moving=0
  const reserved=[0,0,0,0],families=new Set<number>()
  for(const a of r.accounts){
   integer(a.sent,a.received,a.grants,a.last)
   ok(a.sent>=0&&a.received>=0&&a.grants>=0&&a.last>=0&&a.last<=s.tick)
   for(const k of resources){integer(a.store[k]);ok(a.store[k]>=0&&a.store[k]<=2*allowance[k])}
   moving+=a.sent-a.received
  }
  for(const a of r.families){
   point(a);point(a.previous);finite(a.angle,a.walk)
   integer(a.id,a.number,a.from,a.to,a.began,a.wait)
   ok(a.id>0&&a.id<=r.id&&!families.has(a.id));families.add(a.id)
   ok(a.number>0&&a.number<=4&&a.from>=0&&a.from<4&&a.to>=0&&a.to<4&&a.to!==a.from)
   ok(a.began>=r.started&&a.began<=s.tick&&a.wait>=0&&a.wait<=180)
   if(a.returning!==undefined)ok(typeof a.returning==='boolean')
   reserved[a.from]+=a.number
   if(!a.returning)reserved[a.to]+=a.number
   moving-=a.number
  }
  ok(moving===0)
  for(let i=0;i<4;i++)ok(s.towns[i].civic.households+reserved[i]<=90.000001)
  for(const b of r.annals){
   point(b);integer(b.side,b.from,b.to,b.count,b.tick)
   ok(b.tick>=r.started&&b.tick<=s.tick&&[0,1,2].includes(b.side)&&b.from>=-1&&b.from<4&&b.to>=-1&&b.to<4&&b.count>=0)
   ok(['settle','leave','return','exile','charter','restore','change'].includes(b.kind))
  }
  for(const side of [1,2] as const){
   const d=r.lines[side]
   integer(d.round);ok(d.round>0)
   if(d.lost!==undefined){integer(d.lost);ok(d.lost>=r.started&&d.lost<=s.tick)}
   if(d.capital!==undefined){integer(d.capital);ok(d.capital>0&&d.capital<s.next)}
   if(d.charter!==undefined){integer(d.charter);ok(d.charter>=0&&d.charter<4)}
   if(d.outside!==undefined)ok(typeof d.outside==='boolean')
  }
 }else ok(s.renewal===undefined)
 if(s.traffic){
  array(s.traffic,48)
  for(const a of s.traffic){
   point(a);point(a.previous);integer(a.town,a.target,a.launched,a.delay);finite(a.angle,a.walk,a.quantity)
   ok([1,2].includes(a.side)&&a.town>=0&&a.town<s.towns.length&&resources.includes(a.resource)&&['envoy','freight'].includes(a.kind))
  }
 }
 for(const n of s.notices){point(n);string(n.text);integer(n.tick);ok(['info','done','danger'].includes(n.type))}
 if(s.result){string(s.result.reason);integer(s.result.tick);ok([1,2].includes(s.result.side))}
 let lastTick=-1
 for(const h of s.history){
  array(h,rowSize);ok(h.length===5||h.length===rowSize);finite(...h)
  integer(h[0]);ok(h[0]>lastTick&&h[0]<=s.tick);lastTick=h[0]
 }
 return slot
}
export function validateTape(v:unknown):Tape{
 const film=v as Tape
 ok(film.format===format&&(film.digest===undefined||film.digest===2))
 string(film.title);string(film.date);string(film.hash)
 ok(/^[a-f0-9]{8}$/.test(film.hash))
 const s=film.initial
 validate({title:film.title,date:film.date,state:s,camera:{x:0,z:0,size:19,tilt:.8,yaw:0},groups:Array.from({length:10},()=>[]),sel:[],ready:false})
 integer(film.end);ok(film.end>=s.tick&&film.end-s.tick<=2e6)
 if(film.pins){
  array(film.pins,600)
  for(const v of film.pins){point(v);string(v.text);integer(v.tick);ok(v.tick>=s.tick&&v.tick<=film.end)}
 }
 let tick=s.tick
 array(film.entries,350000)
 for(const entry of film.entries){
  integer(entry.tick)
  ok(entry.tick>=tick&&entry.tick<=film.end&&(entry.side===1||entry.side===2))
  tick=entry.tick
  const cmd=entry.cmd
  if(entry.seat!==undefined)ok((entry.seat===1||entry.seat===2)&&s.options.table==='coop'&&entry.side===1)
  if(cmd.op==='regent')ok(s.options.renewal&&entry.side===1)
  if(cmd.op==='concede')ok(s.options.table)
  validateCommand(cmd,s.towns.length)
 }
 return film
}
function describe(s:Slot):Meta{return {region:s.state.options.region,swapStarts:s.state.options.swapStarts,experiment:s.experiment,backup:s.backup,date:s.date,age:s.state.teams[1].age,tick:s.state.tick}}
async function pack(s:Slot|Tape){
 const json=new Blob([JSON.stringify(s)],{type:'application/json'})
 if(typeof CompressionStream==='undefined')return json
 const bytes=await new Response(json.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
 return new Blob([bytes],{type:'application/gzip'})
}
async function unpack(b:Blob){
 const text=b.type==='application/gzip'?await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text():await b.text()
 return JSON.parse(text) as unknown
}
function get<T>(db:IDBDatabase,name:string,key:string){
 return new Promise<T|undefined>((resolve,reject)=>{
  const req=db.transaction(name).objectStore(name).get(key)
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
}
/** Data and metadata are committed atomically. The first browser-storage build
 * remains readable as a fallback. A failed write never erases a previous slot. */
export class Vault{
 meta:Record<string,Meta>={}
 pending=new Map<string,Promise<void>>()
 db?:IDBDatabase
 opened:Promise<void>
 constructor(){
  for(const key of ids){
   try{const raw=localStorage.getItem(prefix+key);if(raw){
    if(key==='replay'){
     const film=validateTape(JSON.parse(raw));this.meta[key]={age:0,tick:film.end,date:film.date}
    }else this.meta[key]=describe(validate(JSON.parse(raw)))
   }}catch{}
  }
  this.opened=this.init().catch(()=>{})
 }
 async init(){
  const db=this.db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const req=indexedDB.open('shanhe-zhulu',1)
   req.onupgradeneeded=()=>{req.result.createObjectStore('games');req.result.createObjectStore('index')}
   req.onsuccess=()=>resolve(req.result)
   req.onerror=()=>reject(req.error)
   req.onblocked=()=>reject(Error('storage busy'))
  })
  await Promise.all(ids.map(async key=>{
   const m=await get<Meta>(db,'index',key)
   if(m){string(m.date);integer(m.age,m.tick);ok(m.age>=0&&m.age<4);this.meta[key]=m}
  }))
 }
 async read(key:string){
  await this.opened
  await this.pending.get(key)
  const data=this.db&&await get<Blob>(this.db,'games',key)
  if(data)return validate(await unpack(data))
  const raw=localStorage.getItem(prefix+key)
  return raw?validate(JSON.parse(raw)):undefined
 }
 async readTape(){
  await this.opened
  await this.pending.get('replay')
  const data=this.db&&await get<Blob>(this.db,'games','replay')
  if(data)return validateTape(await unpack(data))
  const raw=localStorage.getItem(prefix+'replay')
  return raw?validateTape(JSON.parse(raw)):undefined
 }
 writeTape(s:Tape){return this.put('replay',s,{date:s.date,tick:s.end,age:0})}
 write(key:string,s:Slot){return this.put(key,s,describe(s))}
 private put(key:string,s:Slot|Tape,meta:Meta){
  const prev=this.pending.get(key)
  const task=(async()=>{
   await this.opened
   await prev?.catch(()=>{})
   const db=this.db
   if(db){
    const blob=await pack(s)
    await new Promise<void>((resolve,reject)=>{
     const tx=db.transaction(['index','games'],'readwrite')
     tx.objectStore('games').put(blob,key)
     tx.objectStore('index').put(meta,key)
     tx.oncomplete=()=>resolve()
     tx.onabort=()=>reject(tx.error)
    })
   }else localStorage.setItem(prefix+key,JSON.stringify(s))
   this.meta[key]=meta
  })()
  this.pending.set(key,task)
  const done=()=>{if(this.pending.get(key)===task)this.pending.delete(key)}
  task.then(done,done)
  return task
 }
}

/** This extra snapshot lives only in this browser tab, alongside the match
 * ticket. Keep it out of permanent save slots shared across tabs. */
export async function packTemporary(s:Slot){
 const blob=await pack(s)
 const bytes=new Uint8Array(await blob.arrayBuffer())
 let code=''
 for(let i=0;i<bytes.length;i+=8192)code+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return (blob.type==='application/gzip'?'g':'j')+btoa(code)
}
export async function unpackTemporary(raw:string){
 if(!raw||raw.length>16e6)throw Error('无法还原暂存')
 const bin=atob(raw.slice(1)),data=Uint8Array.from(bin,c=>c.charCodeAt(0))
 return validate(await unpack(new Blob([data],{type:raw[0]==='g'?'application/gzip':'application/json'})))
}
