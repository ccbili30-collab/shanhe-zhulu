import * as T from 'three'
import {chengdu} from '../game/geography'
import {HOME,N,clamp,mix,type Point} from '../game/land'
import type {Entity} from '../game/world'
const tmp=new T.Vector3()
const cast=new T.Raycaster()
export class Lens{
 geo=chengdu
 cam=new T.PerspectiveCamera(33,1,.08,1100)
 frustum=new T.Frustum()
 proj=new T.Matrix4()
 x=HOME.x+.55;z=HOME.z+1.3;size=19;goal=19;yaw=.54;pitch=.788;tilt=.788
 width=1;height=1
 gallery=false
 framing?:number
 third=false;azimuth=Math.PI;inclination=.247;chase=5.26
 private rider?:Entity
 private lift=1.19
 private foot=0
 private burst=0
 private orbit=0
 private steady=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 // Low orbit shots can see over the table, even without a followed unit.
 get horizon(){return this.third||(this.gallery||this.size<14)&&this.pitch<.49}
 bearing=0
 target=new T.Vector3()
 resize(w:number,h:number){
  this.width=w;this.height=h;this.cam.aspect=w/h;this.cam.updateProjectionMatrix()
 }
 jump(p:Point){this.x=p.x;this.z=p.z}
 pan(dx:number,dy:number){
  const k=this.size/this.height,c=Math.cos(this.yaw),s=Math.sin(this.yaw)
  this.x+=(c*dx+s*dy/Math.sin(this.pitch))*k
  this.z+=(-s*dx+c*dy/Math.sin(this.pitch))*k
 }
 zoom(amount:number){
  if(this.third)this.chase=clamp(this.chase*Math.exp(amount*.0012),2.25,10)
  else this.goal=clamp(this.goal*Math.exp(amount*.00105),4,148)
 }
 update(dt:number,follow?:Entity,onFoot=false,alpha=1,running=false,duel=0,impact=0){
  this.x=clamp(this.x,0,N-1);this.z=clamp(this.z,0,N-1)
  this.third=!!follow
  const camera=this.cam
  if(follow){
   const anew=follow!==this.rider
   this.rider=follow
   this.x=mix(follow.previous.x,follow.x,alpha);this.z=mix(follow.previous.z,follow.z,alpha)
   this.foot=anew?+onFoot:mix(this.foot,+onFoot,1-Math.exp(-dt*10))
   this.burst=anew?0:mix(this.burst,+running,1-Math.exp(-dt*6))
   // A narrow phone needs extra lateral room for two bodies in lock-on.
   const narrow=clamp((.99-camera.aspect)*1.12,0,.75)
   const wanted=this.geo.height(this.x,this.z)+1.16-.35*this.foot-.33*narrow
   this.lift=anew?wanted:mix(this.lift,wanted,1-Math.exp(-dt*19))
   const fov=53+this.burst*5
   if(Math.abs(camera.fov-fov)>.004){camera.fov=fov;camera.updateProjectionMatrix()}
   // A single over-the-shoulder line hides the selected opponent behind
   // the rider. Swing to a three-quarter view only while a near lock is held.
   this.orbit=anew?duel:mix(this.orbit,duel,1-Math.exp(-dt*7))
   const a=this.bearing=this.azimuth+this.orbit*.885
   const b=mix(this.inclination,Math.max(.501,this.inclination),this.orbit),d=this.chase*(1-.19*this.foot)*(1+narrow*(.52+.56*this.orbit))
   const side=Math.min(d*.146,d*camera.aspect*(.082+.115*narrow*1.65*this.orbit)),look=d*(.305-.139*this.orbit)
   const s=Math.sin(a),c=Math.cos(a)
   this.target.set(this.x-c*side+s*look,this.lift,this.z+s*side+c*look)
   const radius=d+look
   camera.position.set(-s*Math.cos(b)*radius,Math.sin(b)*radius,-c*Math.cos(b)*radius).add(this.target)
   if(!this.steady&&impact){
    // A small lateral response to contact in third person. Keep the aim
    // bearing, ground camera, lock state and pointer mapping untouched.
    camera.position.x-=impact*c*.114
    camera.position.z+=impact*s*.114
    this.target.y+=impact*.027
   }
   camera.position.y=Math.max(camera.position.y,this.geo.height(camera.position.x,camera.position.z)+.42)
  }else{
   this.rider=undefined;this.orbit=0
   if(camera.fov!==33){camera.fov=33;camera.updateProjectionMatrix()}
   const f=1-Math.exp(-dt*13)
   this.size=mix(this.size,this.goal,f)
   const dive=this.gallery?0:clamp((6.5-this.size)/2.5,0,1)
   const floor=Math.min(1.52,(this.size-16)*.012+.625)-dive*.15
   const pitch=this.pitch=mix(this.pitch,Math.max(this.tilt,floor),f)
   const d=.5*this.size/Math.tan(camera.fov*Math.PI/360),c=Math.cos(pitch)*d
   this.target.set(this.x,this.geo.ground(this.x,this.z)+(this.gallery?(this.framing??(.58-this.size*.044)):.58),this.z)
   camera.position.set(Math.sin(this.yaw)*c,Math.sin(pitch)*d,Math.cos(this.yaw)*c).add(this.target)
  }
  const near=this.third?.083:this.size>70?3:.34
  if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
  camera.lookAt(this.target);camera.updateMatrixWorld()
  this.proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  this.frustum.setFromProjectionMatrix(this.proj)
 }
 inView(x:number,y:number,z:number,r:number){
  tmp.set(x,y,z)
  for(const plane of this.frustum.planes)if(plane.distanceToPoint(tmp)<-r)return false
  return true
 }
 project(p:Point,dy=0,y=this.geo.height(p.x,p.z)){
  const a=tmp.set(p.x,y+dy,p.z).applyMatrix4(this.proj)
  return {x:(1+a.x)*.5*this.width,y:(1-a.y)*.5*this.height,d:a.z}
 }
 pixels(d:number){
  const p=this.cam.projectionMatrix.elements
  return this.height*.5*p[5]*(d+p[10])/p[14]
 }
 point(x:number,y:number){
  cast.setFromCamera(new T.Vector2(x*2/this.width-1,1-y*2/this.height),this.cam)
  const {origin:o,direction:v}=cast.ray
  let h=this.geo.ground(this.x,this.z)
  for(let i=0;i<6;i++){
   const t=(h-o.y)/Math.min(-.00001,v.y)
   tmp.copy(v).multiplyScalar(t).add(o)
   h=this.geo.height(tmp.x,tmp.z)
  }
  return {x:clamp(tmp.x,0,N-1),z:clamp(tmp.z,0,N-1)}
 }
}
