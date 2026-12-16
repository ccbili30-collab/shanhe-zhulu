import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/game'
import {merits,setup,goals,chapters} from '../src/game/campaign'
import {dispatch} from '../src/game/dispatch'
import {dist,pos,cell,spiral,align,HOME} from '../src/game/land'
import {branch} from '../src/game/sandbox'
import {expedition} from '../tools/expedition'
import {validateTape} from '../src/hud/vault'
import {Chronicle,Replay} from '../src/game/chronicle'

for(const path of [0,1] as const){
 test('chapter I / '+path+' — workers build a fourth house, governance fulfills the city contracts',()=>{
  const w=new Game(setup(0,path)),log=new Chronicle(w)
  const hall=w.structures.find(e=>e.kind==='hall'&&e.side===1)!
  const house=spiral(HOME,15,i=>!w.canPlace('house',align(cell(i),2),1))
  const u=w.units.find(e=>e.kind==='worker'&&e.side===1)!
  assert(log.apply({op:'build',kind:'house',ids:[u.id],plan:[align(cell(house),2)],append:false,turn:0}).n)
  assert(log.apply({op:'action',name:'auto',ids:[hall.id]}).n)
  while(!w.result&&w.tick<8400)log.step()
  assert.equal(w.result?.side,1)
  assert(goals(w).every(o=>o.done))
  assert(merits(w).stars>=1)
  if(!path){
   const m=new Replay(validateTape(JSON.parse(JSON.stringify(log.seal()))))
   m.to(w.tick);assert(m.verified)
  }
 })
 test('chapter II / '+path+' — visit and improve a friendly county and wait for deliveries from three counties',()=>{
  const w=new Game(setup(1,path)),log=new Chronicle(w)
  const lord=w.units.find(e=>e.kind==='liubei')!
  for(let i=0;i<4;i++)assert(log.apply({op:'county',order:'envoy',i}).n)
  log.apply({op:'order',ids:[lord.id],id:0,p:pos(w.towns[0]),intent:'walk'})
  while(w.tick<520)log.step()
  const i=w.towns.findIndex(a=>a.side===1)
  assert(log.apply({op:'county',i,order:'improve'}).n)
  while(!w.result&&w.tick<3400)log.step()
  assert.equal(w.result?.side,1)
  assert.equal(w.story?.visit,0)
  assert(w.story!.received!.length>=3)
  const m=new Replay(validateTape(log.seal()))
  m.to(w.tick);assert(m.verified)
 })
 test('chapter III / '+path+' — two bearers return real seals and hold the academy after reload',()=>{
  const w=new Game(setup(2,path))
  const party=w.units.filter(e=>e.side===1&&(e.kind==='healer'||e.kind==='liang'))
  const n=Math.min(3,party.length)
  for(let i=0;i<n;i++)dispatch(w,{op:'county',order:'envoy',i})
  w.run(430)
  for(let i=0;i<n;i++){
   const seal=[...w.nodes.values()].find(o=>o.kind==='relic'&&dist(o,w.towns[i])<4)!
   assert(w.visible(seal))
   dispatch(w,{op:'order',ids:[party[i].id],id:seal.id,p:pos(seal),intent:'smart'})
  }
  w.run(905)
  const h=new Game({},JSON.parse(JSON.stringify(w.snapshot())))
  h.run(3500)
  assert.equal(h.result?.side,1)
  assert(h.teams[1].relics>=2);assert(h.tick-h.story!.sealFrom!>=1200)
 })
 test('chapter IV / '+path+' — standard production and visible targets win the final campaign',()=>{
  const s=expedition('normal',214,false,path)
  assert.equal(s.result?.side,1)
 })
}
test('campaign deadlines end the chapter, branching frees the editor from chapter rules',()=>{
 const w=new Game(setup(1,0)),copy=branch(w)
 assert(!copy.story)
 w.options.difficulty='learn'
 w.run(chapters[1].limit*10+1)
 assert.equal(w.result?.side,2)
 assert.equal(w.result?.reason,'期限已至，尚有约定未成')
 assert.equal(merits(w).stars,0)
})
test('a proposed riverside market leaves the route map intact when a narrow bank would close',()=>{
 const w=new Game(setup(0,0))
 const before=w.nav.network(1)
 const footprint=w.nav.block.slice()
 const bank={x:73,z:96}
 assert(!w.canPlace('market',bank,1))
 assert(w.nav.divides(bank,3,1))
 assert(!w.nav.divides({x:73,z:98},3,1))
 assert.equal(w.nav.network(1),before)
 assert.deepEqual(w.nav.block,footprint)
 w.teams[1].auto=true
 w.run(3200)
 assert(!w.notices.some(n=>n.text.includes('没有可达')))
})
