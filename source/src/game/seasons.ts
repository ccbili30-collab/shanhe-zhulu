import {cell,clamp,dist2,ease,hash,index,N,random} from './land'
import {TICK,seedCount,type World} from './world'

export const calendars={steady:'常晴',cycle:'四时更迭',living:'四时与物产'}
export const seasons={spring:'春',summer:'夏',autumn:'秋',winter:'冬'}
export const skies={clear:'晴',mist:'雾',rain:'雨',snow:'雪'}
export type Season=keyof typeof seasons
export type Sky=keyof typeof skies
export const cycle=Object.keys(seasons) as Season[]
export type Calendar={
 climate?:keyof typeof calendars,first?:Season,weather?:Sky,
 seasonTick?:number,fixed?:boolean
}
export const span=900
export const interval=span/3
type SeasonState={phase:Season,sky:Sky,since:number,index:number,period:number}
/** A turn of the seasons takes six minutes of simulation time. The weather
 * draws from the opening seed and period alone. It never advances the AI RNG. */
export function calendar(w:World,tick=w.tick):SeasonState{
 const o=w.options
 const since=Math.max(0,tick-(o.seasonTick??0))
 const flow=o.climate==='cycle'||o.climate==='living'
 const first=cycle.indexOf(o.first??'summer')
 const index=(first+(flow&&!o.fixed?Math.floor(since/span):0))%4
 const phase=cycle[index],period=Math.floor(since/interval)
 const roll=hash(o.seed+index*437,period+317)
 const sky:Sky=o.weather??(!flow?'clear':!period?phase==='winter'?'snow':'clear':
   phase==='winter'?(period%3===1||roll<.32?'snow':roll>.66?'mist':'clear'):
   phase==='summer'?(period%3===1||roll<.29?'rain':'clear'):
   phase==='spring'?(roll<.35?'rain':roll<.6?'mist':'clear'):
   period%3===1||roll<.27?'mist':roll>.9?'rain':'clear')
 return {phase,sky,since,index,period}
}
export function weather(w:World){
 const current=calendar(w)
 const t=ease(clamp(current.since%interval/50,0,1))
 const previous=t<1&&current.period>0?calendar(w,w.tick-current.since%interval-1):current
 const blend=(value:Sky|Season)=>(Number(current.sky===value||current.phase===value)*t+Number(previous.sky===value||previous.phase===value)*(1-t))
 return {...current,spring:blend('spring'),autumn:blend('autumn'),winter:blend('winter'),rain:blend('rain'),mist:blend('mist'),snow:blend('snow')}
}
export type Weather=ReturnType<typeof weather>
export function seasonName(w:World){
 const f=calendar(w)
 return seasons[f.phase]+' · '+skies[f.sky]
}
export const yields={spring:1.1,summer:1,autumn:1.25,winter:.8}
export function harvest(w:World){
 if(w.options.climate!=='living')return 1
 const f=calendar(w)
 return yields[f.phase]+(f.sky==='rain'?.1:0)
}
export function resetSeason(w:World,first:Season){
 const o=w.options
 o.seasonTick=w.tick;o.first=first
 if(!o.climate||o.climate==='steady')o.climate='cycle'
}
const nutrients={spring:9,summer:7,autumn:12,winter:0}
const seedsPerSeason={spring:4,summer:2,autumn:1,winter:0}
/** A small influx from the forest edge. Keep bridges, villages, roads,
 * units and both factions' existing land connections unobstructed. */
export function ecology(w:World){
 const {bank,bridge,bridges,brook,cliff,north,places,water,pathway}=w.geo
 if(w.options.climate!=='living'||w.tick%(15*TICK)!==0)return
 const {phase,sky}=calendar(w),seed=random(Math.imul(w.options.seed,617)^Math.imul(w.tick,38563))
 const trees:number[]=[]
 let fish=0,fruit=0
 for(const n of w.nodes.values()){
  if(n.kind==='tree'){
   trees.push(index(n.x,n.z))
   if(n.sprout!==undefined){
    n.left=Math.min(seedCount.tree,n.left+14)
    if(n.left>=seedCount.tree||w.tick-n.sprout>=900)delete n.sprout
    w.treeVersion++
   }
  }
  if(n.kind==='fish'){fish++;n.left=Math.min(seedCount.fish,n.left+(phase==='winter'?2:9))}
  if(n.kind==='fruit'){fruit++;n.left=Math.min(seedCount.fruit,n.left+nutrients[phase]+(sky==='rain'?6:0))}
 }
 if(fish<40&&phase!=='winter')for(let i=0;i<12;i++){
  const along=Math.floor(seed()*(N-6))+3
  const [x,z]=seed()<.5?[along,Math.round(north(along))]:[Math.round(brook(along)),along]
  if(w.buckets[index(x,z)].length)continue
  if([...w.nodes.values()].some(n=>n.kind==='fish'&&dist2(n,{x,z})<19))continue
  if(w.addNode('fish',x,z,135))break
 }
 if(!trees.length||!seedsPerSeason[phase])return
 let remaining=trees.length<4200?seedsPerSeason[phase]:0
 let berry=fruit<180&&phase!=='summer'
 for(let i=0;i<42&&(remaining||berry);i++){
  const src=trees[Math.floor(seed()*trees.length)]
  const k=src+([-N,1,N,-1] as const)[Math.floor(seed()*4)]
  const q=cell(k),{x,z}=q
  if(x<2||z<2||x>N-3||z>N-3||w.nav.occupied[k]||pathway[k]||water[k]||cliff[k]||bridge[k]||bank(x,z)<1.4)continue
  if(places.some(p=>dist2(p,q)<72||dist2(p,q)<625&&Math.min(Math.abs(p.x-x),Math.abs(p.z-z))<2)||bridges.some(p=>dist2(p,q)<32))continue
  let blocked=false
  for(let j=z-2;j<=z+2&&!blocked;j++)for(let i=x-2;i<=x+2;i++){
   const c=index(i,j)
   if(w.buckets[c].length||w.nav.occupied[c]>0||w.villages[c]){blocked=true;break}
  }
  if(blocked||w.traffic.some(p=>dist2(p,q)<9))continue
  if(berry){
   if(w.addNode('fruit',x,z,35))berry=false
   continue
  }
  if(w.nav.divides(q,1,1)||w.nav.divides(q,1,2))continue
  const tree=w.addNode('tree',x,z,32)
  if(tree){tree.sprout=w.tick;remaining--}
 }
}
