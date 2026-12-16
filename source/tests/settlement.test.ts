import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/game'
import {Chronicle,Replay,fingerprint} from '../src/game/chronicle'
import {rebuild,mandate} from '../src/game/settlement'
import {validateCommand} from '../src/game/command'
import {validateTape} from '../src/hud/vault'
import {regions} from '../src/game/geography'
import {spec} from '../src/game/catalog'
import {dist2,cell,spiral,pos} from '../src/game/land'
import {stop} from '../src/game/orders'
const civil=(w:Game)=>w.units.filter(e=>e.kind==='worker'&&e.side===1)
const buildings=(w:Game)=>w.structures.filter(b=>b.side===1)
const halls=(w:Game)=>buildings(w).filter(e=>e.kind==='hall')
function remove(w:Game){
 for(const e of halls(w))e.hp=0
 w.removeDead();w.reindex();w.reveal()
}
test('the last hall still decides the battle in a competitive game',()=>{
 const w=new Game({governor:true,difficulty:'learn',supply:'treasury'})
 remove(w);w.run(55)
 assert.equal(w.result?.side,2)
 assert.equal(halls(w).length,0)
})
test('paid reconstruction leaves supplies unchanged while unfinished, then completes and survives loading',()=>{
 const w=new Game({mode:'free',difficulty:'learn',governor:true})
 const old=halls(w)[0],balance={...w.teams[1].stock}
 remove(w)
 rebuild(w,1,buildings(w),civil(w))
 const newHall=halls(w)[0]
 assert(newHall)
 assert.deepEqual(pos(newHall),pos(old))
 assert.equal(w.teams[1].stock.wood,balance.wood-spec.hall.cost.wood!)
 assert.equal(w.teams[1].stock.stone,balance.stone-spec.hall.cost.stone!)
 for(const e of civil(w))stop(e)
 const copy=new Game({},JSON.parse(JSON.stringify(w.snapshot())))
 copy.run(420);w.run(420)
 assert.equal(newHall.build,1);assert.equal(fingerprint(w),fingerprint(copy))
 assert.equal(halls(w).length,1)
})
test('a hostile present at the old seat causes relocation away from that point',()=>{
 const w=new Game({mode:'free',difficulty:'learn'})
 const old=halls(w)[0]
 remove(w)
 w.spawn(2,'guard',old)
 const target=cell(spiral({x:32,z:100},36,k=>dist2(cell(k),old)>25**2&&!w.canPlace('hall',cell(k),1,false)))
 for(const e of civil(w)){Object.assign(e,pos(target));stop(e)}
 w.reindex();w.reveal()
 rebuild(w,1,buildings(w),civil(w))
 const hall=halls(w)[0]
 assert(hall&&dist2(hall,old)>14**2)
 assert(w.visible(hall))
})
test('without the materials to rebuild, store what workers gather in a real warehouse',()=>{
 const w=new Game({mode:'free',difficulty:'learn',governor:true})
 remove(w)
 for(const d of buildings(w).filter(e=>e.kind==='depot'))d.hp=0
 w.removeDead();w.reindex();w.reveal()
 const stock=w.teams[1].stock
 Object.assign(stock,{wood:0,stone:0,gold:0})
 rebuild(w,1,buildings(w),civil(w))
 assert(!halls(w).length&&!buildings(w).some(e=>e.kind==='depot'))
 stock.wood=spec.depot.cost.wood!
 rebuild(w,1,buildings(w),civil(w))
 assert.equal(stock.wood,0)
 assert(buildings(w).some(e=>e.kind==='depot'))
 w.run(3000)
 assert(halls(w).some(h=>h.build===1))
 assert(w.teams[1].stats.earned.wood>=spec.hall.cost.wood!)
 assert(w.teams[1].stats.earned.stone>=spec.hall.cost.stone!)
})
test('the advisor preserves the military chain of command, and validates assignments in replays',()=>{
 const w=new Game({mode:'free',difficulty:'learn',opening:1,supply:'rich'})
 const log=new Chronicle(w)
 assert.equal(mandate(w,1),'expand')
 for(const plan of ['granary','bastion','balanced','expand','manual'] as const){
  assert.equal(log.apply({op:'mandate',plan}).n,1)
  assert.equal(w.teams[1].auto,plan!=='manual')
  if(plan!=='manual')assert.equal(mandate(w,1),plan)
  for(let i=0;i<200;i++)log.step()
 }
 assert(!w.teams[1].wave)
 assert(!w.units.some(e=>e.side===1&&e.kind==='guard'&&e.orders.length))
 const exportData=()=>JSON.parse(JSON.stringify(log.seal()))
 const replay=new Replay(validateTape(exportData()))
 replay.to(w.tick);assert(replay.verified)
 assert.throws(()=>validateCommand({op:'mandate',plan:'constructor'},4))
 const bad=exportData();bad.initial.teams[2].mandate='constructor'
 assert.throws(()=>validateTape(bad))
})
for(const region of regions)test('settlers build a connected second hall on '+region,()=>{
 const w=new Game({region,mode:'free',difficulty:'learn',governor:true,opening:2,supply:'treasury'})
 for(let i=0;i<19&&!halls(w).some(b=>b.build===1&&dist2(b,w.geo.HOME)>=23**2);i++)w.run(160)
 const second=halls(w).find(b=>b.build===1&&dist2(b,w.geo.HOME)>=23**2)
 assert(second)
 const net=w.nav.network(1)
 assert.equal(net[w.nav.nearest(w.geo.HOME,1)],net[w.nav.nearest(second,1)])
 assert(civil(w).some(e=>dist2(e,second)<225))
})
