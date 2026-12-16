import {fortified} from './bands'
import {restoreService} from './service'
import {tradeRoute} from './counties'
import {ages,describe,goods,isHero,isBoat,spec,techs,type Res,type Tech,type Unit} from './catalog'
import {cell,dist,dist2,pos,spiral,type Point} from './land'
import {accepts,closest,issue,make,nextOrder,replace,resumeWork,setOrder,stop} from './orders'
import {harvest} from './seasons'
import {World,TICK,civilian,layer,resOf,siteSize,type Entity,type Site,type Order} from './world'
import {approach} from './movement'

export function progressRate(w:World,b:Entity,job:import('./catalog').Job){
 if(job==='advance')return 1
 if(job in techs)return w.tech(b.side,'script')?1.25:1
 const k=job as Unit
 const bonus=k==='trader'&&w.banner(b.side)==='chengdu'?1.25:isBoat(k)&&w.banner(b.side)==='xia'?1.2:1
 return bonus*(!isHero(k)&&!civilian(k)&&w.tech(b.side,'levyTraining')?1.25:1)
}
export function progress(w:World,e:Entity){
 const item=e.queue[0],t=w.teams[e.side]
 if(!item||e.build<1)return
 const job=item.job,info=describe(job,t.age)
 if(item.done<info.time*TICK)item.done=Math.min(info.time*TICK,item.done+progressRate(w,e,job))
 if(item.done<info.time*TICK)return
 if(job==='advance'){
  t.age++
  w.tell(e.side,'晋升'+ages[t.age]+' · 新建筑与技艺已解锁',e,'done')
 }else if(job in techs){
  const old=w.people.map(a=>w.max(a.side,a.kind))
  t.tech.push(job as Tech)
  if(job==='census')w.recount()
  w.people.forEach((a,i)=>{if(a.hp>0)a.hp+=(w.max(a.side,a.kind)-old[i])*a.build})
  w.tell(e.side,'已掌握「'+info.name+'」',e,'done')
 }else{
  if(w.counts[e.side]>=w.limits[e.side])return
  const type=job as Unit,side=isBoat(type)?3:e.side
  const start=e.rally??{x:e.x,z:e.z+spec[e.kind].size*.5+1}
  const dx=start.x-e.x,dz=start.z-e.z,r=(spec[e.kind].size*.5+.72)/Math.max(.1,Math.abs(dx),Math.abs(dz))
  const k=spiral({x:e.x+dx*r,z:e.z+dz*r},8,k=>w.nav.pass(k,side)&&dist2(cell(k),e)<36&&w.buckets[k].length<4)
  if(k<0)return
  const u=w.spawn(e.side,type,cell(k));t.stats.born++;w.counts[e.side]++;w.reserved[e.side]--
  if(isHero(type))restoreService(w,u)
  else if(e.rally){
   const target=w.item(e.rally.id)??(e.rally.res&&(u.kind==='worker'||u.kind==='fisher')?nearestWork(w,u,e.rally.res,e.rally,14):undefined)
   issue(w,[u],e.rally,target)
  }
  if(e.side===1||w.options.table==='duel')w.fx('rise',u,u,e.side,w.name(e.side,u.kind))
 }
 e.queue.shift()
}
export function nearestWork(w:World,e:Entity,r:Res,center:Point=e,radius=28,skip?:number){
 let best:Site|Entity|undefined,bestD=radius*radius
 const fish=e.kind==='fisher'
 if(r==='food'&&!fish){
  const field=closest(center,w.structures,b=>b.id!==skip&&b.side===e.side&&b.kind==='field'&&b.left>0&&b.build>=1&&w.nav.canApproach(e,b,e.side,0,.5)&&!w.units.some(u=>u!==e&&u.orders.some(o=>o.target===b.id&&o.act==='work')),radius)
  if(field){best=field;bestD=dist2(center,field)*.5}
 }
 for(const n of w.nodes.values()){
  if(n.id===skip||n.left<=0||n.kind==='relic'||(n.kind==='fish')!==fish||goods[n.kind]!==r)continue
  const d=dist2(center,n)
  if(d<bestD&&w.known(n,e.side)&&w.nav.canApproach(e,n,layer(e),siteSize(n),.79)){bestD=d;best=n}
 }
 return best
}
export function dropOff(w:World,e:Entity){
 return closest(e,w.structures,b=>accepts(b,e)&&b.hp>0&&w.nav.canApproach(e,b,layer(e),spec[b.kind].size,e.kind==='fisher'?1.5:.91))
}
export function returnGoods(w:World,e:Entity,keep=true){
 if(!e.load)return false
 const store=dropOff(w,e)
 if(!store){w.tell(e.side,e.kind==='fisher'?'这段水路没有可达的舟埠':'附近没有可达的仓廪或府衙',e);return false}
 if(!keep)stop(e)
 e.orders.unshift(make('drop',store,store.id))
 return true
}
export function workOrder(target:Site|Entity):Order{
 return {...make('work',target,target.id),resource:resOf(target)}
}
function retarget(w:World,e:Entity,o:Order,target?:Site|Entity){
 if(e.orders.length>1)return nextOrder(e)
 const next=nearestWork(w,e,target?resOf(target):o.resource??e.bag,o.to,16,target?.id)
 if(next)e.orders[0]=workOrder(next)
 else{nextOrder(e);if(e.load)returnGoods(w,e)}
}
function work(w:World,e:Entity,o:Order){
 const t=w.item(o.target),s=e.side
 if(!t||t.left<=0){
  if(t?.kind==='field'&&e.orders.length===1&&w.teams[s].replant&&replace(w,t)){}
  else return retarget(w,e,o,t)
 }
 if('side'in t&&t.side!==s)return nextOrder(e)
 const r=resOf(t);o.resource=r
 if(e.load>=w.capacity(e)||(e.load>0&&e.bag!==r)){if(!returnGoods(w,e))nextOrder(e);return}
 const result=approach(w,e,t,t.kind==='field'?0:siteSize(t),t.kind==='field'?.5:.79)
 if(result<0)return retarget(w,e,o,t)
 if(!result)return
 if(t.kind==='field'&&w.units.some(a=>a.id<e.id&&a.orders[0]?.act==='work'&&a.orders[0].target===t.id))return retarget(w,e,o,t)
 e.working=true;e.bag=r
 const rate=(r==='food'?((w.teams[s].harvestUntil??0)>w.tick?1.5:(e.supervised??-1)>=w.tick?1.25:1):1)*(r==='food'?(t.kind==='fish'?1.75*(w.tech(s,'nets')?1.35:1):t.kind==='field'?1.36*harvest(w):1.51):r==='wood'?1.48:1.18)*(w.tech(s,r==='food'?'till':r==='wood'?'saw':'mine')?1.35:1)
 const perk=t.kind==='tree'&&w.banner(s)==='jian'?1.14:t.kind==='field'&&w.banner(s)==='fu'?1.12:1
 const delta=Math.min(t.left,w.capacity(e)-e.load,rate*perk/TICK)
 t.left-=delta;e.load+=delta
 if(t.left<=.00001){
  t.left=0
  if('side'in t){if(e.orders.length>1||!w.teams[s].replant||!replace(w,t)){w.tell(s,'稻田已收尽，可花 '+w.seedCost(s)+' 木补种',t)}}
  else w.eraseNode(t)
 }
 if(e.load>=w.capacity(e)-.00001||!t.left){if(!returnGoods(w,e))nextOrder(e)}
}
export function task(w:World,e:Entity,o:Order){
 if(o.act==='exchange')return tradeRoute(w,e)
 if(o.act==='work')return work(w,e,o)
 const t=w.all.get(o.target??0),side=e.side
 if(o.act==='relic'){
  if(!e.relic){
   const n=w.nodes.get(o.target!)
   if(!n||n.kind!=='relic')return nextOrder(e)
   const a=approach(w,e,n,0,1)
   if(a<0)return nextOrder(e)
   if(a===0)return
   w.eraseNode(n);e.relic=true
  }
  const school=closest(e,w.structures,b=>b.kind==='school'&&b.side===side&&b.build===1&&w.nav.canApproach(e,b,e.side,3,.8))
  if(!school){w.tell(side,'请建学宫供奉汉印',e);return nextOrder(e)}
  const a=approach(w,e,school,3,.8)
  if(a===1){e.relic=false;school.left++;w.teams[side].relics++;w.tell(side,'汉印入藏 · 每秒获得 '+(w.tech(side,'court')?3:2)+' 金',school,'done')}
  if(a!==0)nextOrder(e)
  return
 }
 if(!t||t.side!==side||t.hp<=0){
  if(o.act==='shelter'&&e.alarm)return resumeWork(e)
  nextOrder(e)
  if(o.act==='drop'&&e.load)returnGoods(w,e)
  return
 }
 if(o.act==='shelter'&&t.kind==='ferry'&&o.origin){
  const ticket=t.orders.find(q=>q.act==='board'&&q.boarders?.includes(e.id))
  if(!ticket)return nextOrder(e)
  if(ticket!==t.orders[0]||dist2(t,ticket.to)>.48||dist2(e,t)>1.94**2){
   if(approach(w,e,o.origin,0,.22)<0)nextOrder(e)
   return
  }
 }
 const res=approach(w,e,t,spec[t.kind].size,t.kind==='ferry'?1.95:o.act==='drop'&&e.kind==='fisher'?1.5:.91)
 if(res<0)return o.act==='shelter'&&e.alarm?resumeWork(e):nextOrder(e)
 if(!res)return
 switch(o.act){
  case 'build':
  case 'repair':{
   if(e.kind!=='worker'&&!(e.kind==='sapper'&&o.act==='repair'&&t.build>=1))return nextOrder(e)
   const max=w.max(side,t.kind)
   e.working=true
   if(t.build<1){
    const speed=(w.tech(side,'masonry')?1.25:1)*(w.banner(side)==='han'&&fortified(t.kind)?1.25:1)/spec[t.kind].time/TICK
    const inc=Math.min(1-t.build,speed)
    t.build+=inc;t.hp=Math.min(max,t.hp+inc*max*.92)
    if(t.build>=1-1e-8){
     t.build=1;w.teams[side].stats.built++;w.topology++;w.recount()
     if(side===1||w.options.table==='duel'){w.fx('rise',t,t,side,spec[t.kind].name+'建成');if(t.kind!=='wall')w.tell(side,spec[t.kind].name+'建成',t,'done')}
     if(t.kind==='field'&&e.orders.length===1)return setOrder(e,workOrder(t))
     if(t.kind==='wonder'&&w.options.glory!==false&&w.options.mode!=='free')t.until=w.tick+300*TICK
     return nextOrder(e)
    }
   }else if(t.hp<max-.001){
    if(!w.pay(side,{wood:.12})){w.tell(side,'木材不足，修复中断',t);return nextOrder(e)}
    t.hp=Math.min(max,t.hp+3)
   }else nextOrder(e)
   return
  }
  case 'shelter':{
   if(t.inside.length<spec[t.kind].seats&&t.build===1){
    const alarm=e.alarm
    t.inside.push(e.id);e.host=t.id;stop(e);e.alarm=alarm
   }else if(e.alarm)resumeWork(e)
   else nextOrder(e)
   return
  }
  case 'trade':{
   const other=w.all.get(o.other!)
   if(!other||other.side!==side||other.kind!=='market'||other.build<1)return nextOrder(e)
   if(o.repeat){const amount=Math.max(1,Math.round(dist(t,other)*.67*(w.tech(side,'silk')?1.25:1)));const bonus=w.shipment(side,'gold',amount);w.fx('yield',e,e,side,'+'+(amount+bonus)+' 金');if(e.orders.length>1)return nextOrder(e)}
   o.repeat=true;o.to=pos(other);o.target=other.id;o.other=t.id
   return
  }
  case 'drop':{
   if(accepts(t,e)&&e.load>0){
    const bonus=w.structures.some(b=>b.kind==='hall'&&b.side===side&&b.inside.some(i=>w.all.get(i)?.kind==='liang'))
    const amount=e.load*(bonus?1.2:1)
    w.gain(side,e.bag,amount)
    w.fx('yield',e,e,side,'+'+Math.round(amount)+({wood:' 木',gold:' 金',stone:' 石',food:' 粮'})[e.bag])
    e.load=0
   }
   nextOrder(e);return
  }
 }
}
