import {N,clamp,noise,hash} from '../game/land'
import type {Board} from '../game/geography'
const plates=new WeakMap<Board,ImageData>()
/** One shaded relief plate for scouting and match setup. Resources are added
 * separately so a cached preview cannot reveal another game's discoveries. */
export function terrainPlate(b:Board){
 const last=plates.get(b)
 if(last)return last
 const img=new ImageData(N,N),raw=img.data
 const m=(x:number,z:number)=>b.dem[clamp(x,0,N-1)+clamp(z,0,N-1)*N]
 for(let i=0;i<N*N;i++){
  const x=i%N,z=Math.floor(i/N),h=clamp(b.ground(x,z)*.09,-.25,.68)
  const hill=Math.tanh((m(x-1,z-1)-m(x+1,z+1))*.008)
  const shade=(noise(x*.17,z*.17)-.49)*31+(hash(x,z)-.5)*11+hill*(b.cliff[i]?45:27)
  const edge=b.cliff[i]&&(!b.cliff[i-1]||!b.cliff[i-N]||!b.cliff[i+1]||!b.cliff[i+N])
  const stone=shade-(edge?22:0)+(m(x,z)%175<23?-12:0)
  const rgb=b.bridge[i]?[249,216,142]:b.water[i]?[51+shade*.4,135+shade,151+shade]:
   b.cliff[i]?[109+stone,104+stone,85+stone]:b.pathway[i]?[204+shade,176+shade,113+shade]:
    [163+shade+h*47,174+shade-h*17,96+shade+h*42]
  raw[4*i]=rgb[0];raw[4*i+1]=rgb[1];raw[4*i+2]=rgb[2];raw[4*i+3]=255
 }
 plates.set(b,img)
 return img
}
export function drawTerrain(c:CanvasRenderingContext2D,b:Board){
 const buf=document.createElement('canvas')
 buf.width=buf.height=N
 buf.getContext('2d')!.putImageData(terrainPlate(b),0,0)
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
 c.drawImage(buf,0,0,N,N)
 c.save()
 c.lineCap=c.lineJoin='round'
 for(const path of b.roads){
  if(path.length<2)continue
  c.beginPath()
  for(const [x,z] of path)c.lineTo(x+.5,z+.5)
  c.lineWidth=1.16;c.strokeStyle='#4838229e';c.stroke()
  c.lineWidth=.72;c.strokeStyle='#efdb9e';c.stroke()
 }
 for(const t of b.bridges){
  c.save();c.translate(t.x+.5,t.z+.5);c.rotate(t.alongZ?Math.PI/2:0)
  c.fillStyle='#554530';c.fillRect(-t.r,-.92,t.r*2,1.83)
  c.fillStyle='#ffe3a1';c.fillRect(-t.r,-.59,t.r*2,1.18)
  c.restore()
 }
 c.restore()
}
