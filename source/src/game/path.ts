import {N,area,cells,cliff,water,bridge,inside,cell,index,spiral,boxDistance} from './land'
import type {Point} from './land'
export type Layer=1|2|3 // two land factions + boats
type Field={x?:number,z?:number,reach?:number,size?:number,d:Uint16Array,q:Uint16Array,read:number,end:number,used:number}
/** Lazily expand a reverse flood only as far as this group needs. Common destinations
 * share work. Topology changes invalidate all affected flows, never saved paths. */
export class Paths{
 constructor(public land:{water:Uint8Array,bridge:Uint8Array,cliff:Uint8Array}={water,bridge,cliff}){}
 // Ground population, rebuilt at tick start and updated on cell crossings.
 // This does not change connected components or the shared distance fields.
 load=new Uint16Array(cells)
 block=new Uint8Array(cells)
 gates=new Uint8Array(cells)
 occupied=new Int32Array(cells)
 private fields=new Map<number,Field>()
 private spare:Field[]=[]
 private zones=new Map<number,Field>()
 private freeZones:Field[]=[]
 private clock=0
 private areas=new Map<Layer,Uint16Array>()
 private q=new Uint16Array(cells)
 /** Distinguish isolated forest clearings and separate banks before issuing orders. */
 network(side:Layer){
  const saved=this.areas.get(side)
  if(saved)return saved
  const data=new Uint16Array(cells),q=this.q
  let id=0
  for(let i=0;i<cells;i++)if(!data[i]&&this.pass(i,side)){
   id++
   data[i]=id
   let end=1
   q[0]=i
   for(let head=0;head<end;head++){
    const k=q[head],x=k%N
    if(x>0&&!data[k-1]&&this.pass(k-1,side)){data[k-1]=id;q[end++]=k-1}
    if(x<N-1&&!data[k+1]&&this.pass(k+1,side)){data[k+1]=id;q[end++]=k+1}
    if(k>=N&&!data[k-N]&&this.pass(k-N,side)){data[k-N]=id;q[end++]=k-N}
    if(k<cells-N&&!data[k+N]&&this.pass(k+N,side)){data[k+N]=id;q[end++]=k+N}
   }
  }
  this.areas.set(side,data);return data
 }
 reachable(a:Point,b:Point,side:Layer,max=8){
  const network=this.network(side),id=network[index(a.x,a.z)]
  if(!id)return -1
  return spiral(b,max,k=>network[k]===id)
 }
 /** A governor must not split a connected strip of land with its foundations.
  * Test only the orthogonal perimeter cells, using a temporary connectivity map.
  * The real distance fields and click-to-build choices remain untouched. */
 divides(p:Point,size:number,side:1|2){
  const footprint=area(p,size)
  if(footprint.length!==size*size||footprint.some(i=>this.block[i]))return true
  const before=this.network(side)
  for(const k of footprint)this.block[k]=1
  this.areas.delete(side)
  try{
   const after=this.network(side)
   const assigned=new Map<number,number>()
   for(const k of footprint)for(const j of [k-1,k+1,k-N,k+N]){
    if(j<0||j>=cells||Math.abs(j%N-k%N)>1||!after[j])continue
    const component=assigned.get(before[j])
    if(component&&component!==after[j])return true
    assigned.set(before[j],after[j])
   }
   return false
  }finally{
   for(const k of footprint)this.block[k]=0
   this.areas.set(side,before)
  }
 }
 /** Check the actual interaction zone. A nearby open tile need not be
  * on this bank, nor within reach of the building's door. */
 canApproach(a:Point,b:Point,side:Layer,size:number,reach:number){
  if(boxDistance(a,b,size)<=reach)return true
  const net=this.network(side),id=net[index(a.x,a.z)]
  if(!id)return false
  const r=size*.5+reach
  for(let z=Math.max(0,Math.ceil(b.z-r));z<=Math.min(N-1,b.z+r);z++)
   for(let x=Math.max(0,Math.ceil(b.x-r));x<=Math.min(N-1,b.x+r);x++)
    if(net[x+z*N]===id&&boxDistance({x,z},b,size)<=reach)return true
  return false
 }
 canStep(a:Point,x:number,z:number,side:Layer){
  if(!this.clear(x,z,side))return false
  if(Math.round(a.x)===Math.round(x)||Math.round(a.z)===Math.round(z))return true
  return this.pass(index(a.x,z),side)&&this.pass(index(x,a.z),side)
 }
 invalidate(){this.areas.clear();for(const f of this.fields.values())this.spare.push(f);this.fields.clear();for(const f of this.zones.values())this.freeZones.push(f);this.zones.clear()}
 pass(k:number,side:Layer){
  if(k<0||k>=cells)return false
  const {water,bridge,cliff}=this.land
  if(side===3)return !!water[k]
  return (!water[k]||!!bridge[k])&&!cliff[k]&&(!this.block[k]||this.gates[k]===side)
 }
 clear(x:number,z:number,side:Layer){return inside(x,z)&&this.pass(index(x,z),side)}
 nearest(p:Point,side:Layer,max=8){return spiral(p,max,k=>this.pass(k,side))}
 private flow(goal:Point,side:Layer,size:number,reach:number,from:number,zone=false){
  const fields=zone?this.zones:this.fields,spare=zone?this.freeZones:this.spare
  // Never reuse a destination field whose first ring depended on a
  // different subcell centre. A resumed game starts with an empty cache.
  const single=size*.5+reach<.75
  const key=single?(index(goal.x,goal.z)*4+side)*2048:
   ((Math.round(goal.x*2)+Math.round(goal.z*2)*N*2)*4+side)*2048+size*128+Math.round(reach*10)
  let f=fields.get(key)
  if(!f||!single&&(f.x!==goal.x||f.z!==goal.z||f.size!==size||f.reach!==reach)){
   if(!f&&fields.size>=(zone?128:96)){
    let oldest=Infinity,id=0
    for(const [key,v] of fields)if(v.used<oldest){oldest=v.used;id=key}
    spare.push(fields.get(id)!);fields.delete(id)
   }
   f??=spare.pop()??{d:new Uint16Array(cells),q:new Uint16Array(cells),end:0,read:0,used:0}
   if(!single){f.x=goal.x;f.z=goal.z;f.reach=reach;f.size=size}
   f.d.fill(0);f.end=0;f.read=0
   const r=size*.5+reach
   if(r>=.75){
    for(let z=Math.max(0,Math.ceil(goal.z-r));z<=Math.min(N-1,goal.z+r);z++)
     for(let x=Math.max(0,Math.ceil(goal.x-r));x<=Math.min(N-1,goal.x+r);x++){
      const k=x+z*N
      if(this.pass(k,side)&&boxDistance({x,z},goal,size)<=reach){f.q[f.end++]=k;f.d[k]=1}
     }
   }
   if(!f.end){
    const k=this.nearest(goal,side)
    if(k>=0){f.q[f.end++]=k;f.d[k]=1}
   }
   fields.set(key,f)
  }
  f.used=++this.clock
  const d=f.d,q=f.q
  if(d[from])return d
  // Connected components already encode every passable cell for this
  // movement layer. Both caches are discarded together on terrain changes.
  const pass=this.network(side)
  while(f.read<f.end&&!d[from]){
   const k=q[f.read++],xx=k%N,dd=d[k]+1
   if(xx>0&&!d[k-1]&&pass[k-1]){d[k-1]=dd;q[f.end++]=k-1}
   if(xx<N-1&&!d[k+1]&&pass[k+1]){d[k+1]=dd;q[f.end++]=k+1}
   if(k>=N&&!d[k-N]&&pass[k-N]){d[k-N]=dd;q[f.end++]=k-N}
   if(k<cells-N&&!d[k+N]&&pass[k+N]){d[k+N]=dd;q[f.end++]=k+N}
  }
  return d
 }
 line(a:Point,b:Point,side:Layer,traffic=false){
  const dx=b.x-a.x,dz=b.z-a.z,steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))*2.05)
  let last=index(a.x,a.z)
  for(let i=1;i<=steps;i++){
   const k=index(a.x+dx*i/steps,a.z+dz*i/steps)
   if(!this.pass(k,side)||traffic&&k!==last&&this.load[k]>=4)return false
   if(Math.abs(k-last)>1&&k%N!==last%N&&(!this.pass(last+(k%N>last%N?1:-1),side)||!this.pass(last+(k>last?N:-N),side)))return false
   last=k
  }
  return true
 }
 next(a:Point,b:Point,side:Layer,size=0,reach=0,grouped=false,traffic=false):Point|undefined {
  const k=index(a.x,a.z)
  if(this.clear(b.x,b.z,side)&&Math.abs(a.x-b.x)+Math.abs(a.z-b.z)<9&&this.line(a,b,side,traffic))return b
  // Far-away formation slots share one gradient per 16 × 16 patch.
  // Near the goal switch to exact distances without polluting the region cache.
  let d:Uint16Array
  if(grouped){
   const zone={x:Math.floor(b.x/16)*16+8,z:Math.floor(b.z/16)*16+8}
   const root=this.reachable(a,zone,side,12)
   if(root<0)return undefined
   d=this.flow(cell(root),side,0,0,k,true)
   if(d[k]<=1)d=this.flow(b,side,size,reach,k)
  }else d=this.flow(b,side,size,reach,k)
  if(!d[k])return undefined
  if(d[k]===1)return this.clear(b.x,b.z,side)&&this.line(a,b,side)?b:cell(k)
  let best=k,score=Infinity
  for(let z=-1;z<2;z++)for(let x=-1;x<2;x++){
   const j=k+x+z*N
   if(!d[j]||d[j]>=d[k]||Math.abs(j%N-k%N)>1)continue
   if(x&&z&&(!this.pass(k+x,side)||!this.pass(k+z*N,side)))continue
   const count=traffic?this.load[j]:0
   const cost=count>=4?count*2.2:count===3?2.95:count===2?1.16:count*.38
   const s=cost+d[j]+(x&&z?.415:0)+.001*((j%N-b.x)**2+(Math.floor(j/N)-b.z)**2)
   if(s<score){best=j;score=s}
  }
  return cell(best)
 }
}
