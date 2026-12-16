import {spec,describe,type Job,type Kind,type Tech} from '../game/catalog'
import {queuePlan} from '../game/production'
import {TICK,type Entity} from '../game/world'
import {skills} from './deck'
import {tip,icon,art} from './icons'
import type {Client} from './state'

type Item=ReturnType<typeof queuePlan>[number]
type Line={head:Item,owner:Entity,count:number,sites:Set<Entity>}
function lines(u:Client){
 const byJob=new Map<Job,Line>()
 for(const b of u.game.structures)if(b.side===1&&b.hp>0&&b.queue.length){
  for(const item of queuePlan(u.game,b)){
   const job=item.job
   const line=byJob.get(job)??{head:item,owner:b,count:0,sites:new Set<Entity>()}
   line.count++
   line.sites.add(b)
   if((!line.head.delay&&!!item.delay)||!!line.head.delay===!!item.delay&&item.due<line.head.due){
    line.head=item;line.owner=b
   }
   byJob.set(job,line)
  }
 }
 return byJob
}
export function focusQueue(u:Client,k:Job,all:boolean){
 const line=lines(u).get(k)
 if(!line){u.toast('该项已经完成');return}
 const group=all?[...line.sites].filter(e=>e!==line.owner):[]
 u.select([line.owner,...group],false,true)
 if(u.lens.goal>42)u.lens.goal=24
 if(line.head.delay)u.toast(line.head.delay==='人口已满'?'人口已满，建造民舍后会自动出场':'出口受阻，请移开周围的单位或建筑')
}
export function productionBar(u:Client){
 if(!u.production||u.follow||u.workshop?.active||u.film)return ''
 const jobs=[...lines(u).values()].sort((a,b)=>{
  const rank=(v:Line)=>v.head.delay?0:v.head.job==='advance'?1:v.head.job in spec?3:2
  return rank(a)-rank(b)||a.owner.id-b.owner.id||a.head.i-b.head.i
 })
 if(!jobs.length)return ''
 const max=innerWidth<650?3:innerWidth<880?4:6
 const details=jobs.slice(0,max).map(({head,owner,count,sites})=>{
  const k=head.job
  const title=(k in spec?u.game.name(1,k as Kind):describe(k,u.player.age).name)
  const image=k in spec?art(k as Kind):icon(k==='advance'?'ChevronsUp':skills[k as Tech],20)
  const time=Math.ceil(head.due/TICK)
  const detail=(head.delay||'预计 '+time+' 秒后完成首项')+' · '+spec[owner.kind].name+' #'+owner.id+'~点击定位，Shift 点击选中相关建筑。'
  return '<button class="workItem '+(head.delay?'jammed':head.i?'pending':'')+'" data-cmd="work:'+k+'" '+tip(title+' × '+count+' · '+sites.size+' 座',detail)+'>'+image+
   (count>1?'<b>×'+count+'</b>':'')+'<span>'+(head.delay?'受阻':time+'s')+'</span><i style="width:'+Math.floor(head.fraction*100)+'%"></i></button>'
 }).join('')
 const size=jobs.reduce((n,e)=>n+e.count,0)
 return details+'<button class="workAll" data-cmd="office:3" '+tip('全部生产队列 · '+size+' 项','在幕府查看、招募或取消。','F7')+'>'+icon('Rows3',14)+(jobs.length>max?'+'+(jobs.length-max):'')+'</button>'
}
