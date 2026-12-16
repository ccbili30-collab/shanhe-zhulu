import {ridges} from './ridge'
import * as T from 'three'
import {chengdu,cityTurn,type Board} from '../game/geography'
import {N,clamp,mix,noise,random} from '../game/land'
import type {World} from '../game/world'
import {spec} from '../game/catalog'

const cache=new Map<string,HTMLCanvasElement>()
export function earthCanvas(board:Board=chengdu){
 const last=cache.get(board.id)
 if(last){cache.delete(board.id);cache.set(board.id,last);return last}
 const {ground,bank,HOME,RIVAL}=board
 const tone={chengdu:[0,0,0],fu:[4,7,1],jian:[-9,-3,5],han:[-17,-7,10],wei:[22,3,-1],xia:[-12,3,14]}[board.id]
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{alpha:false})!,s=10,n=s*N
 canvas.width=canvas.height=n
 const pixels=g.createImageData(n,n)
 const randomize=random(281)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i+.5)/s-.5,z=(j+.5)/s-.5,d=bank(x,z),y=ground(x,z)
  const big=noise(.12*x,.12*z),small=noise(.54*x,.54*z),grain=noise(1.55*x,1.55*z)*.55+randomize()*.45
  const v=big*.5+small*.34+grain*.16
  const grass=clamp((v-.28)*1.78,0,1)
  let r=mix(95,184,grass),b=mix(56,85,grass),a=mix(137,186,grass)
  r+=tone[0];a+=tone[1];b+=tone[2]
  const brown=clamp((noise(x*.225+200,z*.225)*.6+small*.29+grain*.11-.55)*3,0,1)
  r=mix(r,191,brown*.71);a=mix(a,167,brown*.71);b=mix(b,92,brown*.71)
  const mountain=clamp((y-1.18+v*.71)*.58,0,1)
  r=mix(r,108+(v-.5)*78,mountain);a=mix(a,123+(v-.5)*72,mountain);b=mix(b,90+(v-.5)*60,mountain)
  const sand=clamp((.78+grain*.55-d)*1.74,0,1)
  r=mix(r,205+26*(v-.5),sand);a=mix(a,178+38*(v-.5),sand);b=mix(b,123+26*(v-.5),sand)
  const f=1+(grain-.5)*.192
  const k=(i+j*n)*4
  pixels.data[k]=r*f;pixels.data[k+1]=a*f;pixels.data[k+2]=b*f;pixels.data[k+3]=255
 }
 g.putImageData(pixels,0,0);g.setTransform(s,0,0,s,s*.5,s*.5)
 g.lineCap=g.lineJoin='round'
 function road(points:number[][],width=1.2){
  g.beginPath();g.moveTo(points[0][0],points[0][1])
  for(let j=1;j<points.length;j++){
   const [x,y]=points[j]
   if(j===points.length-1)g.lineTo(x,y)
   else g.quadraticCurveTo(x,y,(x+points[j+1][0])*.5,(y+points[j+1][1])*.5)
  }
  for(let i=0;i<9;i++){
   g.strokeStyle=i<4?'rgba(181,143,84,.15)':'rgba(215,181,122,.27)';g.lineWidth=width*(2.12-.17*i);g.stroke()
  }
 }
 if(board.id==='chengdu'){
 road([[8,129],[17,129],[37,115],[48,109],[68,109],[88,109],[108,94],[121,88]],1.51)
 road([[70,135],[70,109],[70,95],[66,82],[60,72],[40,73],[27,71]],1.4)
 road([[86,109],[93,96],[92,65],[90,55],[90,40],[86,34],[79,31]],1.24)
 road([[92,65],[116,54],[118,41],[118,22],[118,10]],1.55)
 road([[79,31],[106,21],[138,22]],1.24)
 road([[27,71],[22,58],[20,41],[20,28]],.88)
 }else for(const path of board.roads)if(path.length>1)road(path,1.3)
 for(const p of [HOME,RIVAL]){
  g.save();g.translate(p.x,p.z);g.rotate(-cityTurn(board,p===HOME?0:1)*Math.PI/2)
  const pat=g.createRadialGradient(0,0,1,0,0,10.1)
  pat.addColorStop(0,'#c9a473df');pat.addColorStop(.59,'#ccaa78b0');pat.addColorStop(1,'#be9e6b00')
  g.fillStyle=pat;g.fillRect(-11,-11,22,22)
  road([[-10,-2],[-7,.4],[-7,5],[-4,6],[1,6],[3,5],[3,0],[3,-6]],.8)
  road([[-9,3],[-2,3],[2,3.4],[6,1.5]],1.04)
  road([[-11,-6],[-2,-6],[-1,-4],[5,-3]],.82)
  road([[0,2],[0,5],[0,12]],1.24)
  for(let i=0;i<1450;i++){
   const x=(randomize()-.5)*21,z=(randomize()-.5)*19
   g.fillStyle=randomize()>.5?'#8b643937':'#ffdfa646'
   g.fillRect(x,z,.04+.22*randomize(),.04+.13*randomize())
  }
  g.restore()
 }
 // Penumbras baked beneath immutable cliffs stay visible in the far zoom.
 for(const p of ridges(board)){
  const r=p.r*1.63
  const shade=g.createRadialGradient(p.x,p.z,r*.016,p.x,p.z,r)
  shade.addColorStop(0,'#171c10cc');shade.addColorStop(.48,'#24241965');shade.addColorStop(1,'#1b1d1900')
  g.fillStyle=shade;g.fillRect(p.x-r,p.z-r,2*r,2*r)
 }
 if(cache.size>=2)cache.delete(cache.keys().next().value!)
 cache.set(board.id,canvas)
 return canvas
}
export function soilTexture(base:HTMLCanvasElement,w:World){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=base.width
 const g=canvas.getContext('2d')!,s=canvas.width/N
 g.drawImage(base,0,0);g.setTransform(s,0,0,s,s*.5,s*.5)
 function spot(x:number,z:number,r:number,str:string){
  const p=g.createRadialGradient(x,z,r*.12,x,z,r)
  p.addColorStop(0,str);p.addColorStop(1,'rgba(64,48,23,0)')
  g.fillStyle=p;g.fillRect(x-r,z-r,2*r,2*r)
 }
 for(const n of w.landscape())if(n.kind!=='fish')spot(n.x,n.z,n.kind==='tree'?1.47:.894,n.kind==='tree'?'#24331db9':'#44342298')
 for(const t of w.towns){
  spot(t.x,t.z,4.1,'#a47b44e3')
  for(const k of t.civic.lots)spot(k%N,Math.floor(k/N),1.37,'#493217a4')
 }
 for(const e of w.landmarks()){
  const size=spec[e.kind].size
  g.save();g.translate(e.x,e.z)
  for(let i=0;i<7;i++){
   const r=size*.5+.73-i*.12
   g.fillStyle=i<4?'rgba(176,133,85,.16)':'rgba(70,50,26,.27)'
   g.beginPath();g.roundRect(-r,-r,r*2,r*2,.41);g.fill()
  }
  g.restore()
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=8
 return tex
}
export function plane(water=false,board:Board=chengdu){
 const {bank,ground}=board
 const cuts=N*3
 const geo=new T.PlaneGeometry(N,N,cuts,cuts)
 geo.rotateX(-Math.PI*.5);geo.translate((N-1)*.5,0,(N-1)*.5)
 const p=geo.attributes.position,uv=geo.attributes.uv
 const channel=water?new Float32Array(p.count*3):undefined
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),d=bank(x,z)
  const h=ground(x,z)
  p.setY(i,water?h-.157:h+Math.min(0,(d-.66)*.32))
  if(channel&&d<3){
   const alongX=board.north(x+.6)-board.north(x-.6)
   const alongZ=board.brook(z+.6)-board.brook(z-.6)
   const north=Math.abs(z-board.north(x))-board.nw(x),creek=Math.abs(x-board.brook(z))-board.bw(z)
   const q=clamp(.5+(creek-north)*.19,0,1)
   channel[i*3]=-d
   channel[i*3+1]=mix(alongZ,1.2,q)
   channel[i*3+2]=mix(1.2,alongX,q)
  }
  uv.setXY(i,(x+.5)/N,(z+.5)/N)
 }
 if(water){
  // Keep the water sheet inside its banks. A coarser sheet over the whole board
  // can cut through steep mountain triangles and look like floating pools.
  const indices=geo.getIndex()!.array,next:number[]=[]
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i]
   if(bank(p.getX(a),p.getZ(a))<1.18)next.push(a,indices[i+1],indices[i+2])
  }
  geo.setIndex(next);geo.setAttribute('channel',new T.BufferAttribute(channel!,3))
 }
 geo.computeVertexNormals();return geo
}
export function detailTexture(){
 const n=256,arr=new Uint8Array(n*n*4),rng=random(555)
 for(let i=0;i<n*n;i++){
  const v=147+rng()*76+noise(i%n*.08,Math.floor(i/n)*.08)*29
  const x=i%n/n,y=Math.floor(i/n)/n
  const tile=(s:number)=>mix(
   mix(noise(x*s,y*s),noise((x-1)*s,y*s),x),
   mix(noise(x*s,(y-1)*s),noise((x-1)*s,(y-1)*s),x),y)
  arr[4*i]=v;arr[4*i+1]=255*tile(9);arr[4*i+2]=255*tile(26);arr[4*i+3]=255
 }
 const t=new T.DataTexture(arr,n,n)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
