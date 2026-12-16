import {permits} from './bands'
import {Game} from './game'
import {type Building,type NodeKind,type Unit,special,buildings,isBoat,isHero,isStructure,spec} from './catalog'
import {N,align,cell,cells,dist2,inside,hash,index,type Point} from './land'
import {issue} from './orders'
import {type Side,type Entity,type Snapshot} from './world'

export const brushes={
 nature:['tree','fruit','deer','rock','ore','fish','relic'],
 people:['worker','guard','pike','archer','rider','scout','engine','healer','trader','ferry','fisher','barge',...special],
 town:buildings,
 erase:['clear','dismiss','clearTown']
} as const
export type Category=keyof typeof brushes
export type Brush=typeof brushes[Category][number]
export class Workshop{
 almanac=false
 category:Category='nature'
 brush:Brush='tree'
 radius=2
 side:Side=1
 rotation=0
 undo:Snapshot[]=[]
 redo:Snapshot[]=[]
 changed=false
 painted=new Set<number>()
 active=true
 seed():number{return this.undo.length*478}
 remember(g:Game){
  this.undo.push(g.snapshot())
  const budget=g.people.length>3000?3:g.people.length>500?10:24
  if(this.undo.length>budget)this.undo.shift()
  this.redo.length=0;this.painted.clear()
 }
 back(g:Game,forward=false){
  const from=forward?this.redo:this.undo,dest=forward?this.undo:this.redo
  const snap=from.pop();if(!snap)return false
  dest.push(g.snapshot());g.restore(snap);g.manual=undefined
  this.painted.clear();return true
 }
 choose(cat:Category,brush?:Brush){
  this.almanac=false;this.category=cat;this.brush=brush??brushes[cat][0]
 }
 plot(g:Game,center:Point):number{
  const k=this.brush,p=align(center,this.category==='town'?spec[k as Building].size:1)
  if(this.category==='town'){
   const kind=k as Building
   if(g.canPlace(kind,p,this.side,false))return 0
   const size=spec[kind].size
   if(g.units.some(a=>!a.host&&Math.max(Math.abs(a.x-p.x),Math.abs(a.z-p.z))<size*.5+.02))return 0
   const e=g.spawn(this.side,kind,p)
   e.turn=this.rotation
   if(kind==='gate'&&e.turn%2)g.mark(e)
   g.recount();g.reindex();this.changed=true
   return 1
  }
  if(this.category==='people'&&!permits(g.options,this.side,k as Unit))return 0
  const r=this.radius
  let added=0
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
   const x=p.x+i,z=p.z+j,id=index(x,z)
   if(i*i+j*j>r*r||!inside(x,z,1)||this.painted.has(id))continue
   this.painted.add(id)
   const h=hash(x+g.options.seed,z+this.seed())
   const old=g.at({x,z})
   if(this.category==='erase'){
    if(k==='clear'&&old&&old.id<0){g.eraseNode(old as any);added++}
    if(k==='dismiss')for(const u of g.buckets[id])if(!isStructure(u.kind)&&u.side===this.side&&!isHero(u.kind)&&u.hp>0){u.hp=0;added++}
    if(k==='clearTown'&&old&&'side'in old&&old.side===this.side&&old.hp>0){old.hp=0;added++}
    continue
   }
   if(old||g.buckets[id].length)continue
   if(this.category==='nature'){
    if(r>0&&i*i+j*j>0&&h<.36)continue
    if(g.addNode(k as NodeKind,x,z))added++
   }else if(g.units.length+1<=20000&&g.nav.pass(id,isBoat(k as Unit)?3:this.side)){
    g.spawn(this.side,k as Unit,{x,z});added++
   }
  }
  if(added){
   if(this.category==='erase')g.removeDead()
   g.recount();g.reindex();this.changed=true
  }
  return added
 }
}
/** Generate two artificial deployment zones from legal, connected cells only.
 * Includes all starting people in the requested total, avoiding hidden extras. */
export function muster(g:Game,total:number){
 const groups:Record<Side,Entity[]>={1:[],2:[]}
 if(g.units.length>=total)return 0
 const extra=total-g.units.length
 for(const s of [1,2] as const){
  const capital=g.capital(s),network=g.nav.network(s),home=network[g.nav.nearest({x:capital.x,z:capital.z+4},s)]
  const pool:number[]=[]
  const n=s===1?Math.ceil(extra/2):Math.floor(extra/2)
  const pos={x:s===1?46:114,z:80}
  for(let k=0;k<cells;k++)if(home&&network[k]===home&&!g.buckets[k].length&&(s===1?k%N<=78:k%N>=81))pool.push(k)
  pool.sort((i,j)=>dist2(cell(i),pos)-dist2(cell(j),pos))
  const types=['guard','archer','guard','pike','rider','guard','rider','archer'] as const
  for(let i=0;i<Math.min(n,pool.length);i++)groups[s].push(g.spawn(s,types[i%types.length],cell(pool[i])))
 }
 for(const s of [1,2] as const)issue(g,groups[s],{x:s===1?108:51,z:80},undefined,'march')
 g.reindex();g.recount();g.reveal()
 return groups[1].length+groups[2].length
}
export function branch(g:Game){
 const child=new Game({},g.snapshot())
 child.beacons=undefined;child.options.mode='free';delete child.options.concord;delete child.teams[1].since;delete child.teams[2].since;child.options.reveal=true;child.result=undefined
 child.story=undefined;delete child.options.north;delete child.options.chapter;delete child.options.path
 child.manual=undefined;child.reveal()
 return child
}
