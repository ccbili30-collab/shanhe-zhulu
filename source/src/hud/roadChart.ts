import {asset} from '../assets'
import {boardFor,northlands as regions,type NorthRegion as Region} from '../game/geography'
import {access,held,trials,type Route} from '../game/north'
import {clamp,mix,noise,random} from '../game/land'
import {icon} from './icons'
import terrain from './mapSource.json'

const {width:W,height:H,sx,sy,center}=terrain
const loc=(region:Region)=>boardFor(region).places[trials[region].site]
const xy=(lon:number,lat:number)=>[W*.5+(lon-center[0])*sx,H*.5+(center[1]-lat)*sy]
const at=(f:Region)=>xy(loc(f).lon,loc(f).lat)
let base:Promise<HTMLCanvasElement>|undefined
async function paintRelief(){
 const res=await fetch(asset('/'+terrain.file))
 if(!res.ok)throw Error('terrain unavailable')
 const source=await res.arrayBuffer()
 if(source.byteLength!==W*H*2)throw Error('incomplete terrain')
 const heights=new Int16Array(source)
 const canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const c=canvas.getContext('2d',{alpha:false})!
 const raster=c.createImageData(W,H),g=raster.data,seed=random(42)
 const h=(x:number,z:number)=>heights[clamp(x,0,W-1)+clamp(z,0,H-1)*W]
 for(let z=0;z<H;z++)for(let x=0;x<W;x++){
  const p=z*W+x,v=heights[p]
  const close=(h(x+1,z)-h(x-1,z))*.59+(h(x,z+1)-h(x,z-1))*.41
  const broad=(h(x+4,z+2)-h(x-4,z-2))*.7+(h(x+2,z+5)-h(x-2,z-5))*.3
  const ink=clamp((v-350)/1500,0,1)
  const shade=46*Math.tanh(close*.006)+26*Math.tanh(broad*.0022)
  const paper=20*(seed()-.52)+13*(noise(x*.084,z*.08)-.5)
  const upland=.48+.52*Math.min(1,v/1900)
  const contour=+(Math.abs(v%350-175)<15)*11
  const light=(shade-contour)*upland+paper
  const brown=clamp((v-2100)/1750,0,1)
  g[p*4]=mix(mix(211,73,ink),119,brown)+light
  g[p*4+1]=mix(mix(189,102,ink),121,brown)+light
  g[p*4+2]=mix(mix(130,91,ink),106,brown)+light*.83
  g[p*4+3]=255
 }
 c.putImageData(raster,0,0)
 const vignette=c.createRadialGradient(W*.5,H*.48,205,W*.5,H*.48,515)
 vignette.addColorStop(0,'#71421d00');vignette.addColorStop(.73,'#40251219');vignette.addColorStop(1,'#2514058a')
 c.fillStyle=vignette;c.fillRect(0,0,W,H)
 // Faint survey graticule from the same tangent-plane projection.
 c.lineWidth=1;c.strokeStyle='#362c1c22';c.setLineDash([4,6])
 c.beginPath()
 for(let lon=100;lon<800;lon+=100){
  const [x]=xy(lon,32);c.moveTo(x,0);c.lineTo(x,H)
 }
 for(let lat=64;lat<664;lat+=100){
  const [,y]=xy(106,lat);c.moveTo(0,y);c.lineTo(W,y)
 }
 c.stroke();c.setLineDash([])
 c.textAlign='center';c.textBaseline='middle'
 c.font='600 18px Songti SC, serif'
 c.fillStyle='#ffefc7';c.shadowColor='#10251c';c.shadowBlur=4
 for(const [id,i] of [['jian',5],['han',5],['han',4]] as const){
  const t=boardFor(id).places[i]
  const [x,y]=xy(t.lon,t.lat)
  c.strokeStyle='#1f2924';c.lineWidth=2;c.beginPath();c.arc(x,y,3,0,6.29);c.fill();c.stroke()
  const dx=id==='han'?-46:37,dy=id==='han'?0:24
  c.strokeText(t.name,x+dx,y+dy);c.fillText(t.name,x+dx,y+dy)
 }
 c.shadowBlur=0
 return canvas
}
function relief(){
 if(!base)base=paintRelief().catch(error=>{base=undefined;throw error})
 return base
}

function routeLine(r:Route,from:Region,to:Region,curve:string){
 const a=at(from),b=at(to)
 const color=held(r,from)&&held(r,to)?'supply':access(r,to)||!held(r,from)?'inactive':'advance'
 const d='M'+a+' '+curve+' '+b
 return '<g class="'+color+'"><path class="roadBase" d="'+d+'"/><path d="'+d+'"/></g>'
}
export function roadChart(r:Route,focus:Region,active?:Region){
 const curve=routeLine(r,'chengdu','fu','Q160 486')+
  routeLine(r,'chengdu','jian','C160 443 172 350')+
  routeLine(r,'fu','jian','Q276 464')+
  routeLine(r,'jian','han','Q333 293')+
  routeLine(r,'fu','han','C395 516 378 361')+
  routeLine(r,'han','wei','C436 159 497 79')
 const marks=regions.map(k=>{
  const name=trials[k].tag,[x,z]=at(k)
  const won=held(r,k),here=active===k,lock=access(r,k)
  const cls=(k===focus?' focus':'')+(here?' current':won?' claimed':lock?' blocked':' open')+(k==='wei'||k==='fu'?' east':'')
  const a=here?'本战':won?'已平定':lock?'未通':'可出师'
  return '<button class="routePoint '+k+cls+'" data-cmd="road:pick-'+k+'" aria-label="'+name+' · '+a+'" aria-pressed="'+(k===focus)+'" style="left:'+100*x/W+'%;top:'+100*z/H+'%"><i>'+icon(won?'Check':here?'Flag':k==='jian'?'Castle':k==='wei'?'Crown':'Tile',22)+'</i><strong>'+name+'</strong></button>'
 }).join('')
 queueMicrotask(()=>{
  const canvas=document.querySelector<HTMLCanvasElement>('#routeChart')
  if(!canvas)return
  void relief().then(sheet=>{
   if(!canvas.isConnected)return
   canvas.getContext('2d')!.drawImage(sheet,0,0)
   canvas.dataset.ready='1'
  }).catch(()=>{if(canvas.isConnected)canvas.closest('.chartBoard')?.classList.add('noTerrain')})
 })
 return '<div class="chartBoard"><canvas id="routeChart" width="'+W+'" height="'+H+'" role="img" aria-label="蜀地至关中高程图，按据点选择战场"></canvas><svg viewBox="0 0 '+W+' '+H+'" aria-hidden="true">'+curve+'</svg>'+marks+
  '<div class="chartName"><b>北征图</b><small>建安十九年起</small></div><span class="chartNorth">北'+icon('Navigation',21)+'</span><span class="chartSeal">蜀<br>道</span><small class="chartMissing">地势未能载入 · 仍可选路</small></div>'
}
