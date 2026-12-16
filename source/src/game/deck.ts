/** A bridge model is built along local X. Rotating it +90 degrees around Y
 * maps increasing local X to decreasing world Z. Bounds do not decide travel
 * permissions – those are still the original water and bridge grid masks. */
type Span={x:number,z:number,alongZ:boolean,r:number}
type Elevation=(x:number,z:number)=>number

export function bridgeProfile(b:Span,ground:Elevation){
 const at=(u:number,v:number)=>b.alongZ?ground(b.x+v,b.z-u):ground(b.x+u,b.z+v)
 const seat=(d:number)=>Math.max(at(d,0),at(d,-1.352),at(d,1.352))+.047
 const left=seat(-b.r),right=seat(b.r)
 const centre=at(0,0),rise=Math.max(.954,centre+Math.min(1.42,Math.max(1.053,.284*b.r))-(left+right)*.5)
 const level=(u:number)=>{
  const t=Math.min(1,Math.max(-1,u/b.r))
  return left+(right-left)*.5*(1+t)+rise*(1-t*t)
 }
 return {centre,level,left,right,rise}
}

/** Tight board-space lookup for unit placement. Even very large formations
 * need only one array access away from bridges. */
export function walkways(bridges:Span[],ground:Elevation,n:number){
 const tiles=new Uint8Array(n*n)
 const beams=bridges.map(b=>bridgeProfile(b,ground))
 for(const [i,b] of bridges.entries()){
  const dx=b.alongZ?1.53:b.r+.46,dz=b.alongZ?b.r+.46:1.53
  for(let z=Math.max(0,Math.floor(b.z-dz));z<=Math.min(n-1,Math.ceil(b.z+dz));z++)
   for(let x=Math.max(0,Math.floor(b.x-dx));x<=Math.min(n-1,Math.ceil(b.x+dx));x++)
    tiles[z*n+x]=i+1
 }
 return (x:number,z:number)=>{
  const i=tiles[Math.round(z)*n+Math.round(x)]-1
  if(i<0||!Number.isFinite(i))return
  const b=bridges[i]
  const cross=b.alongZ?x-b.x:z-b.z,u=b.alongZ?b.z-z:x-b.x
  if(Math.abs(cross)>1.53)return
  const over=Math.abs(u)-b.r
  if(over<=.00001)return beams[i].level(u)
  if(over>=.45)return
  const a=beams[i].level(u)
  return a+(ground(x,z)-a)*over/.45
 }
}
