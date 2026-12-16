import {walkways} from './deck'
import {sin,cos} from './numeric'
import atlas from './atlas.json'
export type Point = {x:number,z:number}
export const N=atlas.size, cells=N*N
export const places=atlas.sites
export const HOME=places[0], RIVAL=places[4]
export const index=(x:number,z:number)=>Math.round(x)+Math.round(z)*N
export const cell=(k:number):Point=>({x:k%N,z:Math.floor(k/N)})
export const clamp=(n:number,l:number,h:number)=>Math.max(l,Math.min(n,h))
export const inside=(x:number,z:number,m=0)=>x>=m&&z>=m&&x<=N-1-m&&z<=N-1-m
export const dist2=(a:Point,b:Point)=>(a.x-b.x)**2+(a.z-b.z)**2
export const dist=(a:Point,b:Point)=>Math.sqrt(dist2(a,b))
export const pos=(a:Point)=>({x:a.x,z:a.z})
export function random(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export function hash(x:number,z:number){
 let v=Math.imul(x,15731)^Math.imul(z,789221)
 v=Math.imul(v^(v>>>16),0x7feb352d);v=Math.imul(v^(v>>>15),0x846ca68b)
 return ((v^(v>>>16))>>>0)/4294967296
}
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const ease=(t:number)=>t*t*(3-2*t)
export function noise(x:number,z:number){
 const a=Math.floor(x),b=Math.floor(z),tx=ease(x-a),tz=ease(z-b)
 return mix(mix(hash(a,b),hash(a+1,b),tx),mix(hash(a,b+1),hash(a+1,b+1),tx),tz)
}
// Stylized tributary and compressed northern course. The locations are level design,
// not hydrological readings. Bridges span the whole channel at fixed crossings.
export const brook=(z:number)=>76+4.4*cos((z-109)*.108)+1.68*sin((z-109)*.235)-Math.max(0,65-z)*.32
export const north=(x:number)=>40+2.4*sin(x*.043)+.85*sin(x*.14)+Math.max(0,x-134)*.39
export const bw=(z:number)=>1.57+.32*cos(z*.244)+.18*sin(z*1.16)
export const nw=(x:number)=>2.06+.39*cos(x*.24)+.18*sin(x*.94)
export const bank=(x:number,z:number)=>Math.min(Math.abs(x-brook(z))-bw(z),Math.abs(z-north(x))-nw(x))
export const spans=[109,59,83,136,21], crossings=[20,48,90,118,145]
export const bridges=[
 ...spans.map(z=>({x:brook(z),z,alongZ:false,r:bw(z)+1.48})),
 ...crossings.map(x=>({x,z:north(x),alongZ:true,r:nw(x)+1.54}))
]
export function spanHeight(x:number,z:number){
 for(const b of bridges){
  const d=Math.abs(b.alongZ?z-b.z:x-b.x)
  if(d<b.r&&Math.abs(b.alongZ?x-b.x:z-b.z)<1.53)return .12+.44*(1-(d/b.r)**2)
 }
 return 0
}
export const water=new Uint8Array(cells),bridge=new Uint8Array(cells),cliff=new Uint8Array(cells)
const elevations=new Float32Array(cells)
for(let k=0;k<cells;k++){
 const x=k%N,z=Math.floor(k/N),m=atlas.dem[k]
 elevations[k]=(m-498)*.010+Math.max(0,m-548)*.018+Math.max(0,m-590)*.004*(noise(.54*x,.54*z)-.5)
 if(bank(x,z)<0)water[k]=1
 if(spanHeight(x,z))bridge[k]=1
 if(m>656&&!water[k]&&bank(x,z)>1)cliff[k]=1
}
export function ground(x:number,z:number){
 const u=clamp(x,0,N-1.0001),v=clamp(z,0,N-1.0001),a=Math.floor(u),b=Math.floor(v),k=a+b*N
 return mix(mix(elevations[k],elevations[k+1],u-a),mix(elevations[k+N],elevations[k+N+1],u-a),v-b)
}
const walkway=walkways(bridges,ground,N)
export function height(x:number,z:number){
 return walkway(x,z)??ground(x,z)+clamp((bank(x,z)-.66)*.32,-.157,0)
}
export function align(p:Point,size:number){
 const u=size%2?0:.5
 return {x:Math.round(p.x-u)+u,z:Math.round(p.z-u)+u}
}
export function area(p:Point,size:number){
 const out:number[]=[]
 const l=Math.round(p.x-(size-1)/2),t=Math.round(p.z-(size-1)/2)
 for(let j=t;j<t+size;j++)for(let i=l;i<l+size;i++)if(inside(i,j))out.push(i+j*N)
 return out
}
export function boxDistance(a:Point,b:Point,size:number){
 const x=Math.max(0,Math.abs(a.x-b.x)-size*.5),z=Math.max(0,Math.abs(a.z-b.z)-size*.5)
 return Math.sqrt(x*x+z*z)
}
export function spiral(p:Point,max:number,ok:(k:number)=>boolean){
 const x=Math.round(p.x),z=Math.round(p.z)
 for(let r=0;r<=max;r++){
  for(let j=z-r;j<=z+r;j++){
   let step=Math.abs(j-z)===r?1:Math.max(1,r*2)
   for(let i=x-r;i<=x+r;i+=step)if(inside(i,j)&&ok(i+j*N))return i+j*N
  }
 }
 return -1
}
