import {coversLanding} from './landing'
import {direction} from './numeric'
import {isBoat} from './catalog'
import {area,cell,cells,clamp,dist2,index,N,pos,spiral,type Point} from './land'
import {TICK,opposed,type World,type Side} from './world'
import type {Board} from './geography'

export type Wharf=Point&{launch:Point,turn:number}
export type CrossingFlag=Point&{side:Side|0,control:number,debated:boolean}
export const banners=['青篷渡','中流渡','白鹭渡'] as const
export const secureTime=100,flagRadius=4.8
export const riverPlay=(w:World)=>w.options.mode==='river'
export const riverHeld=(w:World,s:Side)=>w.beacons?.filter(c=>c.side===s&&!c.debated).length??0

/** Map geography never changes during a game. Pre-index bank plots with a
 * water edge, then test the current occupancy and walking network separately. */
const plots=new WeakMap<Board,Wharf[]>()
const steps=[N,1,-N,-1] as const
export function adjoiningWater(g:Board,k:number){
 return (k%N>0&&g.water[k-1])||(k%N<N-1&&g.water[k+1])||g.water[k-N]||g.water[k+N]
}
export function wharves(g:Board){
 const cached=plots.get(g)
 if(cached)return cached
 const a:Wharf[]=[]
 for(let z=1;z<N-2;z++)for(let x=1;x<N-2;x++){
  const i=x+z*N
  if(g.water[i]||g.water[i+N]||g.water[i+1]||g.water[i+1+N])continue
  const p={x:x+.5,z:z+.5}
  const tiles=area(p,2)
  if(tiles.some(k=>g.bridge[k]||g.cliff[k]))continue
  const out:number[]=[]
  for(const step of steps){
   let k=-1
   for(const j of tiles)if(g.water[step+j]&&!g.bridge[step+j]){k=step+j;break}
   out.push(k)
  }
  const turn=out.findIndex(k=>k>=0)
  if(turn>=0)a.push({...p,launch:cell(out[turn]),turn})
 }
 plots.set(g,a)
 return a
}
export function dockTurn(g:Board,at:Point,rotation:number){
 const p=wharves(g).find(q=>q.x===at.x&&q.z===at.z)
 if(!p)return rotation
 const a=area(p,2)
 const edges=[0,1,2,3].filter(i=>a.some(k=>g.water[k+steps[i]]&&!g.bridge[k+steps[i]]))
 return edges[rotation%edges.length]??p.turn
}
export function wharfSite(w:World,s:Side,from:Point,seen=true,limit=70){
 const net=w.nav.network(s)
 const comp=net[w.nav.nearest(from,s)]
 if(!comp)return
 const choices=wharves(w.geo).filter(a=>dist2(a,from)<limit*limit&&net[index(a.x,a.z)]===comp&&
  (!seen||area(a,2).every(k=>(s===1?w.sight:w.sightRival)[k]))&&!w.canPlace('dock',a,s,false))
 const fish=[...w.nodes.values()].filter(n=>n.kind==='fish'&&(!seen||w.known(n,s)))
 const rated=choices.map(p=>{
  const close=fish.reduce((d,n)=>Math.min(d,dist2(n,p)),280)
  const nearBridge=w.geo.bridges.some(b=>dist2(p,b)<(b.r+2)**2)
  return {p,value:dist2(p,from)+close*1.35+(nearBridge?225:0)}
 })
 rated.sort((a,b)=>a.value-b.value||a.p.x-b.p.x||a.p.z-b.p.z)
 for(const {p} of rated){
  if(w.units.some(a=>!a.host&&dist2(a,p)<4)||w.nav.divides(p,2,s)||!seen&&(coversLanding(w.geo,p,2)||w.nav.divides(p,2,s===1?2:1)))continue
  return p
 }
}
function launch(w:World,s:Side){
 const plot=wharfSite(w,s,w.capital(s),false,145)
 if(!plot)throw Error('未能找到舟埠位置')
 const dock=w.spawn(s,'dock',plot);dock.turn=plot.turn
 const nav=w.nav.network(3),comp=nav[index(plot.launch.x,plot.launch.z)]
 for(const type of ['fisher','ferry','barge'] as const){
  let k=-1
  for(const gap of [3.25,2.5,1.6]){
   k=spiral(plot.launch,10,j=>{
    if(nav[j]!==comp||w.geo.bridge[j]||w.nav.occupied[j])return false
    const p=cell(j)
    return w.geo.bank(p.x,p.z)<-(gap>3?.818:.29)&&dist2(p,dock)>4.5&&
     w.units.every(e=>dist2(e,p)>gap*gap)
   })
   if(k>=0)break
  }
  if(k<0)throw Error('缺少起航水域')
  const ship=w.spawn(s,type,cell(k)),{x,z}=ship,{north,brook,bw,nw}=w.geo
  const across=Math.abs(z-north(x))-nw(x)<Math.abs(x-brook(z))-bw(z)
  ship.angle=across?direction(2,north(x+1)-north(x-1)):direction(brook(z+1)-brook(z-1),2)
  if(s===2)ship.angle+=Math.PI
 }
 return plot
}
/** Measure navigable steps instead of straight-line distances through banks.
 * A short main channel may require one or both flags on the connecting arm. */
function nautical(g:Board,from:Point){
 const start=index(from.x,from.z)
 const stepsAway=new Int32Array(cells).fill(-1)
 const frontier=[start];stepsAway[start]=0
 for(let i=0;i<frontier.length;i++){
  const k=frontier[i]
  for(const step of steps){
   const j=k+step
   if(!g.water[j]||stepsAway[j]>=0||Math.abs(k%N-j%N)>1)continue
   stepsAway[j]=stepsAway[k]+1;frontier.push(j)
  }
 }
 return {stepsAway,frontier}
}
function channel(w:World,a:Wharf,b:Wharf){
 const {stepsAway:left,frontier}=nautical(w.geo,a.launch)
 const right=nautical(w.geo,b.launch).stepsAway
 const distance=left[index(b.launch.x,b.launch.z)]
 if(distance<0)throw Error('两座舟埠没有连通')
 const moored=w.units.filter(e=>isBoat(e.kind))
 const points=frontier.filter(k=>!w.geo.bridge[k]).map(k=>{
  const p=cell(k)
  const bank=Math.max(0,3+w.geo.bank(p.x,p.z))
  return {p,d1:left[k],d2:right[k],cost:(left[k]+right[k]-distance)*.64+bank*2.4}
 }).filter(({p})=>moored.every(e=>dist2(e,p)>(flagRadius+1.3)**2)&&w.geo.bridges.every(b=>dist2(b,p)>3.4**2))
 const best=(rate:(a:typeof points[number])=>number,others:Point[])=>{
  let value=Infinity,p:Point|undefined
  for(const spot of points){
   const score=rate(spot)+spot.cost
   if(score<value&&others.every(e=>dist2(e,spot.p)>13**2)){p=spot.p;value=score}
  }
  if(!p)throw Error('无法布置渡口')
  return p
 }
 const middle=best(({d1,d2})=>Math.abs(d1-d2)*2,[])
 const target=Math.max(12,distance*.19)
 const head=best(({d1,d2})=>Math.abs(d1-target)+Math.max(0,d1-d2)*2,[middle])
 const end=best(({d1,d2})=>Math.abs(d2-target)+Math.max(0,d2-d1)*2,[middle,head])
 return [head,middle,end]
}
export function openWater(w:World){
 const [a,b]=w.cityOrder.map(s=>launch(w,s))
 w.beacons=channel(w,a,b).map(p=>({...p,control:0,side:0,debated:false}))
 w.reindex();w.recount();w.reveal()
 for(const ship of w.units)if(ship.kind==='fisher'){
  const fish=[...w.nodes.values()].filter(n=>n.kind==='fish'&&w.visible(n,ship.side)&&dist2(ship,n)<225)
  const n=fish.sort((a,b)=>dist2(ship,a)-dist2(ship,b))[0]
  if(n)ship.orders=[{act:'work',target:n.id,to:pos(n),resource:'food'}]
 }
}
export function waterContest(w:World){
 const posts=w.beacons
 if(!posts)return
 for(const [i,p] of posts.entries()){
  let a=false,b=false
  for(const e of w.units)if(isBoat(e.kind)&&!e.host&&e.hp>0&&dist2(p,e)<=flagRadius**2){
   if(e.side===1)a=true
   else b=true
  }
  const old=p.side
  p.debated=a&&b
  if(!p.debated){
   const speed=a?10:b?-10:-Math.sign(p.control)*Math.min(5,Math.abs(p.control))
   p.control=clamp(p.control+speed,-100,100)
   if(p.control===100)p.side=1
   else if(p.control===-100)p.side=2
   else if(old===1&&p.control<=0||old===2&&p.control>=0)p.side=0
  }
  if(p.side!==old){
   if(old)w.tell(old,banners[i]+'已失守',p,'danger')
   if(p.side){
    w.tell(p.side,'已控制'+banners[i],p,'done')
    w.tell(opposed(p.side),'对方控制了'+banners[i],p,'danger')
   }
  }
  if(p.side&&!p.debated&&w.tick%(5*TICK)===0){
   w.gain(p.side,'gold',5)
   w.fx('yield',p,p,p.side,'+5 金')
  }
 }
 for(const s of [1,2] as const){
  const t=w.teams[s]
  if(riverHeld(w,s)>=2){
   if(t.since===undefined){
    t.since=w.tick
    w.tell(s,'扼守两渡 · 坚守一百秒',w.capital(s),'done')
    w.tell(opposed(s),'对方扼守两渡，前往争夺',w.capital(s),'danger')
   }
   if(w.tick-t.since>=secureTime*TICK){
    w.result={side:s,tick:w.tick,reason:'争渡 · 同时控制两渡一百秒'}
    return
   }
  }else if(t.since!==undefined){
   delete t.since
   w.tell(s,'争渡守成中断',w.capital(s))
  }
 }
}
