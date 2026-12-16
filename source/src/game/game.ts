import {newEmbassy,canUnite,courier,marketOf} from './envoys'
import {pastureStep,grazing} from './grazing'
import {resolveRules} from './playbook'
import {bandPulse} from './bands'
import {dash} from './maneuver'
import {dispatchColumn,northEvents} from './north'
import {clearLimits,balance} from './market'
import {record} from './report'
import {ecology} from './seasons'
import {contest,openMatch} from './match'
import {retire} from './service'
import {steer} from './ride'
import {startStory,progressStory} from './campaign'
import {counties,traffic,influence} from './counties'
import {isHero,isStructure,mobile} from './catalog'
import {cell,index,pos,spiral} from './land'
import {dist2} from './land'
import {World,TICK,opposed,type Options,type Snapshot,type Side} from './world'
import {contacts,showFlights} from './engagement'
import {act,sentry} from './battle'
import {separate} from './movement'
import {deploy,queue} from './orders'
import {progress} from './economy'
import {scenario} from './scenario'
import {renewal,succession,migrate} from './renewal'
import {govern} from './ai'
export class Game extends World{
 constructor(opts:Partial<Options>={},save?:Snapshot,display?:'display'){
  super(save?.options??opts)
  if(display)return
  if(save){this.restore(save);showFlights(this);return}
  scenario(this);openMatch(this);dispatchColumn(this);startStory(this)
  if(this.options.renewal)renewal(this,true)
  if(canUnite(this.options))this.openConcord()
  if(this.options.grazing)grazing(this)
  record(this)
 }
 private openConcord(){
  this.embassy=newEmbassy(this.tick)
  const before=this.notices.slice()
  for(const s of this.cityOrder){
   const city=this.capital(s)
   const seat=this.towns.filter(t=>!t.side).sort((a,b)=>dist2(city,a)-dist2(city,b))[0]
   if(seat)influence(this,seat,s===1?12:-12)
   const b=marketOf(this,s)
   if(!b)continue
   const net=this.nav.network(s),worker=this.units.find(a=>a.side===s&&a.kind==='worker')!
   const source=net[index(worker.x,worker.z)]
   const k=spiral(b,10,j=>net[j]===source&&!this.nav.occupied[j]&&!this.villages[j]&&!this.buckets[j].length)
   if(k>=0)this.spawn(s,'trader',cell(k))
  }
  this.notices=before
  this.reindex();this.recount();this.reveal()
 }
 removeDead(){
  let removed=false
  for(const e of this.people)if(e.hp<=0&&this.all.has(e.id)){
   removed=true
   if(e.id===this.manual?.id)this.manual=undefined
   if(e.id===this.partner?.id)this.partner=undefined
   if(isStructure(e.kind)){
    this.mark(e,false)
    if(e.kind==='school'){this.teams[e.side].relics-=e.left}
   }
   if(e.host){const host=this.all.get(e.host);if(host)host.inside=host.inside.filter(i=>i!==e.id)}
   if(e.inside.length){
    deploy(this,e)
    for(const id of e.inside){const u=this.all.get(id);if(u){const k=this.nav.nearest(e,u.side,32);if(k>=0){Object.assign(u,cell(k));u.previous=pos(u);u.host=0}else u.hp=0}}
   }
   const relics=e.kind==='school'?e.left:e.relic?1:0
   for(let i=0;i<relics;i++){
    const k=spiral(e,8,j=>this.nav.pass(j,1)&&!this.nav.occupied[j])
    if(k>=0){const p=cell(k);this.addNode('relic',p.x,p.z)}
   }
   this.fx('collapse',e,e,e.side)
   this.teams[e.side].stats.lost++
   if(isHero(e.kind))retire(this,e)
   this.all.delete(e.id)
  }
  if(!removed)return
  this.people=this.people.filter(e=>e.hp>0);this.units=this.units.filter(e=>e.hp>0);this.structures=this.structures.filter(e=>e.hp>0)
  this.recount()
 }
 finish(s:Side,reason:string){
  if(s===1&&this.story&&this.story.chapter<3)return
  if(!this.result&&this.options.mode!=='free')this.result={side:s,reason,tick:this.tick}
 }
 second(){
  clearLimits(this)
  for(const b of this.structures)if(b.loop&&!b.queue.length)queue(this,b,b.loop)
  for(const s of [1,2] as const){
   const t=this.teams[s]
   const halls=this.structures.filter(e=>e.kind==='hall'&&e.side===s&&e.build>=1)
   if(!halls.length&&!this.structures.some(b=>b.side===s&&b.kind==='hall'))this.finish(opposed(s),this.capital(s).name+'一方失去全部府衙')
   if(this.tech(s,'levy')){this.gain(s,'food',halls.length*3);this.gain(s,'gold',halls.length)}
   if(t.relics)this.gain(s,'gold',t.relics*(this.tech(s,'court')?3:2))
   if(this.tech(s,'hospice'))for(const a of this.units)if(a.side===s&&a.host&&this.all.get(a.host)?.kind!=='ferry')a.hp=Math.min(this.max(s,a.kind),a.hp+5)
   if(this.tick%30===0&&this.tech(s,'medicine'))for(const e of this.units)if(e.side===s)e.hp=Math.min(this.max(e.side,e.kind),e.hp+1)
   if(this.options.pilot||s===2&&this.options.difficulty!=='learn')balance(this,s)
   if(this.tick%20===0&&(t.auto||this.options.pilot||s===2&&this.options.difficulty!=='learn'))govern(this,s)
  }
  for(const e of this.units)if((e.morale??0)>this.tick)e.hp=Math.min(this.max(e.side,e.kind),e.hp+2)
  for(const e of this.structures)if(this.options.glory!==false&&e.kind==='wonder'&&e.until&&e.until<=this.tick)this.finish(e.side,'九重台守成')
  for(const liu of this.units)if(liu.kind==='liubei'&&!liu.host)this.nearby(liu,5.8,e=>{if(e.side===liu.side&&mobile(e.kind))e.hp=Math.min(this.max(e.side,e.kind),e.hp+1.45)})
  if(this.options.rivals){
   // Local labor supervision expires when the governor marches away or
   // the last nearby hall is lost. Workers still carry and deposit grain.
   const chief=this.units.find(a=>a.kind==='shen'&&a.hp>0&&!a.host)
   if(chief&&this.structures.some(b=>b.kind==='hall'&&b.side===chief.side&&b.build>=1&&dist2(b,chief)<=64)){
    this.nearby(chief,12,a=>{if(a.side===chief.side&&a.kind==='worker')a.supervised=this.tick+TICK})
   }
  }
  if(this.options.retinue||this.options.rivalBand)bandPulse(this)
  counties(this);succession(this)
  ecology(this)
  northEvents(this)
  progressStory(this)
  contest(this)
  if(this.tick%(10*TICK)===0||this.result)record(this)
 }
 tickOnce(){
  if(this.result)return
  this.tick++
  if(this.embassy)courier(this)
  if(this.result){record(this);return}
  this.effects=this.effects.filter(f=>f.type!=='flight'&&this.tick-f.start<=(f.fallen?21:13))
  this.reindex()
  if(this.exchanges.length)contacts(this)
  for(const e of this.structures)if(e.hp>0){
   if(e.cool>0)e.cool--
   if(e.queue.length)progress(this,e)
   sentry(this,e)
  }
  for(const e of this.units)if(!e.host&&e.hp>0){
   e.previous.x=e.x;e.previous.z=e.z;e.walking=false;e.working=false
   if(e.cool>0)e.cool--
   if(e.id===this.manual?.id)steer(this,e,this.manual)
   else if(e.id===this.partner?.id)steer(this,e,this.partner)
   else if(!e.rhythm?.burst||!dash(this,e))act(this,e)
   separate(this,e)
  }
  traffic(this);migrate(this)
  this.removeDead()
  if(this.exchanges.length)showFlights(this)
  if(this.tick%4===0)this.reveal()
  if(this.pasture)pastureStep(this)
  if(this.tick%TICK===0)this.second()
  if(this.playbook){
   resolveRules(this)
   if(this.result)record(this)
  }
 }
 run(ticks:number){for(let i=0;i<ticks&&!this.result;i++)this.tickOnce()}
}
