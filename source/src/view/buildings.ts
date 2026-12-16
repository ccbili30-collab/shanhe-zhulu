import {type Building} from '../game/catalog'
import {Sculpt,type V,type Paint,ink,umber,oak,bamboo,dark,scarlet,red,jade,gold,cream,stone,tint,livery} from './sculpt'
import {mix} from '../game/land'
const slate=0x354a50,plaster=0xf4dfb3,brick=0x978f7e,rock=0x746c61
function terrace(m:Sculpt,w:number,d:number,y:number,h:number){
 m.box(0,y+h*.5-.14,0,w,h+.28,d,brick,.949)
 m.box(0,y+h-.07,0,w+.04,.14,d+.04,0xd2c4a6)
 for(const s of [-1,1]){
  m.box(0,y+h*.39,s*d*.49,w,.055,.045,rock)
  m.box(s*w*.49,y+h*.39,0,.045,.055,d,rock)
 }
}
function stair(m:Sculpt,y:number,z:number,w:number,n=5){
 for(let i=0;i<n;i++)m.box(0,y*.5*(1-i/n)-.035,z+.125*i,w,y*(1-i/n)+.07,.21,i%2?0xc1b294:0xb5a88f)
 for(const s of [-1,1])m.beam([s*w*.5,y+.06,z-.1],[s*w*.5,.08,z+.125*n],.096,stone,4)
}
/** Hip roof swept between a ridge and flared corners. Tile ribs follow its curve. */
function roof(m:Sculpt,w:number,d:number,y:number,h:number,tile:Paint=slate,edged=true,detail=true){
 const a=w*.5,b=d*.5,ridge=Math.max(w*.075,(w-d*.86)*.5)
 const trim=edged?0xceb076:0x827760
 const rise=Math.min(.245,h*.39)
 for(let side=0;side<4;side++){
  const horiz=side%2===0,s=side<2?1:-1
  function point(u:number,v:number,dy=0):V{
   const x=horiz?u*mix(a,ridge,v):mix(a,ridge,v)
   const z=horiz?b*(1-v):-u*b*(1-v)
   const yy=y+h*(.44*v+.56*v*v)+rise*Math.abs(u)**3.6*(1-v)**2+.065*Math.abs(u)**3*v+dy
   return [s*x,yy,s*z]
  }
  const n=detail?Math.max(8,Math.ceil((horiz?w:d)*8)):6
  for(let i=0;i<n;i++){
   const u=2*i/n-1,v=2*(i+1)/n-1,shade=tint(tile,.87+.22*m.rng())
   for(let j=0;j<4;j++){
    const l=j/4,r=(j+1)/4
    m.quad(point(u,l),point(v,l),point(v,r),point(u,r),shade,1.12,.93)
    if(detail){
     const q=(v-u)*.135
     m.quad(point(u,l),point(u+q,l,.022),point(u+q,r,.022),point(u,r),tint(shade,1.42))
     m.quad(point(u+q,l,.022),point(u+q*2,l),point(u+q*2,r),point(u+q,r,.022),tint(shade,.79))
    }
   }
   m.quad(point(u,0,-.085),point(v,0,-.085),point(v,0),point(u,0),trim,.65,1.2)
   m.quad(point(v,0,-.085),point(u,0,-.085),[0,y+.1,0],[0,y+.1,0],dark)
  }
  for(let j=0;j<5;j++)m.beam(point(1,j/5,.017),point(1,(j+1)/5,.017),edged?.042:.028,edged?gold:trim,5)
  if(edged){
   const p=point(1,0)
   m.beam(p,[p[0]*1.045,p[1]+.17,p[2]*1.045],.058,gold,6,.018)
  }
 }
 m.box(0,y+h+.045,0,ridge*2+.17,.117,.145,trim)
 if(edged)for(const s of [-1,1]){
  m.beam([s*ridge,y+h+.085,0],[s*(ridge+.13),y+h+.245,0],.071,gold,5,.043)
  m.blob(s*(ridge-.077),y+h+.165,0,.064,.105,.067,gold,.02,-1)
 }
}
export function lantern(m:Sculpt,x:number,y:number,z:number){
 m.drum(x,y+.1,z,.015,.31,umber,.015,4)
 m.joint(20,0,0,1,()=>{
  m.drum(x,y-.05,z,.12,.208,0xeb4223,.12,10)
  m.drum(x,y-.05,z,.127,.122,0xf55724,.127,10)
 })
 m.wick(x,y-.05,z)
 for(const j of [-1,1])m.drum(x,y-.05+j*.07,z,.124,.012,0xbd3717,.124,10)
 m.drum(x,y-.17,z,.085,.06,gold,.085,6)
 m.drum(x,y+.069,z,.085,.04,gold,.085,6)
 m.drum(x,y-.26,z,.025,.14,red,.013,4)
}
export function flag(m:Sculpt,x:number,y:number,z:number,h:number,c:Paint,size=1){
 m.drum(x,y+h*.5,z,.034*size,h,umber,.028*size,6)
 m.drum(x,y+h+.05,z,.07*size,.16*size,gold,0,6)
 const top=y+h-.09*size
 m.local(x,top,z,.21,()=>{
  const pt=(u:number,v:number):V=>[u*.66,-.68*v-.083*u+.052*Math.sin(7*u+v*.7),.09*Math.sin(7*u-.3*v)]
  m.joint(6,0,0,1,()=>{
   for(let i=0;i<8;i++){
    const a=i/8,b=(i+1)/8
    for(const [v,w,col] of [[0,.065,gold],[.065,.93,c],[.93,1,gold]] as [number,number,Paint][]){
     const p=pt(a,w),q=pt(b,w),r=pt(b,v),s=pt(a,v)
     m.quad(p,q,r,s,col);m.quad(s,r,q,p,col)
    }
   }
   for(let i=0;i<3;i++){const p=pt(1,.33*i),q=pt(1,.33*i+.26),r:V=[.9,q[1]-.03,-.15];m.face(p,q,r,c);m.face(r,q,p,c)}
   for(const s of [-1,1])m.local(.3,-.365,.085+s*.02,.28,()=>m.box(0,0,0,.186,.186,.025,gold),[1,1,1],0,Math.PI/4)
  })
 },[size,size,size])
}
function hall(m:Sculpt,w:number,d:number,y:number,h:number,c:Paint=scarlet,ornate=true,tile:Paint=slate){
 m.box(0,y+h*.48,0,w*.92,h*.96,d*.84,plaster)
 m.box(0,y+.066,0,w+.1,.14,d,umber)
 m.box(0,y+h-.075,0,w+.14,.18,d+.11,c)
 for(let i=0;i<2;i++){
  m.box(0,y+h+.016+i*.052,0,w+.22+.17*i,.041,d+.18+i*.17,i===0?jade:umber)
 }
 for(let i=0;i<4;i++){
  const length=i%2?d:w,depth=i%2?w:d
  m.local(0,0,0,i*Math.PI*.5,()=>{
   const n=length>2.4?5:3,z=depth/2
   m.box(0,y+h*.82,z,length,.072,.115,umber)
   m.box(0,y+.18,z-.038,length,.09,.08,oak)
   for(let j=0;j<=n;j++){
    const x=length*(j/n-.5)
    m.drum(x,y+h*.5,z,.062,h,c,.06,8)
    m.drum(x,y+.092,z,.098,.16,stone,.086,6)
    if(ornate){
     m.box(x,y+h*.92,z,.155,.1,.27,jade)
     m.box(x,y+h-.02,z,.27,.095,.35,c)
     m.drum(x,y+h*.78,z,.068,.052,gold,.068,6)
    }
    if(j<n){
     const door=j===(n-1)/2&&i%2===0
     const a=x+length/n*.5,b=length/n*.8,wh=(door?.79:.48)*h,wy=y+(door?.4:.51)*h
     m.box(a,wy,z-.066,b,wh,.055,door?dark:umber)
     for(let k=-1;k<=1;k++){
      m.joint(door?0:21,0,0,1,()=>m.box(a+k*b*.27,wy+wh*.075,z-.033,b*.19,wh*.63,.018,door?0x824023:0xc99956))
     }
     m.box(a,wy,z-.026,b,.044,.032,dark)
     if(door)m.box(a,wy,z-.018,.044,wh,.038,gold)
    }
   }
   if(ornate&&i%2===0){
    for(const s of [-1,1])lantern(m,s*length*.376,y+h*.71,z+.17)
    m.box(0,y+h*.89,z+.085,length*.22,.205,.06,gold)
    m.box(0,y+h*.89,z+.12,length*.21,.173,.02,jade)
    for(let q=-1;q<=1;q++)m.box(q*.126,y+h*.89,z+.139,.061,.083,.025,gold)
   }
  })
 }
 roof(m,w+.72,d+.72,y+h+.06,.25+d*.21,tile,ornate)
}
function rail(m:Sculpt,w:number,d:number,y:number,c:Paint){
 for(let side=0;side<4;side++)m.local(0,0,0,side*Math.PI/2,()=>{
  const len=side%2?d:w,z=(side%2?w:d)*.5
  const n=Math.ceil(len/.33)
  for(let j=0;j<=n;j++)m.box(len*(j/n-.5),y+.165,z,.055,.38,.055,c)
  m.box(0,y+.306,z,len+.12,.066,.07,c)
  m.box(0,y+.163,z,len,.047,.05,c)
 })
}
function walls(m:Sculpt,len:number,depth:number,h:number){
 m.box(0,h*.5-.13,0,len,h+.26,depth,brick,1,.84)
 m.box(0,h-.065,0,len+.013,.13,depth,stone)
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const z=side*(depth*.5-.009-i*.012)
  for(let j=0;j<2;j++)m.box((j-.5)*len*.5,(i+.59)*.185,z,len*.484,.171,.03,tint(brick,.74+m.rng()*.38))
 }
 for(const s of [-1,1]){
  const n=Math.round(len*2)
  for(let i=0;i<n;i++)m.box((i+.5)*len/n-len*.5,h+.105,s*(depth*.46-.056),.31,.25,.176,0xbdb294)
  for(let i=0;i<5;i++)m.box(0,(i+.63)*.17,s*(.498-i*.014)*depth,len,.014,.02,rock)
 }
}
function post(m:Sculpt,c:Paint,y=0){
 for(const a of [-1,1])for(const b of [-1,1]){
  m.beam([a*.69,y,b*.69],[a*.57,y+2.22,b*.57],.097,umber,6)
  m.beam([a*.6,y+.33,b*.63],[-a*.59,y+1.9,b*.62],.049,oak,4)
  m.beam([a*.63,y+.33,b*.6],[a*.62,y+1.9,-b*.59],.049,oak,4)
 }
 m.box(0,y+2,0,1.83,.21,1.83,scarlet)
 rail(m,1.75,1.75,y+2.09,red)
 for(const a of [-1,1])for(const b of [-1,1])m.box(a*.57,y+2.51,b*.57,.12,.93,.12,scarlet)
 roof(m,2.06,2.06,y+2.95,.68)
 for(const a of [-1,1])lantern(m,a*.743,y+2.766,a*.787)
 flag(m,0,y+3.61,0,1.19,c,.82)
}
function sack(m:Sculpt,x:number,y:number,z:number){
 m.blob(x,y+.17,z,.194,.24,.196,bamboo,.05)
 m.drum(x,y+.37,z,.05,.1,cream,.1,6)
}
function gateDoors(m:Sculpt){
 for(const a of [-1,1]){
  m.joint(13,.812*a,.18,a,()=>{
   const x=.403*a
   m.box(x,.749,.184,.801,1.54,.147,0x773427)
   for(const s of [-1,1]){
    for(const y of [.14,.734,1.353])m.box(x,y,.184+s*.079,.78,.084,.047,0x43281d)
    for(const q of [.081,.734])m.box(q*a,.767,.184+s*.087,.075,1.406,.065,dark)
    for(const y of [.27,.592,.918,1.22])for(const q of [.214,.405,.584])m.drum(q*a,y,.184+s*.088,.035,.049,0xba853c,.027,5)
    m.blob(.172*a,.74,.184+s*.119,.055,.059,.054,gold,.033)
   }
  })
 }
}
function honorGate(m:Sculpt,x:number,y:number,z:number,c:Paint,tall:number){
 m.local(x,y,z,0,()=>{
  m.box(0,.147,0,.41,.351,.38,stone,.83)
  m.drum(0,tall*.5+.11,0,.086,tall,scarlet,.08,8)
  m.drum(0,tall-.168,0,.133,.107,gold,.156,7)
  m.box(0,tall+.018,0,.56,.124,.435,c)
  roof(m,.75,.65,tall+.103,.25,c,true,false)
  lantern(m,0,tall-.32,.21)
 })
}
export function architecture(k:Building,side:number,variant=0,age=0){
 const m=new Sculpt(),c=livery(side)
 switch(k){
 case 'hall':
  terrace(m,4.96,4.55,0,.41);stair(m,.41,2.28,1.48)
  hall(m,3.97,3.03,.41,1.39,scarlet,true,age===3?0x13746b:0x2a5259)
  terrace(m,3.03,2.22,2.42,.17)
  rail(m,2.98,2.16,2.59,red)
  hall(m,2.54,1.69,2.6,.96,scarlet,true,age===3?0xbc702a:0x264951)
  if(age>=1){
   for(const a of [-1,1]){
    flag(m,a*1.42,2.59,1,1.64,c,.84)
    honorGate(m,a*1.613,.41,2.139,age===3?0xb67327:0x25646a,1.32)
   }
  }
  if(age>=2){
   terrace(m,2.23,1.71,3.962,.18)
   rail(m,2.17,1.67,4.142,scarlet)
   hall(m,1.63,1.079,4.162,.716,scarlet,true,age===3?0xd48e38:0x175758)
  }
  if(age===3){
   m.drum(0,5.537,0,.108,.28,gold,.085,8)
   m.blob(0,5.77,0,.151,.188,.142,0xffc761,.021)
   for(const a of [-1,1]){
    m.local(a*1.931,.411,-1.87,Math.PI*.5,()=>{
     m.drum(0,.791,0,.209,1.622,scarlet,.131,7)
     roof(m,1.152,.973,1.61,.369,0xd79640,true,false)
     m.drum(0,2.54,0,.104,1.119,scarlet,.078,7)
     roof(m,1.017,.854,2.788,.354,0xd79640,true,false)
    })
   }
  }
  for(const s of [-1,1]){
   flag(m,s*2.04,.4,2.03,2.68,c,1.14)
   m.box(s*1.19,.57,2.16,.39,.35,.41,0xb5ad97)
   m.blob(s*1.19,.91,2.18,.21,.34,.23,stone)
   m.blob(s*1.19,1.15,2.26,.184,.178,.18,0xc7b995)
  }
  break
 case 'house':
  terrace(m,1.76,1.55,0,.14)
  hall(m,1.35,1.06,.14,.83,age>=2?0x8f3b23:umber,age===3,age>=2?(variant===2?0x655759:0x345652):variant===1?0x516762:variant===2?0x874e34:0x89643a)
  m.box(-.52,1.34,-.25,.176,.69,.18,rock)
  m.box(-.52,1.68,-.25,.211,.071,.226,umber)
  for(const x of [-.74,-.47,-.2])m.box(x,.276,.75,.08,.4,.08,oak)
  m.box(-.46,.322,.75,.69,.055,.065,bamboo)
  sack(m,.68,.15,.68)
  if(variant!==2||age>=1)lantern(m,-.606,.912,.718)
  else m.wick(.32,.57,.559,.89,1.5,.45)
  if(age===3)lantern(m,.606,.912,.718)
  break
 case 'school':
  terrace(m,2.9,2.62,0,.3);stair(m,.3,1.3,1,3)
  hall(m,2.21,1.73,.3,1.38,scarlet,true,jade)
  break
 case 'field':{
  const stage=variant
  m.box(0,.016,0,2.96,.101,2.96,0x725630)
  for(const s of [-1,1]){
   m.box(1.46*s,.059,0,.095,.13,2.97,0x836339);m.box(0,.059,1.46*s,2.97,.13,.095,0xa18048)
   for(let j=0;j<5;j++)m.box(1.442*s,.077,j*.68-1.36,.078,.201,.076,oak)
  }
  for(let i=0;i<12;i++){
   const x=i*.232-1.277
   const cut=stage===4||i<stage*3
   m.box(x,.087,0,.173,.12,2.76,cut?0x857038:0x988328,.64,1)
   for(let j=0;j<23;j++){
    const z=-1.349+j*.121,h=cut?.134:.307+m.rng()*.078+.034*Math.sin(z*4.9+x)
    for(let a=0;a<3;a++){
     const root=x+(a-1)*.057,baseZ=z+.087*m.rng(),high=h+m.rng()*(cut?.053:.098)
     const theta=(m.rng()-.5)*2.61+.54*Math.cos(3.37*x+z*2.28),dx=Math.sin(theta),dz=Math.cos(theta)
     const leaf=cut?0x9b7a36:a%2?0xaaa126:0xc9ac3f
     const length=.065+.034*m.rng()
     const shoot:V=[root+length*dx,high,baseZ+length*dz]
     const ear:V=[shoot[0]+.061*dx,high+.023,shoot[2]+.061*dz]
     const fall:V=[ear[0]+.055*dx,high-.065,ear[2]+.055*dz]
     const grain=[0xf4b42d,0xffda63,0xffc048,0xf1a82e][Math.floor(m.rng()*4)]
     const two=(a:V,b:V,c:V,tint:Paint)=>{
      m.face(a,b,c,tint);m.face(b,a,c,tint)
     }
     // Taper the two sides of each ear in different planes so that the
     // seed head is readable both from above and across a low field.
     m.joint(7,0,0,.162,()=>{
      two([root-.024*dz,.117,baseZ+.024*dx],[root+.024*dz,.117,baseZ-.024*dx],shoot,leaf)
      if(cut)return
      const a:V=[ear[0]-.022*dz,ear[1]+.012,ear[2]+.022*dx]
      const b:V=[ear[0]+.02*dz,ear[1]-.017,ear[2]-.02*dx]
      two(shoot,a,b,grain)
      two(b,a,fall,grain)
      const fork:V=[root+.051*dx,high*.62+.051,baseZ+.051*dz]
      two([fork[0]-.019,fork[1],fork[2]],[fork[0]+.019,fork[1],fork[2]+.026],
       [root-.075*dx+.042*dz,high+.015,baseZ-.064*dz],leaf)
     })
    }
   }
  }
  break
 }
 case 'depot':
  terrace(m,1.92,1.8,0,.14)
  for(const a of [-1,1])for(const b of [-1,1])m.box(a*.72,.74,b*.55,.106,1.23,.105,umber)
  roof(m,2.08,1.63,1.34,.56,0x88633b,false)
  for(let j=0;j<3;j++)for(let i=0;i<4-j;i++)m.beam([-.71+i*.19+j*.095,.255+j*.164,-.57],[-.71+i*.19+j*.095,.255+j*.164,.73],.095,i%2?bamboo:oak,7)
  for(let j=0;j<3;j++)for(let i=0;i<2;i++)sack(m,.21+i*.4,.14,j*.42-.34)
  lantern(m,.863,1.134,.695)
  sack(m,.4,.5,.26);break
 case 'camp':
  terrace(m,2.9,2.81,0,.11)
  for(let i=-1;i<=1;i++)m.local(i*.857,.12,i===0?-.61:.31,0,()=>{
   m.box(0,.39,0,.8,.77,1.36,0xc4a270)
   m.box(0,.35,.688,.47,.69,.044,dark)
   for(const a of [-1,1]){
    m.beam([0,.75,.74],[.255*a,.08,.75],.071,bamboo,6,.105)
    m.box(.35*a,.408,.704,.088,.79,.081,oak)
   }
   m.box(0,1.02,0,1.02,.62,1.57,i?0xb54b30:c,.03,1)
   m.box(0,1.35,0,.058,.088,1.66,gold)
   for(const z of [-.44,.46])for(const a of [-1,1])m.beam([0,1.36,z],[.5*a,.73,z],.024,cream,4)
  })
  if(age>=2){
   m.local(0,0,-.89,0,()=>{
    for(const x of [-1.221,-.514,.514,1.221])for(const z of [-.358,.358])m.drum(x,.81,z,.063,1.48,scarlet,.059,7)
    m.box(0,1.488,0,2.68,.169,.893,umber)
    roof(m,2.887,1.128,1.544,.451,age===3?0x27605b:slate,true)
   })
   for(const j of [-1,1]){
    m.box(j*1.366,.315,-.145,.082,.32,2.42,red)
    m.box(j*.961,.308,1.308,.855,.32,.082,red)
   }
  }
  for(const a of [-1,1]){
   m.box(a*1.17,1.557,1.163,.085,.077,.47,oak)
   lantern(m,a*1.17,1.39,1.36)
  }
  flag(m,-1.18,.15,1.15,2.68,c,1);flag(m,1.14,.15,1.15,2.68,c,1)
  break
 case 'range':case 'stable':case 'market':case 'smith':
  terrace(m,2.91,2.85,0,.1)
  m.local(0,0,-.68,0,()=>hall(m,2.3,.84,.1,1.08,umber,false,k==='market'?0xb94a33:slate))
  if(k!=='market')lantern(m,.98,1.01,-.061)
  if(k==='range')for(let i=-1;i<=1;i++)m.local(i*.81,0,.74,0,()=>{
   m.box(0,.55,0,.08,1,.08,umber)
   m.local(0,.83,.06,0,()=>{m.drum(0,0,0,.34,.135,cream,.34,12);m.drum(0,.075,0,.21,.03,scarlet,.21,12);m.drum(0,.1,0,.086,.038,gold)},[1,1,1],1.57)
  })
  if(k==='stable'){
   rail(m,2.76,2.68,.1,oak)
   for(const s of [-1,1])m.local(s*.7,0,.59,s*.2,()=>pony(m,s===1?umber:bamboo))
  }
  if(k==='market')for(const a of [-1,1]){
   lantern(m,a*1.277,1.152,1.25)
   m.box(a*.76,.44,.86,1.28,.59,.64,oak)
   m.box(a*.76,1.36,.86,1.32,.1,.92,a===1?red:0xeeb04a)
   for(const s of [-1,1])m.box(a*.76+.54*s,.78,.95,.05,1.23,.05,dark)
   for(let i=0;i<12;i++)m.blob(a*.76-.51+i%6*.19,.77,.71+Math.floor(i/6)*.24,.108,.11,.122,i%3?0xf5a633:0x9bb73d,.06,-1)
  }
  if(k==='smith'){
   m.drum(-.6,.64,.62,.69,1.09,rock,.44,10)
   m.joint(20,0,0,1,()=>m.drum(-.6,1.2,.62,.392,.09,0xff7525,.392))
   m.wick(-.6,1.29,.62,2,1.9,.84)
   m.drum(-1.05,1.72,.24,.272,1.84,brick,.18)
   m.box(.69,.38,.83,.91,.5,.6,umber);m.box(.69,.75,.83,.74,.25,.4,ink)
  }
  break
 case 'tower':terrace(m,1.84,1.84,0,.28);post(m,c,.22);break
 case 'wall':walls(m,1.016,.92,age>=2?1.36:1.12);break
 case 'gate':
  for(const a of [-1,1])m.local(1.16*a,0,0,0,()=>walls(m,.72,1.65,1.69))
  m.box(0,1.64,0,3.09,.25,1.75,scarlet)
  gateDoors(m)
  hall(m,2.58,1.15,1.73,.85);flag(m,-1.15,1.8,.75,1.92,c,.84)
  for(const s of [-1,1])for(const j of [-1,1])lantern(m,s*.91,1.411,j*.948)
  if(age>=2){
   m.box(0,3.075,0,2.156,.17,1.14,scarlet)
   hall(m,1.67,.86,3.124,.681,scarlet,true,age>=3?0xcd8536:0x28555b)
  }
  break
 case 'keep':
  terrace(m,3.95,3.86,0,1.53)
  m.box(0,.69,1.92,1.28,1.4,.15,umber)
  rail(m,3.78,3.68,1.53,scarlet)
  hall(m,2.95,2.31,1.53,1.16,scarlet,true,slate)
  hall(m,1.65,1.05,3.23,.81)
  for(const a of [-1,1])flag(m,a*1.6,1.55,1.64,2.08,c)
  break
 case 'wonder':
  terrace(m,4.82,4.82,0,.58);stair(m,.58,2.36,1.8)
  for(let j=0;j<7;j++){
   const r=3.68-.34*j
   m.box(0,1+j,0,r,.96,r,scarlet)
   for(const a of [-1,1])for(const b of [-1,1])m.drum(a*r*.47,1+j,b*r*.47,.12,1,gold,.12)
   roof(m,r+.74,r+.74,1.32+j,.57,0x27635c)
   if(j%2===0)for(const a of [-1,1])for(const b of [-1,1])lantern(m,a*(r*.5+.13),1.18+j,b*(r*.5+.13))
  }
  m.drum(0,8.27,0,.158,1.19,gold,.012);break
 case 'dock':
  for(let i=0;i<10;i++)m.box(0,.21,i*.21-1,2,.155,.195,i%2?oak:bamboo)
  for(const a of [-1,1])for(const b of [-1,1])m.drum(a*.86,.24,b*.91,.084,1.2,umber,.084)
  for(const a of [-1,1]){
   for(const b of [-1,1])m.drum(a*.66,.671,b*.354-.446,.051,.82,scarlet,.045,7)
   m.box(0,.85,a*.335-.446,1.522,.051,.093,umber)
   m.box(a*.664,.769,-.446,.08,.059,.945,c)
   m.beam([a*.66,.811,-.207],[a*.66,1.026,.133],.039,bamboo)
   m.drum(a*.885,.789,.89,.099,.061,bamboo,.099,7)
  }
  m.box(0,1.062,-.43,1.519,.102,.816,scarlet)
  m.local(0,1.078,-.426,0,()=>roof(m,1.89,1.194,0,.512,slate))
  for(const a of [-1,1])lantern(m,a*.68,.936,.062)
  m.box(0,.902,-.04,.578,.184,.04,c)
  for(const i of [-1,0,1])m.box(i*.145,.91,-.013,.055,.093,.019,gold)
  flag(m,.818,.214,.786,1.83,c,.691)
  for(let j=0;j<3;j++)m.drum(-.698,.451,.36-.239*j,.144,.365,oak,.144,8)
  sack(m,-.374,.292,.384);sack(m,.459,.28,-.081)
  m.local(.01,.34,.044,0,()=>{
   for(const j of [-1,1])m.drum(j*.237,.23,.132,.112,.26,bamboo,.132,9)
  })
  break
 }
 return m.build(true)
}
function pony(m:Sculpt,c:Paint){
 m.blob(0,.72,0,.28,.307,.62,c)
 m.beam([0,.69,.32],[0,1.18,.56],.216,c,7,.14)
 m.blob(0,1.15,.66,.136,.14,.257,c)
 for(const a of [-1,1])for(const b of [-1,1])m.beam([a*.129,.1,b*.34],[a*.16,.7,b*.36],.055,c,5,.081)
}
export function scaffold(size:number){
 const m=new Sculpt()
 m.box(0,.1,0,size,.23,size,stone)
 const r=(size-.14)*.5
 for(let i=0;i<4;i++)m.local(0,0,0,i*1.571,()=>{
  m.box(r,1,r,.105,2,.105,oak)
  for(let j=0;j<3;j++)m.box(0,.4+j*.69,r,size,.07,.07,bamboo)
  m.beam([-r,.2,r],[r,1.82,r],.048,umber)
 })
 return m.build(true)
}
