import {rig} from './rigging'
import {flag} from './buildings'
import {Sculpt,ink,umber,oak,bamboo,dark,scarlet,gold,cream,tint,livery,type Paint,type V} from './sculpt'
import type {Unit} from '../game/catalog'

function hull(m:Sculpt,length:number,width:number,color:Paint,large:boolean){
 const outline=[[-1,.56,.085],[-.85,.91,.036],[-.4,.997,0],[.32,1,0],[.7,.87,.044],[.91,.51,.106],[1,.19,.184]]
 const at=(j:number,s:number,u:number):V=>{
  const [z,r,h]=outline[j]
  return [s*r*width*(.62+.38*u),-.167+u*.417+h*(large?1:.7),length*z*(.927+.073*u)]
 }
 for(let j=1;j<outline.length;j++){
  m.quad(at(j,-1,1),at(j,1,1),at(j-1,1,1),at(j-1,-1,1),j%2?oak:bamboo)
  for(const i of [-1,1]){
   const a=i===1?j:j-1,b=i===1?j-1:j
   for(const [lo,hi,c] of [[0,.54,dark],[.54,.68,color],[.68,.9,umber],[.9,1,bamboo]] as [number,number,Paint][]){
    m.quad(at(a,i,lo),at(b,i,lo),at(b,i,hi),at(a,i,hi),c,.76)
   }
   m.beam(at(j-1,i,1),at(j,i,1),.031,large?gold:umber,5)
  }
 }
 const bow=outline.length-1
 m.quad(at(bow,-1,0),at(bow,1,0),at(bow,1,1),at(bow,-1,1),scarlet)
 m.quad(at(0,1,0),at(0,-1,0),at(0,-1,1),at(0,1,1),umber)
 for(let j=-3;j<4;j++)m.box(0,.252,j*.18,width*1.71,.016,.011,umber)
 if(large)for(const side of [-1,1]){
  for(let j=-3;j<=3;j++)m.drum(side*width*.9,.371,j*length*.204,.022,.256,scarlet,.021,4)
  m.box(side*width*.9,.482,0,.045,.047,length*1.4,color)
  m.box(side*width*.9,.337,0,.032,.111,length*1.41,color)
 }
}
function sail(m:Sculpt,h:number,width:number,c:Paint,z:number){
 m.drum(0,h*.52+.27,z,.042,h*1.14,umber,.025,7)
 m.beam([0,h+.25,z],[-.37,.25,z-.39],.009,cream,4)
 m.beam([0,h+.25,z],[.37,.25,z-.39],.009,cream,4)
 m.joint(16,0,z,1,()=>{
  function fabric(u:number,v:number):V{
   const wide=width*(.97-.31*v+.185*Math.sin(v*Math.PI))
   return [(u-.5)*wide,.57+(h-.37)*v+u*.13-.038*Math.sin(Math.PI*u),z+.06+.153*Math.sin(Math.PI*u)*Math.sin(.38+Math.PI*.72*v)+.031*Math.sin(v*12*Math.PI)]
  }
  for(let j=0;j<6;j++){
   const lower=j/6,upper=(j+1)/6
   const hue=j===0||j===5?tint(c,.74):c
   for(let i=0;i<6;i++){
    const left=i/6,right=(i+1)/6
    const fabricColor=i===0||i===5?tint(hue,.92):hue
    const a=fabric(left,lower),b=fabric(right,lower),d=fabric(left,upper),q=fabric(right,upper)
    m.quad(a,b,q,d,fabricColor,.82,1.09);m.quad(d,q,b,a,fabricColor,1.09,.82)
    m.beam(a,b,.012,bamboo,4)
    if(j===5)m.beam(d,q,.018,gold,5)
   }
   for(const k of [0,1])m.beam(fabric(k,lower),fabric(k,upper),.011,gold,4)
  }
  // Gold diamond sewn into the three middle sail panels.
  const motif=[[.5,.746],[.69,.516],[.5,.293],[.31,.516],[.5,.746]]
  for(let i=0;i<4;i++){
   const [a,b]=motif[i],[c,d]=motif[i+1]
   for(let j=0;j<3;j++){
    const p=(t:number)=>fabric(a+(c-a)*t/3,b+(d-b)*t/3)
    m.beam(p(j),p(j+1),.017,gold,5)
   }
  }
 })
}
function boatman(m:Sculpt,x:number,z:number,c:Paint){
 m.drum(x,.431,z,.104,.262,c,.121,7,.84)
 m.drum(x,.466,z,.123,.034,umber,.12,7)
 m.blob(x,.636,z,.086,.098,.083,0xd09964,.04,-1)
 m.drum(x,.727,z,.16,.108,bamboo,.024,8)
}
// Two short tapered panels distinguish the patrol boat from transports.
// Both yards use the moving-rig path so the cloth rolls before entering a span.
function swiftRig(m:Sculpt,z:number,h:number,wide:number,c:Paint,gilded:boolean){
 rig(m,.264,z,()=>{
  m.drum(0,.273+h*.5,z,.031,h+.042,umber,.019,7)
  m.joint(16,0,z,1,()=>{
   const grid=(u:number,v:number):V=>[(u-.5)*wide*(1.07-.9*v)+.03,.541+(h-.324)*v+.119*u,z+.045+.098*Math.sin(u*Math.PI)*Math.sin(.41+v*1.83)+.023*Math.sin(v*Math.PI*10)]
   for(let j=0;j<5;j++){
    for(let i=0;i<6;i++){
     const p=grid(i/6,j/5),q=grid((i+1)/6,j/5),r=grid((i+1)/6,(j+1)/5),t=grid(i/6,(j+1)/5)
     const color=j===0||i===0||i===5?c:gilded?0xe4a049:cream
     m.quad(p,q,r,t,color,.81,1.1);m.quad(t,r,q,p,color,1.08,.79)
     m.beam(p,q,.011,oak,4)
    }
    for(const i of [0,1])m.beam(grid(i,j/5),grid(i,(j+1)/5),.009,gold,4)
   }
  })
  m.beam([0,h+.283,z],[.25,.262,z-.29],.009,cream,4)
  flag(m,0,h+.253,z,.224,c,.364)
 })
}
function clipper(m:Sculpt,c:Paint){
 swiftRig(m,.173,1.435,1.148,c,true)
 swiftRig(m,-.721,.992,.779,c,false)
 for(const s of [-1,1]){
  m.box(s*.36,.287,-.034,.04,.106,1.597,c)
  m.box(s*.36,.341,-.034,.05,.027,1.6,gold)
  for(let j=0;j<5;j++){
   const a=j*.248-.531
   m.joint(17,.29,a,s,()=>{
    m.beam([s*.157,.344,a],[s*.717,.043,a-.337],.019,oak,5)
    m.beam([s*.614,.102,a-.272],[s*.84,-.018,a-.404],.04,bamboo,5,.047)
   })
  }
  m.beam([s*.249,.342,1.057],[s*.065,.531,1.414],.043,c,5)
  m.beam([s*.111,.407,1.313],[s*.146,.559,1.522],.027,gold,5,.009)
 }
 m.box(0,.324,-.989,.64,.115,.335,scarlet)
 m.box(0,.395,-.989,.65,.034,.336,gold)
 boatman(m,.086,.744,c)
 boatman(m,-.096,-.411,c)
}
export function ship(m:Sculpt,k:Unit,side:number,elite:boolean){
 const c=livery(side),small=k==='fisher',broad=k==='barge',swift=k==='clipper'
 const length=swift?1.405:small?.91:broad?1.52:1.29
 const width=swift?.382:small?.32:broad?.526:.442
 hull(m,length,width,c,broad)
 if(swift){clipper(m,c);return}
 if(small){
  // Raised woven cover with battens, baskets and bow lamp.
  for(let i=0;i<7;i++){
   const at=(j:number,z:number):V=>[.309*Math.cos(j*Math.PI/7),.312+.291*Math.sin(j*Math.PI/7),z]
   m.quad(at(i+1,-.652),at(i,-.652),at(i,.019),at(i+1,.019),i%2?bamboo:0xd2ab6b)
   for(const z of [-.66,-.304,.015])m.beam(at(i,z),at(i+1,z),.015,umber,4)
  }
  boatman(m,.035,.352,c)
  for(const x of [-.128,.119])m.drum(x,.342,.58,.096,.133,oak,.103,7)
  m.beam([.12,.7,.37],[-.62,-.018,-.628],.021,umber,5)
  rig(m,.352,-.702,()=>flag(m,0,.352,-.702,.78,c,.406))
 }else{
  const h=broad?1.99:1.48
  const step=broad?.29:.192
  rig(m,.254,step,()=>{
   sail(m,h,broad?1.337:1.135,broad?c:cream,step)
   flag(m,0,h+.224,step,.31,c,.56)
  })
  if(broad){
   m.box(0,.55,-.544,.77,.49,.732,c,.937)
   for(const side of [-1,1]){
    for(let i=0;i<4;i++)m.box(side*.382,.62,-.789+i*.151,.032,.17,.092,dark)
    m.box(side*.376,.486,-.56,.054,.034,.687,gold)
   }
   m.box(0,.808,-.548,1.04,.079,.963,scarlet)
   m.box(0,.937,-.548,1.1,.189,.992,ink,.48,.56)
   m.box(0,1.04,-.548,.655,.053,.12,gold)
   rig(m,.41,-1.02,()=>flag(m,-.266,.41,-1.02,1.05,elite?scarlet:c,.62))
   for(const s of [-1,1]){
    boatman(m,s*.163,.829,c)
    m.beam([s*.183,.435,1.33],[s*.127,.692,1.493],.032,gold,5)
   }
  }else{
   for(let i=0;i<3;i++){
    m.box(0,.358,-.63+i*.27,.744,.047,.115,bamboo)
    for(const x of [-.23,.23])m.box(x,.305,-.63+i*.27,.054,.114,.072,umber)
   }
   boatman(m,.03,-.947,c)
   rig(m,.294,-.721,()=>flag(m,.32,.294,-.721,.855,c,.52))
  }
  for(const s of [-1,1])for(let j=0;j<(broad?5:3);j++){
   const a=j*.294-(broad?.58:.39)
   m.joint(17,.29,a,s,()=>{
    m.beam([s*width*.573,.349,a],[s*width*1.87,.06,a-.367],.019,oak,5)
    m.beam([s*width*1.63,.119,a-.29],[s*width*2.07,-.011,a-.439],.042,bamboo,5,.048)
   })
  }
 }
}
export function post(side:number){
 const m=new Sculpt(),c=livery(side)
 m.drum(0,.039,0,.35,.172,umber,.382,8)
 m.drum(0,.161,0,.361,.079,c,.361,8)
 m.drum(0,.212,0,.324,.032,gold,.324,8)
 m.drum(0,.534,0,.111,.65,scarlet,.071,6)
 m.drum(0,.914,0,.137,.14,c,.124,8)
 m.drum(0,1.018,0,.16,.04,gold,.16,8)
 flag(m,0,.789,0,.98,c,.834)
 return m.build(true)
}
export function wake(){
 const m=new Sculpt()
 for(const s of [-1,1])for(let i=0;i<13;i++){
  const x=s*(.42+i*.048),z=.596-i*.176
  const y=.012+m.rng()*.035
  m.joint(18,y,z,i+s,()=>{
   const p:V=[x,y,z],q:V=[x+s*.065,y,z-.105],r:V=[x+s*.07,y,z-.291]
   m.face(p,r,q,0xc9f5db);m.face(q,r,p,0xc9f5db)
  })
 }
 return m.build(true)
}
