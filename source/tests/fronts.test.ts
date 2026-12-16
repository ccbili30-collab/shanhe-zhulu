import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/game'
import {boardFor,regions,revision} from '../src/game/geography'
import {N,dist,index} from '../src/game/land'
import {branch,muster} from '../src/game/sandbox'
import {Chronicle,Replay,fingerprint} from '../src/game/chronicle'
import {mission,prizeLocation} from '../src/game/match'
import {validateTape} from '../src/hud/vault'
import {soldier} from '../src/game/world'
import extra from '../src/game/regions.json'
import atlas from '../src/game/atlas.json'

test('public boards use a single generated revision, dry towns, and no survey data',()=>{
 assert.equal(revision,'public-layout-1')
 assert.equal(revision,atlas.revision)
 assert.equal(revision,extra.revision)
 const unique=new Set<string>()
 for(const key of regions){
  const geo=boardFor(key)
  assert.equal(geo.dem.length,N*N);assert.equal(geo.places.length,6)
  assert(geo.dem.every(x=>Number.isInteger(x) && x>0 && x<4096))
  assert(new Set(geo.dem).size>110)
  assert.deepEqual(geo.tiles,{})
  for(const [i,p] of geo.places.entries()){
   assert.equal(p.id,'game-'+key+'-'+i)
   assert.equal(p.ref,0);assert(!unique.has(p.id));unique.add(p.id)
   assert(p.x>10 && p.z>10 && p.x<N-10 && p.z<N-10)
   assert(p.lon>0 && p.lon<800 && p.lat>0 && p.lat<664)
   assert(geo.bank(p.x,p.z)>=(i===0||i===4?18:6))
   assert(!geo.cliff[index(p.x,p.z)] && !geo.water[index(p.x,p.z)])
   assert(geo.places.every(q=>q===p||dist(p,q)>21))
  }
 }
 assert.equal(unique.size,36)
})
for(const region of regions)test('land, water, troop routes and replay/restoration agree in '+region,()=>{
 const w=new Game({region,difficulty:'learn',climate:'living',opening:1})
 const {HOME,RIVAL,places}=w.geo
 assert.equal(w.nav.land,w.geo)
 assert.equal(w.geo.id,region)
 assert.equal(w.counts[1],19)
 assert(w.towns.every(t=>places.some(p=>dist(p,t)===0&&t.name===p.name)))
 assert.equal(w.structures.filter(e=>e.kind==='hall').length,2)
 assert(mission(w).includes(RIVAL.name))
 assert.deepEqual(prizeLocation(w),RIVAL)
 const hero=w.units.find(e=>e.kind==='liubei')!
 const gates=w.structures.filter(e=>e.kind==='gate')
 const net=w.nav.network(1),home=net[index(hero.x,hero.z)]
 assert(home>0)
 assert(places.every(t=>net[w.nav.nearest(t,1)]===home))
 assert(gates.every(e=>w.nav.pass(index(e.x,e.z),e.side)))
 for(const e of w.units)assert(w.nav.clear(e.x,e.z,e.side))
 for(const n of w.nodes.values())assert.equal(!!w.geo.water[index(n.x,n.z)],n.kind==='fish')
 const j=new Chronicle(w)
 const ids=w.units.filter(e=>e.side===1&&soldier(e)).map(e=>e.id)
 const goal=w.towns[1]
 const p={x:goal.x,z:goal.z}
 j.apply({op:'order',ids,intent:'walk',id:0,p})
 for(let i=0;i<131;i++)j.step()
 const saved=w.snapshot(),copy=new Game({},JSON.parse(JSON.stringify(saved)))
 assert.equal(copy.geo.id,region)
 const child=branch(w)
 assert.equal(child.geo.id,region);assert.equal(child.nav.land,w.geo)
 for(let i=0;i<171;i++)j.step()
 copy.run(171);assert.equal(fingerprint(copy),fingerprint(w))
 const play=new Replay(validateTape(JSON.parse(JSON.stringify(j.seal()))))
 play.to(250);play.to(37);play.to(302)
 assert(play.verified)
 assert.equal(play.world.geo.id,region)
 assert.equal(w.geo.HOME,HOME)
})
test('mismatched map on a save is rejected, observing another board cannot replace the original terrain',()=>{
 const w=new Game({region:'fu'})
 const snapshot=w.snapshot()
 const check=fingerprint(w)
 const t=new Chronicle(w).seal()
 t.initial.options.region='han'
 assert.throws(()=>validateTape(t))
 const other=new Game({region:'wei'})
 other.run(1)
 assert.notEqual(w.geo.water,other.geo.water)
 assert.equal(fingerprint(w),check)
 other.restore(snapshot)
 assert.equal(other.geo,w.geo)
 assert.equal(fingerprint(w),fingerprint(other))
})
test('a ten-thousand-person muster can find open ground on every front',()=>{
 for(const region of regions){
  const w=new Game({region,mode:'free',difficulty:'learn'})
  assert.equal(muster(w,10000),9962)
  assert.deepEqual(w.counts,[0,5000,5000])
  assert.equal(w.units.filter(e=>e.orders[0]?.act==='march').length,9962)
 }
})
