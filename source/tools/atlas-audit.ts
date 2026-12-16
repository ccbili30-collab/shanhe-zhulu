// Multi-board opening sweep. No rendering or mutation of source data.
import {Game} from '../src/game/game'
import {regions} from '../src/game/geography'
import {terrainNames} from '../src/game/match'
import {index,dist2,spiral} from '../src/game/land'
import {type Side} from '../src/game/world'

const runs=Number(process.argv[2]??120)
let failed=0
for(const region of regions){
 const start=performance.now()
 const issues:Record<string,number>={}
 let count=0
 for(let i=0;i<runs;i++){
  const seed=i<256?128+i:(Math.imul(151690813, i)>>>0)
  const terrain=(Object.keys(terrainNames) as (keyof typeof terrainNames)[])[(i^(i>>2))%4]
  const fail=(reason:string)=>{
   if(!issues[reason])console.log('First occurrence',region,seed,terrain,reason)
   issues[reason]=(issues[reason]??0)+1
   failed++
  }
  try{
   const w=new Game({region,seed,terrain,opening:i%4,army:i%3===0?'army':i%3===1?'column':'normal'})
   for(const s of [1,2] as Side[]){
    const h=w.capital(s)
    const net=w.nav.network(s),home=net[w.nav.nearest(h,s)]
    if(!home||w.geo.places.some(p=>home!==net[w.nav.nearest(p,s)]))fail('unreachable settlement '+s)
    if(w.units.some(e=>e.side===s&&home!==net[index(e.x,e.z)]))fail('unit isolated '+s)
    if(w.units.some(e=>e.side===s&&e.kind==='worker'&&e.orders.length&&!w.item(e.orders[0].target)))fail('worker order '+s)
    if(w.counts[s]>w.limits[s])fail('housing '+s)
    for(const kind of ['tree','rock','ore','fruit'] as const){
     let available=false
     for(const n of w.nodes.values())if(n.kind===kind&&dist2(n,h)<29**2&&spiral(n,1,k=>net[k]===home)>=0){available=true;break}
     if(!available)fail(kind+' scarce '+s)
    }
   }
   if([...w.nodes.values()].filter(n=>n.kind==='relic').length!==4)fail('seals')
   w.run(3)
   count++
  }catch(e){fail((e as Error).message)}
 }
 console.log(JSON.stringify({region,count,issues,ms:Math.round(performance.now()-start)}))
}
if(failed)process.exitCode=1
