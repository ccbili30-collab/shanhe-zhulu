import * as T from 'three'
import { poseLayout } from './poseLayout'
import bank from './motionBank.json'
import {
  waist,
  limbs,
  pivots,
  boneId,
  gripSpan,
  rangerSpan,
  longSleeve,
  rangerSleeve,
  slidingGrip,
} from './poseBones'

export type Clip = keyof typeof bank.clips
export const clips = bank.clips
export const frame = (clip: Clip, u: number) => clips[clip].first + Math.min(1, Math.max(0, u)) * clips[clip].length
export const stride = limbs.length * 8
type MotionBank = Pick<typeof bank, 'data' | 'limbs' | 'scale' | 'rotScale' | 'frames'>
export function unpack(source: MotionBank, bones: readonly string[]) {
  const bytes = Uint8Array.from(atob(source.data), (s) => s.charCodeAt(0))
  if (bytes.length !== source.frames * bones.length * 14 || source.limbs.join() !== bones.join())
    throw Error('Invalid animation atlas')
  const data = new DataView(bytes.buffer)
  const floats = new Float32Array(source.frames * bones.length * 8)
  // Translation and rotation use separate scales. Declare little endian when
  // reading so that the texture is portable between CPU architectures.
  for (let i = 0, j = 0; i < bytes.length; i += 14, j += 8) {
    for (let d = 0; d < 3; d++) floats[j + d] = data.getInt16(i + 2 * d, true) / source.scale
    floats[j + 3] = 1
    for (let d = 0; d < 4; d++) floats[j + 4 + d] = data.getInt16(i + 6 + 2 * d, true) / source.rotScale
  }
  return floats
}
export const samples = unpack(bank, limbs)
// Dynamic rows at the end belong to the render stage. The original pose
// bank remains immutable and can be shared with replay and preview stages.
export const exitCapacity = 68
export function anatomy(pixels = samples, count = limbs.length as number, reserve = 0) {
  const length = count * 8
  const layout = poseLayout(pixels.length / length, count, reserve)
  const size = layout.width * layout.height * 4
  const values = size === pixels.length ? pixels : new Float32Array(size)
  if (values !== pixels) values.set(pixels)
  const atlas = new T.DataTexture(values, layout.width, layout.height, T.RGBAFormat, T.FloatType)
  Object.assign(atlas.userData, layout)
  atlas.onUpdate = () => {
    atlas.userData.uploaded = true
  }
  atlas.magFilter = atlas.minFilter = T.NearestFilter
  atlas.generateMipmaps = false
  atlas.needsUpdate = true
  return atlas
}
// Skin each rigid piece of the miniature with its own animated joint. The
// same code also runs for the shadow map. Jobs share a single atlas, without
// extra skeletons, draw calls or animation mixers per unit.
// Store held-projectile visibility in the unused fourth component of the
// nock translation. Interpolation and the hand-off use the same sampler.
const flag = boneId('nock') * 8 + 3
for (let i = 0; i < bank.frames; i++) {
  let held = 0
  if (i >= frame('draw', 0) && i <= frame('aim', 1))
    held = T.MathUtils.smoothstep(i, frame('draw', 0.332), frame('draw', 0.423))
  if (i >= frame('skyDraw', 0) && i <= frame('skyDraw', 1))
    held = T.MathUtils.smoothstep(i, frame('skyDraw', 0.332), frame('skyDraw', 0.423))
  if (i >= frame('rangerHold', 0) && i <= frame('rangerHold', 1)) held = 1
  if (i >= frame('rangerReady', 0) && i <= frame('rangerReady', 1))
    held = T.MathUtils.smoothstep(i, frame('rangerReady', 0.712), frame('rangerReady', 0.815))
  samples[i * stride + flag] = held
}
const upperArm = new T.Vector3(...pivots.leftElbow).sub(new T.Vector3(...pivots.leftArm))
const forearm = new T.Vector3(...pivots.leftGrip).sub(new T.Vector3(...pivots.leftElbow))
const library = `
uniform highp sampler2D tMotion;
uniform float uMotionTime;
attribute vec4 joint;
attribute vec4 motion;
#ifndef ZHULU_STEED
attribute vec4 footwork;
attribute vec4 transition;
attribute vec3 incline;
#endif
struct Pose { vec3 p; vec4 q; float prop; };
vec3 rotateBone(vec3 p,vec4 q){
 return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);
}
vec4 betweenRotations(vec4 a,vec4 b,float t){
 return normalize(mix(a,dot(a,b)<0.?-b:b,t));
}
ivec2 poseTile(int row) {
 return ivec2((row & POSE_MASK)*POSE_TEXELS,row >> POSE_SHIFT);
}
Pose sampleAt(int column,float frame){
 int row=int(frame);
 ivec2 first=poseTile(row)+ivec2(column,0);
 ivec2 next=poseTile(min(POSE_LAST,row+1))+ivec2(column,0);
 float t=fract(frame);
 vec4 at=mix(texelFetch(tMotion,first,0),texelFetch(tMotion,next,0),t);
 return Pose(
  at.xyz,
  betweenRotations(texelFetch(tMotion,first+ivec2(1,0),0),texelFetch(tMotion,next+ivec2(1,0),0),t),
  at.w
 );
}
vec3 seat(float frame){
 int k=int(frame);
 return mix(texelFetch(tMotion,poseTile(k),0).xyz,texelFetch(tMotion,poseTile(min(POSE_LAST,k+1)),0).xyz,fract(frame));
}
Pose mixedJoint(int column,vec4 layer){
 Pose a=sampleAt(column,layer.x);
 if(layer.z>.0001){
  Pose b=sampleAt(column,layer.y);
  a.p=mix(a.p,b.p,layer.z);
  a.q=betweenRotations(a.q,b.q,layer.z);
  a.prop=mix(a.prop,b.prop,layer.z);
 }
 return a;
}
vec3 rootOffset(vec4 layer){
 vec3 origin=seat(layer.x);
 if(layer.z>.0001)origin=mix(origin,seat(layer.y),layer.z);
 return origin;
}
#ifndef ZHULU_STEED
Pose upperJoint(int column){
 Pose a=mixedJoint(column,motion);
 if(transition.w>.0001){
  Pose b=mixedJoint(column,transition);
  a.p=mix(a.p,b.p,transition.w);
  a.q=betweenRotations(a.q,b.q,transition.w);
  a.prop=mix(a.prop,b.prop,transition.w);
 }
 return a;
}
vec3 upperRoot(){
 vec3 a=rootOffset(motion);
 if(transition.w>.0001)a=mix(a,rootOffset(transition),transition.w);
 return a;
}
#endif
Pose readPose(){
 #ifdef ZHULU_STEED
 Pose a=mixedJoint(int(joint.x)*2,motion);
 #else
 int column=int(mod(joint.x,16.))*2;
 Pose a=upperJoint(column);
 // Interpolated rotations describe arcs. Linear interpolation of the
 // palms alone cuts across those arcs. Pin the support hand after both
 // blends, moving the near cuff with it while leaving the elbow in place.
 bool dropped=(motion.x>=${frame('fall', 0).toFixed(1)} && motion.x<=${frame('sink', 1).toFixed(1)})
  || (motion.x>=${frame('topple', 0).toFixed(1)} && motion.x<=${frame('topple', 1).toFixed(1)});
 // While a recorded pose blends into a fall, release the support hand
 // gradually. Dropped poses without a recorded predecessor use zero weight.
 float attached=dropped ? motion.z : 1.;
 if(joint.x>=${longSleeve.toFixed(1)} && attached>.0001){
  Pose pivot=upperJoint(${boneId('rightGrip') * 2});
  vec3 span=joint.x>=${rangerSleeve.toFixed(1)} ? vec3(0.,0.,${rangerSpan}) : vec3(0.,${gripSpan},0.);
  vec3 goal=pivot.p+rotateBone(span,pivot.q);
  if(column==${boneId('leftGrip') * 2})a.p=mix(a.p,goal,attached);
  else{
   vec3 arm=vec3(${forearm
     .toArray()
     .map((v) => v.toFixed(6))
     .join(',')});
   vec3 miss=goal-a.p-rotateBone(arm,a.q);
   a.p+=miss*attached*clamp((position.x-joint.y)/arm.x,0.,1.);
  }
 }
 // Blend the sleeve from shoulder to elbow and from elbow to wrist.
 // During a quick fold the nlerped orientation and the linearly blended
 // joint positions can differ by over half a sleeve. The elbow and palm
 // are shared endpoints, including at the start of a recorded exit.
 else if(column==18 || column==20 || column==24 || column==26){
  vec3 span=(column==18 || column==24)
   ? vec3(${upperArm.x},0.,${upperArm.z})
   : vec3(${forearm.x},0.,${forearm.z});
  if(column<24)span.x=-span.x;
  vec3 delta=upperJoint(column+2).p-a.p-rotateBone(span,a.q);
  a.p+=delta*clamp((position.x-joint.y)/span.x,0.,1.);
 }
 // The horse already transports and lifts its rider.
 if(motion.w>1.5){
  a.p+=vec3(0.,.42,0.)-upperRoot();
 }else if(footwork.w>.0001){
  // The action retains its own shoulders, arms and head. Carry this
  // complete group on the animated pelvis, including any held props.
  bool leg=(column>=${boneId('rightThigh') * 2} && column<=${boneId('rightFoot') * 2})
    || (column>=${boneId('leftThigh') * 2} && column<=${boneId('leftFoot') * 2});
  if(leg){
   Pose gait=mixedJoint(column,footwork);
   a.p=mix(a.p,gait.p,footwork.w);
   a.q=betweenRotations(a.q,gait.q,footwork.w);
  }else{
   a.p+=(rootOffset(footwork)-upperRoot())*footwork.w;
  }
 }
 // Apply to the upper group as a whole, after both hand and pelvis
 // constraints. The seated and planted legs are intentionally left alone.
 if(incline.x!=0. && ((column>=2 && column<=4) || column>=18)){
  vec4 q=vec4(incline.x,0.,0.,incline.y);
  vec3 origin=vec3(0.,${waist},0.);
  a.p=origin+rotateBone(a.p-origin,q);
  a.q=vec4(q.w*a.q.xyz+a.q.w*q.xyz+cross(q.xyz,a.q.xyz),q.w*a.q.w-dot(q.xyz,a.q.xyz));
 }
 // The plume attaches to the vertical pin on the helmet. Swing it to
 // the side as the head rolls onto its back, without turning the face.
 if(joint.x==18. && dropped){
  vec3 tip=a.p+rotateBone(vec3(0.,.33,-.291),a.q);
  float halfTurn=-.778*(1.-smoothstep(-.16,.18,tip.y));
  vec4 q=vec4(0.,sin(halfTurn),0.,cos(halfTurn));
  a.q=vec4(a.q.w*q.xyz+q.w*a.q.xyz+cross(a.q.xyz,q.xyz),a.q.w*q.w-dot(a.q.xyz,q.xyz));
 }
 #endif
 return a;
}
vec3 deformBody(Pose pose){
 vec3 local=position-joint.yzw;
 #ifndef ZHULU_STEED
 if(joint.x==${slidingGrip.toFixed(1)})local.y-=incline.z;
 if(joint.x==31.){
   local*=pose.prop;
 }else if(joint.x>15.5 && joint.x<30.5){
  float moving=mod(floor(max(0.,motion.w)),2.);
  float down=clamp((.67-position.y)*1.77,0.,1.);
  float tail=down*down;
  float wave=sin(position.x*24.+down*3.9+uMotionTime*4.)+.5*sin(uMotionTime*2.+position.x*18.);
  local.z-=tail*(.028*wave+.22*moving);
  local.x+=tail*(.032*sin(uMotionTime*3.5+down)+.063*moving*sin(uMotionTime*11.));
  local.y+=tail*(.019*wave+.107*moving);
 }
 #endif
 vec3 p=rotateBone(local,pose.q)+pose.p;
 #ifndef ZHULU_STEED
 if(joint.x==18. && p.y<.034)p.y=.003+.031*exp((p.y-.034)/.031);
 #endif
 return p;
}
`
// Tiny screen-space stippling lets retired units dissolve in place. The
// shadow pass uses the same cut-off. Active bodies never touch this branch.
export function fadeShader(shader: { vertexShader: string; fragmentShader: string }, human: boolean) {
  const prefix = 'varying vec2 vContact;\n'
  const energy = human
    ? 'vec2(1.+min(motion.w,0.),fract(max(0.,motion.w)))'
    : 'vec2(motion.x >= -50. && motion.w < -10. ? clamp(12.+motion.w,0.,1.) : 1.,0.)'
  shader.vertexShader =
    prefix + shader.vertexShader.replace('void main() {', 'void main() {\n vContact=' + energy + ';')
  shader.fragmentShader =
    prefix +
    shader.fragmentShader.replace(
      'void main() {',
      `void main() {
  if(vContact.x<.999 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>vContact.x)discard;
 `,
    )
  if (human)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
  float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
  outgoingLight+=vContact.y*((.16+.98*edge)*vec3(.94,.675,.419)+diffuseColor.rgb*.41);
  #include <opaque_fragment>
 `,
    )
}
export function poseShader(
  shader: { vertexShader: string; uniforms: Record<string, T.IUniform> },
  map: T.Texture,
  clock: T.IUniform,
  depth = false,
  steed = false,
) {
  shader.uniforms.tMotion = { value: map }
  shader.uniforms.uMotionTime = clock
  const lit = shader.vertexShader.replace(
    '#include <beginnormal_vertex>',
    'Pose bodyPose=readPose(); vec3 objectNormal=rotateBone(normal,bodyPose.q);',
  )
  const { across, texels, rows } = map.userData
  shader.vertexShader =
    `#define POSE_MASK ${across - 1}
#define POSE_TEXELS ${texels}
#define POSE_SHIFT ${Math.log2(across)}
#define POSE_LAST ${rows - 1}
` +
    (steed ? '#define ZHULU_STEED\n' : '') +
    library +
    (depth ? shader.vertexShader : lit).replace(
      '#include <begin_vertex>',
      depth ? 'vec3 transformed=deformBody(readPose());' : 'vec3 transformed=deformBody(bodyPose);',
    )
}
