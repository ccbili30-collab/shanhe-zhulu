import * as T from 'three'
import {clamp,hash,mix} from '../game/land'
import {Arrow} from './arrow'
import {Releases} from './releases'
import {WorkBeats} from './workBeats'
import {SparkContacts} from './sparks'
import {descent,detailedFalls} from './grounding'
import {Tracks} from './footfall'
import type {FootPose} from './footwork'
import {trace} from './trace'
import {reachOf} from './kit'
import {spec,archer,isHero,type Unit} from '../game/catalog'
import {contact,motion} from './melee'
import {arts} from '../game/maneuver'
import {TICK,riding,type Entity,type Fx,type World} from '../game/world'
import type {Lens} from './camera'

const near=new T.Vector3(),far=new T.Vector3(),prevNear=new T.Vector3(),prevFar=new T.Vector3()
const shaft=new T.Color(0x692f16),flightBlue=new T.Color(0x69e6cd),flightRed=new T.Color(0xf46b39)
const silver=new T.Color(0xdff5ff),amber=new T.Color(0xffca66),turf=new T.Color(0xc4a778)
const flax=new T.Color(0xffdb80),white=new T.Color(0xfff6cb),mint=new T.Color(0xa2ffe3),orange=new T.Color(0xff9338),rock=new T.Color(0xa57852)
const right=new T.Vector3(),up=new T.Vector3(),eye=new T.Vector3()
const p=new T.Vector3(),q=new T.Vector3(),across=new T.Vector3(),v=new T.Vector3()
/** Single, depth-tested batch for short-lived ribbons, embers and debris.
 * Positions are computed from simulation time, so pausing and changing playback
 * speed also affects the visible progress of each effect. */
export class Effects{
 private arrow=new Arrow()
 readonly releases=new Releases()
 readonly tracks=new Tracks()
 readonly contacts=new SparkContacts()
 readonly work=new WorkBeats()
 private count=0
 private positions=new T.BufferAttribute(new Float32Array(48000*3),3).setUsage(T.DynamicDrawUsage)
 private colors=new T.BufferAttribute(new Float32Array(48000*4),4).setUsage(T.DynamicDrawUsage)
 private geometry=new T.BufferGeometry()
 readonly mesh=new T.Mesh(this.geometry,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true}))
 constructor(scene:T.Scene){
  this.geometry.setAttribute('position',this.positions)
  this.geometry.setAttribute('color',this.colors)
  this.mesh.frustumCulled=false
  this.mesh.renderOrder=3
  scene.add(this.mesh)
 }
 private point(a:T.Vector3,c:T.Color,alpha:number){
  if(this.count>=this.positions.count)return
  this.positions.setXYZ(this.count,a.x,a.y,a.z)
  this.colors.setXYZW(this.count,c.r,c.g,c.b,alpha)
  this.count++
 }
 private segment(a:T.Vector3,b:T.Vector3,size:number,c:T.Color,opacity:number,tip:number){
  across.subVectors(a,b).cross(eye).normalize().multiplyScalar(size)
  this.point(v.copy(a).add(across),c,opacity)
  this.point(v.copy(a).sub(across),c,opacity)
  this.point(v.copy(b).add(across),c,tip)
  this.point(v.copy(b).add(across),c,tip)
  this.point(v.copy(a).sub(across),c,opacity)
  this.point(v.copy(b).sub(across),c,tip)
 }
 begin(l:Lens){
  this.count=0
  eye.setFromMatrixColumn(l.cam.matrixWorld,2)
  right.setFromMatrixColumn(l.cam.matrixWorld,0)
  up.setFromMatrixColumn(l.cam.matrixWorld,1)
 }
 // Walk backwards along the actual arc of the hand. The trail tapers to the
 // spine of the prop when the tip slows down. Most units never need a CPU
 // joint sample, including the entire far layer of a large battle.
 trail(e:Entity,k:Unit,w:number,alpha:number,step:number,ride:boolean,x:number,y:number,z:number,yaw:number,scale:number,drive:FootPose){
  if(!e.cool||!spec[k].power||archer(k)||this.count>17200)return
  const age=Math.round(spec[k].interval*TICK)-e.cool+alpha
  const fade=drive.take==='wheel'&&!drive.deflected?3.44:1.9
  if(age<contact-1.08||age>contact+fade)return
  const hero=isHero(k),length=reachOf(k)
  const color=drive.deflected&&age>contact?mint:hero?amber:silver
  const r=hero?.014:.009
  const c=Math.cos(yaw)*scale,s=Math.sin(yaw)*scale
  const relocate=(p:T.Vector3)=>p.set(x+c*p.x+s*p.z,y+scale*p.y,z-s*p.x+c*p.z)
  let old=0
  for(let j=0;j<=17;j++){
   const delay=j*.068
   const pose=motion(e,k,w,alpha-delay,step,ride,drive)
   trace(pose,ride,length,near,far)
   relocate(near);relocate(far)
   const t=1-delay/1.17
   const strength=t*t*clamp((age-1)*1.8,0,1)*clamp(contact+fade-age,0,1)
   if(j){
    const speed=Math.min(1,prevFar.distanceTo(far)*9)
    const a=speed*old,b=speed*strength
    this.point(prevNear,color,0);this.point(prevFar,color,.42*a);this.point(far,color,.42*b)
    this.point(far,color,.42*b);this.point(near,color,0);this.point(prevNear,color,0)
    this.segment(prevFar,far,r*t,white,.91*a,.91*b)
   }
   prevNear.copy(near);prevFar.copy(far);old=strength
  }
 }
 private gesture(w:World,e:Entity,t:number,alpha:number){
  const k=e.rhythm!
  const x=mix(e.previous.x,e.x,alpha),z=mix(e.previous.z,e.z,alpha)
  const y=w.geo.height(x,z),s=riding(e)?1.1:.77
  // Two revolving jade arcs at the character's feet. Thin depth-tested
  // ribbons keep the ground, companions and targets visible through them.
  const arc=(r:number,h:number,a:number,span:number,width:number,c:T.Color,opacity:number)=>{
   const lift=(a:number)=>y+h+Math.sin(a*2+t*.23)*.047
   p.set(x+Math.sin(a)*r,lift(a),z+Math.cos(a)*r)
   for(let i=1;i<=24;i++){
    const f=i/24,b=a+span*f
    q.set(x+Math.sin(b)*r,lift(b),z+Math.cos(b)*r)
    this.segment(p,q,width*(.29+.71*f),c,opacity*f,opacity*f)
    p.copy(q)
   }
  }
  if(k.protect&&k.protect>=t){
   const left=k.protect-t,first=k.perfect&&k.perfect>=t
   const glow=Math.min(1,.4+left*.28)
   for(let n=0;n<3;n++){
    const a=n*2.094395+t*.18
    arc(s,.22,a,1.9,.022,mint,.9*glow)
    arc(s,.31,a-.25,1.9,.059,mint,.38*glow)
    if(first)arc(s,.46,a,1.92,.013,white,.8)
   }
  }
  const boon=Math.max(k.reply??-100,k.surge??-100)
  if(t<=boon){
   const opacity=clamp((boon-t)*.31,0,1)
   for(let n=0;n<2;n++)arc(s*.71,.68,n*Math.PI-t*.15,1.9,.017,flax,.87*opacity)
   for(let i=0;i<13;i++){
    const f=(t*.066+i*.381)%1,a=i*2.4+.15*t
    p.set(x+s*.68*Math.sin(a),y+.41+f*.91,z+s*.68*Math.cos(a))
    q.copy(p).addScaledVector(up,.061)
    this.segment(p,q,.016,i%3?flax:white,0,opacity*Math.sin(f*Math.PI))
   }
  }
  if(k.burst){
   const {yaw,gallop,distance}=k.burst
   const sx=Math.sin(yaw),cz=Math.cos(yaw)
   for(let n=0;n<12;n++){
    const u=n%2===0?-1:1,o=u*(.32+hash(114,n)*.4)*(gallop?1:.72)
    const length=Math.min(distance,.47+hash(n,41)*1.58)
    const dy=.12+.59*hash(451,n),d=(t*.18+n*.524)%1
    p.set(x+cz*o-d*sx,y+dy,z-sx*o-d*cz)
    q.set(p.x-sx*length,p.y+.071,p.z-cz*length)
    this.segment(p,q,.009+hash(n,1)*.013,gallop?flax:white,.53,0)
   }
  }
  if(e.kind==='liang'&&k.moveReady){
   const progress=(t-k.moveReady+arts.rescue.cool)/8
   if(progress>=0&&progress<=1){
    const radius=.45+4.55*(1-(1-progress)**2)
    for(let j=0;j<4;j++)arc(radius,.12,j*Math.PI*.5,Math.PI*.5,.042,mint,1-progress)
   }
  }
 }
 // Two broken brush strokes respond to an actual guard or an enhanced
 // contact. Their plane tilts with the line between the two actors. Stay in
 // the same depth-tested batch as the smaller sparks, below the HUD.
 private accent(f:Fx,t:number,x:number,y:number,z:number,angle:number){
  if(t>=.94||this.count>46900)return
  const guard=f.parry,charge=f.bonus==='surge',both=f.bonus==='both'
  const u=t/.94,fade=(1-u)**1.68
  const tint=guard?mint:charge?orange:amber
  const dx=Math.sin(angle),dz=Math.cos(angle)
  const s=(dx*right.x+dz*right.z)<0?-1:1
  const radius=(.152+.414*(1-(1-u)**3))*(both?1.17:guard?.84:1)
  const h=charge?.39:guard?.64:.79
  const sweep=guard?-.32:charge?.21:.49
  const c=Math.cos(sweep),d=Math.sin(sweep)
  const along=(v:T.Vector3,a:number,reach:number)=>{
   const r=radius*reach,tx=Math.cos(a)*r*h,ty=Math.sin(a)*r
   return v.set(x,y,z).addScaledVector(right,s*(tx*c-ty*d)).addScaledVector(up,tx*d+ty*c)
    .addScaledVector(eye,.184+Math.cos(a)*r*.38)
  }
  for(let i=0;i<(both?3:2);i++){
   const turn=(guard?-1:1)*(.21+1.11*u)+i*(both?2.094395:Math.PI)
   const arc=guard?2.59:charge?1.76:2.29
   along(p,turn,1)
   for(let j=1;j<=16;j++){
    const f=j/16,a=turn+arc*f,width=Math.sin(Math.PI*f)**.67
    along(q,a,1)
    const w=(.008+.019*width)*(1-u*.68)
    this.segment(p,q,w,guard&&i||both&&i===0?white:tint,.93*fade*width,.91*fade*width)
    p.copy(q)
   }
  }
  if(guard)return
  // A handful of tapered chips fly away from the contact, not from
  // the camera. The two opposed diagonals distinguish the combined hit.
  for(let j=0;j<7;j++){
   const a=j*2.399+.9,offset=hash(j,f.start)
   const r=(.23+u*(1.21+.45*offset))*(charge?1.2:1)
   const drift=(charge?.66:.35)+Math.cos(a)*.58,lateral=Math.sin(a)*.57
   const vx=dx*drift+dz*lateral,vz=dz*drift-dx*lateral
   const vy=.16+.9*Math.cos(1.928*j+.64)
   const at=(v:T.Vector3,l:number)=>v.set(x+vx*l,y+vy*l-.54*u*u,z+vz*l).addScaledVector(eye,.17)
   at(p,r);at(q,r+(.126+.099*offset)*(1-u))
   this.segment(p,q,.012*(1-u),j%2?white:tint,.16*fade,.97*fade)
  }
 }
 private missile(t:number,r:number,side:number){
  const a=this.arrow
  const vane=side===1?flightBlue:flightRed
  const w=clamp(r,.009,.023)
  a.move(t)
  if(t>.012){
   const t0=Math.max(0,t-.184)
   a.at(t0,p)
   for(let j=1;j<=3;j++){
    a.at(mix(t0,t,j/3),q)
    this.segment(p,q,w*1.24,j<3?vane:white,(j-1)*.134,j*.134)
    p.copy(q)
   }
  }
  this.segment(a.tail,a.tip,w*1.05,shaft,.94,1)
  this.segment(a.tail,a.tip,w*.47,flax,.84,.89)
  p.copy(a.tip).lerp(a.tail,.146)
  this.segment(p,a.tip,w*1.53,silver,.81,1)
  p.copy(a.tail).lerp(a.tip,.183)
  this.segment(a.tail,p,w*1.68,vane,.96,.81)
  q.copy(a.tail).lerp(a.tip,.046)
  this.segment(a.tail,q,w*1.79,white,.94,.88)
 }
 private chips(){
  for(const hit of this.work.active){
   if(this.count>46900)break
   const t=(this.work.now-hit.start)/4.38
   if(t<0||t>=1)continue
   const stone=hit.job==='quarry',crop=hit.job==='pick'||hit.job==='farming'
   const size=crop?.014:stone?.018:.022
   const tint=stone?silver:crop?flax:turf
   for(let i=0;i<(crop?4:6);i++){
    const r=hash(hit.seed,i),angle=i*2.4+hit.seed
    const a=t*(.19+.36*r)*(crop?.65:1)
    const rise=(.54+.89*hash(i,hit.seed))*t*(1-t)
    const x=hit.x+Math.sin(angle)*a,z=hit.z+Math.cos(angle)*a
    const y=hit.y+rise-(crop?.15:.36)*t*t
    const l=size*(.86+r*.4)*(1-.41*t),k=angle+t*8,opacity=(1-t)*.93
    p.set(x,y,z)
    const lo=Math.cos(k)*l,hi=Math.sin(k)*l
    const color=stone?i%3?silver:white:i%2?tint:rock
    this.point(q.copy(p).addScaledVector(right,lo*1.8).addScaledVector(up,hi*1.8),color,opacity)
    this.point(q.copy(p).addScaledVector(right,-hi-.57*lo).addScaledVector(up,lo-.57*hi),color,opacity)
    this.point(q.copy(p).addScaledVector(right,hi-lo).addScaledVector(up,-lo-hi),color,opacity*.72)
   }
  }
 }
 private prints(rain:number){
  for(const f of this.tracks.active){
   if(f.bridge||this.count>44300)continue
   const t=(this.tracks.now-f.start)/5.6,force=f.strength*(f.leap?1:f.boot?.74:1),wet=rain>.47
   const color=wet?rock:turf
   // A muted puff with a fading edge and a few heavier fragments.
   // Keep the dust behind the moving unit, even after a turn or a halt.
   if(!wet)for(let j=0;j<(f.fall?4:2);j++){
    const h=hash(j,f.seed)
    const width=(f.fall?.129+.232*t:.057+.149*t)*force*(.81+.48*h)
    const fade=(f.fall?.33:.243)*(1-t)**2*force*(1-rain)
    const back=t*(.19+.18*h)*force,side=(j%2?1:-1)*(.017+t*(.034+.173*h))+(f.fall?(j%2?1:-1)*(.067+t*(.23+.28*h)):0)+(f.leap?(f.side?1:-1)*t*.29:0)
    p.set(f.x-f.dx*back+f.dz*side,f.y+(.078+t*(.139+.095*h))*force,f.z-f.dz*back-f.dx*side)
    for(let i=0;i<6;i++){
     const a=i*Math.PI/3+h
     this.point(p,color,fade)
     for(let n=0;n<2;n++){
      const k=a+(n?Math.PI/3:0)
      q.copy(p).addScaledVector(right,Math.cos(k)*width*1.23).addScaledVector(up,Math.sin(k)*width*.87)
      this.point(q,color,0)
     }
    }
   }
   if(t<.67)for(let j=0;j<(f.fall?12:f.boot&&!f.leap?2:4);j++){
     const a=hash(j+41,f.seed),b=hash(f.seed,j+19)
     const u=t/.67
     const back=u*force*((f.fall?-.267:.23)+(f.fall?.84:.47)*a),side=(b-.5)*(f.fall?1.36:.39)*u
     const y=f.y+(.115+.17*b)*force*4*u*(1-u)
     p.set(f.x-f.dx*back+f.dz*side,y,f.z-f.dz*back-f.dx*side)
     q.copy(p).addScaledVector(up,(.021-.029*u)*force)
     q.x-=f.dx*.031*force;q.z-=f.dz*.031*force
     this.segment(p,q,(.006+.008*b)*(1-u*.57),j%2?color:wet?silver:rock,.69*(1-u),.23*(1-u))
   }
  }
 }
 update(w:World,l:Lens,alpha:number,rain=0){
  const {height}=w.geo
  for(const m of [w.manual,w.partner])if(m){
   const e=w.all.get(m.id)
   if(e?.rhythm&&(e.side===1||w.visible(e))&&l.inView(e.x,height(e.x,e.z),e.z,6))this.gesture(w,e,w.tick-1+alpha,alpha)
  }
  const crowded=w.effects.length>140
  const r=clamp((l.third?10:l.size)/l.height*.74,.011,.052)
  for(const f of w.effects){
   const ranged=f.type==='cast'||f.type==='flight',heal=f.type==='heal',fall=f.type==='collapse'
   if(!ranged&&!fall&&!heal&&f.type!=='blow'||f.fallen&&detailedFalls(l))continue
   if(!l.inView(f.to.x,height(f.to.x,f.to.z),f.to.z,ranged?14:5))continue
   if((!w.visible(f)&&!w.visible(f.to))||this.count>47700)continue
   const ft=(w.tick+alpha-f.start)/TICK
   if(ft<0)continue
   const dx=f.to.x-f.x,dz=f.to.z-f.z,dist=Math.hypot(dx,dz)
   const duration=f.duration?f.duration/TICK:ranged?Math.min(.48,.104+dist*.035):heal?.254:0
   const target=height(f.to.x,f.to.z)+(f.fallen?.065:fall?.36:f.destination??.84)
   const seed=Math.floor(f.x*729+f.z*7251+f.start)
   if((heal||ranged)&&ft<duration&&dist>.06){
    if(f.arrow){
     const to=this.releases.destination(f,alpha)
     const aim=to===f.to?target:height(to.x,to.z)+(f.destination??.84)
     if(this.arrow.setup(f,height(f.x,f.z),aim,this.releases.find(f),to))this.missile(ft/duration,r,f.side)
     continue
    }
    const origin=height(f.x,f.z)+(f.source??1.03),peak=Math.min(1.62,dist*.129+.16)
    const flight=(t:number,a:T.Vector3)=>a.set(f.x+t*dx,mix(origin,target,t)+4*peak*t*(1-t),f.z+t*dz)
    const step=ft/duration,tail=Math.max(0,step-Math.min(.5,1.51/dist))
    flight(tail,p)
    for(let j=1;j<=3;j++){
     flight(mix(tail,step,j/3),q)
     this.segment(p,q,r,heal?mint:j===3?white:flax,(j-1)*.3,j*.3)
     p.copy(q)
    }
    continue
   }
   if(f.type==='flight')continue
   const t=(ft-duration-(f.fallen?descent(f.fallen).at:0))/(fall?.76:heal?.62:.274)
   if(t<0||t>=1)continue
   // A directional burst and a brief contact star read through a formation
   // even when both actors begin their attack during the same tick.
   if(!fall&&!heal){
    const facing=dist>.015?Math.atan2(dx,dz):0
    const d=dist>.02?f.parry?Math.min(.461,.49*dist):Math.min(.365,.277*dist):0
    const marker=f.type==='blow'&&!f.arrow?this.contacts.point(f):undefined
    const cx=marker?.x??f.to.x-Math.sin(facing)*d,cz=marker?.z??f.to.z-Math.cos(facing)*d
    const cy=marker?.y??target
    const strength=1-t
    const core=f.parry?mint:f.bonus?orange:flax
    if(f.parry||f.bonus)this.accent(f,t,cx,cy,cz,facing)
    for(let i=0;i<(crowded?3:f.parry?13:f.arrow?5:8);i++){
     const h=hash(seed,i),a=i*2.4+hash(i,seed)
     const vx=Math.cos(a),vy=Math.sin(a)*(.63+h*.67)+.44,vz=Math.cos(i*1.86+seed)
     const radius=(.185+.476*h)*(f.parry?1.45:f.bonus?1.31:f.arrow?.78:1)
     const at=(v:T.Vector3,u:number)=>v.set(cx,cy-.2*u*u,cz).addScaledVector(right,vx*radius*u).addScaledVector(up,vy*radius*u).addScaledVector(eye,.19+vz*radius*u)
     at(p,Math.max(0,t-.162*strength));at(q,t+.095*(1-t))
     this.segment(p,q,(.009+.012*h)*strength,i%3?core:white,.78*strength,.163*strength)
    }
    if(t<.42){
     const b=(f.arrow?.638:1)*(.102+(f.parry?.26:f.bonus?.31:.22)*(1-t/.42))
     for(let i=0;i<6;i++){
      const a=i*Math.PI/3+.18
      p.set(cx,cy,cz);p.addScaledVector(eye,.205);q.copy(p).addScaledVector(right,b*Math.cos(a)).addScaledVector(up,b*Math.sin(a))
      this.segment(p,q,.028*(1-t),i%2?core:white,.79*(1-t/.42),0)
     }
    }
    continue
   }
   const size=f.fallen?.56:fall?Math.max(.51,(f.extent??0)*.51):.29
   const sparks=f.fallen?9:fall?14:crowded?4:7
   for(let i=0;i<sparks;i++){
    const h=hash(i,seed),a=h*Math.PI*2,reach=size*(.35+hash(seed,i))*t
    const x=f.to.x+Math.cos(a)*reach,z=f.to.z+Math.sin(a)*reach
    const y=target+(f.fallen?t*(1-t)*.76:heal?t*(.59+h):t*(1-t)*(fall?size*2.96:1.27)*(1+h)-t*t*.24)
    const len=f.fallen?.026+t*.084:fall?.064*size+.026:r*1.31+.006,o=(1-t)*(f.fallen?.4:.93)
    const tint=f.fallen?turf:heal?mint:fall?i%2?rock:flax:i%3===0?white:i%3===1?orange:flax
    p.set(x,y,z);q.copy(p).addScaledVector(right,len*Math.cos(a)).addScaledVector(up,len*Math.sin(a))
    this.point(q,tint,o)
    q.copy(p).addScaledVector(up,len).addScaledVector(right,-len)
    this.point(q,tint,o)
    q.copy(p).addScaledVector(up,-len).addScaledVector(right,-len)
    this.point(q,tint,o)
   }
  }
  this.chips()
  this.prints(rain)
  this.mesh.visible=this.count>0
  if(!this.mesh.visible)return
  this.geometry.setDrawRange(0,this.count)
  for(const a of [this.positions,this.colors]){
   a.clearUpdateRanges();a.addUpdateRange(0,this.count*a.itemSize);a.needsUpdate=true
  }
 }
}
