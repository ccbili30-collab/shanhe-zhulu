import type {Unit} from '../game/catalog'
import {Sculpt,type Paint,type V,red,ink,gold,oak,cream,scarlet,umber,bamboo,teal,tint} from './sculpt'

// Silhouette and materials identify a regiment at ground level. The neck,
// sash and shoulder show team colour on both sides of each model.
const moss=0x294a39,wool=0xeee0bb,brass=0xc78839,iron=0x3d4a55
export function jacket(k:Unit,fallback:Paint){
 switch(k){
  case 'escort':return 0x126065
  case 'ranger':return moss
  case 'farmer':return 0xb57831
  case 'sapper':return iron
  case 'horsebow':return 0x994132
  default:return fallback
 }
}
export function regalia(m:Sculpt,k:Unit,c:Paint,y:number){
 const h=y+.391
 if(k==='escort'){
  m.drum(0,h+.116,-.024,.172,.132,scarlet,.15,11)
  m.drum(0,h+.062,-.014,.166,.046,red,.181,11)
  m.drum(0,h+.176,-.024,.152,.054,0xa03a26,.094,11)
  m.drum(0,h+.103,-.022,.176,.014,gold,.17,11)
  m.blob(.105,h+.078,-.123,.067,.064,.104,scarlet,.022)
  for(const s of [-1,1]){
   m.beam([.107,h+.086,-.134],[.149+s*.062,h+.017,-.302],.042,red,5,.035)
   m.beam([.149+s*.062,h+.017,-.302],[.117+s*.107,h-.087*s,-.416],.035,scarlet,5,.008)
   for(let j=0;j<3;j++){
    m.beam([s*.104,y+.223-j*.049,.106],[s*.034,y+.2-j*.049,.141],.009,gold,4)
    m.blob(s*.106,y+.221-j*.049,.106,.014,.014,.015,brass,.015,-1)
   }
   m.blob(s*.182,y+.25,-.012,.117,.087,.135,teal,.041)
   m.beam([s*.13,y+.313,.032],[s*.26,y+.247,.089],.017,gold,5)
  }
  m.drum(0,y+.011,0,.167,.034,c,.167,9)
 }else if(k==='farmer'){
  m.drum(0,h+.133,-.014,.319,.152,bamboo,.047,14)
  m.drum(0,h+.064,-.014,.312,.026,oak,.321,14)
  m.drum(0,h+.178,-.014,.133,.046,c,.069,14)
  for(let a=0;a<14;a++){
   const phi=a*Math.PI/7
   m.beam([.32*Math.cos(phi),h+.06,.32*Math.sin(phi)-.014],[.056*Math.cos(phi),h+.21,.056*Math.sin(phi)-.014],.008,a%2?brass:cream,3)
  }
  m.beam([.145,y+.267,.077],[-.141,y-.051,.111],.037,0xe8c891,5)
  for(const s of [-1,1]){
   m.beam([s*.168,h+.072,.016],[s*.042,h-.141,.078],.009,umber,4)
   m.drum(s*.147,y-.008,.081,.044,.117,oak,.049,6)
  }
 }else if(k==='ranger'){
  m.blob(0,h+.108,-.055,.188,.157,.176,moss,.033,1)
  m.beam([0,h+.167,-.06],[0,h+.169,-.306],.114,moss,7,.017)
  m.drum(0,h+.065,.006,.186,.065,0x527057,.171,10)
  for(const s of [-1,1]){
   m.blob(.136*s,h-.009,-.053,.057,.161,.142,moss,.043)
   m.beam([s*.156,h+.08,.079],[s*.123,h-.094,.071],.013,gold,5)
   m.beam([s*.131,h-.104,.079],[0,y+.213,.156],.036,0x647956,6,.017)
  }
  m.beam([.168,y+.196,-.142],[.233,h+.034,-.217],.074,umber,7,.077)
  for(let j=0;j<4;j++){
   const x=.194+j*.03
   m.beam([x,h+.025,-.21],[x,h+.156+(j%2)*.032,-.252],.013,bamboo,4)
   m.beam([x,h+.107,-.236],[x,h+.172+(j%2)*.032,-.259],.021,wool,4,.01)
  }
 }else if(k==='sapper'){
  m.drum(0,h+.117,-.012,.194,.127,iron,.123,12)
  m.drum(0,h+.057,-.003,.198,.042,brass,.195,12)
  m.drum(0,h+.161,-.015,.119,.062,gold,.064,10)
  m.drum(0,h+.205,-.015,.061,.058,brass,.038,9)
  m.beam([0,h+.208,-.015],[0,h+.273,-.111],.038,c,7,.083)
  m.beam([0,h+.273,-.111],[0,h+.145,-.357],.083,c,7,.006)
  for(let i=0;i<7;i++){
   const angle=(.42+i*.386)*Math.PI
   m.blob(.156*Math.sin(angle),h+.055,.182*Math.cos(angle),.017,.019,.017,gold,.01,-1)
  }
  for(const s of [-1,1]){
   m.box(s*.159,h-.044,-.032,.067,.169,.188,iron,.78,.84)
   m.box(s*.159,h-.119,-.034,.07,.021,.187,gold)
   for(let j=0;j<3;j++){
    const x=s*(.171+j*.028)
    m.drum(x,y+.263-.061*j,.002,.128,.052,tint(ink,1.2+j*.15),.106,8)
    m.drum(x,y+.236-.061*j,.002,.131,.018,j===1?c:gold,.13,8)
   }
  }
 }else if(k==='horsebow'){
  m.drum(0,h+.125,0,.182,.166,scarlet,.064,10)
  m.drum(0,h+.065,0,.187,.076,wool,.18,12)
  m.blob(0,h+.227,0,.047,.042,.047,gold,.015)
  m.beam([0,h+.207,0],[.073,h+.31,-.257],.035,red,6,.002)
  for(const s of [-1,1]){
   m.blob(s*.142,h-.024,-.026,.059,.116,.102,wool,.036)
   for(let j=0;j<5;j++)m.blob(s*(.033+.042*j),y+.218+.019*j,.128-j*.026,.049,.071,.058,wool,.063)
  }
  m.blob(0,y+.22,.168,.048,.045,.027,gold,.017)
 }
}
export const shieldBearer=(k:Unit)=>k==='escort'||k==='farmer'||k==='sapper'
export function insignia(m:Sculpt,k:Unit,c:Paint,y:number,detailed:boolean,atHand=false){
 const heavy=k==='sapper',round=k==='farmer'
 m.local(atHand?0:.237,atHand?0:y+.075,atHand?.073:.243,atHand?0:.41,()=>{
  if(round){
   m.local(0,0,0,0,()=>{
    m.drum(0,0,0,.223,.056,bamboo,.199,detailed?16:7)
    if(detailed){
     for(let j=0;j<4;j++){
      const p=(i:number):V=>[Math.cos(i*Math.PI/8)*(.091+j*.042),.034,Math.sin(i*Math.PI/8)*(.091+j*.042)]
      for(let i=0;i<16;i++)m.beam(p(i),p(i+1),.009,j===2?c:oak,4)
     }
    }
    m.drum(0,.049,0,.078,.047,c,.061,7)
   },[1,1,1],Math.PI/2)
   return
  }
  const width=heavy?.398:.306,height=heavy?.572:.424
  m.box(0,0,0,width,height,.069,heavy?iron:umber,.924)
  m.box(0,0,.042,width-.049,height-.05,.028,heavy?ink:c,.929)
  if(!detailed){m.box(0,0,.062,.134,.132,.024,gold);return}
  for(const s of [-1,1]){
   m.box(s*(width/2-.028),0,.06,.022,height-.061,.022,brass)
   m.box(0,s*(height/2-.029),.06,width-.038,.022,.022,gold)
   for(let i=0;i<5;i++)m.blob(s*(width/2-.031),height*(i-2)*.186,.075,.012,.012,.01,gold,.016,-1)
  }
  if(heavy){
   const row=[[0,0],[0,.056],[.061,.056],[.061,-.057],[-.059,-.057],[-.059,.105],[.111,.105],[.111,-.107],[-.111,-.107],[-.111,.173],[.111,.173]]
   for(let i=1;i<row.length;i++)m.beam([row[i-1][0],row[i-1][1],.071],[row[i][0],row[i][1],.071],.018,gold,4)
   m.box(0,-.163,.066,.258,.044,.024,c)
  }else{
   for(const s of [-1,1])for(const j of [-1,1])m.beam([0,s*.133,.061],[j*.084,0,.061],.014,gold,4)
   m.blob(0,0,.078,.052,.072,.023,cream,.014)
  }
 })
}
