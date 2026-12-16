import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/game'
import {Chronicle,Replay,fingerprint} from '../src/game/chronicle'
import {dispatch} from '../src/game/dispatch'
import {validateTape} from '../src/hud/vault'
import {pos,dist,cell,spiral,HOME,area,type Point} from '../src/game/land'
import {issue,stop} from '../src/game/orders'
import {spec} from '../src/game/catalog'
function clearing(){
 const w=new Game({difficulty:'learn'})
 for(let z=14;z<=145;z+=2)for(let x=14;x<=145;x+=2){
  const p={x,z}
  if(w.people.some(e=>dist(e,p)<21)||w.towns.some(e=>dist(e,p)<20))continue
  if(area(p,13).some(i=>!w.nav.pass(i,1)||w.nav.occupied[i]))continue
  const at=(dx:number,dz:number)=>({x:p.x+dx,z:p.z+dz})
  return {w,at}
 }
 throw new Error('no open space')
}
const refresh=(w:Game)=>{w.recount();w.reindex();w.reveal()}
test('a patrol visits all shifted points and its starting point repeatedly, then releases to a move',()=>{
 const {w,at}=clearing()
 const origin=at(-4,-4),a=w.spawn(1,'guard',origin)
 const points=[at(4,-4),at(4,4),at(-4,4)]
 refresh(w)
 const j=new Chronicle(w)
 const patrol=(p:Point)=>j.apply({op:'order',intent:'patrol',p,append:true,id:0,ids:[a.id]})
 points.forEach(p=>assert.equal(patrol(p).n,1))
 const seen:number[]=[]
 for(let i=0;i<375;i++){
  j.step()
  const n=[...points,origin].findIndex(p=>dist(a,p)<.31)
  if(n>=0&&seen.at(-1)!==n)seen.push(n)
 }
 assert.deepEqual(seen.slice(0,9),[3,0,1,2,3,0,1,2,3])
 assert.equal(a.orders.length,4)
 assert.equal(j.apply({op:'order',intent:'walk',p:at(0,0),append:true,id:0,ids:[a.id]}).n,1)
 for(let i=0;i<220;i++)j.step()
 assert.equal(a.orders.length,0);assert(dist(a,at(0,0))<=.35)
 const film=new Replay(validateTape(JSON.parse(JSON.stringify(j.seal()))))
 film.to(380);film.to(44);film.to(film.tape.end);assert(film.verified)
})
test('order trimming does not interrupt an active command and group pacing is optional',()=>{
 const {w,at}=clearing()
 const a=w.spawn(1,'guard',at(-.46,-4)),b=w.spawn(1,'rider',at(.46,-4))
 refresh(w)
 const ids=[a.id,b.id],move={op:'order' as const,intent:'walk' as const,p:at(0,5),ids,id:0}
 dispatch(w,{...move,keepPace:true,heading:0})
 assert.equal(a.orders[0].pace,spec.guard.speed);assert.equal(b.orders[0].pace,spec.guard.speed)
 w.run(23)
 assert(Math.abs(b.step-a.step)<.001);assert(Math.abs(b.z-a.z)<.03)
 dispatch(w,{...move,p:at(0,-5),append:true})
 const undo={op:'action' as const,name:'trim' as const,ids}
 assert.equal(dispatch(w,undo).n,2)
 assert.equal(dispatch(w,undo).n,0);assert.equal(a.orders.length,1)
 dispatch(w,move);assert.equal(b.orders[0].pace,undefined)
})
test('a moving commander is trailed by separate posts and a changed allegiance releases the escort',()=>{
 const {w,at}=clearing()
 const leader=w.spawn(1,'guard',at(0,-2))
 leader.angle=0
 const members=Array.from({length:5},(_,i)=>w.spawn(1,'rider',at(i-2,-5)))
 refresh(w)
 issue(w,members,leader,leader,'follow',false,'line')
 issue(w,[leader],at(0,4),undefined,'walk')
 w.run(22)
 const copy=new Game({},w.snapshot());copy.run(50);w.run(50)
 assert.equal(fingerprint(copy),fingerprint(w))
 assert.equal(new Set(members.map(a=>a.orders[0].slot!.x)).size,5)
 for(const a of members){
  assert(a.z<leader.z-.6&&dist(a,a.orders[0].slot!)<.55)
 }
 issue(w,[members[0]],at(-4,4),undefined,'walk',true)
 w.run(3);assert.equal(members[0].orders[0]?.act,'walk')
 leader.side=2
 w.run(1);assert(members.slice(1).every(a=>!a.orders.length))
})
test('an assigned worker finishes the final harvest and turns to the queued task without consuming seed',()=>{
 const w=new Game({difficulty:'learn'})
 const field=w.structures.find(b=>b.kind==='field'&&b.side===1)!
 for(const e of w.units)if(e.side===1&&e.kind==='worker')stop(e)
 const a=w.spawn(1,'worker',pos(field))
 field.left=.01
 issue(w,[a],field,field)
 const goal=cell(spiral(HOME,14,i=>w.nav.pass(i,1)))
 issue(w,[a],goal,undefined,'walk',true)
 refresh(w);const old=w.teams[1].stock.wood
 w.run(130)
 assert.equal(field.left,0);assert.equal(w.teams[1].stock.wood,old)
 assert(!a.orders.length);assert(dist(a,goal)<.9)
})
test('a merchant finishes the paid leg before obeying the next queued command',()=>{
 const w=new Game({difficulty:'learn',opening:1}),a=w.structures.find(b=>b.kind==='market'&&b.side===1)!
 const open=cell(spiral(HOME,23,i=>!w.canPlace('market',cell(i),1,false)))
 const b=w.spawn(1,'market',open),cart=w.spawn(1,'trader',cell(w.nav.nearest(a,1)))
 refresh(w)
 issue(w,[cart],b,b);issue(w,[cart],cell(w.nav.nearest(a,1)),undefined,'walk',true)
 w.run(350)
 assert(w.teams[1].commerce!>0);assert.equal(cart.orders.length,0)
})
