import {Sculpt,type V,type Paint,gold,cream,umber,scarlet,tint} from './sculpt'
import {horseLegs,horseTail,reins} from './horseKit'
import {rootNeck,poll} from './mountBones'
const deep=0x291e18
const right=[-1,1] as const
const tau=Math.PI*2

/** Body sections normal to the spine. Their varying centres describe the
 * slope of the back and belly, with no overlap around the flanks. */
function barrel(m:Sculpt,c:Paint,close:boolean){
 const sections=[
  [-.636,.62,.064,.08],[-.589,.636,.188,.193],[-.47,.638,.244,.257],
  [-.332,.643,.25,.246],[-.214,.622,.205,.208],[-.05,.595,.21,.221],
  [.118,.595,.24,.237],[.267,.62,.235,.265],[.381,.624,.185,.215],[.493,.634,.08,.12]
 ]
 const n=close?16:10
 const vertex=(i:number,j:number):V=>{
  const [z,y,r,h]=sections[i],a=j*tau/n
  return [r*Math.sin(a),y+h*Math.cos(a),z]
 }
 for(let i=1;i<sections.length;i++)for(let j=0;j<n;j++){
  const light=.93+.164*Math.cos((j+.5)*tau/n)
  m.quad(vertex(i-1,j),vertex(i,j),vertex(i,j+1),vertex(i-1,j+1),tint(c,light),.94,1.03)
 }
 for(const i of [0,sections.length-1])for(let j=0;j<n;j++){
  const [z,y]=sections[i]
  m.face([0,y,z],vertex(i,i?j+1:j),vertex(i,i?j:j+1),c)
 }
}
export function courser(m:Sculpt,p:Paint,c:Paint,close:boolean,pale=false,articulated=false){
 const mane=pale?0xf2deb9:tint(p,.23),sock=tint(p,.62)
 barrel(m,p,close)
 if(articulated)horseLegs(m,p,close)
 else for(const s of right){
  for(const f of right){
   const x=s*(f>0?.137:.145),z=f>0?.274:-.42
   // Each leg has a separate phase. The shader distributes the stance
   // and return stroke continuously over shoulder, knee and fetlock.
   const phase=(s*f<0?Math.PI:0)+(f<0?.26:0)
   m.joint(f>0?9:10,.66,z,phase,()=>{
    const knee:V=[x,.295,z+(f>0?.05:-.066)]
    const joint:V=[x,.112,z+(f>0?.016:-.035)]
    const hoof:V=[x,.063,joint[2]+.021]
    const hip:V=[x*.92,.604,z],mid:V=[x,.432,z+(f>0?-.029:.095)]
    m.blob(hip[0],.564,z,.121,.2,.168,p,.018,close?1:0)
    m.beam(hip,mid,.119,p,8,.079)
    m.beam(mid,knee,.08,p,7,.043)
    m.blob(...knee,.052,.054,.061,sock,.019,0)
    m.beam(knee,joint,.045,sock,7,.027)
    m.beam(joint,hoof,.038,close&&f<0?0xf4ddbb:sock,7,.031)
    m.drum(x,.043,hoof[2]+.009,.058,.065,deep,.043,7,1.31)
    if(close)m.drum(x,.023,hoof[2]+.008,.061,.013,0x514537,.06,7,1.27)
   })
  }
 }
 // Cloth under the saddle is arched over the barrel.
 const seat=(a:number,q:number,h:number=0):V=>[(.25+h)*Math.sin(a),.634+(.255+h)*Math.cos(a),q-.048]
 for(let i=-9;i<9;i++){
  const a=i*.217,b=(i+1)*.217
  m.quad(seat(a,-.264),seat(a,.237),seat(b,.237),seat(b,-.264),tint(c,.74))
  for(const z of [-.264,.226])m.quad(seat(a,z,.005),seat(a,z+.023,.005),seat(b,z+.023,.005),seat(b,z,.005),gold)
 }
 m.drum(0,.878,-.06,.202,.107,umber,.179,10,1.19)
 for(const s of right){
  const a=s*1.953
  m.beam(seat(a,-.256),seat(a,.236),.015,gold,5)
  m.beam([s*.232,.63,.105],[s*.106,.511,.421],.023,umber,5)
  m.beam([s*.107,.511,.42],[0,.54,.486],.023,scarlet,5)
  m.beam([s*.226,.709,-.31],[s*.216,.564,-.52],.019,umber,5)
  m.beam([s*.216,.564,-.52],[s*.026,.574,-.636],.019,umber,5)
  if(close){
   for(let j=0;j<3;j++)m.blob(s*(.221-j*.044),.575,-.525-j*.044,.021,.02,.021,gold,.02,-1)
   m.beam([s*.179,.782,-.536],[s*.189,.565,-.535],.024,scarlet,6)
   m.blob(s*.19,.593,-.548,.04,.043,.037,gold,.026)
   m.beam([s*.19,.59,-.553],[s*.207,.469,-.589],.014,scarlet,6,.035)
   for(let j=0;j<4;j++)m.blob(s*.254,.599,-.256+.118*j,.019,.022,.018,gold,.016,-1)
  }
 }
 // Several locks keep the tail from reading as a rigid pole.
 const strands=close?7:3
 if(articulated)horseTail(m,close,mane)
 else for(let i=0;i<strands;i++){
  const t=(i+.5)/strands-.5
  m.joint(11,.773,-.561,t,()=>{
   const a:V=[.07*t,.773,-.547],b:V=[.154*t,.64,-.708]
   const d:V=[.173*t,.34,-.766-.012*(i%3)],end:V=[t*.187,.148+.073*Math.abs(t)+.038*(i%3),-.896+.02*(i%4)]
   const col=tint(mane,.83+(i%3)*.235)
   m.beam(a,b,.056,col,6,.048);m.beam(b,d,.05,col,6,.039);m.beam(d,end,.041,col,6,.005)
  })
 }
 const neck=()=>{
  m.beam([0,.646,.255],[0,.954,.474],.204,p,11,.14)
  m.beam([0,.943,.468],[0,1.055,.528],.141,p,10,.116)
  m.beam([0,.841,.213],[0,1.129,.458],.082,mane,8,.058)
  for(const s of right)if(close||pale)for(let j=0;j<8;j++)m.beam([s*.027,1.101-j*.031,.424-j*.031],[s*.115,.961-j*.035,.371-j*.025],.042,tint(mane,1+j%2*.29),5,.006)
 }
 const head=()=>{
  m.blob(0,1.023,.566,.145,.136,.152,p,.017,1)
  m.beam([0,1.035,.576],[0,.864,.826],.122,p,10,.075)
  m.blob(0,.868,.817,.099,.085,.091,tint(p,.5),.018)
  if(pale){
   m.beam([0,1.139,.605],[0,1.038,.737],.043,cream,6,.028)
   m.beam([0,1.038,.737],[0,.936,.823],.028,cream,6,.014)
  }
  m.beam([0,.925,.746],[0,.901,.773],.097,scarlet,10)
  for(const s of right){
   m.beam([s*.065,1.086,.513],[s*.086,1.251,.491],.05,p,6,.009)
   m.beam([s*.069,1.103,.541],[s*.086,1.231,.511],.026,mane,5,.002)
   m.blob(s*.117,1.033,.622,.026,.021,.028,deep,.01)
   m.blob(s*.062,.886,.874,.018,.021,.018,deep,.01,-1)
   m.beam([s*.111,1.108,.522],[s*.106,.983,.653],.019,gold,5)
   m.beam([s*.108,.983,.653],[s*.081,.909,.773],.014,umber,5)
   if(articulated)reins(m,s,umber)
   else{
   m.beam([s*.125,.979,.65],[s*.206,.923,.397],.011,umber,5)
   m.beam([s*.206,.923,.397],[s*.187,.955,.188],.011,umber,5)
   }
   m.blob(s*.121,.975,.66,.022,.023,.023,gold,.01,-1)
  }
 }
 if(articulated){
  m.joint(1,...rootNeck,neck)
  m.joint(2,...poll,head)
 }else m.joint(4,.61,.305,.103,()=>{neck();head()})
}

/** A folded silk mantle. Colours, braid, cloud motifs and the central seal
 * are sewn onto the same coordinates, so wind bends all the layers together. */
export function mantle(m:Sculpt,coat:Paint,body:number,riding:boolean,hero:boolean){
 const n=hero?22:10
 const point=(u:number,v:number,stitch=0):V=>{
  const folds=Math.cos(u*Math.PI*5)*(.019+.023*v)
  const width=.174+v*.106+.026*Math.sin(v*Math.PI)
  const y=body+.264-v*(riding?.478:.577)+(riding?.076*Math.sin(Math.PI*v):0)-u*u*(.018+.038*v)+.012*Math.cos(u*8)*v
  const z=riding?-.18-.722*v-.078*Math.sin(v*Math.PI):-.168-.194*v
  return [u*width,y+stitch*.28,z+folds+u*u*.073-stitch]
 }
 const strip=(u:number,b:number,v:number,t:number,p:Paint,depth=0)=>{
  const a=point(u,v,depth),d=point(u,t,depth),c=point(b,t,depth),e=point(b,v,depth)
  m.quad(a,e,c,d,p,.95,1.06)
  if(!depth)m.quad(d,c,e,a,0x943922)
 }
 const braid=(u:number,v:number,b:number,t:number,r=.005,p:Paint=gold)=>m.beam(point(u,v,.011),point(b,t,.011),r,p,4)
 m.joint(12,body+.25,-.142,riding?1:.64,()=>{
  for(let j=0;j<n;j++){
   const a=-1+2*j/n,b=a+2/n
   const fabric=Math.cos((a+b)*Math.PI*2.5)
   for(let i=0;i<9;i++)strip(a,b,i/9,(i+1)/9,tint(coat,1+.144*fabric-i*.022))
   strip(a,b,.921,.991,0x213638,.004)
   strip(a,b,.966,.996,0xeabb6b,.006)
   if(hero){
    strip(a,b,.902,.921,0xd9973f,.005)
    strip(a,b,.162,.186,gold,.006)
   }
  }
  for(const s of right){
   for(let i=0;i<9;i++){
    const v=i/9,q=(i+1)/9
    braid(s,v,s,q,.007)
   }
   if(hero)for(const v of [.32,.762]){
    braid(s*.91,v,s*.697,v-.011)
    braid(s*.697,v-.011,s*.721,v+.06)
    braid(s*.721,v+.06,s*.827,v+.065)
    braid(s*.827,v+.065,s*.833,v+.038)
   }
  }
  if(hero){
   const v=.542
   for(let i=0;i<24;i++){
    const a=i*tau/24,b=(i+1)*tau/24
    braid(.396*Math.cos(a),v+.168*Math.sin(a),.396*Math.cos(b),v+.168*Math.sin(b),.006)
    if(i%3===0)braid(.456*Math.cos(a),v+.195*Math.sin(a),.561*Math.cos(a),v+.238*Math.sin(a),.005)
   }
   for(const s of right){
    braid(0,v-.106,s*.22,v,.011,cream)
    braid(0,v+.106,s*.22,v,.011,cream)
    braid(0,v-.029,s*.074,v,.006)
    braid(0,v+.029,s*.074,v,.006)
   }
   m.blob(0,body+.243,-.171,.164,.067,.06,tint(coat,.76),.022)
   for(const s of right){
    m.beam([0,body+.251,-.219],[s*.153,body+.23,-.134],.014,gold,6)
    m.blob(s*.149,body+.229,-.13,.038,.037,.037,gold,.02,0)
   }
  }
 })
}
