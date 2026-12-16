import * as T from 'three'

/** Reorder once. Every strip of adjacent terrain blocks then needs just one
 * draw, sharing the original vertices, normals and UVs at all seams. */
export class TerrainPatches {
 readonly grid=16
 readonly bounds:T.Box3[]=[]
 readonly stride:number
 readonly active=new Uint8Array(this.grid**2)
 private ready=false
 constructor(readonly geometry:T.PlaneGeometry){
  const n=this.grid,cuts=geometry.parameters.widthSegments,step=cuts/n
  const old=geometry.index!.array,position=geometry.attributes.position
  if(!Number.isInteger(step)||geometry.parameters.heightSegments!==cuts||old.length!==cuts*cuts*6)
   throw Error('Terrain requires an indexed square with whole blocks')
  const out=new Uint32Array(old.length)
  this.stride=6*step*step
  let write=0
  for(let row=0;row<cuts;row+=step)for(let x=0;x<cuts;x+=step){
   let lo=Infinity,hi=-Infinity
   for(let j=row;j<=row+step;j++){
    const first=(cuts+1)*j+x
    for(let i=first;i<=first+step;i++){
     const y=position.getY(i)
     lo=Math.min(lo,y);hi=Math.max(hi,y)
    }
    if(j===row+step)break
    const src=(cuts*j+x)*6
    out.set(old.subarray(src,src+step*6),write);write+=step*6
   }
   const a=row*(cuts+1)+x,b=(row+step)*(cuts+1)+x+step
   const before=new T.Vector3(position.getX(a),lo,position.getZ(a))
   const after=new T.Vector3(position.getX(b),hi,position.getZ(b))
   this.bounds.push(new T.Box3().expandByPoint(before).expandByPoint(after).expandByScalar(.04))
  }
  geometry.setIndex(new T.BufferAttribute(out,1))
 }
 visible(frustum:T.Frustum){
  let change=!this.ready
  for(let i=0;i<this.bounds.length;i++){
   const seen=Number(frustum.intersectsBox(this.bounds[i]))
   if(this.active[i]!==seen){this.active[i]=seen;change=true}
  }
  if(!change)return
  this.ready=true
  this.geometry.clearGroups()
  let first=-1
  for(let i=0;i<=this.active.length;i++){
   if(this.active[i]){if(first===-1)first=i}
   else if(first!==-1){
    this.geometry.addGroup(this.stride*first,this.stride*(i-first),0)
    first=-1
   }
  }
 }
}
