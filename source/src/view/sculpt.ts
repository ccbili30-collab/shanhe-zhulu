import * as T from 'three'
import {random} from '../game/land'
export type V=[number,number,number]
export type Paint=number|string|T.Color
const colorCache=new Map<Paint,T.Color>()
export function color(c:Paint){
 if(c instanceof T.Color)return c
 if(!colorCache.has(c))colorCache.set(c,new T.Color(c))
 return colorCache.get(c)!
}
export const tint=(c:Paint,n:number)=>color(c).clone().multiplyScalar(n)
const rock=new T.DodecahedronGeometry(1,0).getAttribute('position')
const tri=new T.IcosahedronGeometry(1,0).getAttribute('position')
const oval=new T.IcosahedronGeometry(1,1).getAttribute('position')
/** Author small models directly in metres of board space. Local +Z is the front.
 * Per-vertex paint and articulation get baked into one buffer per archetype. */
export class Sculpt{
 verts:number[]=[]
 colors:number[]=[]
 attrs:number[]=[]
 lamps:number[]=[]
 wick(x:number,y:number,z:number,radius=1.45,reach=1.58,brightness=.77){
  const v=this.v.set(x,y,z).applyMatrix4(this.matrix)
  this.lamps.push(v.x,v.y,v.z,radius,reach,brightness)
 }
 uv:number[]=[]
 rng:()=>number
 bone=[0,0,0,0]
 matrix=new T.Matrix4()
 v=new T.Vector3()
 constructor(seed=214){this.rng=random(seed)}
 local(x:number,y:number,z:number,yaw:number,fn:()=>void,scale:V=[1,1,1],pitch=0,roll=0){
  const last=this.matrix
  this.matrix=last.clone().multiply(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')),new T.Vector3(...scale)))
  fn();this.matrix=last
 }
 joint(id:number,y:number,z:number,amt:number,fn:()=>void){
  const old=this.bone
  this.bone=[id,y,z,amt];fn();this.bone=old
 }
 pt(p:V,c:Paint,k=1,u=0,v=0){
  const a=this.v.set(...p).applyMatrix4(this.matrix)
  this.verts.push(a.x,a.y,a.z)
  const b=color(c)
  this.colors.push(b.r*k,b.g*k,b.b*k)
  this.attrs.push(...this.bone);this.uv.push(u,v)
 }
 face(a:V,b:V,c:V,p:Paint){this.pt(a,p);this.pt(b,p);this.pt(c,p)}
 quad(a:V,b:V,c:V,d:V,p:Paint,low=1,high=1){
  this.pt(a,p,low,0,0);this.pt(b,p,low,1,0);this.pt(c,p,high,1,1)
  this.pt(a,p,low,0,0);this.pt(c,p,high,1,1);this.pt(d,p,high,0,1)
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,p:Paint,top=1,topZ=top){
  const a=w*.5,b=d*.5,u=a*top,v=b*topZ,l=y-h*.5,t=y+h*.5
  const lo:V[]=[[x-a,l,z+b],[x+a,l,z+b],[x+a,l,z-b],[x-a,l,z-b]]
  const hi:V[]=[[x-u,t,z+v],[x+u,t,z+v],[x+u,t,z-v],[x-u,t,z-v]]
  for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(lo[i],lo[j],hi[j],hi[i],p,.84,1)}
  this.quad(hi[0],hi[1],hi[2],hi[3],p);this.quad(lo[3],lo[2],lo[1],lo[0],p,.7,.7)
 }
 drum(x:number,y:number,z:number,r:number,h:number,p:Paint,top=r,n=8,rz=1){
  const ring=(i:number,t:number):V=>[x+Math.sin(i*2*Math.PI/n)*(t?top:r),y+(t-.5)*h,z+Math.cos(i*2*Math.PI/n)*(t?top:r)*rz]
  for(let i=0;i<n;i++){
   const a=ring(i,0),b=ring(i+1,0),c=ring(i+1,1),d=ring(i,1)
   this.quad(a,b,c,d,p,.78,1.04)
   if(top>0)this.face([x,y+h*.5,z],d,c,p)
   if(r>0)this.face([x,y-h*.5,z],b,a,p)
  }
 }
 beam(a:V,b:V,r:number,p:Paint,n=5,top=r){
  const v=new T.Vector3(...b).sub(new T.Vector3(...a)),l=v.length()
  if(l<.0001)return
  const old=this.matrix
  this.matrix=old.clone().multiply(new T.Matrix4().compose(new T.Vector3(...a),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()),new T.Vector3(1,1,1)))
  this.drum(0,l*.5,0,r,l,p,top,n)
  this.matrix=old
 }
 blob(x:number,y:number,z:number,rx:number,ry:number,rz:number,p:Paint,rough=.12,detail=0){
  const g=detail===0?rock:detail>0?oval:tri,angle=this.rng()*6.28,s=Math.sin(angle),c=Math.cos(angle)
  for(let i=0;i<g.count;i++){
   const xx=g.getX(i),yy=g.getY(i),zz=g.getZ(i)
   const f=1+rough*Math.sin(xx*7+yy*3+zz*6+angle)
   this.pt([x+rx*(c*xx+s*zz)*f,y+ry*yy*f,z+rz*(c*zz-s*xx)*f],p,.9+yy*.27+rough*Math.cos(i-i%3))
  }
 }
 build(animated=false){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.verts,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  if(animated)g.setAttribute('joint',new T.Float32BufferAttribute(this.attrs,4))
  if(this.lamps.length)g.userData.lamps=this.lamps
  g.computeVertexNormals();g.computeBoundingSphere()
  return g
 }
}
export const ink=0x293739,umber=0x5a3522,oak=0x976339,bamboo=0xc69452,dark=0x382522,scarlet=0xad3922,red=0xd54a29,teal=0x068679,jade=0x086054,gold=0xe8ae50,cream=0xffe6ae,stone=0xa69f89
export const livery=(side:number)=>side===1?teal:side===2?0xca3321:0xe3b650
