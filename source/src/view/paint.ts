import * as T from 'three'
import type {Layer} from './footwork'
import {Clearance} from './clearance'
import {gaits} from './gait'
import {anatomy,poseShader,fadeShader,exitCapacity} from './poseTexture'
import {N,clamp,mix} from '../game/land'
import {mobile} from '../game/catalog'
import type {Lens} from './camera'
import type {World} from '../game/world'
import {Arches,passUnder} from './rigging'
import {Foundations,streets} from './lanes'
import {Lanterns} from './lamps'
import {detailTexture} from './soil'
const bend=`
vec3 transformed=vec3(position);
float stepPhase=motion.x;
float swing=sin(stepPhase)*motion.y;
float action=max(0.,motion.w);
float swingArm=sin(motion.z*9.)*action;
float th=0.;
if(joint.x==1.)th=swing*joint.w;
if(joint.x==2.)th=swing*joint.w-swingArm*.62*abs(joint.w)*2.-action*.43;
if(joint.x==3.)th=action*.145*(1.+swingArm);
if(joint.x==4.)th=swing*joint.w;
if(joint.x==5.)th=(-.45*motion.y+.18*sin(motion.z*2.3+motion.x))*joint.w;
if(joint.x==19.)th=stepPhase*joint.w;
if(joint.x==26.)th=mix(1.33*smoothstep(-.6,.39,sin(motion.z*1.04))+.036*cos(motion.z*6.),.087*cos(stepPhase*2.),motion.y);
if(joint.x==27.)th=.31*sin(4.*motion.z);
if(joint.x==14.)th=-1.39*smoothstep(-.24,.57,sin(motion.z*.96))+.035*cos(motion.z*3.);
if(joint.x==15.){
 float phase=motion.z*1.79+joint.w;
 transformed.x+=.132*cos(phase)+.063*sin(phase*4.9+position.z*14.);
 transformed.z+=.242*sin(phase);
 transformed.y+=.039*sin(phase*2.5);
}
if(th!=0.){
 vec2 p=transformed.yz-joint.yz;
 transformed.yz=mat2(cos(th),sin(th),-sin(th),cos(th))*p+joint.yz;
}
// The raised hands, body and cloak rotate about the same hip while riding.
if(motion.w<-.001&&(joint.x==2.||joint.x==3.||joint.x==12.)){
 float braced=step(-1.5,motion.w);
 float bend=(braced>.5?-motion.w:-motion.w-2.);
 float lean=bend*(braced>.5?.17:.39);
 float hip=joint.y-(joint.x==2.?.22:joint.x==12.?.25:0.);
 if(joint.x==2.&&braced>.5){
  float cover=-bend*.81;
  transformed.yz=mat2(cos(cover),sin(cover),-sin(cover),cos(cover))*(transformed.yz-joint.yz)+joint.yz;
 }
 vec2 pivot=vec2(hip,0.);
 transformed.yz=mat2(cos(lean),sin(lean),-sin(lean),cos(lean))*(transformed.yz-pivot)+pivot;
}
if(joint.x==6.||joint.x==24.){
 transformed.z+=.072*sin(position.x*7.0+motion.z*4.0+position.y);
 transformed.y+=.032*cos(position.x*8.0+motion.z*5.);
}
if(joint.x==8.)transformed.y+=abs(position.x)*.66*sin(motion.z*19.);
if(joint.x==7.){
 float rustle=sin(motion.z*1.98+position.z*3.+position.x*1.5);
 transformed.x+=rustle*joint.w*position.y*position.y;
 transformed.z+=rustle*.046*position.y;
 if(motion.w>4.){
  vec2 away=position.xz-vec2(motion.x,motion.w-8.);
  float r=length(away);
  float push=(1.-smoothstep(.244,.868,r))*max(0.,position.y-.112);
  transformed.y-=push*.78;
  transformed.xz+=away*(push*.59/max(.18,r));
 }
}
float bounce=abs(swing)*.039;
if(joint.x==9.||joint.x==10.){
 float phase=stepPhase+joint.w;
 float air=max(0.,cos(phase));
 float h=1.-smoothstep(.063,joint.y,position.y);
 float flex=1.-smoothstep(.0,.237,abs(position.y-.288));
 float side=joint.x==9.?1.:-1.;
 transformed.z+=(.304*h*sin(phase)+side*flex*.092*air)*motion.y;
 transformed.y+=.159*air*h*motion.y-bounce*h;
}
if(joint.x==11.){
 float t=clamp((joint.y-position.y)/.63,0.,1.);
 transformed.x+=t*(.058*sin(motion.z*2.16+t*3.+joint.w)+.061*swing);
 transformed.z-=t*(.054+.222*motion.y+.032*sin(motion.z*3.54+t*2.+joint.w));
 transformed.y+=t*t*(.026+.156*motion.y);
}
if(joint.x==12.){
 float distanceFromCollar=clamp((joint.y-position.y)*1.77,0.,1.);
 float tail=distanceFromCollar*distanceFromCollar;
 float wave=sin(position.x*24.+distanceFromCollar*3.9+motion.z*4.)+.5*sin(motion.z*2.+position.x*18.);
 transformed.z-=tail*(.029*wave+.21*motion.y);
 transformed.x+=tail*(.031*sin(motion.z*3.5+distanceFromCollar)+.051*swing);
 transformed.y+=tail*(.016*wave+.11*motion.y+.041*swing);
}
if(joint.x==13.){
 float a=joint.w*motion.x*1.43;
 vec2 hinge=joint.yz;
 transformed.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*(position.xz-hinge)+hinge;
}
if(joint.x==16.){
 float billow=sin(motion.z*2.54+position.x*3.+position.y*2.3);
 transformed.z+=.034*billow*abs(position.x);
}
if(joint.x==17.){
 float reach=smoothstep(.31,.95,abs(position.x));
 float stroke=motion.z*4.88+joint.z*.48;
 transformed.z+=.385*sin(stroke)*motion.y*reach;
 transformed.y+=.11*cos(stroke)*motion.y*reach;
}
if(joint.x==18.){
 float wavelet=motion.z*6.94+joint.w;
 transformed.z+=.08*sin(wavelet);
 transformed.y+=.027*cos(wavelet);
}
if(motion.x< -50.){
 float roll=sin(motion.z*2.07+motion.x)*.044;
 transformed.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*transformed.xy;
 transformed.y+=.022*sin(1.86*motion.z+motion.x*.88)+sin(motion.z*2.51+motion.x)*.032*transformed.z;
}else transformed.y+=bounce;
${passUnder}
`
const header='attribute vec4 joint; attribute vec4 motion;\n'
const ww=`
vec4 location=vec4(transformed,1.0);
#ifdef USE_INSTANCING
 location=instanceMatrix*location;
#endif
vBoard=(modelMatrix*location).xyz;
`
// Clear only the part of a near wall or canopy between camera and actor.
// Use screen-stable coverage, so overlapping leaves dissolve together. The
// shadow pass keeps the original silhouette and selection stays unchanged.
// A tree comes into view as one object. Leaving the top of its trunk
// above the clearing looks like a floating canopy when the camera turns.
const openGrove=`
 vFoliage=0.;
 #ifdef USE_INSTANCING
 if (uClear.y>0.){
  vec3 base=(modelMatrix*instanceMatrix[3]).xyz;
  vec3 centre=(viewMatrix*vec4(base,1.)).xyz;
  float height=base.y-uClear.z;
  float depth=uClear.x+centre.z-uClear.w*height;
  float along=depth/max(1.-uClear.w*uClear.w,.04);
  float line=along*uClear.w-height;
  float reach=clamp(1.-along/uClear.x,0.,1.);
  float radius=length(instanceMatrix[0].xyz);
  float tall=length(instanceMatrix[1].xyz)*3.82;
  float width=radius*(.63+.84*smoothstep(.42,1.65,line))+.58*reach;
  vFoliage=uClear.y*smoothstep(-.16,.038,along)
    *(1.-smoothstep(width,width+.18,abs(centre.x)))
    *(1.-smoothstep(tall,tall+.25,line-.47*reach));
 }
 #endif
`
const fadeGrove=`
 if(vFoliage>0.&&vFoliage>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
`
const sightline=`
 if (uClear.y>0. && vViewPosition.z<uClear.x+.28*uPair){
  float ahead=uClear.x-vViewPosition.z;
  vec2 at=vViewPosition.xy*uClear.x/max(.3,vViewPosition.z);
  float height=vBoard.y-uClear.z;
  float gap=ahead-height*uClear.w+.24*uPair;
  float width=.43+.93*uPair+.39*smoothstep(.51,2.6,gap)+2.7*smoothstep(.33,.76,ahead/uClear.x);
  float span=length(at*vec2(1.,.88));
  float clear=uClear.y*smoothstep(.084,.44,gap)*smoothstep(-.71,-.445,height)
    *(1.-smoothstep(width,width+.22,span));
  float cover=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  if(clear>cover)discard;
 }
`
type Style='ridge'|'crown'|'roof'|'soil'|'water'|'prop'|'moving'|'human'|'steed'
export class PaintBox{
 readonly time={value:0}
 readonly climate={value:new T.Vector4()}
 readonly fogOfWar=new T.DataTexture(new Uint8Array(N*N),N,N,T.RedFormat)
 readonly arches=new Arches()
 readonly foundations=new Foundations()
 readonly lamps=new Lanterns(this.fogOfWar,this.time)
 readonly grain=detailTexture()
 readonly atlas=anatomy(undefined,undefined,exitCapacity)
 readonly herd=gaits(exitCapacity)
 readonly motionTime={value:0}
 readonly clearance=new Clearance()
 readonly pair={value:0}
 readonly cut={value:new T.Vector4()}
 lineOfSight(w:World,l:Lens,alpha:number){
  const cut=this.cut.value
  cut.y=this.pair.value=0
  if(l.third||l.gallery||l.size>8.5)return
  // Never reveal hidden troops by the way a foreground object fades.
  let own=4,enemy=4
  w.nearby(l,2.9,e=>{
   if(!mobile(e.kind)||e.side!==1&&!w.visible(e))return
   const x=mix(e.previous.x,e.x,alpha)-l.x,z=mix(e.previous.z,e.z,alpha)-l.z
   if(e.side===1)own=Math.min(own,x*x+z*z)
   else enemy=Math.min(enemy,x*x+z*z)
  })
  const distance=Math.min(own,enemy)
  this.pair.value=clamp((4-Math.max(own,enemy))/2.56,0,1)
  cut.set(l.target.distanceTo(l.cam.position),clamp((8.5-l.size)/2.3,0,1)*clamp((4-distance)/2.56,0,1),l.target.y,Math.sin(l.pitch))
 }
 readonly humans=this.paint('human')
 readonly humanDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 readonly steeds=this.paint('steed')
 readonly steedDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 readonly moving=this.paint('moving')
 readonly props=this.paint('prop')
 readonly ridge=this.paint('ridge')
 readonly crown=this.paint('crown')
 readonly roof=this.paint('roof')
 readonly earth=this.paint('soil')
 readonly river=this.paint('water')
 readonly depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 constructor(){
  this.fogOfWar.minFilter=this.fogOfWar.magFilter=T.LinearFilter;this.fogOfWar.needsUpdate=true
  this.depth.onBeforeCompile=s=>{
   fadeShader(s,false)
   this.arches.bind(s)
   s.vertexShader=header+s.vertexShader.replace('#include <begin_vertex>',bend)
  }
  this.humanDepth.onBeforeCompile=s=>{poseShader(s,this.atlas,this.motionTime,true);fadeShader(s,true)}
  this.steedDepth.onBeforeCompile=s=>{poseShader(s,this.herd,this.motionTime,true,true);fadeShader(s,true)}
  this.steedDepth.customProgramCacheKey=()=>'zhulu-steed-depth'
  this.humanDepth.customProgramCacheKey=()=>'zhulu-motion-depth'
  this.depth.customProgramCacheKey=()=>'zhulu-depth-v1'
 }
 reveal(w:World){
  this.foundations.plan(w.geo)
  this.arches.plan(w.geo)
  const data=this.fogOfWar.image.data
  for(let i=0;i<data.length;i++)data[i]=w.sight[i]?255:w.seen[i]?113:7
  this.fogOfWar.needsUpdate=true
 }
 private paint(style:Style){
  const mat=new T.MeshLambertMaterial({vertexColors:style!=='soil'&&style!=='water'})
  mat.onBeforeCompile=s=>{
   s.uniforms.uSeason=this.climate
   s.uniforms.uCourtA=this.foundations.first;s.uniforms.uCourtB=this.foundations.second
   s.uniforms.uLamps=this.lamps.amount;s.uniforms.tLamps={value:this.lamps.map}
   s.uniforms.tSight={value:this.fogOfWar}
   s.uniforms.tDetail={value:this.grain};s.uniforms.uTime=this.time
   s.vertexShader='varying vec3 vBoard; varying vec2 vUp;\n'+s.vertexShader.replace('#include <worldpos_vertex>','vUp=vec2(normal.y,position.y);'+ww+'\n#include <worldpos_vertex>')
   if(style==='human')poseShader(s,this.atlas,this.motionTime)
   if(style==='steed')poseShader(s,this.herd,this.motionTime,false,true)
   if(style==='moving'||style==='roof'){
    this.arches.bind(s)
    s.vertexShader=header+s.vertexShader.replace('#include <begin_vertex>',bend)
   }
   if(style==='roof')s.vertexShader='varying float vStraw; varying float vWick;\n'+s.vertexShader.replace('vUp=vec2(normal.y,position.y);','vUp=vec2(normal.y,position.y);vStraw=joint.x==7.?1.:0.;vWick=motion.y<0.||motion.y>.5?0.:(joint.x==20.?1.:joint.x==21.?.46:0.);')
   if(style==='water'){
    s.vertexShader='attribute vec3 channel; varying vec3 vChannel; uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     vChannel=channel;
     transformed.y+=smoothstep(.2,2.,channel.x)*(.012*sin(position.x*5.2+position.z*3.8+uTime)+.008*sin(position.z*7.-uTime*1.3));
    `)
    s.fragmentShader='varying vec3 vChannel;\n'+s.fragmentShader
   }
   if(style==='crown'){
    s.vertexShader='uniform float uTime; uniform vec4 uSeason;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     #ifdef USE_INSTANCING
      float wind=uTime*1.84+instanceMatrix[3].x*.81+instanceMatrix[3].z*.595;
      transformed.x+=(.004+.007*uSeason.w)*position.y*position.y*(sin(wind)+.3*sin(position.x*3.+wind*2.4));
      transformed.z+=.012*position.y*cos(wind*1.3);
     #endif
    `)
   }
   s.fragmentShader='uniform sampler2D tLamps; uniform float uLamps; varying vec3 vBoard; varying vec2 vUp; uniform vec4 uSeason; uniform sampler2D tSight; uniform sampler2D tDetail; uniform float uTime;\n'+s.fragmentShader
   if(style==='roof')s.fragmentShader='varying float vStraw; varying float vWick;\n'+s.fragmentShader
   if(style==='crown'){
    s.uniforms.uClear=this.cut
    s.vertexShader='uniform vec4 uClear; varying float vFoliage;\n'+s.vertexShader.replace('void main() {','void main() {\n'+openGrove)
    s.fragmentShader='varying float vFoliage;\n'+s.fragmentShader.replace('void main() {','void main() {\n'+fadeGrove)
   }
   if(style==='roof'||style==='ridge'||style==='prop'){
    s.uniforms.uClear=this.cut
    s.uniforms.uPair=this.pair
    s.fragmentShader='uniform vec4 uClear; uniform float uPair;\n'+s.fragmentShader.replace('void main() {','void main() {\n'+sightline)
   }
   if(style==='soil')s.fragmentShader=s.fragmentShader.replace('void main() {',streets+'\nvoid main() {')
   const treatment=style==='soil'?`
    float val=texture2D(tDetail,vBoard.xz*.273).r;
    diffuseColor.rgb*=.54+val*.565;
    diffuseColor.rgb*=.76+.28*texture2D(tDetail,vBoard.xz*.067).r;
    vec2 uv=vBoard.xz*.53;
    float fleck=texture2D(tDetail,uv).r;
    diffuseColor.rgb+=vec3(.034,.034,.021)*smoothstep(.87,.98,fleck);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.92,1.135,1.035),uSeason.x);
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.211,.945,.747),uSeason.y);
    vec2 localA=localStreet(vBoard.xz,uCourtA);
    vec2 localB=localStreet(vBoard.xz,uCourtB);
    vec2 origin=dot(localA,localA)<dot(localB,localB)?localA:localB;
    diffuseColor.rgb=pavement(diffuseColor.rgb,origin,vBoard.xz,val,fleck);
    diffuseColor.rgb*=1.-uSeason.w*.235;
    float windrow=texture2D(tDetail,vBoard.xz*.027).r;
    float turf=smoothstep(-.16,.064,diffuseColor.g-diffuseColor.r);
    float frost=.16+.8*turf+.167*smoothstep(.659,.842,windrow);
    vec3 snow=vec3(.727,.812,.896)*(.563+.51*val);
    diffuseColor.rgb=mix(diffuseColor.rgb,snow,uSeason.z*min(.86,frost));
   
   `:style==='water'?`
    vec2 p=vBoard.xz;
    float depth=vChannel.x;
    vec2 driftDir=vChannel.yz/max(.12,length(vChannel.yz));
    float t=uTime;
    vec3 eye=normalize(cameraPosition-vBoard);
    float fresnel=.12+.61*pow(1.-clamp(eye.y,0.,1.),3.);
    vec2 uv0=p*.0133+vec2(-t*.0031,-t*.0019);
    vec2 uv1=p*.046+vec2(-t*.0114,t*.0027);
    vec2 swell=texture2D(tDetail,uv0).gb-.5;
    vec2 capillary=texture2D(tDetail,uv1+swell*.084).gb-.5;
    vec2 r=p+1.35*swell+.24*capillary;
    float rough=.072+.075*uSeason.w;
    float horizon=smoothstep(.24,.73,eye.y);
    float nearWeight=1.-smoothstep(.075,.42,max(length(dFdx(p)),length(dFdy(p))));
    float lobe=.54*sin(r.y*2.41+r.x*1.19-t*.76)+.38*sin(r.x*2.15-r.y*.88+t*.52);
    float phase=dot(r,vec2(2.51,15.2))-.9*t+sin(r.x*4.+t*.81)+swell.x*13.;
    float c=sin(phase);
    float c2=sin(phase*.61+1.8*r.x-.78*t);
    float mid=smoothstep(-.28,2.9,depth+capillary.x*.61);
    float deep=smoothstep(1.3,7.,depth+swell.x*3.2);
    vec3 shoal=vec3(.193,.585,.429);
    vec3 jade=mix(vec3(.027,.328,.37),vec3(.013,.119,.212),deep);
    vec3 riverColor=mix(shoal,jade,mid);
    riverColor*=1.+(.73*swell.y+.31*capillary.y+.085*lobe);
    vec3 clouds=vec3(.178,.342,.369)+vec3(.326,.41,.444)*smoothstep(-.24,.22,swell.x+.17*capillary.y);
    riverColor=mix(riverColor,clouds,fresnel);
    vec2 slopes=vec2(c+c2*.71,capillary.x*.66+lobe)*rough;
    vec3 n=normalize(vec3(slopes.x,1.,slopes.y));
    float shine=pow(max(0.,dot(n,normalize(eye+vec3(-.4,.76,-.32)))),55.);
    float g=smoothstep(1.58,1.97,c+.85*c2+.41*lobe)*(.32+.77*capillary.y)*smoothstep(-.34,.28,swell.y+.5*capillary.x);
    vec2 streak=(p-driftDir*sin(t*.49+dot(p,vec2(.03,.05)))*.58)*.075;
    float stream=smoothstep(.655,.84,texture2D(tDetail,streak+swell*.068).b);
    float tide=depth+.073*sin(t*1.63+dot(p,vec2(.56,.88)))+.48*capillary.x;
    float brim=1.-smoothstep(.036,.205,abs(tide-.042));
    float wash=(1.-smoothstep(.14,.72,depth))*(.67+.33*capillary.y);
    float foam=(brim*.22+.105*wash)*smoothstep(-.14,.28,capillary.y+.17);
    riverColor+=vec3(.71,.789,.662)*(foam+(.06*stream+g+shine*.34)*nearWeight);
    diffuseColor.rgb=mix(riverColor,vec3(.067,.18,.261)+riverColor*.59,uSeason.z*.72);
    if(uSeason.w>0.&&nearWeight>.05){
     vec2 tile=p*2.;
     vec2 id=floor(tile);
     float h=fract(sin(dot(id,vec2(41.4,5.7)))*613.);
     float ph=fract(t*1.72+h);
     float ring=abs(length(fract(tile)-.5+vec2(h-.5,fract(h*6.7)-.5)*.23)-.36*ph);
     diffuseColor.rgb+=uSeason.w*vec3(.32,.42,.45)*(1.-ph)*(1.-smoothstep(.005,.038,ring))*nearWeight;
    }
   `:`
    vec2 uv=vec2(vBoard.x+vBoard.y*.4,vBoard.z+vBoard.y*.86);
    float worn=texture2D(tDetail,uv*.24).r;
    diffuseColor.rgb*=.759+.299*worn;
   ` 
   const seasonal=style==='ridge'?`
    float ridgeGrain=texture2D(tDetail,vec2(vBoard.x+vBoard.z*.42,vBoard.y*.47)*.25).r;
    float moss=smoothstep(.19,.54,vUp.x)*smoothstep(.65,.93,ridgeGrain);
    float layer=smoothstep(.08,.17,fract(vBoard.y*1.85+.32*ridgeGrain+.19*vBoard.z));
    diffuseColor.rgb*=.64+.42*ridgeGrain+.1*layer;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.84,.52),moss);
    float frost=smoothstep(.18,.86,vUp.x)*smoothstep(.52,.88,ridgeGrain);
    diffuseColor.rgb*=1.-.33*uSeason.w;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.716,.814,.89),frost*uSeason.z*.99);
   `:style==='crown'?`
    float leaf=smoothstep(.025,.108,diffuseColor.g)*smoothstep(.16,.78,vUp.y+.65);
    float variety=texture2D(tDetail,vBoard.xz*.012).r;
    float light=max(.053,dot(diffuseColor.rgb,vec3(.33,.61,.06)));
    float blossom=smoothstep(.785,.861,variety);
    vec3 spring=mix(vec3(.72,1.365,.395),vec3(2.5,1.02,1.293),blossom);
    diffuseColor.rgb=mix(diffuseColor.rgb,spring*light,uSeason.x*leaf*.832);
    vec3 fallColor=mix(vec3(2.55,.381,.101),vec3(2.14,1.22,.175),smoothstep(.643,.873,variety));
    diffuseColor.rgb=mix(diffuseColor.rgb,fallColor*light,uSeason.y*leaf*.92);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.64,.75,.857),uSeason.z);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.673,.75,.817),uSeason.z*smoothstep(-.09,.716,vUp.x)*.92);
   `:style==='roof'?`
    float straw=smoothstep(.025,.30,vUp.y)*vStraw;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.35,1.22,1.19),uSeason.x*straw);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.697,.714,.636),straw*uSeason.z*.86);
    float ridge=smoothstep(.193,.7,vUp.x)*smoothstep(.66,1.15,vUp.y);
    float frosting=smoothstep(.61,.936,worn);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.752,.838,.901),uSeason.z*ridge*(.65+.31*frosting));
   `:''
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+treatment+seasonal)
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 at=(vBoard.xz+.5)/${N.toFixed(1)};
    float sight=texture2D(tSight,at).r*.4;
    vec2 stepUV=vec2(.008,0.);
    sight+=.15*(texture2D(tSight,at+stepUV).r+texture2D(tSight,at-stepUV).r+texture2D(tSight,at+stepUV.yx).r+texture2D(tSight,at-stepUV.yx).r);
    vec2 drift=vBoard.xz*.13+vec2(uTime*.061,uTime*.038);
    float cloud=.45*sin(drift.x+sin(drift.y))+.45*cos(drift.y+sin(drift.x*.8));
    outgoingLight*=1.-.22*smoothstep(.27,.91,cloud);
    if(uLamps>.001){
     float lamp=texture2D(tLamps,at).r*uLamps;
     float wick=.956+.044*sin(uTime*6.3+vBoard.x*3.1+vBoard.z*4.4);
     ${style==='roof'?`
      outgoingLight+=vec3(1.,.244,.029)*lamp*diffuseColor.rgb*(.75+.12*wick)*(1.-.85*smoothstep(.6,1.84,vUp.y));
      vec3 paper=mix(vec3(1.4,.665,.111),vec3(2.,.382,.042),step(.9,vWick));
      outgoingLight+=paper*vWick*uLamps*wick*smoothstep(.48,.88,sight);
     `:style==='soil'?`
      outgoingLight+=vec3(.43,.161,.032)*lamp*wick*(vec3(.53)+diffuseColor.rgb);
     `:style==='moving'||style==='human'||style==='steed'?`
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.43);
      outgoingLight+=uLamps*(vec3(.143,.139,.124)*diffuseColor.rgb+rim*vec3(.05,.077,.126));
      outgoingLight+=vec3(.92,.398,.121)*lamp*(diffuseColor.rgb+.043);
     `:style==='water'?`
      vec2 scatter=texture2D(tDetail,vBoard.xz*vec2(.12,.184)+swell*.062+uTime*vec2(.021,.018)).gb-.5;
      vec2 nearRay=eye.xz*(.46+1.43*(.5+swell.y)+.84*scatter.x)+scatter*.98+capillary*.4;
      vec2 gaze=normalize(vec2(viewMatrix[0][2],viewMatrix[2][2])+.0001);
      float reads=texture2D(tDetail,p*vec2(.39,.21)-uTime*.008).b;
      float repeats=dot(vBoard.xz,gaze)*17.+scatter.x*8.1+swell.y*19.+reads*4.8;
      float ruffle=.1+.84*smoothstep(.05,.88,sin(repeats-uTime*1.8)+.47*scatter.y+.31*scatter.x);
      ruffle=mix(ruffle,.29,smoothstep(1.2,3.,fwidth(repeats)));
      float path=texture2D(tLamps,at-nearRay/${N.toFixed(1)}).r;
      outgoingLight+=vec3(.99,.47,.081)*(.46*lamp+.82*path*uLamps)*ruffle*(.95+scatter.y)*nearWeight;
     `:`
      outgoingLight+=vec3(.485,.154,.042)*lamp*(diffuseColor.rgb+.028)*(1.-smoothstep(.7,2.4,vUp.y));
     `}
    }
    float value=dot(outgoingLight,vec3(.28,.57,.15));
    vec3 shadowInk=vec3(.012,.026,.039)+value*vec3(.052,.079,.107);
    outgoingLight=mix(shadowInk,outgoingLight,smoothstep(0.,1.,sight));
    #include <opaque_fragment>
   `)
   if(style==='human'||style==='steed'||style==='moving')fadeShader(s,style!=='moving')
   if(style==='human'||style==='steed')this.clearance.bind(s)
  }
  mat.customProgramCacheKey=()=>style
  return mat
 }
 dispose(){
  this.lamps.dispose()
  for(const v of [this.steeds,this.steedDepth,this.herd,this.humans,this.humanDepth,this.atlas,this.moving,this.props,this.ridge,this.crown,this.roof,this.earth,this.river,this.depth,this.fogOfWar,this.grain,this.earth.map])v?.dispose()
 }
}

// Every instance passed here has a rotation about the vertical axis only.
// Compose directly into the WebGL buffer, in Three.js column-major order.
export function placement(data:ArrayLike<number>&{[index:number]:number},i:number,x:number,y:number,z:number,angle:number,sx:number,sy:number,sz:number){
 const c=Math.cos(angle),s=Math.sin(angle)
 data[i]=c*sx;data[i+1]=0;data[i+2]=-s*sx;data[i+3]=0
 data[i+4]=0;data[i+5]=sy;data[i+6]=0;data[i+7]=0
 data[i+8]=s*sz;data[i+9]=0;data[i+10]=c*sz;data[i+11]=0
 data[i+12]=x;data[i+13]=y;data[i+14]=z;data[i+15]=1
}
class Group{
 mesh:T.InstancedMesh
 motion?:T.InstancedBufferAttribute
 feet?:T.InstancedBufferAttribute
 overlay?:T.InstancedBufferAttribute
 slope?:T.InstancedBufferAttribute
 curtain?:T.InstancedBufferAttribute
 constructor(public geometry:T.BufferGeometry,public mat:T.Material,public scene:T.Scene,public paint:PaintBox,public capacity:number,public cast:boolean){
  this.mesh=this.create()
 }
 create(){
  if(this.mat===this.paint.humans||this.mat===this.paint.steeds||this.mat===this.paint.moving||this.mat===this.paint.roof){
   this.motion=new T.InstancedBufferAttribute(new Float32Array(4*this.capacity),4)
   this.motion.setUsage(T.DynamicDrawUsage)
   this.geometry.setAttribute('motion',this.motion)
  }
  if(this.mat===this.paint.humans||this.mat===this.paint.steeds){
   this.curtain=new T.InstancedBufferAttribute(new Int8Array(this.capacity),1,true)
   this.curtain.setUsage(T.DynamicDrawUsage)
   this.geometry.setAttribute('curtain',this.curtain)
  }
  if(this.mat===this.paint.humans){
   this.feet=new T.InstancedBufferAttribute(new Float32Array(4*this.capacity),4)
   this.feet.setUsage(T.DynamicDrawUsage)
   this.geometry.setAttribute('footwork',this.feet)
   this.overlay=new T.InstancedBufferAttribute(new Float32Array(4*this.capacity),4)
   this.overlay.setUsage(T.DynamicDrawUsage)
   this.geometry.setAttribute('transition',this.overlay)
   this.slope=new T.InstancedBufferAttribute(new Float32Array(3*this.capacity),3)
   this.slope.setUsage(T.DynamicDrawUsage)
   this.geometry.setAttribute('incline',this.slope)
  }
  const m=new T.InstancedMesh(this.geometry,this.mat,this.capacity)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false
  m.castShadow=this.cast;m.receiveShadow=true
  if(this.motion)m.customDepthMaterial=this.mat===this.paint.humans?this.paint.humanDepth:this.mat===this.paint.steeds?this.paint.steedDepth:this.paint.depth
  this.scene.add(m)
  return m
 }
 add(x:number,y:number,z:number,angle:number,sx:number,sy:number,sz:number,a:number,b:number,c:number,d:number,feet?:Layer,overlay?:Layer,pitch?:number,slide=0,mask=0){
  if(this.mesh.count===this.capacity){
   this.capacity*=2
   const old=this.mesh,prev=this.motion,step=this.feet,blend=this.overlay,slope=this.slope,curtain=this.curtain
   this.mesh=this.create();this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);this.mesh.count=old.count
   if(this.motion&&prev)this.motion.array.set(prev.array)
   if(this.feet&&step)this.feet.array.set(step.array)
   if(this.overlay&&blend)this.overlay.array.set(blend.array)
   if(this.curtain&&curtain)this.curtain.array.set(curtain.array)
   if(this.slope&&slope)this.slope.array.set(slope.array)
   old.dispose();this.scene.remove(old)
  }
  placement(this.mesh.instanceMatrix.array,this.mesh.count*16,x,y,z,angle,sx,sy,sz)
  this.curtain?.setX(this.mesh.count,mask)
  this.motion?.setXYZW(this.mesh.count,a,b,c,d)
  if(this.feet)this.feet.setXYZW(this.mesh.count,feet?.first??0,feet?.second??0,feet?.weight??0,feet?.strength??0)
  if(this.overlay)this.overlay.setXYZW(this.mesh.count,overlay?.first??0,overlay?.second??0,overlay?.weight??0,overlay?.strength??0)
  if(this.slope)this.slope.setXYZ(this.mesh.count,pitch?Math.sin(pitch*.5):0,pitch?Math.cos(pitch*.5):1,slide)
  this.mesh.count++
 }
 finish(){
  const m=this.mesh
  m.visible=m.count>0
  if(!m.visible)return
  m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true
  if(this.curtain){this.curtain.clearUpdateRanges();this.curtain.addUpdateRange(0,m.count);this.curtain.needsUpdate=true}
  if(this.motion){this.motion.clearUpdateRanges();this.motion.addUpdateRange(0,m.count*4);this.motion.needsUpdate=true}
  if(this.overlay){this.overlay.clearUpdateRanges();this.overlay.addUpdateRange(0,m.count*4);this.overlay.needsUpdate=true}
  if(this.slope){this.slope.clearUpdateRanges();this.slope.addUpdateRange(0,m.count*3);this.slope.needsUpdate=true}
  if(this.feet){this.feet.clearUpdateRanges();this.feet.addUpdateRange(0,m.count*4);this.feet.needsUpdate=true}
 }
}
export class Batches{
 data=new Map<string,Group>()
 constructor(public scene:T.Scene,public paint:PaintBox){}
 reset(){for(const g of this.data.values())g.mesh.count=0}
 add(key:string,fn:()=>T.BufferGeometry,x:number,y:number,z:number,angle=0,sx=1,sy=sx,sz=sx,mat:T.Material=this.paint.props,cast=true,a=0,b=0,c=0,d=0,feet?:Layer,overlay?:Layer,pitch?:number,slide=0,mask=0){
  this.prepare(key,fn,mat,cast).add(x,y,z,angle,sx,sy,sz,a,b,c,d,feet,overlay,pitch,slide,mask)
 }
 prepare(key:string,fn:()=>T.BufferGeometry,mat:T.Material,cast:boolean){
  let g=this.data.get(key)
  if(!g){g=new Group(fn(),mat,this.scene,this.paint,16,cast);this.data.set(key,g)}
  return g
 }
 finish(){for(const g of this.data.values())g.finish()}
 dispose(){for(const g of this.data.values()){g.mesh.geometry.dispose();g.scene.remove(g.mesh);g.mesh.dispose()}this.data.clear()}
}
