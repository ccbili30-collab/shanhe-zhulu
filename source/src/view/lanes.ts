import {cityTurn,type Board} from '../game/geography'
import {Vector4} from 'three'

/** These are the two site plans painted into a region, independent of whether
 * the original structures still stand. They reveal no live construction. */
export class Foundations{
 readonly first={value:new Vector4()}
 readonly second={value:new Vector4()}
 plan(board:Board){
  for(let j=0;j<2;j++){
   const direction=cityTurn(board,j)*Math.PI*.5
   const {x,z}=j===0?board.HOME:board.RIVAL
   ;(j===0?this.first:this.second).value.set(x,z,Math.cos(direction),Math.sin(direction))
  }
 }
}
export const streets=`
 uniform vec4 uCourtA;
 uniform vec4 uCourtB;
 float brick(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1311,.1099,.1271));
  q+=dot(q,q.zyx+31.81);
  return fract((q.x+q.y)*q.z);
 }
 vec2 localStreet(vec2 p,vec4 center){
  return mat2(center.z,center.w,-center.w,center.z)*(p-center.xy);
 }
 float oblong(vec2 p,vec2 c,vec2 r) {
  vec2 d=abs(p-c)-r;
  return max(d.x,d.y);
 }
 vec3 pavement(vec3 sand,vec2 loc,vec2 uv,float grit,float speck) {
  float dp=max(length(dFdx(loc)),length(dFdy(loc)));
  if(max(abs(loc.x),abs(loc.y))>11.2||dp>.43)return sand;
  vec2 broken=texture2D(tDetail,uv*.162).gb-.5;
  vec2 q=loc+broken*.023;
  float court=oblong(q,vec2(0.,.44),vec2(3.28,3.64));
  float entry=oblong(q,vec2(0.,-4.08),vec2(1.06,6.29));
  float east=oblong(q,vec2(1.05,.36),vec2(6.74,.65));
  float lane=oblong(q,vec2(-4.72,-1.92),vec2(5.05,.53));
  float walk=oblong(q,vec2(0.,3.87),vec2(.741,2.62));
  float paths=min(min(walk,lane),min(entry,east));
  float skirt=min(court,paths);
  float wear=broken.y*.401+broken.x*.24+(grit-.69)*.245;
  float blend=1.-smoothstep(-.048-dp,.19+dp,skirt+wear);
  if(blend<.004)return sand;
  vec2 cell=q*vec2(1.532,2.688);
  cell.x+=mod(floor(cell.y),2.)*.5+brick(vec2(1.,floor(cell.y)))*.23;
  vec2 block=floor(cell);
  vec2 edge=.5-abs(fract(cell)-.5);
  float seam=min(edge.x*.644,edge.y*.371);
  float shade=brick(block);
  float soft=min(.12,dp*.56+.004);
  float gap=1.-smoothstep(.008-soft,.009+soft,seam);
  float lip=smoothstep(.006-soft,.019+soft,seam)*(1.-smoothstep(.02-soft,.029+soft,seam));
  float near=1.-smoothstep(.029,.14,dp);
  vec3 stone=mix(vec3(.239,.215,.178),vec3(.515,.452,.361),.181+.7*shade);
  float mortar=1.-.52*gap+.21*lip;
  stone*=mix(.96,mortar,near);
  float frame=min(abs(skirt+.158),abs(skirt+.235));
  float line=1.-smoothstep(.006,.018+soft,frame);
  float curb=smoothstep(-.271,-.245,skirt)*(1.-smoothstep(-.01,.05,skirt));
  stone=mix(stone,vec3(.182,.163,.136)*(.67+.56*shade),curb*.72*near);
  stone+=vec3(.193,.149,.076)*line*near;
  float track=1.-smoothstep(.056,.178,abs(abs(q.x)-.461));
  stone*=1.-.103*track*step(-1.,entry)*step(q.y,-2.2);
  stone*=.62+.41*grit+.174*(speck-.6)+broken.x*.2;
  float value=dot(sand,vec3(.29,.59,.12));
  stone*=smoothstep(.006,.287,value)*.59+.48;
  float mask=max(.32,1.-smoothstep(.085,.398,dp));
  return mix(sand,stone,mask*blend*clamp(.747+wear*.43,.42,.916));
 }
`
