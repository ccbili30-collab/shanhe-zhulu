import * as T from 'three'
import { N } from '../game/land'
import type { Batches } from './paint'

export const lightLabels=['正午','暮霞','月夜','晨曦','昼夜流转']
export type Light = {dusk:number,night:number,dawn:number,lamps:number}
export function daylight(mode:number,seconds:number):Light{
 // Two minutes to each cardinal point. Zero on the match clock is midday.
 const t=mode===4?seconds/480:mode*.25
 const s=Math.sin(t*2*Math.PI),c=Math.cos(t*2*Math.PI)
 const fade=T.MathUtils.smoothstep
 const night=1-fade(c,-.81,.07)
 const dusk=fade(s,.63,.99)
 const dawn=fade(-s,.63,.99)
 return {dusk,night,dawn,lamps:1-fade(c,-.27,.38)}
}

const side=N*4,capacity=4096
const vertexShader=`
 attribute float radius;
 uniform float height;
 uniform sampler2D sight;
 uniform float time;
 varying float strength;
 void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  p.z+=min(.18,.142*radius);
  gl_Position=projectionMatrix*p;
  float ripple=.92+.044*sin(time*7.1+position.z*3.)+.034*cos(time*4.7+position.x*2.);
  float seen=texture2D(sight,(position.xz+.5)/${N.toFixed(1)}).r;
  float scale=height*.5*projectionMatrix[1][1]/gl_Position.w;
  strength=smoothstep(.44,.92,seen)*ripple*min(1.,scale*.27);
  gl_PointSize=clamp(scale*radius*ripple,1.,235.);
 }`
const fragmentShader=`
 uniform float amount;
 varying float strength;
 void main(){
  vec2 c=gl_PointCoord-.5;
  float r=clamp(1.-length(c)*2.,0.,1.);
  float g=r*r;
  float a=amount*strength*(g*.37+g*g*g*.44+.19*pow(g,7.));
  gl_FragColor=vec4(1.,.59+.27*g,.13+.55*g,a);
 }`

/** Collect wick positions baked into the actual renderable (including its turn
 * and scale). The ground light map only changes as the visible models change.
 * Illumination has no game-state access or separate list of hidden buildings. */
export class Lanterns{
 readonly data=new Uint8Array(side*side)
 readonly map=new T.DataTexture(this.data,side,side,T.RedFormat)
 readonly amount={value:0}
 readonly geometry=new T.BufferGeometry()
 readonly points:T.Points<T.BufferGeometry,T.ShaderMaterial>
 private count=0
 private power=new Float32Array(capacity)
 private falloff=new Float32Array(capacity)
 private positions=new Float32Array(capacity*3)
 private radii=new Float32Array(capacity)
 private matrix=new T.Matrix4()
 private point=new T.Vector3()
 constructor(private sight:T.DataTexture,time:{value:number}){
  this.map.minFilter=this.map.magFilter=T.LinearFilter
  this.map.needsUpdate=true
  this.geometry.setAttribute('position',new T.BufferAttribute(this.positions,3).setUsage(T.DynamicDrawUsage))
  this.geometry.setAttribute('radius',new T.BufferAttribute(this.radii,1).setUsage(T.DynamicDrawUsage))
  this.points=new T.Points(this.geometry,new T.ShaderMaterial({
   vertexShader,fragmentShader,uniforms:{height:{value:0},amount:this.amount,sight:{value:sight},time},
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true
  }))
  this.points.frustumCulled=false
  this.points.visible=false
  this.points.renderOrder=2
 }
 update(active:number,height:number,first:Batches,second:Batches){
  this.amount.value=active
  if(active<.001){this.points.visible=false;return}
  this.points.material.uniforms.height.value=height
  const m=this.matrix,p=this.point
  let n=0,dirty=false
  for(const batch of [first,second])for(const group of batch.data.values()){
   const mesh=group.mesh
   if(!mesh.visible||mesh.material!==batch.paint.roof)continue
   const lamps=mesh.geometry.userData.lamps as number[]|undefined
   if(!lamps?.length)continue
   for(let k=0;k<mesh.count&&n<capacity;k++){
    mesh.getMatrixAt(k,m)
    const cell=Math.round(m.elements[12])+N*Math.round(m.elements[14])
    if(this.sight.image.data[cell]!==255)continue
    const size=Math.hypot(m.elements[0],m.elements[2])
    if(m.elements[5]<.995*size)continue
    for(let j=0;j<lamps.length&&n<capacity;j+=6,n++){
     p.fromArray(lamps,j).applyMatrix4(m)
     const x=Math.fround(p.x),y=Math.fround(p.y),z=Math.fround(p.z)
     const r=Math.fround(lamps[j+3]*size),range=Math.fround(lamps[j+4]*size)
     const intensity=Math.fround(lamps[j+5])
     const a=n*3,b=this.positions
     if(b[a]!==x||b[a+1]!==y||b[a+2]!==z||r!==this.radii[n]||range!==this.falloff[n]||intensity!==this.power[n]){
      b[a]=x;b[a+1]=y;b[a+2]=z;this.radii[n]=r;this.falloff[n]=range;this.power[n]=intensity
      dirty=true
     }
    }
   }
  }
  this.points.visible=n>0
  if(n===this.count&&!dirty)return
  this.count=n
  this.geometry.setDrawRange(0,n)
  for(const attr of Object.values(this.geometry.attributes) as T.BufferAttribute[]){
   attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true
  }
  this.data.fill(0)
  for(let i=0;i<n;i++){
   const x=4*(this.positions[i*3]+.5)-.5,z=4*(this.positions[i*3+2]+.5)-.5
   const r=4*this.falloff[i],inv=1/(r*r)
   for(let v=Math.max(0,Math.floor(z-r));v<=Math.min(side-1,z+r);v++){
    const dy=(v-z)*(v-z)
    for(let u=Math.max(0,Math.floor(x-r));u<=Math.min(side-1,x+r);u++){
     const a=1-(dy+(u-x)*(u-x))*inv
     if(a<=0)continue
     const at=v*side+u
     this.data[at]=Math.round(this.data[at]+(255-this.data[at])*a*a*this.power[i])
    }
   }
  }
  this.map.needsUpdate=true
 }
 dispose(){
  this.points.removeFromParent()
  this.geometry.dispose();this.points.material.dispose();this.map.dispose()
 }
}
