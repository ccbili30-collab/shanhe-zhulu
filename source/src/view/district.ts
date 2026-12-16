import {type Building} from '../game/catalog'
import {Sculpt,livery,umber,oak,cream,bamboo,stone,red,gold,scarlet,dark,type Paint,type V} from './sculpt'

/** At 10–20 screen pixels per tile, keep the ridgeline, team colour, main
 * activity, night lights and footprint. Avoid drawing individual rafters,
 * supports, ears of rice or shingles which project to fractions of a pixel. */
export function district(k:Building,side:number,variant=0,age=0){
 const m=new Sculpt(84),banner=livery(side),tile=0x2d4e55
 const plank=(x:number,z:number,w:number,h:number,d:number,c:Paint,y=0)=>{
  m.box(x,y+h*.5,z,w,h,d,c)
 }
 const base=(s:number,h=.17)=>plank(0,0,s,h+.24,s,stone,-.24)
 const cap=(z:number,y:number,w:number,d:number,h:number,col:Paint=tile,trim:Paint=bamboo)=>{
  const x=w*.5,v=d*.5,r=Math.max(.13,(w-d*.8)*.5)
  const p=(xx:number,zz:number):V=>[xx,y+Math.min(.138,h*.24)*(Math.abs(xx)>=x&&Math.abs(zz)>=v?1:0),z+zz]
  for(const s of [-1,1]){
   const a:V=[s*r,y+h,z],b:V=[-s*r,y+h,z]
   m.quad(p(-s*x,s*v),p(0,s*v),[0,y+h,z],b,col,1.21,.78)
   m.quad(p(0,s*v),p(s*x,s*v),a,[0,y+h,z],col,1.16,.74)
   m.face(p(s*x,s*v),p(s*x,-s*v),a,col)
   m.quad(p(s*x,s*v),p(-s*x,s*v),[0,y-.035,z],[0,y-.035,z],dark)
   m.quad(p(s*x,-s*v),p(s*x,s*v),[0,y-.035,z],[0,y-.035,z],dark)
   m.beam(a,p(s*x,s*v),.042,trim,3)
   m.beam(a,p(s*x,-s*v),.042,trim,3)
  }
  m.box(0,y+h+.02,z,r*2+.19,.099,.126,trim)
 }
 const pennant=(x:number,y:number,z:number,h:number)=>{
  m.box(x,y+h*.5,z,.056,h,.056,umber)
  m.joint(6,0,0,1,()=>m.box(x+.306,y+h-.314,z,.625,.622,.054,banner))
  m.box(x,y+h,z,.104,.154,.109,gold)
 }
 const lamp=(x:number,y:number,z:number)=>{
  m.wick(x,y,z,1.46,1.56,.76)
  m.joint(20,0,0,1,()=>m.box(x,y,z,.232,.278,.19,red))
 }
 const room=(y:number,w:number,d:number,h:number,roof:number,c:Paint=tile,z=0,rich=true)=>{
  plank(0,z,w,h,d,rich?scarlet:umber,y)
  const n=w<2.1?2:4
  for(const s of [-1,1]){
   const e=z+s*(d*.5+.008)
   plank(0,e,w*.224,h*.77,.048,dark,y)
   for(let j=0;j<n;j++){
    const x=w*(.549*(j/(n-1)-.5)+.093*Math.sign(j-n*.5+.5))
    m.joint(21,0,0,1,()=>plank(x,e,w*.48/n,h*.39,.045,bamboo,y+h*.29))
   }
   plank(s*w*.5,z,.051,h*.46,d*.81,rich?umber:oak,y+.187*h)
   if(rich)lamp(s*w*.38,y+h*.65,z+d*.5+.159)
  }
  cap(z,y+h+.03,w+.7,d+.7,roof,c,rich?gold:bamboo)
 }
 switch(k){
 case 'hall':{
  base(4.88,.406);plank(0,2.593,1.48,.212,.62,stone)
  room(.41,3.97,3.03,1.39,.91,age>=3?0x13746b:tile)
  room(2.52,2.6,1.72,1.057,.61,age>=3?0xbc702a:tile)
  plank(0,0,3,.204,2.31,red,2.48)
  if(age>=2)room(4.042,1.72,1.16,.821,.521,age>=3?0xd48e38:tile)
  if(age>=3)plank(0,0,.26,.41,.26,gold,5.473)
  for(const s of [-1,1]){
   pennant(s*2.04,.4,2.03,2.68)
   if(age>=1)pennant(s*1.42,2.59,1,1.64)
  }
  break
 }
 case 'house':{
  base(1.78,.14)
  const tiles=[0x89643a,0x516762,0x874e34]
  room(.14,1.35,1.06,.83,.478,age<2?tiles[variant%3]:variant===2?0x655759:0x345652,0,false)
  plank(-.521,-.251,.191,.65,.19,dark,1.061)
  if(variant!==2||age>0)lamp(-.601,.891,.746)
  else m.wick(.32,.57,.559,.89,1.5,.45)
  break
 }
 case 'field':{
  base(2.96,.052)
  const grain=[0xeabd43,0xe5a333,0xeec04f]
  for(let j=0;j<12;j++){
   const fresh=j>=3*variant
   m.joint(7,0,0,.14,()=>m.box(j*.232-1.277,fresh?.204:.083,0,.214,fresh?.47:.159,2.72,fresh?grain[j%3]:0x816330,.82,1))
  }
  for(const s of [-1,1])for(const a of [-1,1])plank(a*1.404,s*1.406,.133,.234,.133,oak)
  break
 }
 case 'wall':
  m.box(0,.483,0,1.014,age>=2?1.61:1.258,.93,0xa39a81,.93,.78)
  for(const s of [-1,1])for(const a of [-1,1])plank(s*.25,a*.366,.33,.24,.19,cream,age>=2?1.275:1.098)
  break
 case 'tower':
  base(1.84,.28)
  for(const s of [-1,1])for(const a of [-1,1])plank(a*.641,s*.646,.156,2.96,.162,umber,.213)
  plank(0,0,1.83,.48,1.83,scarlet,2.151)
  cap(0,3.163,2.061,2.063,.69,tile,gold)
  for(const s of [-1,1])lamp(s*.743,2.936,s*.787)
  pennant(0,3.768,0,1.14)
  break
 case 'gate':{
  for(const a of [-1,1]){
   plank(a*1.168,0,.72,1.69,1.65,stone)
   m.joint(13,.812*a,.18,a,()=>plank(a*.406,.184,.812,1.54,.15,0x773427))
   for(const s of [-1,1])lamp(a*.909,1.381,s*.943)
  }
  plank(0,0,3.096,.243,1.76,scarlet,1.519)
  room(1.726,2.58,1.15,.862,.493)
  pennant(-1.16,1.799,.746,1.915)
  if(age>=2)room(3.12,1.672,.86,.682,.44,age>=3?0xcd8536:tile)
  break
 }
 case 'camp':
  base(2.88,.121)
  for(let i=-1;i<=1;i++)m.local(i*.857,.12,i===0?-.61:.31,0,()=>{
   plank(0,0,.812,.774,1.362,bamboo)
   plank(0,.693,.423,.72,.062,dark)
   m.box(0,1.02,0,1.021,.62,1.574,i?scarlet:banner,.04,1)
   m.box(0,1.343,0,.079,.086,1.666,gold)
  })
  if(age>=2)cap(-.862,1.516,2.88,1.13,.456)
  for(const s of [-1,1]){pennant(s*1.151,.15,1.15,2.68);lamp(s*1.17,1.29,1.36)}
  break
 case 'range':case 'stable':case 'market':case 'smith':
  base(2.89,.108)
  room(.105,2.3,.842,1.08,.44,k==='market'?0xb94a33:tile,-.68,false)
  if(k==='range')for(let i=-1;i<=1;i++){
   plank(i*.81,.742,.079,.91,.111,dark)
   plank(i*.81,.74,.677,.633,.133,cream,.51)
   plank(i*.81,.84,.324,.309,.047,scarlet,.671)
  }
  if(k==='market')for(const a of [-1,1]){
   plank(a*.761,.86,1.284,.667,.64,oak,.118)
   plank(a*.761,.86,1.356,.21,.931,a===1?red:0xeeb04a,1.249)
   for(const s of [-1,1])plank(a*.761+.54*s,.951,.071,1.267,.071,dark,.133)
   lamp(a*1.274,1.115,1.25)
  }
  else lamp(.949,.96,-.061)
  if(k==='stable')for(const s of [-1,1]){
   const hide=s<0?bamboo:umber
   plank(s*.696,.648,.506,.575,.847,hide,.429)
   plank(s*.696,1.096,.321,.438,.432,hide,.893)
   plank(s*.696,.63,1.38,.46,.109,oak,.133)
  }
  if(k==='smith'){
   m.drum(-.6,.64,.62,.69,1.09,0x706459,.44,7)
   plank(-1.05,.241,.452,1.839,.46,stone,.802)
   lamp(-.584,1.243,.611)
   plank(.711,.767,.854,.767,.61,umber,.103)
  }
  break
 case 'depot':
  base(1.881)
  plank(-.366,.056,.763,.547,1.218,oak,.161)
  plank(.456,.044,.689,.683,1.268,bamboo,.161)
  for(const s of [-1,1])for(const a of [-1,1])plank(a*.72,s*.55,.12,1.296,.113,umber,.107)
  cap(0,1.337,2.082,1.633,.558,0x88633b)
  lamp(.863,1.092,.695)
  break
 case 'school':
  base(2.9,.3)
  room(.3,2.21,1.73,1.38,.62,0x086054)
  break
 case 'keep':
  base(3.94,1.532);plank(0,1.92,1.261,1.394,.154,umber)
  room(1.53,2.951,2.312,1.16,.744)
  room(3.23,1.65,1.06,.81,.473)
  for(const s of [-1,1])pennant(s*1.6,1.55,1.637,2.08)
  break
 case 'wonder':
  base(4.817,.58)
  for(let j=0;j<7;j++){
   const r=3.68-.34*j
   plank(0,0,r,.963,r,scarlet,.52+j)
   cap(0,1.32+j,r+.74,r+.74,.57,0x27635c,gold)
   if(j%2===0)for(const s of [-1,1])for(const a of [-1,1])lamp(s*(r*.5+.13),1.13+j,a*(r*.5+.13))
  }
  m.drum(0,8.27,0,.158,1.19,gold,.012)
  break
 case 'dock':
  plank(0,-.035,2,.154,2.06,oak,.121)
  for(const a of [-1,1])for(const s of [-1,1])plank(a*.771,.821*s,.167,1.098,.166,umber,-.28)
  plank(0,-.44,1.346,.93,.869,banner,.247)
  cap(-.441,1.119,1.893,1.196,.51)
  for(const a of [-1,1])lamp(a*.68,.89,.067)
  pennant(.816,.211,.78,1.83)
  break
 }
 return m.build(true)
}
