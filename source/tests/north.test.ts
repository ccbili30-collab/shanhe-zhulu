import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Game} from '../src/game/game'
import {Chronicle,fingerprint,Replay} from '../src/game/chronicle'
import {branch} from '../src/game/sandbox'
import {access,bookCap,finished,freshLoad,goods,held,knownBooks,march,nextFront,openRoute,packages,provision,reinforcements,returnFrom,rosterCap,suggested,total,tribute,used,validExpedition,volume,type Route,type Expedition} from '../src/game/north'
import {northlands as regions,type NorthRegion as Region} from '../src/game/geography'
import {validate,validateTape} from '../src/hud/vault'
import {index} from '../src/game/land'

function done(r:Route,f:Region){
 const w=new Game(march(suggested(r,f)))
 w.tick=510
 w.finish(1,'测试')
 return returnFrom(w)
}
const along=(...a:Region[])=>a.reduce(done,openRoute())
const slot=(w:Game)=>({title:'北征',date:'2026',state:w.snapshot(),sel:[],ready:true,groups:Array.from({length:10},()=>[]),camera:{x:22,z:15,yaw:.74,size:19,tilt:.88}})
test('route branches, optional detours and final handoff follow the atlas campaign',()=>{
 const r=openRoute()
 assert.deepEqual(regions.filter(f=>!access(r,f)),['chengdu'])
 const a=done(r,'chengdu')
 assert.equal(nextFront(a),'fu')
 assert.deepEqual(regions.filter(f=>!access(a,f)),['fu','jian'])
 for(const c of ['fu','jian'] as const){
  const b=done(a,c)
  assert.equal(nextFront(b),'han')
  assert(access(b,c))
  const d=done(b,'han')
  assert.equal(nextFront(d),'wei')
  const e=done(d,'wei')
  assert.equal(finished(e),true)
  assert.equal(e.legs.length,4)
  assert(regions.every(f=>!!access(e,f)))
  assert.throws(()=>march(suggested(e)))
 }
 assert.equal(along(...regions).legs.length,5)
 assert.equal(r.legs.length,0)
})
test('expedition resources, survivors and appointments are carried only from a win',()=>{
 const plan=suggested(openRoute())
 const w=new Game(march(plan))
 w.teams[1].roster!.liubei={earned:182,talents:['resolve','counsel'],wounded:500,resume:610}
 w.teams[1].tech.push('till','horse','drill','fleet')
 w.teams[1].stock.food+=2600
 for(const t of w.towns.slice(0,3))t.side=1
 w.tick=4305
 assert.deepEqual(returnFrom(w),openRoute())
 w.finish(1,'演练')
 const r=returnFrom(w),second=returnFrom(w)
 assert.equal(r.legs.length,1);assert.equal(r.legs[0].merit,2)
 assert.equal(r.retinue.length,4)
 assert.deepEqual(r.services.liubei,{earned:182,talents:['resolve','counsel']})
 assert.deepEqual(r.library,['till','drill','horse'])
 assert.equal(total(r),5)
 const b=suggested(r,'jian')
 assert.deepEqual(knownBooks(r,'jian'),['till','drill'])
 assert(!volume(b,-2))
 assert(volume(b,1))
 assert.deepEqual(b.books,['drill'])
 const opening=new Game(march(b))
 assert(opening.tech(1,'drill'))
 assert.equal(opening.teams[1].roster?.liubei?.earned,182)
 assert(opening.units.filter(e=>e.kind==='guard'&&e.side===1).every(e=>e.hp===opening.max(1,'guard')))
 opening.teams[1].roster!.liubei!.earned++
 opening.tick=300;opening.finish(2,'演练')
 assert.deepEqual(returnFrom(opening),{...r,losses:1})
 assert.deepEqual(second,returnFrom(w))
 assert.deepEqual(r,second)
 assert.equal(w.teams[1].roster?.liubei?.resume,610)
})
test('the physical roads change expedition supplies, capacity, research and enemy relief',()=>{
 const start=along('chengdu')
 const first=done(start,'fu'),second=done(start,'jian'),long=done(first,'jian')
 assert.equal(rosterCap(first),4);assert.equal(rosterCap(second),8)
 assert.equal(bookCap(long),1)
 assert.equal(bookCap(done(long,'han')),2)
 assert.equal(tribute(suggested(first)).gold,100)
 assert.equal(tribute(suggested(second)).wood,110)
 assert.equal(total(first),total(second)+1)
 assert(reinforcements(suggested(long)).number<reinforcements(suggested(first)).number)
 assert(held(long,'chengdu'));assert.equal(held(long,'wei'),false)
})
test('quartermaster enforces partial allocations and accounts for the actual opening',()=>{
 const e=suggested(openRoute())
 e.load=freshLoad()
 assert(!provision(e,'horse',-1))
 assert(provision(e,'horse',1))
 assert(!provision(e,'archers',1))
 assert.equal(used(e.load),2)
 const w=new Game(march(e))
 assert.equal(w.counts[1],23)
 assert.equal(w.units.filter(e=>e.side===1&&e.kind==='rider').length,3)
 const blank=new Game(march({...e,load:freshLoad()}))
 const rich=new Game(march({...e,load:{...freshLoad(),cart:2}}))
 assert.equal(rich.teams[1].stock.food-blank.teams[1].stock.food,300)
 assert.equal(rich.teams[1].stock.gold-blank.teams[1].stock.gold,120)
 for(const k of goods){
  const bad={...e,load:{...freshLoad(),[k]:packages[k].limit+1}}
  assert(!validExpedition(bad));assert.throws(()=>march(bad))
 }
})
test('all campaign openings place both companies in a connected free area with room for growth',()=>{
 for(const difficulty of ['calm','normal','bold'] as const){
  let r=openRoute(difficulty)
  for(const f of regions){
   const e=suggested(r,f)
   assert(validExpedition(e))
   const w=new Game(march(e))
   for(const s of [1,2] as const){
    const net=w.nav.network(s),h=net[w.nav.nearest(w.capital(s),s)]
    assert(w.counts[s]+4<=w.limits[s])
    for(const a of w.units.filter(a=>a.side===s)){
     assert(w.nav.clear(a.x,a.z,s))
     assert.equal(net[index(a.x,a.z)],h)
    }
   }
   validate(slot(w))
   w.finish(1,'测试');r=returnFrom(w)
  }
 }
})
test('reinforcements and tributes fire once on both sides of a checkpoint and replay',()=>{
 const w=new Game(march(suggested(along('chengdu','fu'),'han')))
 const event=reinforcements(w.options.north!)
 const expected=tribute(w.options.north!)
 w.run(1199)
 const gold=w.teams[1].stock.gold
 w.tickOnce()
 assert(w.teams[1].stock.gold-gold>=expected.gold)
 assert(w.notices.some(n=>n.text.includes('后方转运')))
 w.run(event.turn*10-w.tick-1)
 const journal=new Chronicle(w),save=validate(slot(w))
 const copy=new Game({},save.state)
 const before=w.units.filter(e=>e.side===2).length
 journal.step();copy.tickOnce()
 assert(w.units.filter(e=>e.side===2).length>=before+event.number)
 for(let i=0;i<40;i++){journal.step();copy.tickOnce()}
 assert.equal(fingerprint(w),fingerprint(copy))
 const tape=validateTape(JSON.parse(JSON.stringify(journal.seal('北征'))))
 const replay=new Replay(tape);replay.to(tape.end)
 assert(replay.verified)
 assert.equal(w.notices.filter(n=>n.text.includes('援军已至')).length,1)
 assert(!branch(w).options.north)
 assert(w.options.north)
})
test('invalid campaign histories, assignments and board changes cannot enter the vault',()=>{
 const marchPlan=suggested(along('chengdu','fu'))
 const w=new Game(march(marchPlan))
 const ok=slot(w);validate(ok)
 const corrupt=(change:(e:Expedition)=>void)=>{
  const bad=structuredClone(ok),e=bad.state.options.north!
  change(e);assert(!validExpedition(e));assert.throws(()=>validate(bad))
 }
 corrupt(e=>e.route.legs.reverse())
 corrupt(e=>e.route.legs[0].merit=9)
 corrupt(e=>e.route.services.liang.talents=['stride','stride'])
 corrupt(e=>e.route.retinue.push('rider'))
 corrupt(e=>e.load.cart=55)
 corrupt(e=>e.books.push('horse'))
 corrupt(e=>e.region='wei')
 ok.state.options.region='wei';assert.throws(()=>validate(ok))
})
