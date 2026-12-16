import type {Weather} from '../game/seasons'
import {Precipitation} from './precipitation'
import * as T from 'three'
import {dist2,hash,noise} from '../game/land'
import type {World} from '../game/world'
import {Lens} from './camera'
import {Batches} from './paint'
import {Sculpt,ink} from './sculpt'

const meshVertex=`
varying vec3 w;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 w=p.xyz;
 gl_Position=projectionMatrix*viewMatrix*p;
}
`
const fbm=`
float h(vec2 p) {
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float n(vec2 p) {
 vec2 a=floor(p), f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(h(a),h(a+vec2(1.,0.)),f.x),mix(h(a+vec2(0.,1.)),h(a+vec2(1.)),f.x),f.y);
}
float clouds(vec2 p){
 return n(p)*.55+n(p*2.2)*.26+n(p*4.68)*.126+n(p*10.3)*.063;
}
`
const skyFragment=`
varying vec3 w;
uniform float clock;
uniform float dusk;
uniform float dawn;
uniform float night;
uniform float overcast;
${fbm}
void main(){
 vec3 d=normalize(w-cameraPosition);
 float up=clamp(d.y,0.,1.);
 float falloff=exp(-up*4.);
 vec3 horizon=mix(vec3(.748,.824,.774),vec3(.92,.48,.22),dusk);
 horizon=mix(horizon,vec3(.91,.673,.614),dawn);
 vec3 sky=mix(mix(vec3(.083,.344,.634),vec3(.173,.154,.238),dusk),horizon,falloff);
 vec2 uv=d.xz/(.065+up)*1.2+clock*.014;
 float c=clouds(uv);
 float opacity=smoothstep(.48,.765,c)*smoothstep(.005,.24,up);
 sky=mix(sky,mix(vec3(.96,.943,.873),vec3(.86,.524,.37),dusk),opacity);
 vec3 source=normalize(vec3(-.67+1.33*dawn,.43-.289*dusk-.25*dawn,.43));
 float sun=max(0.,dot(source,d));
 sky+=vec3(.36,.25,.093)*pow(sun,16.)+vec3(1.,.87,.45)*smoothstep(.998,.9995,sun);
 sky=mix(sky,mix(vec3(.267,.342,.387),vec3(.699,.768,.811),.56*c+falloff*.55),overcast);
 if(night>.001){
  vec3 nocturne=mix(vec3(.004,.009,.039),vec3(.047,.092,.181),falloff);
  vec2 sphere=d.xz/(.68+up)*93.;
  vec2 tile=floor(sphere);
  float stars=h(tile);
  vec2 pos=fract(sphere)-.17-.66*vec2(h(tile+12.1),h(tile-87.9));
  float blink=.73+.24*sin(clock*2.+stars*831.);
  float sparkle=(1.-smoothstep(0.,.032+.041*stars,length(pos)))*smoothstep(.887,.989,stars)*blink;
  nocturne+=vec3(.49,.64,.91)*sparkle*smoothstep(.08,.46,up);
  float moon=max(0.,dot(normalize(vec3(-.57,.241,-.72)),d));
  nocturne+=vec3(.122,.2,.38)*pow(moon,61.)+vec3(.74,.82,.86)*smoothstep(.99884,.999,moon);
  nocturne=mix(nocturne,vec3(.032,.054,.113)+.024*c,.76*opacity);
  nocturne=mix(nocturne,vec3(.051,.084,.132)*(.51+.49*c),overcast);
  sky=mix(sky,nocturne,night);
 }
 gl_FragColor=vec4(sky,1.);
 #include <colorspace_fragment>
}
`
const frameFragment=`
varying vec3 w;
${fbm}
void main(){
 vec2 p=w.xz;
 vec2 edge=max(vec2(0.),abs(p-79.5)-80.);
 float d=length(edge);
 float curl=clouds(p*.04+.4);
 float line=abs(fract(13.*curl)-.5);
 float mark=1.-smoothstep(.018,.065,line);
 vec3 base=mix(vec3(.006,.017,.025),vec3(.033,.067,.073),curl);
 float edgeLine=smoothstep(1.2,1.35,d)*(1.-smoothstep(1.41,1.48,d))+.7*smoothstep(1.75,1.82,d)*(1.-smoothstep(1.86,1.97,d));
 gl_FragColor=vec4(base+vec3(.024,.032,.031)*mark+vec3(.34,.202,.086)*edgeLine,1.);
 #include <colorspace_fragment>
}
`
function haze(){
 const c=document.createElement('canvas')
 c.height=c.width=48
 const g=c.getContext('2d')!,f=g.createRadialGradient(24,24,0,24,24,24)
 f.addColorStop(0,'#ffffffc9');f.addColorStop(.44,'#ffffff88');f.addColorStop(1,'#ffffff00')
 g.fillStyle=f;g.fillRect(0,0,48,48)
 return new T.CanvasTexture(c)
}
const smokeV=`
attribute float radius;
attribute float alpha;
attribute vec3 shade;
varying vec4 tint;
uniform float scale;
void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*p;
 gl_PointSize=min(117.,radius*scale/max(.28,-p.z));
 tint=vec4(shade,alpha);
}
`
const smokeF=`
uniform sampler2D blob;
varying vec4 tint;
void main(){
 gl_FragColor=tint*texture2D(blob,gl_PointCoord);
 #include <colorspace_fragment>
}
`
function slopes(){
 const m=new Sculpt()
 for(let i=0;i<128;i++){
  const u=i*Math.PI/64,r=104+hash(i,3)*15
  m.local(79.5+r*Math.cos(u),0,79.5+r*Math.sin(u),i*.7,()=>{
   m.blob(0,0,0,16,8+noise(i*.32,3)*25,15,0x557672,.22,0)
  })
 }
 return new T.Mesh(m.build(),new T.MeshLambertMaterial({vertexColors:true}))
}
function swallow(){
 const m=new Sculpt()
 m.blob(0,0,0,.036,.031,.114,ink,.02,-1)
 for(const s of [-1,1]){
  m.joint(8,0,0,s,()=>{
   const a=[s*.352,.035,-.02] as [number,number,number]
   m.face([0,0,-.066],[0,.02,.065],a,ink)
   m.face(a,[0,.02,.065],[0,0,-.066],ink)
  })
  m.face([0,0,-.06],[s*.062,0,-.18],[s*.012,.02,-.08],ink)
 }
 return m.build(true)
}
/** Sky for the low camera, a contour-print table under the strategic board,
 * and world-space particles. No simulation state or random stream is mutated. */
export class Air{
 readonly sky=new T.Mesh(new T.SphereGeometry(300,32,18),new T.ShaderMaterial({depthWrite:false,side:T.BackSide,vertexShader:meshVertex,fragmentShader:skyFragment,uniforms:{clock:{value:0},dusk:{value:0},night:{value:0},dawn:{value:0},overcast:{value:0}}}))
 readonly table=new T.Mesh(new T.PlaneGeometry(840,840),new T.ShaderMaterial({vertexShader:meshVertex,fragmentShader:frameFragment}))
 readonly mountains=slopes()
 readonly particles=new T.BufferGeometry()
 readonly cloud=new T.Points(this.particles,new T.ShaderMaterial({vertexShader:smokeV,fragmentShader:smokeF,uniforms:{scale:{value:900},blob:{value:haze()}},transparent:true,depthWrite:false}))
 count=0
 debris:Precipitation
 constructor(scene:T.Scene){
  this.debris=new Precipitation(scene)
  this.sky.renderOrder=-4
  this.table.rotation.x=-Math.PI/2;this.table.position.set(79.5,-1.44,79.5)
  for(const [name,len] of [['position',3],['shade',3],['alpha',1],['radius',1]] as const){
   this.particles.setAttribute(name,new T.BufferAttribute(new Float32Array(2400*len),len).setUsage(T.DynamicDrawUsage))
  }
  this.cloud.frustumCulled=false
  scene.add(this.sky,this.mountains,this.table,this.cloud)
 }
 emit(x:number,y:number,z:number,r:number,alpha:number,red:number,g:number,b:number){
  if(this.count>=2400)return
  const i=this.count++,a=this.particles.attributes
  a.position.setXYZ(i,x,y,z);a.shade.setXYZ(i,red,g,b);a.radius.setX(i,r);a.alpha.setX(i,alpha)
 }
 update(w:World,l:Lens,b:Batches,time:number,{dusk,night,dawn}:import('./lamps').Light,dpr:number,air:Weather,quality:number){
  const {ground,height,HOME,RIVAL}=w.geo
  this.debris.update(l,time,air,quality)
  this.sky.material.uniforms.overcast.value=Math.max(air.rain,air.mist*.85,air.snow*.82)
  this.sky.visible=this.mountains.visible=l.horizon
  this.table.visible=!l.horizon
  this.sky.position.copy(l.cam.position)
  this.sky.material.uniforms.clock.value=time;this.sky.material.uniforms.dusk.value=dusk
  this.sky.material.uniforms.night.value=night;this.sky.material.uniforms.dawn.value=dawn
  const close=l.third||l.size<48
  this.cloud.visible=close
  if(!close)return
  this.count=0
  this.cloud.material.uniforms.scale.value=l.height*dpr*.5/Math.tan(l.cam.fov*Math.PI/360)
  for(const e of w.structures){
   const py=ground(e.x,e.z)
   if(!w.visible(e)||!l.inView(e.x,py+1,e.z,4)||dist2(l,e)>1750)continue
   const ruin=e.build===1&&e.hp/w.max(e.side,e.kind)<.45
   if(ruin||e.kind==='house'||e.kind==='smith'){
    const {x,z}=e,off=ruin?[0,0]:e.kind==='house'?[-.52,-.25]:[-1.05,.24]
    const a=e.turn*Math.PI*.5
    for(let j=0;j<12;j++){
     const h=(time*.328+j/12+hash(e.id,72))%1
     const u=x+off[0]*Math.cos(a)+off[1]*Math.sin(a)+h*.95+Math.sin(time*1.7+e.id+h*8)*(.037+h*.072)
     const v=z+off[1]*Math.cos(a)-off[0]*Math.sin(a)-h*.37
     const y=py+(e.kind==='house'?1.71:2.45)*e.build+h*1.78
     const k=ruin?.056:.89
     this.emit(u,y,v,.24+.797*h,(1-h)*.224,k,k*.98,k*.91)
    }
   }
   if(e.build<1&&e.kind!=='wall'){
    for(let j=0;j<7;j++){
     const h=(time*.79+j/7+hash(e.id,17))%1
     this.emit(e.x+Math.sin(e.id+j)*1.34,py+h*.9,e.z+Math.cos(e.id+j)*1.34,h*.719+.244,(1-h)*.45,.82,.648,.357)
    }
   }
  }
  for(const e of w.units)if(w.units.length<550&&e.walking&&!e.host&&w.visible(e)&&l.inView(e.x,0,e.z,1)){
   for(let j=0;j<3;j++){
    const age=(time*1.81+j*.333+hash(e.id,22))%1
    const x=e.x-Math.sin(e.angle)*age*.825,z=e.z-Math.cos(e.angle)*age*.825
    this.emit(x,height(x,z)+.105+age*.14,z,.153+age*.41,.29*(1-age),.81,.63,.36)
   }
  }
  if(Math.max(air.rain,air.snow,air.winter)<.5)for(const p of [HOME,RIVAL]){
   if(!w.visible(p))continue
   for(let i=0;i<5;i++){
    const angle=time*.286+i*.16,rad=9+Math.sin(i*4.39)*1.54,x=p.x+Math.cos(angle)*rad,z=p.z+Math.sin(angle)*rad,y=ground(x,z)+4.4+Math.cos(angle*4+i)*.63
    b.add('swallow',swallow,x,y,z,-angle,1,1,1,b.paint.moving,true,0,0,time+i*.25)
   }
  }
  this.particles.setDrawRange(0,this.count)
  for(const attr of Object.values(this.particles.attributes))attr.needsUpdate=true
 }
}
