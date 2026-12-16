import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/game'
import {regions} from '../src/game/geography'
import {index,cell} from '../src/game/land'
import {bridgeProfile} from '../src/game/deck'
import {landings,survey} from '../src/game/landing'
import {stow} from '../src/view/rigging'
import {fingerprint} from '../src/game/chronicle'

test('the six maps protect both banks for either faction, including Hanzhong with a fortified opening',()=>{
 for(const region of regions){
  const game=new Game({region,terrain:'groves',seed:59814,opening:3,army:'army',rivals:true})
  for(const s of [1,2] as const){
   const net=game.nav.network(s),start=net[game.nav.nearest(game.capital(s),s)]
   assert(start)
   for(const b of game.geo.bridges){
    assert.equal(net[index(b.x,b.z)],start)
    for(const v of [-1,0,1])for(const dir of [-1,1]){
     const reach=(b.r+1.25)*dir
     const k=index(b.x+(b.alongZ?v:reach),b.z+(b.alongZ?-reach:v))
     assert.equal(net[k],start,region+' '+s+' '+k)
    }
   }
  }
  const rebuilt=new Game({},game.snapshot())
  assert.equal(fingerprint(game),fingerprint(rebuilt))
 }
})
test('survey displaces resource obstructions without deleting their type, quantity, identity or advancing the seed',()=>{
 const w=new Game({seed:809,region:'han'})
 const mask=landings(w.geo),rng=w.rng
 const people=new Set(w.units.map(u=>index(u.x,u.z)))
 let count=0
 for(const [i,q] of mask.entries()){
  if(!q||people.has(i)||w.nav.occupied[i])continue
  const p=cell(i)
  const a=w.addNode(count%2===0?'rock':'tree',p.x,p.z,83)
  if(a&&++count===15)break
 }
 assert.equal(count,15)
 const record=()=>[...w.nodes.values()].map(n=>[n.id,n.kind,n.left])
 const before=record()
 survey(w,people)
 assert.deepEqual(record(),before);assert.equal(w.rng,rng)
 for(const [i,q] of mask.entries())if(q)assert(!w.nav.block[i]||w.nav.occupied[i]>0)
 for(const n of w.nodes.values())assert.equal(w.nav.occupied[index(n.x,n.z)],n.id)
})
test('rendered bridge profile, unit placement and animated mast phase track each other through all crossings',()=>{
 let count=0
 for(const region of regions){
  const w=new Game({region})
  for(const [i,b] of w.geo.bridges.entries()){
   count++
   const profile=bridgeProfile(b,w.geo.ground)
   for(const d of [-1,-.731,0,.64,1]){
    const p=b.r*d
    for(const v of [-1,0,1]){
     const x=b.x+(b.alongZ?v:p),z=b.z+(b.alongZ?-p:v)
     assert(Math.abs(profile.level(p)-w.geo.height(x,z))<1e-6)
     assert.equal(stow(w.geo,x,z),-1.75-i)
    }
   }
  }
 }
 assert.equal(count,51)
})
