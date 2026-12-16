import {crag,ridges,pine} from './ridge'
import {stow} from './rigging'
import {post,wake} from './shipping'
import {casualties} from './casualty'
import {Occupations} from './occupation'
import {Inclines} from './incline'
import {Advances} from './advance'
import {LastPoses} from './lastPose'
import {Effects} from './effects'
import {Aperture} from './aperture'
import {weather,type Weather} from '../game/seasons'
import type {Game} from '../game/game'
import {daylight,type Light} from './lamps'
import {Air} from "./air"
import * as T from 'three'
import {Lens} from './camera'
import {Batches,PaintBox} from './paint'
import {TerrainPatches} from './patches'
import {district} from './district'
import {architecture,scaffold} from './buildings'
import {Horses,saddleOffset,passAngle} from './gait'
import {motion} from './melee'
import {Footwork} from './footwork'
import {actor,coveredCart,lowActor,rankFigure,steed,fighter} from './actors'
import {drawFlocks} from './flock'
import {modelElevation} from './elevation'
import {Banks,shadeRoom} from './banks'
import {grove,species} from './groves'
import {tree,feature,grass,stoneBridge,hamlet} from './nature'
import {earthCanvas,plane,soilTexture} from './soil'
import type {Board} from '../game/geography'
import {N,cell,clamp,dist2,hash,index,mix,noise,random,type Point} from '../game/land'
import {spec,isBoat,isHero,mounted,archer,type Building,type Unit} from '../game/catalog'
import type {World,Entity,Site} from '../game/world'
type Tuft={x:number,y:number,z:number,s:number,type:number,a:number}
function foliage(board:Board){
 const {bank,bridge,HOME,RIVAL,height}=board
 const out:Tuft[]=[],rng=random(301)
 for(let i=0;i<42000;i++){
  const x=rng()*(N-1),z=rng()*(N-1),d=bank(x,z)
  if(d<.15||bridge[index(x,z)])continue
  if(d>1&&(noise(x*.73,z*.73)<.45||[HOME,RIVAL].some(p=>(Math.min(Math.abs(x-p.x),Math.abs(z-p.z))<1.2&&dist2(p,{x,z})<290)||dist2(p,{x,z})<31)))continue
  out.push({x,z,y:height(x,z),a:rng()*6.28,type:d<.8?2:rng()>.78?1:0,s:.56+rng()*.72})
 }
 return out
}
function disc(){
 const geo=new T.PlaneGeometry(2,2);geo.rotateX(-Math.PI/2);return geo
}
function shade(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64
 const g=canvas.getContext('2d')!,grad=g.createRadialGradient(32,32,0,32,32,32)
 grad.addColorStop(0,'#21160997');grad.addColorStop(.53,'#29180652');grad.addColorStop(1,'#29180600')
 g.fillStyle=grad;g.fillRect(0,0,64,64)
 return new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false})
}
const ring=(r:number)=>{const g=new T.RingGeometry(r,1,56);g.rotateX(-Math.PI/2);return g}
const ringColor=(color:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity:.96,depthWrite:false,side:T.DoubleSide})
export type Ghost={kind:Building,p:Point,valid:boolean,turn:number}
export class Stage{
 lens=new Lens()
 scene=new T.Scene()
 air=new Air(this.scene)
 effects=new Effects(this.scene)
 aperture=new Aperture()
 paint=new PaintBox()
 batch=new Batches(this.scene,this.paint)
 env=new Batches(this.scene,this.paint)
 render:T.WebGLRenderer
 sun=new T.DirectionalLight(0xffedd1,2.59)
 sky=new T.HemisphereLight(0xd7ebff,0xf3ca98,1.47)
 soil:HTMLCanvasElement
 grass:Tuft[]
 private patches:TerrainPatches
 private land:T.Mesh<T.PlaneGeometry,T.Material[]>
 private river:T.Mesh
 shadows=shade()
 highlight=ringColor(0x72ffbf)
 hostile=ringColor(0xff674c)
 focus=ringColor(0xffe39c)
 good=new T.MeshBasicMaterial({color:0x5ef6c2,transparent:true,opacity:.65,depthWrite:false})
 bad=new T.MeshBasicMaterial({color:0xff5640,transparent:true,opacity:.7,depthWrite:false})
 private lastSight=-1
 private previousWorld?:Game
 topo=-1
 forest=-1
 private banks=new Banks()
 private markers:Array<Partial<Record<Unit,ReturnType<Batches['prepare']>>>>=[{},{},{}]
 wildlife:Site[]=[]
 envKey=''
 time=0
 clock=0
 quality=1
 onFoot=false
 private horses=new Horses()
 private occupations=new Occupations()
 private inclines=new Inclines()
 private advances=new Advances()
 private steps=new Footwork()
 private lastPoses=new LastPoses(this.paint)
 private doors=new WeakMap<object,number>()
 lighting=0
 constructor(canvas:HTMLCanvasElement,w:World){
  this.render=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  const renderer=this.render
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.outputColorSpace=T.SRGBColorSpace
  this.scene.background=new T.Color(0xc0d9dc)
  this.scene.fog=new T.FogExp2(0xc8ddd8,.005)
  const sun=this.sun;sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00023;sun.shadow.normalBias=.018
  sun.shadow.camera.near=.1;sun.shadow.camera.far=161
  this.scene.add(sun,sun.target,this.sky,this.paint.lamps.points)
  this.lens.geo=w.geo
  this.soil=earthCanvas(w.geo)
  this.grass=foliage(w.geo)
  this.paint.earth.map=soilTexture(this.soil,w)
  this.topo=w.topology;this.forest=w.treeVersion
  const land=this.land=new T.Mesh(plane(false,w.geo),[this.paint.earth])
  this.patches=new TerrainPatches(land.geometry)
  const river=this.river=new T.Mesh(plane(true,w.geo),this.paint.river)
  land.receiveShadow=river.receiveShadow=true
  this.scene.add(land,river)
  this.resize()
 }
 resize(){
  const el=this.render.domElement,w=el.clientWidth,h=el.clientHeight
  this.lens.resize(w,h)
  this.render.setPixelRatio(Math.min(window.devicePixelRatio,this.quality===2?2:this.quality===0?1:1.42))
  this.render.setSize(w,h,false)
 }
 refresh(){this.effects.work.reset();this.effects.contacts.reset();this.effects.releases.reset();this.lastPoses.reset();this.lastSight=this.topo=this.forest=-1;this.envKey=''}
 private animate(w:Game,e:Entity,k:Unit,x:number,y:number,z:number,s:number,ride:boolean,step:number,advance:number,alpha:number,follow?:Entity){
  const l=this.lens
  const bow=e.cool>0&&archer(k)
  if(bow&&alpha>0)this.effects.releases.bridge(w,e,k,this.steps,this.horses,advance,ride)
  const drive=this.steps.sample(e,k,w.tick,alpha,advance,s,ride,w.controlled(e.id))
  if(w.tick-e.hit<=5&&(k==='guard'||k==='pike'||k==='scout'||k==='rider'||k==='escort'))
   drive.jolt=this.effects.contacts.reaction(w,e,drive.yaw)
  if(k==='guard')drive.brace=this.advances.sample(w,e,alpha,advance)
  if(k==='worker'||k==='sapper')drive.task=this.occupations.sample(w,e,alpha)
  if(e.cool){
   if(bow)this.effects.releases.prepare(w,e,k,drive)
   drive.incline=this.inclines.stroke(w,e,k,drive,alpha)
   if(this.effects.contacts.response(w,e,k))drive.deflected=true
  }
  const q=motion(e,k,w.tick,alpha,step,ride,drive)
  const mount=ride?this.horses.pose(e,w.tick,alpha,advance,s,passAngle(w,e)):undefined
  if(bow&&!alpha)this.effects.releases.capture(w,e,k,drive,q,mount)
  if(drive.task?.pace&&(l.third?dist2(e,l)<144:l.size<25&&dist2(e,l)<361))this.effects.work.sample(e,drive.task,x,y,z,drive.yaw)
  if(e.cool&&(l.third?dist2(e,l)<256:l.size<33))this.effects.contacts.attach(w,e,k,step,s,drive,mount)
  const leap=drive.take==='vault'
  if(e.walking||leap){
   if(mount){
    if(l.third?dist2(e,l)<188:l.size<30&&dist2(e,l)<441)
     this.effects.tracks.track(e,mount,x,z,drive.yaw+mount.yaw,s,advance)
   }else if(e===follow||(l.third?dist2(e,l)<124:l.size<25&&dist2(e,l)<241)){
    this.effects.tracks.track(e,q,x,z,drive.yaw,s,advance,true,leap)
   }
  }
  if(l.third?dist2(e,l)<412:l.size<47&&dist2(e,l)<1600)
   this.lastPoses.record(e,x,y,z,drive.yaw,e.step-advance*(1-alpha),q,mount)
  return {drive,q,mount}
 }
 // Rebuild motion history after a seek without issuing intermediate
 // draw calls, advancing the parked game or playing intermediate sounds.
 resetMotion(){
  this.steps=new Footwork()
  this.horses=new Horses()
  this.occupations=new Occupations()
  this.inclines=new Inclines()
  this.advances=new Advances()
  this.lastPoses.reset()
  this.effects.work.reset()
  this.effects.contacts.reset()
  this.effects.releases.reset()
  this.effects.tracks.reset()
 }
 prime(w:Game,alpha:number){
  this.effects.work.begin(w,w.tick+alpha)
  this.effects.contacts.begin(w)
  this.effects.releases.begin(w)
  this.effects.tracks.begin(w,w.tick+alpha)
  this.lastPoses.begin(w,w.tick+alpha)
  this.effects.tracks.landings(this.lens,this.lastPoses)
  const height=modelElevation(w.geo)
  for(const e of w.units){
   const k=e.kind as Unit
   if(e.host||isBoat(k)||k==='engine'||k==='trader'||!w.visible(e))continue
   const ride=mounted(k)&&!e.foot
   const x=mix(e.previous.x,e.x,alpha),z=mix(e.previous.z,e.z,alpha)
   const v=e.walking?Math.min(.67,Math.hypot(e.x-e.previous.x,e.z-e.previous.z)):0
   const a=(e.step-v*(1-alpha))*(ride?3.55:5.52)+e.id*.46
   this.animate(w,e,k,x,height(x,z),z,isHero(k)?1.116:1,ride,a,v,alpha)
  }
 }
 private light(air:Weather,{dusk,dawn,night}:Light){
  const l=this.lens,sun=this.sun
  const scale=l.third?24:clamp(l.size*1.26,16,62)
  sun.castShadow=this.quality>0&&(l.size<78||l.third)
  const sh=sun.shadow.camera
  sh.left=sh.bottom=-scale;sh.right=sh.top=scale;sh.updateProjectionMatrix()
  const x=Math.round(l.x*6)/6,z=Math.round(l.z*6)/6
  sun.position.set(x-46+76*dawn,64-29*dusk-21*dawn,z+32+12*dawn-20*dusk);sun.target.position.set(x,0,z)
  const fog=this.scene.fog as T.FogExp2
  ;(this.scene.background as T.Color).set(l.horizon?0xc0d9dc:0x142430)
  const cool=Math.max(air.winter,air.rain,air.snow,air.mist*.78)
  const grey=Math.max(air.mist,air.rain,air.snow*.55)
  this.paint.climate.value.set(air.spring,air.autumn,Math.max(air.winter,air.snow*.77),air.rain)
  fog.density=l.horizon?(l.third?.023:.017)+.045*air.mist+.013*air.rain+.012*air.snow:(.11+.153*air.mist+.052*air.rain)/Math.max(18,l.size)
  fog.color.set(0xc8ddd8).lerp(new T.Color(0xc2d1dc),cool)
  const warmth=dusk+.54*dawn
  this.sun.intensity=mix(2.57-warmth*.66,1.41,night)*(1-.5*grey)
  this.sky.intensity=mix(1.54-warmth*.49+.17*grey,.93,night)
  this.sun.color.set(0xffedd1).lerp(new T.Color(0xc5d8f6),cool).lerp(new T.Color(0xff9948),dusk).lerp(new T.Color(0xffc4aa),dawn).lerp(new T.Color(0x85acf9),night)
  this.sky.color.set(0xd7ebff).lerp(new T.Color(0xb4bdec),dusk).lerp(new T.Color(0xacc7f7),dawn).lerp(new T.Color(0x8296d4),night)
  this.sky.groundColor.set(0xf3ca98).lerp(new T.Color(0xad7760),warmth).lerp(new T.Color(0x877998),night)
  fog.color.lerp(new T.Color(0xf6b080),dusk).lerp(new T.Color(0xffddd0),dawn).lerp(new T.Color(0x354e79),night)
  if(dawn>.05&&l.third)fog.density+=.006*dawn
 }
 private scenery(w:World){
  const {height,ground,bridges}=w.geo
  const l=this.lens,b=this.env
  const key=[Math.round(l.x*2),Math.round(l.z*2),Math.round(l.yaw*60),Math.round(l.pitch*60),Math.round(l.size*3),l.gallery,l.third,l.third?Math.round(l.bearing*10):0,l.third?Math.round(l.inclination*12):0,l.third?Math.round(l.chase*6):0,l.width,l.height,w.treeVersion,w.topology,w.discovery,this.quality].join('/')
  if(key===this.envKey)return
  this.envKey=key;this.wildlife.length=0
  b.reset()
  const detail=l.third||l.size<40
  this.banks.place(l,w,detail&&!!this.quality)
  for(const n of w.landscape()){
   const {x,z,kind}=n,y=ground(x,z),d=dist2(l,n)
   if((l.third&&d>4500)||!l.inView(x,y+.94,z,2.8))continue
   const a=hash(x,z)
   if(kind==='tree'){
    const rand=hash(x+40,z+10),zone=w.geo.id
    const v=(zone==='han'||zone==='jian')&&rand<.51?(rand<.29?4:3):zone==='wei'&&rand>.59?(rand>.82?9:6):zone==='fu'&&rand>.84?8:Math.min(9,Math.floor(10*(rand**1.64)))
    const s=(.71+.511*a)*(n.sprout===undefined?1:.29+.71*n.left/115)
    const low=!detail||d>(l.third?361:560)||!this.quality
    if(l.gallery?this.occludes(x,y,z,1.83*s,4.12*s):l.third&&this.occludes(x,y,z,1.35,2.8))continue
    const wild=species(w.geo,x,z,v)
    const width=low?s:Math.min(s,shadeRoom(w,n))
    if(!low)this.banks.add(x,z,y,s,wild,v)
    const level=low?0:l.third?d<162?2:1:l.size<12||this.quality===2&&l.size<23&&d<225?2:1
    b.add('tree'+(wild?wild+level:v+String(low)),()=>wild?grove(wild,level):tree(v,low),x,y,z,a*6.28,width,s,width,this.paint.crown,!low||l.size<50)
   }else if(kind==='fish'||kind==='deer'||kind==='relic'){
    if(!l.gallery||kind!=='deer')this.wildlife.push(n)
   }else{
    if(l.gallery&&this.occludes(x,y,z,.88,1.14))continue
    b.add(kind,()=>feature(kind),x,height(x,z),z,a*6.28)
   }
  }
  if(this.quality&&detail)for(const t of this.grass){
   if(dist2(l,t)>(l.third?296:640)||!l.inView(t.x,t.y,t.z,1.66)||w.nav.occupied[index(t.x,t.z)]||w.villages[index(t.x,t.z)])continue
   b.add('grass'+t.type,()=>grass(t.type),t.x,t.y,t.z,t.a,t.s,t.s,t.s,this.paint.crown,false)
  }
  for(const p of ridges(w.geo)){
   const {x,y,z,h,yaw,r,v,w:width,pine:scale}=p
   const d=dist2(l,p)
   if((l.third&&d>5700)||!l.inView(x,y+h*.5,z,h*.6+r+scale*2))continue
   if((l.gallery||l.third)&&this.occludes(x,y,z,r*1.2,h+scale*2))continue
   const low=!this.quality||!detail||d>(l.third?580:1120)
   b.add('ridge'+v+low,()=>crag(v,low),x,y,z,yaw,r,h,width,this.paint.ridge,!low)
   if(scale&&(!low||l.size<130||h>1.88)){
    b.add('cedar'+v%3+low,()=>pine(v%3,low),x,y+h*.81,z,yaw+v*1.29,scale,scale,scale,this.paint.crown,!low)
   }
  }
  for(const [i,v] of bridges.entries())if(l.inView(v.x,0,v.z,7)){
   b.add('bridge'+w.geo.id+i,()=>stoneBridge(v,ground),v.x,ground(v.x,v.z),v.z,v.alongZ?Math.PI/2:0,1,1,1,this.paint.roof)
  }
  b.finish()
 }
 private occludes(x:number,y:number,z:number,r:number,h:number){
  const a=this.lens.cam.position,b={x:this.lens.x,z:this.lens.z,y:this.lens.target.y}
  const dx=a.x-b.x,dz=a.z-b.z,q=((x-b.x)*dx+(z-b.z)*dz)/(dx*dx+dz*dz)
  if(q<.03||q>1+r/this.lens.chase)return false
  if(this.lens.gallery){
   // In a narrow shot the foreground may cover a second participant even
   // though the exact centre line is clear. Keep the middle of the shot free.
   const t=clamp(1-q,0,1)
   r+=Math.min(3.6,this.lens.size*this.lens.cam.aspect*.31)*t
   h+=Math.min(.68,this.lens.size*.087)*t
  }
  return (b.x+dx*q-x)**2+(b.z+dz*q-z)**2<r*r&&mix(b.y,a.y,q)<y+h
 }
 draw(w:Game,dt:number,alpha:number,chosen:Set<number>,hover:number,ghost:Ghost[],follow?:Entity,focus=0,opponent=0){
  const l=this.lens,paint=this.paint,b=this.batch
  const height=modelElevation(w.geo),ground=w.geo.ground
  if(l.geo!==w.geo){
   this.refresh();l.geo=w.geo
   this.soil=earthCanvas(w.geo);this.grass=foliage(w.geo)
   this.land.geometry.dispose();this.river.geometry.dispose()
   this.land.geometry=plane(false,w.geo);this.patches=new TerrainPatches(this.land.geometry);this.river.geometry=plane(true,w.geo)
  }
  this.time+=dt;paint.time.value=this.time;paint.motionTime.value=(w.tick-1+alpha)*.1;this.clock=w.tick*.1
  this.onFoot=!!follow&&(!mounted(follow.kind)||!!follow.foot)
  const lock=follow&&w.manual?.lock?w.all.get(w.manual.lock):undefined
  const contest=lock&&follow?clamp((5-Math.sqrt(dist2(follow,lock)))/3,0,1):0
  const age=follow?w.tick+alpha-follow.hit:90
  const impact=age<2.36&&age>=0?Math.sin(4.67*age)*Math.exp(-1.91*age):0
  l.update(dt,follow,this.onFoot,alpha,!!w.manual?.running,contest,impact)
  paint.lineOfSight(w,l,alpha)
  paint.clearance.update(w,l,alpha,follow?.id||focus,opponent)
  if(this.previousWorld!==w||this.lastSight!==w.visibilityVersion){paint.reveal(w);this.lastSight=w.visibilityVersion;this.previousWorld=w}
  if(w.topology!==this.topo||Math.abs(w.treeVersion-this.forest)>5){
   const old=paint.earth.map
   paint.earth.map=soilTexture(this.soil,w);old?.dispose();this.forest=w.treeVersion;this.topo=w.topology
  }
  const air=weather(w)
  const light=daylight(this.lighting,this.clock)
  this.patches.visible(l.frustum)
  this.light(air,light);this.scenery(w);b.reset();this.air.update(w,l,b,this.time,light,this.render.getPixelRatio(),air,this.quality)
  this.banks.draw(b,this.time,air,this.quality>0&&w.units.length<2100,w)
  if(w.pasture)drawFlocks(w,l,b,this.time,alpha)
  for(const n of this.wildlife){
   const {kind,x,z}=n,h=hash(x,z)*6.28
   b.add('wild'+kind,()=>feature(kind),x,kind==='fish'?ground(x,z)-.137:height(x,z),z,h,1,1,1,paint.moving,kind!=='fish',0,0,this.time+h)
  }
  const show=(o:Point,y:number,r:number)=>l.inView(o.x,y+r*.5,o.z,r+1.1)&&(!l.third||dist2(o,l)<4400)
  const camera=l.cam.matrixWorldInverse.elements
  const projectedScale=l.height*l.cam.projectionMatrix.elements[5]*.5
  const threshold=(this.quality===2?10.8:this.quality===1?16.3:24)
  const distant=(x:number,y:number,z:number,s=1)=>{
   const depth=-(camera[2]*x+camera[6]*y+camera[10]*z+camera[14])
   return depth>0&&projectedScale*s<depth*threshold*(.88+.24*hash(x,z))
  }
  const pick=(id:number,x:number,y:number,z:number,r:number,side:number)=>{
   if(id!==hover&&!chosen.has(id))return
   const key=chosen.has(id)?side===1?'our':'their':'hover'
   b.add(key,()=>ring(.928),x,y+.045,z,0,r,1,r,key==='our'?this.highlight:key==='their'?this.hostile:this.focus,false)
  }
  for(const p of w.beacons??[])if(show(p,ground(p.x,p.z),5)){
   b.add('post'+p.side,()=>post(p.side),p.x,ground(p.x,p.z)-.153,p.z,.47,1,1,1,paint.moving,true,-80-p.z,0,this.time)
  }
  for(const t of w.towns)if(show(t,ground(t.x,t.z),5)){
   b.add('town'+t.side,()=>hamlet(t.side),t.x,height(t.x,t.z),t.z,0,1,1,1,paint.moving,true,0,0,this.time)
   for(const [i,k] of t.civic.lots.entries()){
    const {x,z}=cell(k)
    const market=i>=4&&i===t.civic.lots.length-1
    const s=market?.52:.71
    if((l.gallery||l.third)&&this.occludes(x,ground(x,z),z,s*1.5,s*2.4))continue
    const a=Math.atan2(t.x-x,t.z-z)
    const far=distant(x,ground(x,z),z,s)
    b.add('village'+(market?'market'+t.side:i%3)+far,()=>(far?district:architecture)(market?'market':'house',t.side,i%3),x,ground(x,z),z,a,s,s,s,paint.roof,true,0,0,this.time)
   }
   if(w.visible(t)&&l.size<41){
    const count=Math.min(7,Math.floor(t.civic.households/9))
    for(let j=0;j<count;j++){
     const phase=this.clock*(.65+.04*j)+j*2.41
     const x=t.x+1.29*Math.sin(phase),z=t.z+.97*Math.cos(phase)
     b.add('local'+t.side,()=>actor('worker',t.side,false),x,height(x,z),z,phase+Math.PI/2,.72,.72,.72,paint.moving,true,phase*8,1,this.time)
    }
   }
  }
  for(const v of w.renewal?.families??[])if(show(v,ground(v.x,v.z),2)){
   const x=mix(v.previous.x,v.x,alpha),z=mix(v.previous.z,v.z,alpha),cx=Math.cos(v.angle),sz=Math.sin(v.angle)
   b.add('migrationCart',coveredCart,x,height(x,z),z,v.angle,.97,.97,.97,paint.moving,true,v.walk*4,v.wait?0:1,this.time)
   if(l.size<65||l.third)for(let i=0;i<v.number;i++){
    // Keep one villager by the handles, the others walking behind.
    const dx=i<2?0:i===2?.667:-.667,dz=i===0?1.18:i===1?-1:-.27
    let px=x+cx*dx+sz*dz,pz=z-sz*dx+cx*dz
    if(!w.nav.clear(px,pz,1)){px=mix(x,px,.65);pz=mix(z,pz,.65)}
    if(!w.nav.clear(px,pz,1))continue
    b.add('migrants',()=>actor('worker',0,false),px,height(px,pz),pz,v.angle,.866,.866,.866,paint.moving,true,v.walk*6+i*2,v.wait?0:1,this.time)
   }
  }
  for(const v of w.traffic)if((v.side===1||w.visible(v))&&show(v,ground(v.x,v.z),1.6)){
   const x=mix(v.previous.x,v.x,alpha),z=mix(v.previous.z,v.z,alpha)
   b.add('countyCart'+v.side,()=>actor('trader',v.side,false),x,height(x,z),z,v.angle,1.03,1.03,1.03,paint.moving,true,v.walk*4.5,v.delay?0:1,this.time)
  }
  for(const e of w.landmarks()){
   const {x,z,side,id}=e,kind=e.kind as Building,s=spec[kind],y=ground(x,z),size=s.size
   if(!show(e,y,Math.max(s.height,size))||side===2&&!w.known(e))continue
   if((l.gallery||l.third)&&kind!=='field'&&this.occludes(x,y,z,size*.71,s.height))continue
   if(e.build<1)b.add('frame'+size,()=>scaffold(size),x,y,z,0,1,.44+e.build,1)
   const variant=kind==='field'?e.left<=0?4:Math.max(0,3-Math.floor(e.left/121)):kind==='house'?e.id%3:0
   const age=['hall','gate','house','wall','camp'].includes(kind)?('age' in e?e.age:w.teams[side].age):0
   let gate=0
   if(kind==='gate'&&'hp' in e){
    let open=false
    if(!e.locked)w.nearby(e,3.2,a=>{if(!spec[a.kind].size&&a.side===side&&(side===1||w.visible(a)))open=true})
    gate=mix(this.doors.get(e)??0,+open,1-Math.exp(-dt*10))
    this.doors.set(e,gate)
   }
   const far=distant(x,y,z),angle=e.turn*Math.PI/2
   // One working household per field. Carry its local offset in the
   // otherwise unused building channels, shared by the shadow shader.
   let bent=0
   if(kind==='field'&&!far&&(l.third||l.size<29)&&'hp' in e&&e.build>=1){
    w.nearby(e,2.6,a=>{
     const o=a.orders[0]
     if(a.kind!=='worker'||!a.working||o?.act!=='work'||o.target!==id||a.host||a.side!==side||side===2&&!w.visible(a))return
     const dx=mix(a.previous.x,a.x,alpha)-x,dz=mix(a.previous.z,a.z,alpha)-z
     gate=dx*Math.cos(angle)-dz*Math.sin(angle)
     bent=8+dx*Math.sin(angle)+dz*Math.cos(angle)
    })
   }
   b.add(kind+side+':'+variant+':'+age+far,()=>(far?district:architecture)(kind,side,variant,age),x,y,z,angle,1,.065+.935*e.build,1,paint.roof,true,gate,'hp' in e?+(e.build<1):-1,this.time,bent)
   pick(id,x,y,z,size*.694,side)
  }
  this.effects.begin(l)
  this.effects.work.begin(w,w.tick+alpha)
  this.effects.contacts.begin(w)
  this.effects.releases.begin(w)
  this.effects.tracks.begin(w,w.tick+alpha)
  this.lastPoses.begin(w,w.tick+alpha)
  this.effects.tracks.landings(this.lens,this.lastPoses)
  const crowded=w.units.length>750
  const many=chosen.size>150
  for(const e of w.units){
   if(e.host||e.side===2&&!w.visible(e))continue
   const x=mix(e.previous.x,e.x,alpha),z=mix(e.previous.z,e.z,alpha),kind=e.kind as Unit
   if(!l.third&&dist2(l,e)>l.size*l.size*(l.cam.aspect*l.cam.aspect+(l.horizon?65:1.85)))continue
   const boat=isBoat(kind),y=boat?ground(x,z)-.151:height(x,z)
   if(!show(e,y,1.6)||l.third&&e!==follow&&!paint.clearance.active&&this.occludes(x,y,z,.66,mounted(kind)?1.83:1.26))continue
   const hero=isHero(kind)
   const low=!hero&&!boat&&(l.third?dist2(l,e)>(crowded?484:676):l.size>57||dist2(e,l)>1720)
   if(low){
    // Distant markers have no articulated joints. Reuse the exact same
    // geometry without a per-instance animation stream or a shadow pass.
    const store=this.markers[e.side]
    const model=store[kind]??(store[kind]=b.prepare(kind+e.side+'mark',()=>lowActor(kind,e.side),paint.props,false))
    model.add(x,y,z,e.angle,1,1,1,0,0,0,0)
    if(!l.third&&(!many||hover===e.id))pick(e.id,x,y,z,(mounted(kind)&&!e.foot?.69:.43)*1.21,e.side)
    continue
   }
   const mid=crowded&&!hero&&!boat&&kind!=='engine'&&kind!=='trader'&&(l.third?dist2(e,l)>54:l.size>19||dist2(e,l)>59)
   const foot=!!e.foot
   const s=hero?1.116:1
   const walking=e.walking?1:0,attack=e.working||!!spec[kind].power&&e.cool>spec[kind].interval*10-4
   const advance=e.walking?Math.min(.67,Math.hypot(e.x-e.previous.x,e.z-e.previous.z)):0
   const a=(e.step-advance*(1-alpha))*(mounted(kind)&&!foot?3.55:5.52)+e.id*.46
   const elite=!!w.elite(e.side,kind)
   let yaw=e.angle,screen=0
   if(!mid&&!boat&&kind!=='engine'&&kind!=='trader'){
    const ride=mounted(kind)&&!foot
    const {drive,q,mount}=this.animate(w,e,kind,x,y,z,s,ride,a,advance,alpha,follow)
    yaw=drive.yaw
    if(paint.clearance.active)screen=paint.clearance.mask(l,e,x,y,z,s,ride)
    const flash=.689*clamp(1-(w.tick+alpha-e.hit)/1.22,0,1)**2
    let rx=x,ry=y,rz=z
    if(mount){
     const pose=mount
     const bearing=yaw+pose.yaw
     const saddle=saddleOffset(pose,bearing,s)
     rx+=saddle.x;ry+=saddle.y;rz+=saddle.z
     b.add('steed'+kind+e.side+elite,()=>steed(kind,e.side,elite),x,y,z,bearing,s,s,s,paint.steeds,true,pose.first,pose.second,pose.weight,flash*.47,undefined,undefined,undefined,0,screen)
    }
    if(screen<.53&&(l.third?dist2(e,l)<144:l.size<33))this.effects.trail(e,kind,w.tick,alpha,a,ride,rx,ry,rz,yaw,s,drive)
    const job=drive.task?.item
    b.add('unit'+kind+e.side+ride+elite+(job?':'+job:''),()=>fighter(kind,e.side,ride,elite,job),rx,ry,rz,yaw,s,s,s,paint.humans,true,q.first,q.second,q.weight,(ride?2:0)+walking+flash,q.legs,q.overlay,q.pitch,q.slide,screen)
   }else{
    b.add(kind+e.side+foot+mid+elite,()=>mid?rankFigure(kind,e.side,elite):actor(kind,e.side,foot,elite),x,y,z,yaw,s,s,s,paint.moving,true,boat?-100-e.id*.592:a,walking,this.time,boat?stow(w.geo,x,z):attack?1:0)
   }
   if(boat&&walking&&l.size<64){
    const scale=kind==='fisher'?.7:kind==='ferry'?1:1.18
    b.add('spray',wake,x,y+.021,z,e.angle,scale,1,scale,paint.moving,false,0,0,this.time)
   }
   const r=boat?(kind==='fisher'?.81:1.21):mounted(kind)&&!foot?.69:.43
   if(!mid&&screen<.57)b.add('shade',disc,x,y+.026,z,yaw,r,1,r*1.41,this.shadows,false)
   if(!l.third&&(!many||hover===e.id||hero))pick(e.id,x,y,z,r*1.21,e.side)
  }
  for(const id of [hover,...chosen])if(id<0){
   const n=w.nodes.get(id)
   if(n)pick(id,n.x,height(n.x,n.z),n.z,.72,1)
  }
  for(const g of ghost){
   const {x,z}=g.p
   b.add('preview'+g.kind+g.valid,()=>architecture(g.kind,1,0,w.teams[1].age),x,ground(x,z)+.1,z,g.turn*Math.PI*.5,1,1,1,g.valid?this.good:this.bad,false)
  }
  casualties(w,b,l,alpha,this.lastPoses)
  this.effects.update(w,l,alpha,paint.climate.value.w)
  b.finish()
  paint.lamps.update(light.lamps,l.height*this.render.getPixelRatio(),b,this.env)
  if(!this.aperture.draw(this.render,this.scene,l,this.effects.mesh,this.quality,!!focus))
   this.render.render(this.scene,l.cam)
 }
}
