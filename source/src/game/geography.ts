import {walkways} from './deck'
import {sin,cos} from './numeric'
/** A board is immutable after creation. Games, map previews, parked sessions and
 * replay worlds can safely refer to different relief and passability masks. */
import atlas from './atlas.json'
import source from './regions.json'
import * as plains from './land'
import {N,cells,cell,clamp,dist,ease,index,mix,type Point} from './land'
import {Paths} from './path'

export const fronts={
 chengdu:{name:'成都平原',tag:'水田与林地',subtitle:'成都初定',about:'沃野水田。府衙东面临河，过桥可通新都县。适合熟悉经营与调兵。'},
 fu:{name:'涪县丘陵',tag:'交错河谷',subtitle:'涪水东行',about:'绵竹县向东北通往梓潼县。山林退向西北，开阔的东南河岸可再建城邑。'},
 jian:{name:'剑阁山道',tag:'高岭与关隘',subtitle:'北望剑阁',about:'自涪县向剑阁进发。山岭与林区压缩道路，沿梓潼县推进或从江油戍一带绕行。'},
 han:{name:'汉中谷地',tag:'群山与渡口',subtitle:'汉中西望',about:'南郑、阳平关分据谷地两端。南岸通沔阳县，北方深山中另有留坝。'},
 wei:{name:'渭水关中',tag:'宽河与台地',subtitle:'向东长安',about:'从武功沿南岸向东发展，北岸云阳县地处开阔地带，两岸由数座长桥相接。'},
 xia:{name:'峡江水道',tag:'深峡与宽江',subtitle:'峡江竞渡',about:'朐忍、鱼复隔江对望。江面宽阔，山地连绵，西岸可通汉丰，东岸则有北井与巫县。'}
} as const
export type Region=keyof typeof fronts
export const cityFacing:Record<Region,[number,number]>={chengdu:[0,0],fu:[3,1],jian:[0,2],han:[1,3],wei:[2,1],xia:[1,3]}
export const facing:Record<Region,number>={chengdu:.54,fu:.13,jian:.84,han:-.41,wei:-.78,xia:-.65}
export const regions=Object.keys(fronts) as Region[]
export type NorthRegion=Exclude<Region,'xia'>
export const northlands=regions.filter((r):r is NorthRegion=>r!=='xia')
export const isNorthRegion=(key:unknown):key is NorthRegion=>typeof key==='string'&&(northlands as string[]).includes(key)
export type Locality=Point&{id:string,name:string,ref:number,lon:number,lat:number,historical_name?:string}
export type Crossing=Point&{alongZ:boolean,r:number}
export type Board={
 id:Region,reversed?:true,places:Locality[],HOME:Locality,RIVAL:Locality,bridges:Crossing[],
 brook:(z:number)=>number,north:(x:number)=>number,bw:(z:number)=>number,nw:(x:number)=>number,
 bank:(x:number,z:number)=>number,spanHeight:(x:number,z:number)=>number,water:Uint8Array,bridge:Uint8Array,cliff:Uint8Array,
 ground:(x:number,z:number)=>number,height:(x:number,z:number)=>number,
 roads:number[][][],pathway:Uint8Array,dem:number[],tiles:Record<string,string>
}
export const chengdu:Board={id:'chengdu',places:plains.places,HOME:plains.HOME,RIVAL:plains.RIVAL,
 bridges:plains.bridges,brook:plains.brook,north:plains.north,bw:plains.bw,nw:plains.nw,bank:plains.bank,spanHeight:plains.spanHeight,
 water:plains.water,bridge:plains.bridge,cliff:plains.cliff,ground:plains.ground,height:plains.height,roads:[],pathway:new Uint8Array(cells),
 dem:atlas.dem,tiles:atlas.tiles}
export const revision=source.revision
export const isRegion=(name:unknown):name is Region=>typeof name==='string'&&Object.hasOwn(fronts,name)
type Shape={datum:number,scale:number,ridge:number,creek:number[],river:number[],width:[number,number],spans:number[],crossings:number[]}
const design:Record<Exclude<Region,'chengdu'>,Shape>={
 fu:{datum:475,scale:.009,ridge:872,creek:[46,54,66,70,80,97,111,101,89],river:[36,44,36,43,57,64,76,80,87],width:[1.72,2.14],spans:[12,32,76,107,133],crossings:[18,50,93,121,145]},
 jian:{datum:560,scale:.0069,ridge:1135,creek:[60,65,82,96,102,106,94,77,69],river:[81,76,69,74,67,60,61,77,71],width:[1.48,1.78],spans:[18,43,93,119,143],crossings:[32,64,118,140]},
 han:{datum:580,scale:.0051,ridge:1610,creek:[78,92,87,69,61,68,67,62,78],river:[86,88,79,81,98,94,85,93,84],width:[1.66,2.83],spans:[29,59,111,143],crossings:[17,44,91,120,140]},
 xia:{datum:180,scale:.0068,ridge:1460,creek:[101,90,82,78,76,80,74,64,68],river:[46,49,58,60,85,105,108,98,93],width:[4.72,7.91],spans:[24,126],crossings:[38,127]},
 wei:{datum:453,scale:.0082,ridge:1165,creek:[105,93,87,91,104,96,84,78,69],river:[69,61,53,62,60,53,58,56,66],width:[2.08,4.22],spans:[17,38,94,119,140],crossings:[22,58,117,146]}
}
// Fictional rivers authored as curves with equally spaced control points.
// A small lookup table keeps ground shading independent of the spline cost.
function channel(p:number[]){
 const tab=new Float32Array(N*8+1)
 for(let i=0;i<tab.length;i++){
  const t=i/160,j=Math.min(7,Math.floor(t)),u=t-j
  const a=p[Math.max(0,j-1)],b=p[j],c=p[j+1],d=p[Math.min(8,j+2)]
  tab[i]=b+.5*u*((c-a)+u*((2*a-5*b+4*c-d)+u*(-a+3*b-3*c+d)))+.61*sin(t*6.1)+.42*sin(t*10.2)
 }
 return (v:number)=>{
  const f=clamp(v*8,0,tab.length-1.001),i=Math.floor(f)
  return mix(tab[i],tab[i+1],f-i)
 }
}
function create(id:Exclude<Region,'chengdu'>):Board{
 const {dem,sites:places,tiles}=source.regions[id]
 const HOME=places[0],RIVAL=places[4],s=design[id]
 const brook=channel(s.creek),north=channel(s.river)
 const bw=(z:number)=>s.width[0]+.22*cos(z*.244)+.13*sin(z*1.16)
 const nw=(x:number)=>s.width[1]+.32*cos(x*.24)+.13*sin(x*.94)
 const bank=(x:number,z:number)=>Math.min(Math.abs(x-brook(z))-bw(z),Math.abs(z-north(x))-nw(x))
 const bridges=[...s.spans.map(z=>({x:brook(z),z,alongZ:false,r:bw(z)+1.86})),...s.crossings.map(x=>({x,z:north(x),alongZ:true,r:nw(x)+1.82}))]
 function spanHeight(x:number,z:number){
  for(const b of bridges){
   const d=Math.abs(b.alongZ?z-b.z:x-b.x)
   if(d<b.r&&Math.abs(b.alongZ?x-b.x:z-b.z)<1.55)return .12+.44*(1-(d/b.r)**2)
  }
  return 0
 }
 const water=new Uint8Array(cells),bridge=new Uint8Array(cells),cliff=new Uint8Array(cells)
 const terrain=new Float32Array(cells)
 const compress=(m:number)=>11*Math.tanh((m-s.datum)*s.scale/11)
 // Smooth high-frequency relief before laying a level playable town shelf.
 for(let k=0;k<cells;k++){
  const p=cell(k),x=p.x,z=p.z
  let v=0
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   v+=dem[clamp(x+i,0,N-1)+N*clamp(z+j,0,N-1)]*(3-Math.abs(i))*(3-Math.abs(j))
  }
  terrain[k]=compress(v/81)
  const d=bank(x,z)
  if(d<0)water[k]=1
  if(spanHeight(x,z))bridge[k]=1
  if(d>1.6&&v/81>s.ridge)cliff[k]=1
  let weight=0,y=0
  for(const t of places){
   const r=dist(p,t),city=t===HOME||t===RIVAL
   const w=1-ease(clamp((r-(city?16:5))/(city?10:8),0,1))
   if(w>weight){weight=w;y=compress(dem[index(t.x,t.z)])}
   if(r<(city?24:10))cliff[k]=0
  }
  terrain[k]=mix(terrain[k],y,weight)
  if(d<4.6)terrain[k]=mix(compress(s.datum+26),terrain[k],ease(clamp((d-.6)/4,0,1)))
 }
 for(const b of bridges){
  // Keep the deck, approaches and boat passage in the same elevation plane.
  for(let k=0;k<cells;k++){
   const x=k%N-b.x,z=Math.floor(k/N)-b.z
   const d=Math.max(Math.abs(b.alongZ?x:z)-2.1,Math.abs(b.alongZ?z:x)-b.r-.6)
   if(d<2.6)cliff[k]=0
   if(d<5)terrain[k]=mix(compress(s.datum+26),terrain[k],ease(clamp(d/5,0,1)))
  }
 }
 // Limit adjacent slopes so the river apron cannot leave a vertical step.
 for(let i=0;i<3;i++)for(const step of [1,-1])for(let l=0;l<cells;l++){
  const k=step>0?l:cells-1-l
  const cap=cliff[k]?.92:.36
  if(k%N!==(step>0?0:N-1))terrain[k]=Math.min(terrain[k],terrain[k-step]+cap)
  if(l>=N)terrain[k]=Math.min(terrain[k],terrain[k-step*N]+cap)
 }
 function ground(x:number,z:number){
  const u=clamp(x,0,N-1.0001),v=clamp(z,0,N-1.0001),a=Math.floor(u),b=Math.floor(v),k=a+b*N
  return mix(mix(terrain[k],terrain[k+1],u-a),mix(terrain[k+N],terrain[k+N+1],u-a),v-b)
 }
 const walkway=walkways(bridges,ground,N)
 function height(x:number,z:number){
  return walkway(x,z)??ground(x,z)+clamp((bank(x,z)-.66)*.32,-.157,0)
 }
 const b:Board={id,places,HOME,RIVAL,bridges,brook,north,bw,nw,bank,spanHeight,water,bridge,cliff,ground,height,roads:[],pathway:new Uint8Array(cells),dem,tiles}
 connect(b)
 return b
}
function connect(board:Board){
 const nav=new Paths(board)
 function protect(k:number){
  board.pathway[k]=1
  if(k%N>0)board.pathway[k-1]=1
  if(k%N<N-1)board.pathway[k+1]=1
  if(k>=N)board.pathway[k-N]=1
  if(k<cells-N)board.pathway[k+N]=1
 }
 const done=[board.HOME],rest=board.places.slice(1)
 const draw=(a:Point,b:Point)=>{
  const track:number[][]=[]
  let p=a
  for(let step=0;step<460;step++){
   track.push([p.x,p.z])
   protect(index(p.x,p.z))
   if(dist(p,b)<1)break
   const q=nav.next(p,b,1)
   if(!q||dist(p,q)<.001)return
   const n=Math.ceil(dist(p,q)*1.5)
   for(let i=0;i<n;i++)protect(index(mix(p.x,q.x,i/n),mix(p.z,q.z,i/n)))
   p=q
  }
  board.roads.push(track)
 }
 while(rest.length){
  let l=Infinity,from=done[0],i=0
  for(const a of done)for(let j=0;j<rest.length;j++){
   const d=dist(a,rest[j]);if(d<l){l=d;from=a;i=j}
  }
  const [next]=rest.splice(i,1)
  draw(from,next);done.push(next)
 }
}
const cache=new Map<Region,Board>([['chengdu',chengdu]])
const opposite=new Map<Region,Board>()
/** This exchanges ownership, not coordinates. Neither view mutates a pinned
 * atlas, a running game, or a board cached by another preview. */
export function boardFor(id:Region='chengdu',swap=false):Board{
 if(swap){
  const cached=opposite.get(id)
  if(cached)return cached
  const original=boardFor(id),places=original.places.slice()
  places[0]=original.RIVAL;places[4]=original.HOME
  const b:Board={...original,reversed:true,places,HOME:places[0],RIVAL:places[4]}
  opposite.set(id,b)
  return b
 }
 const known=cache.get(id)
 if(known)return known
 const b=id==='chengdu'?chengdu:create(id)
 cache.set(id,b)
 return b
}

export function cityTurn(geo:Board,index:number){
 return cityFacing[geo.id][geo.reversed?1-index:index]
}
export function entryYaw(geo:Board){
 return facing[geo.id]+(cityTurn(geo,0)-cityFacing[geo.id][0])*Math.PI/2
}
export function subtitle(geo:Board){
 return geo.reversed?geo.HOME.name+'起兵':fronts[geo.id].subtitle
}
export function terrainNote(geo:Board){
 if(!geo.reversed)return fronts[geo.id].about
 const city=geo.HOME
 const close=geo.places.filter(p=>p!==city&&p!==geo.RIVAL).sort((a,b)=>dist(city,a)-dist(city,b))
 return '从'+city.name+'起兵。离城最近的是'+close[0].name+'和'+close[1].name+'，直线距离约 '+Math.round(dist(city,close[0]))+' 格和 '+Math.round(dist(city,close[1]))+' 格。'
}
