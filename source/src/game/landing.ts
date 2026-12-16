import {N,cells,area,cell,index,inside,spiral,type Point} from './land'
import type {Site,World} from './world'
import type {Board} from './geography'

const cache=new WeakMap<Board,Uint8Array>()
// Only the initial landscape is adjusted. No rule prevents a later blockade,
// player fortification, or freely edited map.
export function landings(board:Board){
 const found=cache.get(board)
 if(found)return found
 const marks=new Uint8Array(cells)
 for(const {x,z,alongZ,r} of board.bridges){
  for(const dir of [-1,1])for(let v=-2;v<=2;v++)for(let i=0;i<=5;i++){
   const u=dir*(r-.75+i)
   const gx=Math.round(x+(alongZ?v:u)),gz=Math.round(z+(alongZ?-u:v))
   if(inside(gx,gz))marks[gx+gz*N]=1
  }
 }
 cache.set(board,marks)
 return marks
}
export function coversLanding(board:Board,p:Point,size:number){
 const mask=landings(board)
 return area(p,size).some(k=>mask[k])
}
const loop=[-N-1,-N,-N+1,1,N+1,N,N-1,-1]
// A complete passable arc around the destination proves we won't cut a route
// while relocating a resource. A stricter local test than a full connectivity
// flood is sufficient for surveying possible sites here.
function joins(w:World,k:number){
 let start=!w.nav.block[k-1]&&!w.geo.water[k-1]&&!w.geo.cliff[k-1],groups=0
 for(const d of loop){
  if(w.nav.gates[k+d])return false
  const open=!w.nav.block[k+d]&&!w.geo.water[k+d]&&!w.geo.cliff[k+d]
  if(open&&!start&&++groups>1)return false
  start=open
 }
 return true
}
function displace(w:World,sites:Site[],reserved:Uint8Array,people:Set<number>){
 const {water,cliff,bridge,pathway}=w.geo
 for(const n of sites)w.markNode(n,false)
 for(const n of sites){
  const k=spiral(n,28,k=>{
   if(reserved[k]||pathway[k]||water[k]||cliff[k]||bridge[k]||w.nav.occupied[k]||w.villages[k]||people.has(k))return false
   const {x,z}=cell(k)
   return inside(x,z,1)&&w.geo.bank(x,z)>=.74&&joins(w,k)
  })
  if(k>=0)Object.assign(n,cell(k))
  w.markNode(n)
 }
}
export function survey(w:World,people:Set<number>){
 const marks=landings(w.geo)
 const resources:Site[]=[]
 for(const n of w.nodes.values()){
  const k=index(n.x,n.z)
  if(marks[k]&&w.nav.block[k])resources.push(n)
 }
 displace(w,resources,marks,people)
 for(const s of w.cityOrder)openPass(w,s,marks,people)
}

// Each extra layer admits one more occupied resource square. Connected free
// cells are exhausted before disturbing another site. The search is only
// needed if natural resources have isolated a bridge in a mountain pass.
function path(w:World,side:1|2,network:Uint16Array,root:number,from:number){
 const prev=new Int32Array(cells).fill(-1)
 let open=[from]
 prev[from]=from
 while(open.length){
  const layer:number[]=[]
  for(let cursor=0;cursor<open.length;cursor++){
   const i=open[cursor]
   if(network[i]===root){
    const route:number[]=[]
    for(let j=i;j!==from;j=prev[j])route.push(j)
    return route
   }
   for(const j of [i-1,i+1,i-N,i+N]){
    if(j<0||j>=cells||prev[j]!==-1||Math.abs(j%N-i%N)>1)continue
    if(w.nav.pass(j,side))open.push(j)
    else if(w.nav.occupied[j]<0&&w.nav.block[j]&&!w.geo.water[j]&&!w.geo.cliff[j])layer.push(j)
    else continue
    prev[j]=i
   }
  }
  open=layer
 }
}
function openPass(w:World,s:1|2,marks:Uint8Array,people:Set<number>){
 const near=w.nav.nearest(w.capital(s),s)
 if(near<0)return
 for(const b of w.geo.bridges){
  const net=w.nav.network(s)
  const root=net[near],i=index(b.x,b.z)
  if(!root||!net[i]||net[i]===root)continue
  const route=path(w,s,net,root,i)
  if(!route)continue
  const keep=marks.slice(),sites:Site[]=[]
  for(const k of route){
   keep[k]=1
   const site=w.nodes.get(w.nav.occupied[k])
   if(site&&w.nav.block[k])sites.push(site)
  }
  displace(w,sites,keep,people)
 }
}
