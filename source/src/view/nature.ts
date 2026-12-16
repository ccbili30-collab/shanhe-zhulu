import {Sculpt,tint,ink,umber,oak,bamboo,dark,jade,gold,cream,stone,livery,type V} from './sculpt'
import type {Board,Crossing} from '../game/geography'
import {bridgeProfile} from '../game/deck'
import type {NodeKind} from '../game/catalog'
import {flag,lantern} from './buildings'
const palette=[0x557b32,0x749338,0x9fb439,0x517732,0x2f6b47,0x99a743,0xe69222,0x9e472e,0xec9e92,0xe7bc45]
export function tree(variant:number,low=false){
 const m=new Sculpt(399+variant*727),r=m.rng
 const c=palette[variant%palette.length],h=1.45+r()*.47
 m.drum(0,h*.37-.133,0,.137,h*.91,umber,.049,low?4:7)
 if(variant===3||variant===4){
  for(let i=0;i<4;i++){
   const y=.91+i*.476,rad=.878-i*.152
   m.drum(0,y,0,rad,.975,tint(c,.75+i*.111),.056,low?5:9)
   if(!low)for(let j=0;j<7;j++){
    const angle=j*6.28/7,rr=rad*.79
    m.blob(Math.cos(angle)*rr,y-.294,Math.sin(angle)*rr,rr*.4,.276,rr*.4,tint(c,.76+i*.135),.29,-1)
   }
  }
 }else if(low){
  m.blob(0,h,0,.943,.84,.976,c,.19,-1);m.blob(.31,h+.473,.072,.582,.588,.605,tint(c,1.1),.31,-1)
 }else{
  for(let i=0;i<6;i++){
   const a=i*1.047+r()*.4,x=Math.cos(a)*(.46+r()*.18),z=Math.sin(a)*(.48+r()*.18),y=h-.36+r()*.52
   m.beam([0,.63,.02],[x,y-.05,z],.062,umber,5,.024)
   const col=tint(c,.66+r()*.48)
   m.blob(x,y,z,.502,.38+r()*.26,.521,col,.17)
   for(let j=0;j<4;j++){
    const angle=j*1.57+.4
    m.blob(x+Math.sin(angle)*.364,y+r()*.23,z+Math.cos(angle)*.364,.284,.292,.29,tint(col,.93+r()*.2),.24,-1)
   }
  }
  m.blob(0,h+.292,0,.78,.641,.738,tint(c,1.09),.165)
  for(let i=0;i<8;i++){
   const a=i*.785,x=Math.cos(a)*.528,z=Math.sin(a)*.528
   m.blob(x,h+.449+r()*.18,z,.346,.36,.322,tint(c,1.04+r()*.19),.225,-1)
  }
 }
 return m.build(true)
}
export function feature(k:NodeKind){
 const m=new Sculpt()
 if(k==='ore'||k==='rock'){
  for(let j=0;j<7;j++){
   const a=j*1.04,x=j?Math.cos(a)*.359:0,z=j?Math.sin(a)*.341:0
   m.blob(x,.18,z,j?.311:.435,j?.24+m.rng()*.18:.716,j?.264:.48,tint(k==='ore'?0x756452:0x959496,.86+m.rng()*.39),.262)
  }
  if(k==='ore')for(let j=0;j<12;j++){
   const a=j*.525,x=Math.cos(a)*.36,z=Math.sin(a)*.354
   m.blob(x,.587+m.rng()*.168,z,.119,.173,.122,j%2?0xe5a229:0xffda58,.24,-1)
  }
 }
 if(k==='fruit'){
  for(let i=0;i<5;i++){
   const a=i*1.257,x=Math.cos(a)*.28,z=Math.sin(a)*.28
   m.blob(x,.28,z,.31,.384,.28,i%2?0x6c8a2c:0x517835,.16)
   for(let j=0;j<4;j++){
    m.blob(x*1.46+.113*Math.sin(j*1.6),.46+m.rng()*.172,z*1.46+.12*Math.cos(j*1.6),.085,.091,.086,j%2?0xef4125:0xff7922,.05,-1)
   }
  }
 }
 if(k==='deer'){
  for(const a of [-1,1])for(const b of [-1,1])m.beam([.116*a,0,.266*b],[.098*a,.47,.199*b],.024,umber,5,.052)
  m.blob(0,.47,0,.171,.186,.399,0xb4632e)
  m.blob(0,.43,-.18,.147,.123,.225,0xe4b673)
  for(let i=0;i<7;i++){
   const a=(i%3)*.106-.12
   for(const s of [-1,1])m.blob(s*(.118+.022*(i%2)),.556+i%2*.022,a-i*.014,.018,.024,.021,0xf2cf9a,.06,-1)
  }
  m.joint(14,.48,.232,1,()=>{
  m.beam([0,.48,.232],[0,.834,.418],.124,oak,7,.069)
  m.blob(0,.854,.492,.084,.107,.176,bamboo)
  for(const s of [-1,1]){
   m.blob(.077*s,.872,.54,.016,.017,.016,ink,.06,-1)
   m.blob(.086*s,.904,.425,.046,.078,.054,oak,.13,-1)
   m.beam([.048*s,.9,.441],[.176*s,1.11,.34],.026,cream,4,.011)
   m.beam([.13*s,1.03,.386],[.22*s,1.17,.456],.016,cream,4,.007)
  }
  })
 }
 if(k==='fish'){
  for(let i=0;i<5;i++)m.joint(15,0,0,i*1.256,()=>{
   const x=m.rng()-.5,z=m.rng()-.5
   m.blob(x,.017,z,.062,.038,.172,i%2?0x77c2c0:0xb2dfd4,.13,-1)
   m.drum(x,.01,z-.15,.061,.04,i%2?0x86d3c9:0x9ec4af,.013,3)
  })
 }
 if(k==='relic'){
  m.box(0,.25,0,.555,.56,.557,stone,.84)
  m.box(0,.66,0,.38,.254,.38,gold);m.blob(0,.856,0,.159,.122,.154,jade)
  flag(m,-.341,0,-.24,1.4,gold,.63)
 }
 return m.build(true)
}
export function grass(type:number){
 const m=new Sculpt(941+type*731),r=m.rng
 for(let i=0;i<13;i++){
  const x=r()*.46-.23,z=r()*.53-.265,h=type===2?.34+r()*.44:.083+r()*.18
  const c=type===2?0x72922e:i%2?0x84a243:0xa6bc4b
  const a:V=[x-.025,-.038,z],b:V=[x+.024,-.038,z+.032],d:V=[x+.15*r()-.053,h,z+r()*.132]
  m.face(a,b,d,c);m.face(d,b,a,c)
  if(type===1&&i%3===0)m.blob(d[0],h,d[2],.047,.043,.048,i%2?0xffda4c:0xfff4cc,.15,-1)
  if(type===2&&i%3===0)m.drum(...d,.025,.152,0x896634,.03,4)
 }
 return m.build(true)
}
export function stoneBridge(span:Crossing,ground:Board['ground']){
 const m=new Sculpt(),{r}=span
 const beam=bridgeProfile(span,ground)
 const level=(x:number)=>beam.level(x)-beam.centre
 // A continuous, arched walkway is split along the direction of travel.
 // Two courses of coping sit outside the walkable centre.
 const bays=Math.ceil(r*2.59),step=2*r/bays
 const top=(x:number,z:number,h=0):V=>[x,level(x)+h,z]
 const course=(a:number,b:number,c:number,d:number,h:number,col:number)=>{
  m.quad(top(a,d,h),top(b,d,h),top(b,c,h),top(a,c,h),col,1,1.031)
 }
 for(let i=0;i<bays;i++){
  const a=i*step-r,b=a+step,soft=0xbaaf99
  course(a,b,-1.684,1.684,-.006,0x786e5f)
  // Each mottled block has a narrow bevel and sits on the mortar bed.
  for(let j=0;j<3;j++){
   const left=a+j*step/3,right=left+step/3
   const odd=(i*3+j)%2
   const cuts=odd?[-1.5,-.954,-.112,.625,1.5]:[-1.5,-.547,.257,1.092,1.5]
   for(let k=0;k<cuts.length-1;k++){
    const z0=cuts[k]+.006,z1=cuts[k+1]-.006,x0=left+.004,x1=right-.004
    const color=tint(soft,.834+.282*m.rng())
    m.quad(top(x0,z1),top(x1,z1),top(x1,z0),top(x0,z0),color,.952,1.071)
    m.quad(top(x0,z1),top(x0,z0),top(left,z0,-.026),top(left,z1,-.026),color,1.32,.76)
    m.quad(top(x1,z0),top(x1,z1),top(right,z1,-.026),top(right,z0,-.026),color,.82,.51)
   }
  }
  for(const s of [-1,1]){
   const x=.5*(a+b),z=s*1.59
   m.quad(top(a*s,1.692*s,-.34),top(b*s,1.692*s,-.34),top(b*s,1.692*s,-.018),top(a*s,1.692*s,-.018),i%2?0x827867:0x937e68,.64,1)
   const slope=Math.atan2(level(b)-level(a),step)
   m.local(x,level(x),z,0,()=>{
    m.box(0,-.018,0,step+.01,.174,.276,0xae9c81)
    m.box(0,.384,0,step+.01,.118,.133,0xdbc79f)
    m.box(0,.163,0,step*.93,.109,.091,0xb5a385)
    m.box(0,-.307,s*.046,step*.983,.12,.165,stone,.941)
    for(const j of [-1,1])m.box(j*.169,.247,0,.059,.267,.091,0xc8b597)
    m.local(0,.25,s*.011,0,()=>m.box(0,0,0,.132,.132,.094,0xb7a58a),[1,1,1],0,.785)
   },[1,1,1],0,slope)
   if(i){
    m.box(a,level(a)+.253,z,.137,.589,.162,0xc6b99d)
    m.box(a,level(a)+.469,z,.198,.064,.211,0xdbccb2)
    m.drum(a,level(a)+.576,z,.099,.13,stone,.045,5)
   }
  }
 }
 for(const s of [-1,1]){
  m.box(r*s*.701,level(r*s*.701)-.84,0,.664,1.35,3.198,0x857b63)
  for(const a of [-1,1]){
   m.local(0,level(s*(r-.13))-.135,0,0,()=>{
   m.box(s*(r-.13),.46,a*1.59,.242,.873,.236,stone)
   const end=s*(r-.13),rim=a*1.59
   m.drum(end,.912,rim,.158,.109,stone,.132,7)
   m.drum(end,1.19,rim,.061,.541,umber,.053,7)
   m.box(end,1.49,rim,.088,.08,.496,umber)
   m.box(end,1.564,rim,.078,.128,.076,gold,.16)
   lantern(m,end,1.304,rim+a*.208)
   })
  }
 }
 return m.build(true)
}
export function hamlet(side:number){
 const m=new Sculpt()
 m.box(0,.433,0,.251,1.01,.258,umber)
 m.box(0,.953,0,.18,.495,.84,bamboo)
 m.box(0,1.142,0,.84,.1,.94,dark)
 flag(m,0,1.1,0,1.81,livery(side))
 return m.build(true)
}
