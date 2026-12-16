import {Game} from '../game/game'
import {isStructure} from '../game/catalog'
import {settle} from '../game/counties'
import type {Options,Side} from '../game/world'
import type {Field} from './protocol'

/** Reconstruct the visible world from host-authored updates. This game is
 * display-only. The UI expects local players to wear jade, so when the guest
 * occupies the other city we also exchange the two board references. */
export function screenGame(options:Options,side:Side){
 const opts={...options}
 if(side===2){
  if(opts.swapStarts)delete opts.swapStarts
  else opts.swapStarts=true
 }
 const w=new Game(opts,undefined,'display')
 if(side===2){
  // The host transcript and lobby use absolute teams. Only the guest's
  // projected game, including buttons that consult the options, uses jade.
  const band=w.options.retinue
  w.options.retinue=w.options.rivalBand;w.options.rivalBand=band
 }
 return w
}
function fill(a:Uint8Array,runs:number[]){
 a.fill(0)
 for(let i=0;i<runs.length;i+=2)a.fill(1,runs[i],runs[i+1])
}
export function updateField(w:Game,f:Field){
 w.tick=f.tick
 if(f.beacons)w.beacons=f.beacons
 if(f.staff){w.teams[1]=f.staff[0];w.teams[2]=f.staff[1]}
 if(f.seen||f.sight)w.visibilityVersion++
 if(f.seen)fill(w.seen,f.seen)
 if(f.sight){
  fill(w.sight,f.sight)
  for(let i=0;i<w.seen.length;i++)w.seen[i]|=w.sight[i]
 }
 if(f.gone.length){
  for(const id of f.gone){
   const e=w.all.get(id)
   if(!e)continue
   if(isStructure(e.kind))w.mark(e,false)
   w.all.delete(id)
  }
  w.people=w.people.filter(e=>w.all.has(e.id))
  w.units=w.units.filter(e=>w.all.has(e.id))
  w.structures=w.structures.filter(e=>w.all.has(e.id))
 }
 for(const id of f.depleted){
  const n=w.nodes.get(id)
  if(n){w.markNode(n,false);w.nodes.delete(id)}
 }
 for(const n of f.sites){
  const old=w.nodes.get(n.id)
  if(!old||old.kind!==n.kind)w.markNode(n)
  else if(n.kind==='tree'&&old.sprout!==undefined)w.treeVersion++
  w.nodes.set(n.id,n)
 }
 for(const e of f.add)w.register(e)
 for(const [id,fields] of f.change){
  const e=w.all.get(id)
  if(!e)throw Error('缺少单位，等待完整战场')
  const pre=e.locked,turn=e.turn
  const record=e as unknown as Record<string,unknown>
  for(const [k,val] of Object.entries(fields)){
   if(val===null)delete record[k]
   else record[k]=val
  }
  if(e.kind==='gate'&&(pre!==e.locked||turn!==e.turn))w.mark(e)
 }
 if(f.memory){
  w.records.clear()
  for(const e of f.memory)w.records.set(e.id,e)
  w.topology++
 }
 if(f.towns){
  const redraw=f.towns.some((t,i)=>t.civic.lots.length!==w.towns[i]?.civic.lots.length)
  w.towns=f.towns
  if(redraw||f.fresh){settle(w,true);w.topology++}
 }
 const old=w.traffic
 w.traffic=f.traffic.map(v=>{
  const a=old.find(t=>t.kind===v.kind&&t.town===v.town&&t.side===v.side&&t.launched===v.launched)
  return a?Object.assign(a,v):v
 })
 if(f.notes)w.notices=f.notes
 if(f.embassy)w.embassy=f.embassy
 if(f.exchange!==undefined)w.exchange=f.exchange??undefined
 w.effects=f.effects
 if(f.history){
  if(f.resetHistory)w.history=f.history
  else w.history.push(...f.history)
 }
 if(f.controller&&w.manual?.id===f.controller.id){
  // Smooth locally entered movement between acknowledgements without
  // overwriting the key state currently held by this browser.
  w.manual.pace=f.controller.pace;w.manual.running=f.controller.running
 }else w.manual=f.controller
 w.result=f.result
 w.recount();w.reindex()
 if(f.population)w.counts=[0,...f.population]
}
