import {barracks,recruits,permits} from '../game/bands'
import {ages,buildings,describe,elite,isSpecial,isHero,isStructure,resources,spec,techs,troops,requirements,type Kind,type Tech,type Unit,type Building,type Job} from '../game/catalog'
import {idle} from '../game/world'
import {blocked} from '../game/orders'
import {progressRate} from '../game/economy'
import {art,icon,type Icon} from './icons'
import {skills} from './deck'
import type {Client} from './state'
type Leaf=Tech|Kind|'advance'
const categories=['技艺','建筑','招募']
const allTech=Object.keys(techs) as Tech[]
const allUnits=troops.filter(k=>!isHero(k))
const items:Leaf[][]=[allTech,buildings.slice(),allUnits]
const emblems:Icon[]=['BookOpen','Tile','Formation']
const go=(cmd:string,content:string,cls='',disabled=false)=>'<button class="'+cls+'" data-cmd="study:'+cmd+'" '+(disabled?'disabled':'')+'>'+content+'</button>'
function venue(k:Leaf){
 if(k==='advance')return ['hall'] as Building[]
 if(k in techs)return [techs[k as Tech].at]
 if(isStructure(k as Kind))return []
 const unit=k as Unit
 if(isSpecial(unit))return [barracks(unit)]
 return buildings.filter(b=>spec[b].train.includes(unit))
}
const accessible=(u:Client,k:Leaf)=>isBuilding(k)||permits(u.game.options,1,k as Job)
const isBuilding=(k:Leaf):k is Building=>isStructure(k as Kind)
function inspect(u:Client,k:Leaf){
 const f=u.player,w=u.game,age=f.age
 const structure=isBuilding(k)
 const info=structure?spec[k]:describe(k as Job,age)
 const at=venue(k)
 const sites=w.structures.filter(e=>e.side===1&&e.build>=1&&at.includes(e.kind as Building)).sort((a,b)=>a.queue.length-b.queue.length)
 const ready=sites.find(e=>!blocked(w,e,k as Job))??sites[0]
 const pending=sites.find(e=>e.queue.some(q=>q.job===k))
 const built=structure?w.structures.filter(e=>e.side===1&&e.kind===k):[]
 const learned=k in techs&&f.tech.includes(k as Tech)
 const needed=requirements[k as Tech]??[]
 const missing=needed.filter(v=>!f.tech.includes(v))
 const reason=learned?'已掌握':k==='advance'&&age>=3?'城邑已达王都':info.age>age?'需要'+ages[info.age]:missing.length?'先掌握'+missing.map(j=>techs[j].name).join('、'):structure?(!w.afford(1,info.cost)?'物资不足':!w.units.some(e=>e.side===1&&e.kind==='worker'&&!e.host)?'需有在场百姓':''):!ready?'需建成'+at.map(b=>spec[b].name).join('或'):blocked(w,ready,k as Job)
 return {info,at,sites,ready,pending,built,learned,reason,needed,missing}
}
const emblem=(k:Leaf,n:number)=>k==='advance'?icon('ChevronsUp',n):k in techs?icon(skills[k as Tech],n):art(k as Kind)
function leaf(u:Client,k:Leaf){
 const {info,at,learned,pending,reason,built}=inspect(u,k)
 const status=learned?icon('Check',14):pending?icon('Hourglass',14):built.length?'<small>×'+built.length+'</small>':''
 const color=learned?'learned':pending?'queued':reason?'locked':'available'
 const label=k in spec?u.game.name(1,k as Kind):info.name
 const second=k in techs?spec[at[0]].name:isBuilding(k)?(built.length?'已有 '+built.length+' 座':'建造 '+info.time+' 秒'):spec[at[0]].name
 return go('see.'+k,emblem(k,21)+'<div><b>'+label+'</b><small>'+second+'</small></div>'+status,'leaf '+color+(k===u.leaf?' active':''))
}
function detail(u:Client){
 const k=u.leaf as Leaf,f=u.player,w=u.game
 const a=inspect(u,k)
 const {info,at,learned,reason,pending,built,needed,ready}=a
 const readOnly=!!u.film||w.result||u.workshop?.active
 const advancement=k==='advance',structure=isBuilding(k)
 const kind=k as Kind
 const title=advancement&&f.age>=3?'已至王都':k in spec?w.name(1,kind):info.name
 const pendingIndex=pending?.queue.findIndex(q=>q.job===k)
 const work=pending&&pendingIndex!==undefined?pending.queue[pendingIndex]:undefined
 const finish=advancement&&f.age>=3
 const sec=finish?0:Math.max(0,Math.ceil((info.time-(work?.done??0)/10)/(ready?progressRate(w,ready,k as Job):1)))
 const clues=(keys:Leaf[])=>'<div class="prereqs">'+keys.map(j=>go('see.'+j,emblem(j,14)+(j in techs?techs[j as Tech].name:spec[j as Kind].name)+(inspect(u,j).learned?' ✓':''),'edict')).join('')+'</div>'
 const children=allTech.filter(j=>accessible(u,j)&&requirements[j]?.includes(k as Tech))
 const cost=resources.filter(r=>info.cost[r]).map(r=>'<span class="'+((info.cost[r]||0)>f.stock[r]?'shortage':'')+'">'+art(r)+info.cost[r]+'</span>').join('')
 const details=advancement?f.age>0&&f.age<3?'<p>晋升还需 '+(f.age+1)+' 种郡城或更高阶段的已建建筑。</p>':'':k in techs?'':'<p>体力 '+w.max(1,kind)+(spec[kind].pop?' · 容纳 '+(spec[kind].pop+(k==='house'&&w.tech(1,'census')?2:0)):'')+'</p>'
 const site=structure?built[0]:(pending??ready)
 const training=structure?recruits(w.options,1,k):[]
 const promote=elite[kind]?.tech
 let order=''
 if(!readOnly&&!learned&&!finish){
  order=!pending||!(advancement||k in techs)?go('order',structure?'安排建造':advancement?'晋升城邑':k in techs?'开始研习':'招募一人','researchAction',!!reason):''
  if(pending)order+=go('cancel.'+pending.id+'.'+pendingIndex,'取消队列 · 退还用度','edict')
 }
 if(site)order+=go('locate.'+site.id,'定位'+spec[site.kind].name,'edict')
 return '<aside class="entryDetail"><div class="entryIcon">'+emblem(k,36)+'</div><h3>'+title+'</h3>'+
  '<p>'+(finish?'已开放全部阶段。':info.desc)+'</p>'+details+
  (finish?'':'<div class="costs">'+cost+'<span>'+icon('Hourglass',14)+sec+' 秒</span></div>')+
  (at.length?'<small>办理地点</small>'+clues(at):'')+
  (needed.length?'<small>前置技艺</small>'+clues(needed):'')+
  (children.length?'<small>后续技艺</small>'+clues(children):'')+
  (training.length?'<small>可招募</small>'+clues(training):'')+
  (promote?'<small>晋阶技艺</small>'+clues([promote]):'')+
  '<div class="actions"><p>'+(u.studyResponse||((pending?'队列第 '+(1+pendingIndex!)+' 项':reason||'可以办理')))+'</p>'+order+'</div></aside>'
}
export function research(u:Client){
 if(!accessible(u,u.leaf as Leaf))u.leaf='advance'
 const f=u.player,age=f.age
 const category=u.bookTab
 const nav=categories.map((name,i)=>go('tab.'+i,icon(emblems[i],17)+name,'edict'+(i===category?' gold':''))).join('')
 const bar=resources.map(r=>'<span>'+art(r)+Math.floor(f.stock[r]).toLocaleString()+'</span>').join('')
 const grid=ages.map((a,i)=>{
  const entries=items[category].filter(k=>accessible(u,k)&&k!=='advance'&&(k in techs?techs[k as Tech].age:spec[k as Kind].age)===i)
  const tiles=entries.map(k=>leaf(u,k)).join('')
  return '<section class="ageStep '+(i===age?'now':i<age?'past':'next')+'">'+
   '<h3><i>'+['壹','贰','叁','肆'][i]+'</i>'+a+'<small>'+(i<age?'已达':i===age?'当前':i===age+1?'下一阶':'')+'</small></h3>'+
   '<div class="leaves">'+(tiles||'<span class="emptyAge">沿用前阶</span>')+'</div></section>'
 }).join('')
 return '<div class="treeTools">'+nav+'<div class="stock">'+bar+'</div>'+go('see.advance',icon('ChevronsUp',16)+(age<3?'晋升'+ages[age+1]:'已至王都'),'edict'+(u.leaf==='advance'?' gold':''))+'</div>'+
 '<div class="study"><div class="studyFlow">'+grid+'</div>'+detail(u)+'</div>'+
 '<div class="treeLegend"><span>'+icon('Check',15)+' 掌握 '+f.tech.length+' / '+allTech.filter(j=>accessible(u,j)).length+'</span><span>'+icon('Hourglass',14)+' 队列中</span><span>点选条目可查看详情和办理条件</span></div>'
}
export function studyAction(u:Client,str:string,repaint:()=>void){
 const [cmd,x,y]=str.split('.'),w=u.game
 const k=u.leaf as Leaf
 const old=document.querySelector('.treeModal article')?.scrollTop??0
 const navigate=(j:Leaf)=>{
  u.leaf=j
  const next=items.findIndex(a=>a.includes(j))
  if(next>=0)u.bookTab=next
 }
 u.studyResponse=''
 if(cmd==='tab'){
  u.bookTab=+x
  u.leaf=items[+x].find(a=>accessible(u,a)&&!inspect(u,a).reason)??items[+x][0]
 }
 if(cmd==='see'&&accessible(u,x as Leaf))navigate(x as Leaf)
 if(cmd==='locate'){
  const e=w.all.get(+x)
  if(e){
   if(u.follow)u.toggleRide()
   if(u.session)u.session.tracking=false
   u.open('none');u.select([e],false,true);u.lens.goal=17
   return
  }
 }
 if(!u.film&&!u.workshop?.active&&!w.result){
  if(cmd==='order'){
   const {reason,sites}=inspect(u,k)
   if(!reason&&isBuilding(k)){
    const current=u.own.filter(e=>e.kind==='worker')
    const available=w.units.filter(e=>e.side===1&&!e.host&&e.kind==='worker')
    const workers=current.length?current:[available.find(idle)??available[0]]
    if(u.follow)u.toggleRide()
    u.open('none');u.select(workers);u.build=k;u.dirty++
    return
   }
   if(!reason){
    const r=u.dispatch({op:'action',name:'queue',ids:sites.map(e=>e.id),x:k})
    if(r.n)u.start()
    u.studyResponse=r.notice??'已加入队列'
   }
  }
  if(cmd==='cancel'){
   const a=w.all.get(+x)
   if(a?.queue[+y]?.job===k&&u.dispatch({op:'action',name:'cancel',ids:[+x],x:y}).n)u.studyResponse='已取消并退还用度'
  }
 }
 repaint()
 const article=document.querySelector('.treeModal article')
 if(article){
  if(innerWidth<=745&&cmd==='see')document.querySelector('.entryDetail')?.scrollIntoView({block:'start'})
  else if(cmd!=='tab')article.scrollTop=old
 }
}
