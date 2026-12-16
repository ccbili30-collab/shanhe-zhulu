import * as T from 'three'
import type {Weather} from '../game/seasons'
import {random} from '../game/land'
import type {Lens} from './camera'

/** World-space wind and fall. The patch wraps around the focus, and the
 * depth buffer keeps precipitation on the camera side of roofs and hills. */
const vertex=`
uniform float clock;
uniform vec3 focus;
uniform vec4 storm;
uniform float alpha;
attribute vec4 seed;
varying vec4 tint;
varying vec2 uvp;
void main(){
 vec2 corner=position.xy;
 uvp=corner;
 float rain=storm.x;
 float snow=storm.y;
 float breeze=storm.z;
 float leaf=storm.w;
 float size=seed.w;
 float speed=mix(.52+seed.x*.66,11.+seed.x*4.,rain);
 float h=fract(seed.y-clock*speed/13.);
 float wave=seed.w*913.+clock*2.17;
 vec2 drift=clock*vec2(.51,-.27)*(1.+breeze*.6)+vec2(sin(wave)+cos(wave*.5),sin(wave*.33))*.29*(1.-rain);
 vec2 at=mod((seed.xz-.5)*52.+drift-focus.xz+26.,52.)-26.;
 vec3 p=vec3(at.x,h*13.-2.5,at.y);
 vec4 eye=viewMatrix*vec4(focus+p,1.);
 float depth=-eye.z;
 float fade=(1.-smoothstep(17.,26.,max(abs(p.x),abs(p.z))))*smoothstep(.06,.24,h)*(1.-smoothstep(.77,1.,h))*smoothstep(.88,3.36,depth);
 float r=mix(.017,.046,size)*min(1.,.12+depth*.157);
 if(rain>.5){
  vec2 axis=(mat3(viewMatrix)*vec3(-.82,5.,.51)).xy;
  float len=length(axis);
  axis=axis/max(.01,len);
  eye.xy+=axis*corner.y*(.12+size*.135)*clamp(len*.2,.39,1.)+vec2(axis.y,-axis.x)*corner.x*.012;
  tint=vec4(.73,.86,1.,.41);
 }else{
  float a=wave+cos(wave*.61);
  vec2 offset=corner*vec2(1.,mix(.32+.35*abs(sin(wave)),1.,snow));
  eye.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*offset*r*(1.+leaf*.72+breeze*.44);
  vec3 rgb=mix(vec3(1.,.48,.48),vec3(1.,.22+.35*seed.x,.013),leaf);
  tint=vec4(mix(rgb,vec3(.96,.983,1.),snow),.91);
 }
 tint.a*=alpha*fade;
 gl_Position=projectionMatrix*eye;
}
`
const fragment=`
varying vec4 tint;
varying vec2 uvp;
void main(){
 gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.34,1.,dot(uvp,uvp))));
 #include <colorspace_fragment>
}
`
export class Precipitation{
 private geometry=new T.InstancedBufferGeometry()
 private material=new T.ShaderMaterial({
  uniforms:{clock:{value:0},focus:{value:new T.Vector3()},storm:{value:new T.Vector4()},alpha:{value:0}},
  vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
 })
 mesh=new T.Mesh(this.geometry,this.material)
 constructor(scene:T.Scene){
  const count=6000,seed=random(819),array=new Float32Array(count*4)
  for(let i=0;i<array.length;i++)array[i]=seed()
  this.geometry.setAttribute('seed',new T.InstancedBufferAttribute(array,4))
  this.geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  this.geometry.setIndex([0,1,2,0,2,3])
  this.geometry.instanceCount=count
  this.mesh.frustumCulled=false
  this.mesh.renderOrder=4;scene.add(this.mesh)
 }
 update(l:Lens,time:number,air:Weather,quality:number){
  const f=this.material.uniforms
  const {rain,snow,autumn,spring,mist}=air
  const drops=rain>0||snow>0
  const count=rain>0?5900:snow>0?3030:471
  const alpha=(drops?Math.max(rain,snow):Math.max(autumn,spring)*(1-mist*.5))*(l.third?1:Math.min(1,(45-l.size)/17))
  this.mesh.visible=quality>0&&alpha>.01
  if(!this.mesh.visible)return
  f.clock.value=time;f.focus.value.set(l.x,l.target.y,l.z)
  f.storm.value.set(+(rain>snow),+(snow>=rain&&snow>0),+(!drops&&spring>autumn),+(!drops&&autumn>spring))
  f.alpha.value=alpha
  this.geometry.instanceCount=count
 }
}
