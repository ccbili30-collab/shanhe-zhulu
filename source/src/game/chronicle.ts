import {Game} from './game'
import {dispatch,type Command,type Response} from './dispatch'
import {type Side,type Snapshot,type Notice} from './world'

export const format='zhulu.public.1'
export type Entry={tick:number,side:Side,seat?:Side,cmd:Command}
export type Tape={format:string,digest?:2,title:string,date:string,initial:Snapshot,entries:Entry[],end:number,hash:string,pins?:Notice[]}
type Checkpoint={state:Snapshot,cursor:number,manual:Game['manual'],partner?:Game['partner']}

// Old exported tapes used insertion order, which is retained for reading only.
function legacy(w:Game){
 let value=2166136261
 const state=JSON.stringify([w.tick,w.rng,w.next,w.teams,w.towns,w.traffic,w.story,...(w.beacons?[w.beacons]:[]),...(w.options.north?[w.options.north]:[]),...(w.exchange?[w.exchange]:[]),w.people,[...w.nodes.values()],w.result])
 for(let i=0;i<state.length;i++)value=Math.imul(value^state.charCodeAt(i),16777619)
 return (value>>>0).toString(16).padStart(8,'0')
}
/** Hash object keys in a fixed order. JSON drops undefined properties, so a
 * future assignment after loading can change insertion order, even if no
 * game value changed. Sequence order is significant for all arrays / maps. */
export function fingerprint(w:Game){
 let value=2166136261
 function put(n:number){value=Math.imul(value^n,16777619)}
 function text(s:string){
  put(s.length)
  for(let i=0;i<s.length;i++)put(s.charCodeAt(i))
 }
 function visit(v:unknown){
  if(v==null){put(1);return}
  if(typeof v==='number'){put(2);text(String(v));return}
  if(typeof v==='string'){put(3);text(v);return}
  if(typeof v==='boolean'){put(v?4:5);return}
  if(v instanceof Uint8Array){
   put(6);put(v.length)
   for(let i=0;i<v.length;i++)put(v[i])
   return
  }
  if(Array.isArray(v)){
   put(7);put(v.length)
   for(let i=0;i<v.length;i++)visit(v[i])
   return
  }
  put(8)
  const o=v as Record<string,unknown>
  for(const key of Object.keys(o).sort())if(o[key]!==undefined){
   text(key);visit(o[key])
  }
  put(0)
 }
 visit([w.options,w.tick,w.rng,w.next,w.lastNode,w.teams,w.towns,w.traffic,w.story,w.beacons,w.exchange,
  ...(w.renewal?[w.renewal]:[]),...(w.playbook?[w.playbook]:[]),...(w.pasture?[w.pasture]:[]),...(w.embassy?[w.embassy]:[]),...(w.exchanges.length?[w.exchanges]:[]),w.people,[...w.nodes.values()],w.result,w.seen,w.seenRival,w.sight,w.sightRival,[...w.records.values()],
  [...w.recordsRival.values()],[...w.remnants.values()]])
 return (value>>>0).toString(16).padStart(8,'0')
}
export class Chronicle{
 initial:Snapshot
 entries:Entry[]=[]
 input=['','','']
 pins:Notice[]=[]
 private last?:Notice
 constructor(public world:Game){
  this.initial=world.snapshot()
  this.last=world.notices[0]
 }
 apply(cmd:Command,side:Side=1,seat:Side=side):Response{
  const w=this.world,r=dispatch(w,cmd,side,seat)
  if(r.n){
   this.entries.push({cmd:structuredClone(cmd),side,seat:seat===side?undefined:seat,tick:w.tick})
   if(cmd.op==='manual')this.input[seat]=''
  }
  return r
 }
 step(){
  const w=this.world
  for(const seat of [1,2] as const){
   const m=w.controller(seat)
   if(!m)continue
   const side=w.all.get(m.id)?.side??1
   const {x,z,yaw,attack,sprint,lock}=m
   const key=[x,z,yaw,attack,sprint,lock].join('/')
   if(key!==this.input[seat]){
    this.entries.push({side,seat:seat===side?undefined:seat,tick:w.tick,cmd:{op:'drive',x,z,yaw,attack,sprint,lock}})
    this.input[seat]=key
   }
  }
  w.tickOnce()
  const n=w.notices[0]
  if(n&&n!==this.last){
   this.last=n
   if(n.type==='danger'||/晋升|归附|易主|入藏|九重台/.test(n.text)){
    const prev=this.pins.at(-1)
    if(!prev||n.tick-prev.tick>=100||n.text.startsWith('晋升'))this.pins.push({...n})
    if(this.pins.length>600)this.pins.shift()
   }
  }
 }
 seal(title='成都初定'):Tape{
  return {format,digest:2,title,date:new Date().toLocaleString('zh-CN',{hour12:false}),initial:this.initial,entries:this.entries.slice(),end:this.world.tick,pins:this.pins.slice(),hash:fingerprint(this.world)}
 }
}
export class Replay{
 world:Game
 cursor=0
 private cache:Checkpoint[]=[]
 verified?:boolean
 constructor(public tape:Tape){
  this.world=new Game({},tape.initial)
  this.applyPending()
 }
 get finished(){return this.world.tick>=this.tape.end||!!this.world.result}
 private applyPending(){
  const w=this.world
  while(this.cursor<this.tape.entries.length&&this.tape.entries[this.cursor].tick<=w.tick){
   const e=this.tape.entries[this.cursor++]
   dispatch(w,e.cmd,e.side,e.seat)
  }
  if(this.finished&&this.verified===undefined)this.verified=(this.tape.digest===2?fingerprint(w):legacy(w))===this.tape.hash
 }
 step(){
  if(this.finished)return
  const w=this.world
  w.tickOnce();this.applyPending()
  if(!this.finished&&(w.tick-this.tape.initial.tick)%600===0&&!this.cache.some(q=>q.state.tick===w.tick)){
   // Avoid retaining many copies of a massive formation.
   this.cache.push({state:w.snapshot(),cursor:this.cursor,manual:structuredClone(w.manual),partner:structuredClone(w.partner)})
   if(this.cache.length>(w.people.length>2500?2:w.people.length>500?6:14))this.cache.shift()
  }
 }
 beginSeek(tick:number){
  const from=this.cache.filter(q=>q.state.tick<=tick).sort((a,b)=>b.state.tick-a.state.tick)[0]
  if(this.world.tick<=tick&&this.world.tick>=(from?.state.tick??0))return
  this.verified=undefined
  this.world=new Game({},from?.state??this.tape.initial)
  this.world.manual=structuredClone(from?.manual);this.world.partner=structuredClone(from?.partner)
  this.cursor=from?.cursor??0
  this.applyPending()
 }
 to(tick:number){
  this.beginSeek(tick)
  while(!this.finished&&this.world.tick<tick)this.step()
 }
}
