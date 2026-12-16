/** Stylised ridges grow only from the impassable cells of the relief sample.
 * The distance to a playable edge controls both their footprint and prominence.
 * No resource sites, navigation state or game random stream are involved. */
import {N,cells,clamp,hash,noise,random} from '../game/land'
import type {Board} from '../game/geography'
import {Sculpt,tint,type V} from './sculpt'

export type Peak={x:number,z:number,y:number,yaw:number,h:number,r:number,w:number,v:number,pine:number}
const cache=new WeakMap<Board,Peak[]>()
export function ridges(b:Board){
 const known=cache.get(b)
 if(known)return known
 const range=new Float32Array(cells)
 for(let i=0;i<cells;i++)if(b.cliff[i]){
  const x=i%N,z=Math.floor(i/N)
  range[i]=Math.min(x+1,N-x,z+1,N-z,12)
 }
 for(const side of [1,-1]){
  for(let k=0;k<cells;k++){
   const i=side>0?k:cells-k-1
   if(!range[i])continue
   const x=i%N
   if(x!==(side>0?0:N-1))range[i]=Math.min(range[i],range[i-side]+1)
   if(k>=N){
    const row=i-N*side
    range[i]=Math.min(range[i],range[row]+1)
    if(x>0)range[i]=Math.min(range[i],range[row-1]+1.414)
    if(x<N-1)range[i]=Math.min(range[i],range[row+1]+1.414)
   }
  }
 }
 const out:Peak[]=[],rng=random(711)
 for(let k=0;k<cells;k++){
  const d=range[k]
  if(d===0)continue
  const i=k%N,j=Math.floor(k/N)
  const large=d>2
  if(large&&rng()>(d>4?.194:.34))continue
  const x=i+(rng()-.5)*(large?.89:.21),z=j+(rng()-.5)*(large?.89:.21)
  const spine=noise(x*.156,z*.091)
  const grit=noise(.39*x,.29*z)
  if(!large&&rng()<.06+.19*(1-grit))continue
  const slope=clamp((d-.5)*.32,0,1)
  const r=Math.min(Math.max(.38,(d-.44)*.76),.71+1.25*slope+1.34*rng())
  const size=clamp((d-.8)*.061,0,1)
  const h=.24+(.15+slope+4.23*size)*(.23+1.15*spine+.36*grit)*(.61+.77*rng())+.25*rng()
  const a=(noise(x*.075+128,z*.072)-.51)*1.42+.55
  const v=Math.floor(rng()*9)
  const pine=hash(i+75,j)>(large?.73:.885)&&h>.48?(large?.79:.49)*(.77+hash(i,j)*.62):0
  out.push({x,z,y:b.ground(x,z)-.09,yaw:a+rng()*.37,h,r,w:r*(.6+.33*rng()),v,pine})
 }
 cache.set(b,out)
 return out
}

export function crag(v:number,low:boolean){
 const m=new Sculpt(478+v*19),r=m.rng
 const n=low?6:9
 const col=[0x797569,0x74756e,0x797d78,0x898171,0x737976,0x737875,0x61675c,0x626358,0x797469][v]
 const moss=[0x677339,0x505f39,0x65734b,0x767754,0x546b46,0x65664e,0x475235,0x564e3b,0x7c794c][v]
 const dx=(r()-.5)*.66,dz=(r()-.5)*.41,crest=v%3===0?.16+r()*.17:v%3===1?.56+r()*.14:.37
 const rock=Array.from({length:n},(_,i)=>{
  const a=(i+r()*.42)*Math.PI*2/n
  return {x:Math.sin(a)*(.87+r()*.28),z:Math.cos(a)*(.83+r()*.34),y:r()*.28,light:.79+r()*.29}
 })
 function ring(y:number,scale:number,x:number,z:number):V[]{
  return rock.map(p=>[x+scale*p.x,y+p.y-.106,z+scale*p.z])
 }
 const layers=low?[ring(-.61,1.43,0,0),ring(.39,.81,dx*.39,dz*.39),ring(.88,crest,dx,dz)]:
 [ring(-1,1.41,0,0),ring(.11,1.03,0,0),ring(.47-r()*.11,.79,dx*.57,dz*.57),ring(.61,crest*.46+.5,dx*.68,dz*.68),
  ring(.73,crest+.121,dx*.71,dz*.71),ring(.824,crest+.087,dx,dz),ring(.923,crest,dx,dz)]
 const brow=layers.at(-1)!
 for(let i=0;i<n;i++){
  const j=(i+1)%n
  for(let l=1;l<layers.length;l++){
   const a=layers[l-1],b=layers[l]
   const tone=l===layers.length-1&&!low&&v%2===0?moss:col
   const c=tint(tone,rock[i].light)
   const amt=low?1:.71+l*.083
   m.quad(a[i],a[j],b[j],b[i],c,amt*(low?.54:l===4?.63:.87),amt)
  }
  m.face([dx,1,dz],brow[i],brow[j],tint((v%2===1)?col:moss,rock[i].light*1.32))
 }
 if(!low)for(let k=0;k<5;k++){
  const a=r()*6.28,s=.16+r()*.24,x=Math.cos(a)*(.8+r()*.24),z=Math.sin(a)*.77
  m.blob(x,.09,z,s,.16+r()*.22,s*1.06,tint(col,.69+r()*.46),.13,-1)
  if(k<2&&v!==4)m.blob(x*.81,.26,z*.74,.31,.17,.22,tint(moss,.62+r()*.53),.19,-1)
 }
 return m.build()
}

// Wind-bent pines distinguish the cliff crests from the gatherable forest.
export function pine(v:number,low:boolean){
 const m=new Sculpt(772+v*32)
 const bark=0x493727,c=[0x245138,0x1e4c3c,0x345734][v%3]
 const stem:V[]=[[0,-.85,0],[.082,.37,0],[.34,.77,.06],[.286,1.36,0],[.52,1.71,0]]
 for(let i=1;i<stem.length;i++)m.beam(stem[i-1],stem[i],.105-i*.016,bark,low?3:5,.092-i*.015)
 for(let i=0;i<5;i++){
  const p=stem[Math.min(4,i+1)],a=i*2.261+v*1.55
  const end:V=[p[0]+Math.cos(a)*(.61-i*.062),.83+i*.275,p[2]+Math.sin(a)*.461]
  const r=.66-i*.05
  m.beam(p,end,.047,bark,low?3:5,.018)
  m.blob(...end,r,.238,r*.76,tint(c,.68+i*.13),.16,-1)
  if(!low){
   m.blob(end[0]-.125,end[1]+.126,end[2]+.039,r*.8,.196,r*.71,tint(c,1.19+i*.135),.24,-1)
   m.blob(end[0]+.198,end[1]+.114,end[2]-.18,r*.53,.17,r*.52,tint(c,1.04+i*.085),.22,-1)
  }
 }
 return m.build(true)
}
