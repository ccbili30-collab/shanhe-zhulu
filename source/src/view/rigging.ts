import * as T from 'three'
import {bridgeProfile} from '../game/deck'
import type {Board} from '../game/geography'
import {clamp,ease} from '../game/land'
import type {Sculpt} from './sculpt'

/** Each piece of the mast and its pennant rotates together about the foot.
 * Retain individual tags for rippling cloth and the folding yard panels. */
export function rig(m:Sculpt,y:number,z:number,fn:()=>void){
 const start=m.attrs.length
 fn()
 for(let i=start;i<m.attrs.length;i+=4){
  m.attrs[i]=m.attrs[i]===16?16:m.attrs[i]===6?24:23
  m.attrs[i+1]=y
  m.attrs[i+2]=z
 }
}
export function stow(board:Board,x:number,z:number){
 let near=7,mark=-1
 for(const [i,b] of board.bridges.entries()){
  const a=Math.abs(b.alongZ?x-b.x:z-b.z),d=Math.abs(b.alongZ?z-b.z:x-b.x)
  if(d>b.r+2.66||a>=near)continue
  near=a;mark=i
 }
 if(mark<0)return 0
 return -(1+mark+.75*ease(clamp((7-near)/2.96,0,1)))
}

const maximum=16
const buffer=()=>({value:Array.from({length:maximum},()=>new T.Vector4())})
export class Arches{
 deck=buffer()
 seats=buffer()
 private board?:Board
 plan(board:Board){
  if(this.board===board)return
  this.board=board
  if(board.bridges.length>maximum)throw Error('Too many bridge profiles')
  board.bridges.forEach((b,i)=>{
   const {left,right,rise}=bridgeProfile(b,board.ground)
   this.deck.value[i].set(b.x,b.z,b.alongZ?-1/b.r:1/b.r,0)
   this.seats.value[i].set((right+left)*.5,(right-left)*.5,rise,0)
  })
 }
 // Use the same relief, bending and cut line in the colour and shadow passes.
 bind(s:T.WebGLProgramParametersWithUniforms){
  s.uniforms.uSpans=this.deck;s.uniforms.uBeams=this.seats
  s.vertexShader='varying vec3 vUnder; uniform vec4 uSpans['+maximum+']; uniform vec4 uBeams['+maximum+'];\n'+s.vertexShader
  s.fragmentShader='varying vec3 vUnder;\n'+s.fragmentShader.replace('void main() {',`
   void main() {
    if(abs(vUnder.x)<1.688&&abs(vUnder.y)<1.&&vUnder.z>-.08)discard;
  `)
 }
}

export const passUnder=`
vUnder=vec3(3.);
#ifdef USE_INSTANCING
 if(motion.x<-50.&&motion.w<=-1.){
  float fold=fract(-motion.w)*1.3333333;
  if(joint.x==16.||joint.x==23.||joint.x==24.){
   if(joint.x==16.){
    float rollup=smoothstep(0.,.55,fold);
    float rib=max(0.,transformed.y-.606);
    transformed.y-=.914*rib*rollup;
    transformed.z+=sin(26.*rib)*rollup*.049;
   }
   float angle=smoothstep(.23,1.,fold)*1.489;
   float c=cos(angle),s=sin(angle);
   transformed.yz=mat2(c,s,-s,c)*(transformed.yz-joint.yz)+joint.yz;
  }
  int num=int(floor(-motion.w))-1;
  vec4 span=uSpans[num],seats=uBeams[num];
  vec3 at=(instanceMatrix*vec4(transformed,1.)).xyz;
  vec2 p=at.xz-span.xy;
  float axis=(span.z<0.?p.y:p.x)*span.z;
  float top=seats.x+axis*seats.y+seats.z*(1.-axis*axis);
  vUnder=vec3(span.z<0.?p.x:p.y,axis,at.y-top);
 }
#endif
`
