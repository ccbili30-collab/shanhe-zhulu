import {test} from 'node:test'
import assert from 'node:assert/strict'
import {branch,muster} from '../src/game/sandbox'
import {Game} from '../src/game/game'
import {fingerprint} from '../src/game/chronicle'
import {index} from '../src/game/land'
import {moveBy} from '../src/game/movement'
import {issue} from '../src/game/orders'
import {Paths} from '../src/game/path'

test('large formations have distinct reachable slots after projection around a river, forests and mountains',()=>{
 const w=branch(new Game())
 muster(w,10000)
 for(const side of [1,2] as const){
  const a=w.units.filter(e=>e.side===side&&e.orders[0]?.act==='march')
  assert(a.length>4900)
  const net=w.nav.network(side)
  const slots=a.map(e=>{
   const q=e.orders[0].to
   assert.equal(net[index(q.x,q.z)],net[index(e.x,e.z)])
   return index(q.x,q.z)
  })
  assert.equal(new Set(slots).size,a.length)
 }
 for(let i=0;i<18;i++){
  w.tickOnce()
  assert(Math.max(...w.nav.load)<=7)
 }
 assert.equal(w.counts[1]+w.counts[2],w.units.length)
})
test('opposite friendly ranks pass through a full corridor without teleporting or abandoning orders',()=>{
 const w=new Game({difficulty:'learn'})
 const x=69,z=113
 assert(w.nav.clear(x,z,1)&&w.nav.clear(x+1,z,1))
 const a=w.spawn(1,'guard',{x:x+.43,z}),b=w.spawn(1,'guard',{x:x+.57,z})
 issue(w,[a],{x:x+1,z});issue(w,[b],{x,z})
 for(let i=0;i<3;i++){
  w.spawn(1,'pike',{x,z});w.spawn(1,'pike',{x:x+1,z})
 }
 w.reindex();a.stuck=b.stuck=3
 const ax=a.x,bx=b.x
 assert(moveBy(w,a,.142,0))
 assert.equal(a.x,ax)
 assert(moveBy(w,b,-.142,0))
 assert.equal(a.x,ax+.142);assert.equal(b.x,bx-.142)
 assert(a.walking&&b.walking)
 assert(a.orders[0]&&b.orders[0])
})
test('a cold path cache reproduces a running formation and partial pursuit',()=>{
 const w=branch(new Game())
 muster(w,1234)
 w.run(94)
 const b=new Game({},JSON.parse(JSON.stringify(w.snapshot())))
 w.run(116);b.run(116)
 assert.equal(fingerprint(w),fingerprint(b))
})
test('subcell targets may share a hash key but their stopping rings must be distinct',()=>{
 const p=new Paths()
 const actor={x:10,z:124}
 for(const q of [{x:26.1,z:109.756},{x:26.2,z:110.18},{x:26.2,z:109.94}]){
  const c=new Paths()
  for(const r of [.28,.85,4.12,4.14])assert.deepEqual(p.next(actor,q,1,0,r),c.next(actor,q,1,0,r))
 }
})
