import {goodsOnModel} from './handcraft'
import type {Job} from './occupation'
import {bindPart,joints,seated} from './kit'
import {jacket,regalia,insignia,shieldBearer} from './insignia'
import {ship} from './shipping'
import {seat} from './mountBones'
import {courser,mantle} from './equestrian'
import {archer,isSpecial,isBoat,isHero,mounted,type Unit} from '../game/catalog'
import {Sculpt,type V,type Paint,ink,umber,oak,bamboo,dark,red,gold,cream,tint,livery} from './sculpt'
import {flag} from './buildings'
const steel=0x47565e,white=0xe8e7d3,skin=0xe5a66e,black=0x2a211e
function figure(m:Sculpt,k:Unit,side:number,riding:boolean,elite=false,rig=false,empty=false){
 const worker=k==='worker',lord=k==='liubei'||k==='shen',general=isHero(k),sage=k==='liang'||k==='healer'||k==='shao',armor=!(worker||sage||lord||k==='trader')
 const c=livery(side),trim=general||elite?gold:cream
 const coat=jacket(k,k==='shen'?0x782c29:k==='huan'?0x2c4760:k==='wen'?0x332932:k==='shao'?0xe3d7bd:worker?0xc09961:k==='zhao'?0xd7e5e4:lord?0x107857:sage?white:k==='zhang'?0x322d36:armor?(elite?0x384055:steel):c)
 const foot=riding&&!rig?.44:0
 const body=foot+.42
 let mark=m.attrs.length
 m.joint(3,body,0,1,()=>{
  m.drum(0,body+.123,0,.135,.295,coat,.179,8,.78)
  if(rig){bindPart(m,mark,'chest');mark=m.attrs.length}
  m.drum(0,body+.012,0,.162,.062,umber,.162,8,.79)
  m.box(0,body+.012,.127,.079,.06,.027,gold)
  m.drum(0,body-.053,0,.193,.121,coat,.156,8,.8)
  m.drum(0,body-.102,0,.198,.031,c,.188,8,.8)
  if(rig){bindPart(m,mark,'hips');mark=m.attrs.length}
  if(armor){
   for(let j=0;j<3;j++)m.box(0,body+.071+.047*j,.124,.24,.014,.015,tint(coat,1.4))
   m.box(0,body+.17,.137,.045,.193,.025,trim)
  }
  for(const s of [-1,1])m.beam([s*.107,body+.261,.06],[0,body+.16,.146],.021,trim,4)
  m.drum(0,body+.273,0,.123,.058,c,.134,8)
  if(elite){
   m.drum(0,body+.043,0,.164,.025,gold,.161,9,.79)
   for(const s of [-1,1]){
    m.blob(.187*s,body+.239,0,.107,.083,.126,gold,.022)
    m.drum(.19*s,body+.191,0,.105,.05,ink,.101,8)
   }
  }
  if(rig){bindPart(m,mark,'chest');mark=m.attrs.length}
  const head=body+.391
  m.blob(0,head,0,.139,.161,.144,skin,.014,1)
  m.blob(0,head+.066,-.026,.149,.121,.14,black,.012)
  m.blob(0,head+.004,-.066,.136,.135,.118,black,.023,1)
  if(general)for(const s of [-1,1]){
   m.beam([s*.094,head+.078,-.041],[s*.087,head-.093,-.089],.047,black,6,.024)
   m.blob(s*.16,body+.221,-.026,.094,.08,.111,lord?ink:coat,.016)
   m.beam([s*.113,body+.258,-.105],[s*.228,body+.214,-.085],.014,gold,5)
  }
  for(const a of [-1,1]){
   m.blob(a*.13,head-.023,.018,.024,.037,.025,skin,.01,-1)
   m.box(a*.058,head+.004,.128,.035,.016,.015,black)
   m.beam([a*.022,head+.028,.136],[a*.087,head+.039,.119],.011,black,4)
  }
  m.blob(0,head-.034,.138,.025,.034,.026,skin,.01,-1)
  if(lord||sage&&k!=='shao'||k==='zhang'||k==='wen'){
   const col=k==='healer'?white:black
   m.blob(0,head-.112,.112,k==='zhang'?.119:.084,.083,.06,col,.13)
   m.beam([0,head-.118,.128],[0,head-.256,.154],.071,col,6,.016)
   for(const a of [-1,1])m.beam([0,head-.06,.145],[a*.079,head-.085,.125],.017,col,4)
  }
  if(isSpecial(k))regalia(m,k,c,body)
  else if(k==='wen'){
   m.drum(0,head+.087,0,.164,.101,red,.157,10)
   m.blob(0,head+.184,-.07,.103,.128,.133,black,.04)
   m.beam([-.027,head+.086,-.098],[-.074,head+.056,-.341],.062,red,6,.023)
   m.box(0,body+.073,.132,.144,.137,.036,0xb9793b)
  }else if(k==='shao'){
   m.drum(0,head+.136,0,.183,.172,0x22574f,.145,9)
   m.drum(0,head+.064,0,.187,.038,0x427770,.188,9)
   m.drum(0,head+.201,0,.153,.021,gold,.15,9)
   m.blob(0,head+.095,-.149,.124,.101,.137,0x254c40,.016)
   m.beam([-.111,body+.238,.123],[.143,body-.033,.145],.029,0x2f624e,5)
   m.blob(0,body+.17,.15,.042,.043,.026,red,.02)
  }else if(k==='shen'){
   m.box(0,head+.199,0,.26,.26,.251,ink,.783,.89)
   m.box(0,head+.097,0,.282,.044,.262,gold)
   m.box(0,head+.18,.121,.077,.184,.021,bamboo)
   m.box(0,head+.176,.142,.047,.111,.014,red)
   m.beam([-.218,head+.139,0],[.218,head+.139,0],.017,gold,6)
  }else if(armor){
   const cap=k==='huan'?0x94632f:k==='zhao'?0xc6d9d7:ink
   m.drum(0,head+.103,0,.168,.122,cap,.105,9)
   m.drum(0,head+.05,0,.177,.035,general||elite?gold:c,.17,9)
   m.drum(0,head+.165,0,.082,.096,gold,.037,7)
   if(rig){bindPart(m,mark,'head');mark=m.attrs.length}
   m.beam([0,head+.209,0],[0,head+.323,-.13],.033,k==='zhao'?white:k==='huan'?red:c,6,.062)
   m.beam([0,head+.323,-.13],[0,head+.225,-.291],.062,k==='zhao'?white:k==='huan'?red:c,6,.01)
   if(rig){bindPart(m,mark,'head',true);mark=m.attrs.length}
  }else if(worker){
   m.drum(0,head+.124,0,.283,.16,0xeabd62,.041,12)
   m.drum(0,head+.06,0,.266,.021,0xb58445,.262,12)
  }else if(sage){
   m.box(0,head+.154,0,.257,.192,.224,ink,.91)
   m.box(0,head+.084,0,.268,.031,.239,white)
  }else{
   m.blob(0,head+.201,-.035,.092,.095,.085,black,.04)
   m.drum(0,head+.168,-.028,.095,.086,gold,.079,8)
   m.box(0,head+.23,.065,.074,.133,.037,gold)
   m.beam([-.152,head+.199,0],[.151,head+.199,0],.012,gold,5)
   if(lord){
    m.drum(0,head+.093,-.016,.155,.034,0x3a2723,.15,12)
    m.drum(0,head+.079,-.016,.155,.014,gold,.154,12)
    m.drum(0,head+.18,-.035,.103,.054,0x7e241c,.096,9)
    m.box(0,head+.204,-.129,.076,.096,.018,gold,.74)
    m.box(0,head+.202,-.14,.045,.063,.017,ink)
    m.blob(0,head+.202,-.15,.012,.017,.009,0x37cca9,.013,-1)
    m.blob(0,head+.269,-.034,.066,.039,.077,black,.014)
    for(const a of [-1,1])m.blob(a*.143,head+.199,0,.022,.023,.024,gold,.01)
   }
  }
 })
 if(rig){bindPart(m,mark,'head');mark=m.attrs.length}
 if(general||riding||elite||k==='ranger'||k==='escort')mantle(m,k==='ranger'?0x38523e:k==='escort'?0x126364:k==='horsebow'?0xb23e27:k==='shen'?0x932f2d:k==='shao'?0x225047:k==='huan'?0xb42418:k==='wen'?0x502e34:k==='zhao'?0x567991:k==='zhang'?0x9d2518:lord?0x087160:c,body,riding,general)
 if(rig){
  bindPart(m,mark,'chest',true)
  joints(m,k,c,coat,riding,sage,armor,elite,empty)
  return
 }
 for(const s of [-1,1]){
  m.joint(riding?0:1,body,0,.64*s,()=>{
   const knee:V=[riding?.264*s:.084*s,body-.177,riding?.063:.018]
   const ankle:V=[knee[0],body-.363,riding?0:-.016]
   m.beam([s*.094,body-.023,0],knee,.076,coat,6,.054)
   m.beam(knee,ankle,.061,ink,6,.047)
   m.box(ankle[0],ankle[1],.02,.099,.094,.17,dark)
  })
  m.joint(2,body+.22,0,-s*.5,()=>{
   const x=s*.187
   m.beam([x,body+.23,0],[x*1.21,body+.095,.058],.073,coat,6,.055)
   m.beam([x*1.21,body+.095,.058],[x,body+.066,.197],.058,c,6,.049)
   m.blob(x,body+.066,.197,.056,.055,.052,skin,.015,-1)
   if(armor)m.blob(x,body+.223,-.01,.093,.083,.116,c,.016)
   if(s===-1&&!worker&&k!=='trader'){
    if(k==='pike'||k==='zhao'||k==='rider'||k==='zhang'){
     m.beam([x,body-.355,.092],[x,body+1.003,.45],.019,oak,6)
     m.beam([x,body+1,.45],[x,body+1.21,.505],.059,white,5,.002)
     m.beam([x,body+.933,.424],[x,body+1,.45],.046,red,6)
    }else if(archer(k)){
     for(const a of [-1,1])m.beam([x,body+.064,.213],[x,body+.064+a*.38,.032],.024,bamboo,5,.011)
     m.beam([x,body+.444,.032],[x,body-.316,.032],.007,cream,3)
    }else if(sage){
     for(let j=-2;j<=2;j++)m.beam([x,body+.066,.19],[x+j*.046,body+.34-.01*j*j,.233],.022,cream,5,.042)
    }else{
     m.beam([x,body+.066,.192],[x,body+.463,.371],.034,0xbfcbd0,4,.018)
     m.box(x,body+.141,.241,.147,.038,.046,gold)
    }
   }
   if(s===1&&shieldBearer(k))insignia(m,k,c,body,true)
   if(s===1&&k==='guard')m.local(.237,body+.075,.231,.41,()=>{
    m.box(0,0,0,.327,.466,.057,umber,.86)
    m.box(0,0,.037,.268,.404,.031,c,.87)
    m.blob(0,0,.071,.074,.074,.058,gold,.03,-1)
   })
  })
 }
}
function wagon(m:Sculpt,k:Unit,c:Paint){
 for(const a of [-1,1])for(const b of [-1,1]){
  m.local(a*.44,.224,b*.411,0,()=>{
   m.drum(0,0,0,.21,.077,umber,.21,10)
   m.drum(0,0,0,.097,.112,bamboo,.097,8)
  },[1,1,1],0,Math.PI/2)
 }
 m.box(0,.37,0,.81,.118,1.3,oak)
 if(k==='engine'){
  m.box(0,.722,0,.843,.635,1.4,bamboo,.076,1)
  for(let j=-2;j<=2;j++)for(const s of [-1,1])m.beam([0,1.05,j*.293],[s*.44,.414,j*.293],.047,ink,4)
  m.beam([0,.558,0],[0,.558,1.02],.122,umber,8)
 }else{
  for(let i=0;i<6;i++)m.blob(.32*(i%2-.5),.608,(Math.floor(i/2)-1)*.35,.22,.23,.24,bamboo)
 }
 flag(m,.29,.427,-.45,1,c,.58)
}
export function fighter(k:Unit,side:number,riding:boolean,elite:boolean,job?:Job){
 const m=new Sculpt()
 figure(m,k,side,riding,elite,true,k==='worker'?job!=='defend':job==='repair')
 if(job)goodsOnModel(m,job,livery(side))
 return m.build(true)
}
function saddle(m:Sculpt,k:Unit,c:Paint,elite:boolean,articulated=false){
 courser(m,k==='horsebow'?0xaa6136:k==='shen'?0x28232c:k==='huan'?0xbd8252:k==='zhao'?white:k==='zhang'?0x3c2e29:k==='liubei'?0xa6592c:elite?0x332829:0x754126,c,isHero(k),k==='horsebow',articulated)
}
export function steed(k:Unit,side:number,elite:boolean,rider=true){
 const m=new Sculpt()
 m.joint(0,...seat,()=>{
 saddle(m,k,livery(side),elite,true)
 if(rider)seated(m,jacket(k,k==='liubei'?0x107857:k==='zhao'?white:ink))
 })
 return m.build(true)
}
export function actor(k:Unit,side:number,onFoot=false,elite=false){
 const m=new Sculpt(),c=livery(side)
 if(isBoat(k)){
  ship(m,k,side,elite)
 }else if(k==='engine'||k==='trader')wagon(m,k,c)
 else{
  const horseman=mounted(k)&&!onFoot
  if(horseman)saddle(m,k,c,elite)
  figure(m,k,side,horseman,elite)
 }
 if(elite&&k==='engine'){
  m.box(0,1.032,0,.193,.13,1.55,red)
  for(const s of [-1,1])m.box(.39*s,.5,0,.091,.19,1.47,gold)
 }
 return m.build(true)
}
export function lowActor(k:Unit,side:number){
 const m=new Sculpt(),c=livery(side),h=mounted(k)?.5:0
 if(h)m.box(0,.515,0,.38,.54,.9,umber)
 m.box(0,.45+h,0,.375,.77,.33,c,.83)
 m.box(0,.907+h,0,.267,.254,.29,k==='worker'?bamboo:k==='farmer'?gold:k==='sapper'?0x778895:k==='escort'?red:k==='ranger'?0x547a41:k==='horsebow'?cream:ink)
 if(isHero(k))m.box(0,1.139+h,0,.118,.178,.133,gold)
 return m.build(true)
}
/** Intermediate distance models retain the same gait, gestures, coat and
 * headgear as the near models. A few hundred triangles per rider. */
export function rankFigure(k:Unit,side:number,elite=false){
 const m=new Sculpt(),c=livery(side),ride=mounted(k),h=ride?.44:0
 const worker=k==='worker',sage=k==='healer',trim=elite?gold:cream
 const coat=jacket(k,worker?bamboo:sage?white:elite?0x345066:c)
 if(ride){
  const fur=k==='horsebow'?0xa65c32:k==='scout'?0xb57e45:0x794025
  m.blob(0,.586,-.002,.233,.24,.574,fur,.025,-1)
  m.beam([0,.613,.29],[0,1.019,.533],.187,fur,5,.112)
  m.beam([0,1.045,.541],[0,.919,.79],.135,fur,5,.082)
  m.beam([0,.773,.256],[0,1.11,.504],.078,k==='horsebow'?cream:ink,4,.058)
  m.box(0,.983,.665,.249,.034,.05,bamboo)
  m.box(0,.705,-.057,.484,.23,.517,c,.93)
  m.box(0,.612,-.056,.472,.041,.519,trim)
  for(const s of [-1,1]){
   m.drum(s*.062,1.147,.55,.04,.137,fur,.008,3)
   for(const b of [-1,1]){
    const lane=(s===1?Math.PI:0)+(b===1?0:2.4)
    m.joint(b===1?9:10,.584,b*.32,lane,()=>{
     m.beam([s*.135,.57,b*.311],[s*.133,.081,b*.35],.077,fur,4,.039)
     m.box(s*.133,.066,b*.35,.095,.091,.138,ink)
    })
   }
  }
  m.joint(11,.68,0,0,()=>m.beam([0,.665,-.423],[0,.207,-.6],.05,black,4,.104))
 }
 for(const a of [-1,1]){
  if(ride)m.beam([.119*a,h+.076,0],[.244*a,.423,.11],.081,dark,4,.054)
  else m.joint(1,.43,0,a*.62,()=>m.beam([.081*a,.43,.005],[.092*a,.025,0],.073,dark,4,.048))
 }
 m.joint(3,.4+h,0,1,()=>{
  m.drum(0,h+.523,0,.153,.337,coat,.191,6,.82)
  m.drum(0,h+.363,0,.214,.176,coat,.148,6,.76)
  m.drum(0,h+.435,0,.167,.062,umber,.17,6,.887)
  m.drum(0,h+.696,0,.136,.079,c,.164,6)
  m.drum(0,h+.838,.022,.113,.224,skin,.135,6)
  if(worker||k==='farmer')m.drum(0,h+.982,0,k==='worker'?.251:.309,.181,k==='worker'?0xeaad4c:0xc98a32,.038,7)
  else if(k==='escort'||k==='ranger'||k==='horsebow'){
   const fabric=k==='escort'?red:k==='horsebow'?cream:0x294a39
   m.drum(0,h+.924,-.016,.181,.186,fabric,.128,7)
   m.drum(0,h+.88,-.016,.184,.034,k==='horsebow'?red:gold,.181,7)
   m.box(0,h+.795,-.097,.221,.183,.14,ink)
   m.box(0,h+.515,-.14,.372,.453,.089,coat,.87)
  }
  else{
   m.drum(0,h+.924,-.016,.172,.153,ink,.089,6)
   m.drum(0,h+.862,-.016,.168,.046,elite?gold:c,.184,6)
   m.drum(0,h+1.053,-.056,.048,.113,c,.071,4)
   m.box(0,h+.795,-.097,.221,.134,.117,dark)
  }
 })
 for(const a of [-1,1])m.joint(2,.655+h,0,-a*.46,()=>{
  const hand:V=[.204*a,h+.465,.173]
  m.beam([.149*a,h+.627,0],hand,.081,c,4,.055)
  m.blob(...hand,.058,.054,.063,skin,.01,-1)
  if(a===1&&shieldBearer(k))insignia(m,k,c,h+.42,false)
  if(a===1&&k==='guard'){
   m.box(.232,.536+h,.197,.24,.392,.062,oak,.89)
   m.box(.232,.547+h,.238,.199,.316,.029,c,.89)
   m.box(.232,.535+h,.258,.084,.081,.023,trim)
  }
  if(a===-1&&!sage&&!worker){
   if(archer(k)){
    for(const f of [-1,1])m.beam(hand,[hand[0],hand[1]+.398*f,.05],.025,bamboo,3,.011)
    m.box(.16,.707+h,-.178,.111,.386,.142,oak)
   }else{
    const len=k==='guard'||shieldBearer(k)?.481:k==='pike'?1.07:.907
    m.beam([-.204,h+.223,.106],[-.204,h+.45+len,.245+len*.267],k==='guard'?.04:.019,k==='guard'?white:bamboo,4,.015)
   }
  }
 })
 return m.build(true)
}

/** Wicker-covered family cart. The wheels track the distance of the
 * journey independently of the walk cycles of the accompanying villagers. */
export function coveredCart(){
 const m=new Sculpt()
 const wood=0x724429,mat=0xd8b471,border=0x9b4e29
 m.box(0,.315,0,.77,.094,1.33,wood)
 for(const side of [-1,1]){
  m.box(side*.32,.259,.19,.048,.055,1.86,oak)
  m.box(side*.37,.44,0,.042,.218,1.25,bamboo)
  m.box(side*.37,.554,0,.056,.033,1.32,wood)
  for(const z of [-.42,.42]){
   const x=side*.415
   m.joint(19,.235,z,1/(.235*4*.97),()=>{
    const spoke=(i:number):V=>[x,.235+.209*Math.cos(i*Math.PI/6),z+.209*Math.sin(i*Math.PI/6)]
    for(let j=0;j<12;j++){
     m.beam(spoke(j),spoke(j+1),.032,umber,5)
     if(j%2===0)m.beam([x,.235,z],spoke(j),.018,bamboo,4)
    }
    m.beam([x-.061,.235,z],[x+.061,.235,z],.057,oak,7)
    m.blob(x+side*.066,.235,z,.018,.041,.041,gold,.01)
   })
  }
  // Cloth bundles exposed beneath the high, open ends of the canopy.
  m.blob(.166*side,.52,-.469,.163,.18,.189,side<0?0x767b5d:cream,.031)
  m.drum(.14*side,.495,.477,.141,.268,side<0?0xab6339:bamboo,.117,8)
  m.drum(.14*side,.642,.477,.109,.044,umber,.118,8)
 }
 const r=(i:number,z:number,shift=0):V=>[Math.cos(i*Math.PI/10)*(.401+shift),.54+Math.sin(i*Math.PI/10)*(.427+shift),z]
 for(let i=0;i<10;i++){
  for(let j=0;j<8;j++){
   const a=j*.147-.588,b=a+.147
   const color=j===1||j===6?0xbf7f47:mat
   m.quad(r(i,a),r(i+1,a),r(i+1,b),r(i,b),color,.91,1)
   m.quad(r(i,b,-.008),r(i+1,b,-.008),r(i+1,a,-.008),r(i,a,-.008),wood,.72,.8)
  }
  for(const z of [-.586,-.33,.33,.586])m.beam(r(i,z,.004),r(i+1,z,.004),.019,border,4)
 }
 m.box(0,.286,1.101,.681,.051,.044,wood)
 for(const side of [-1,1]){
  m.beam([side*.391,.548,-.596],[side*.391,.548,.596],.027,oak,4)
  m.drum(.42*side,.593,-.208,.075,.159,0xb64424,.091,7)
  m.drum(.42*side,.679,-.208,.098,.03,gold,.082,7)
 }
 return m.build(true)
}
