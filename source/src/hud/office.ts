import {isMandate,mandate,mandates,townLimit} from '../game/settlement'
import {queuePlan} from '../game/production'
import {recruits} from '../game/bands'
import {columns,buildings,troops,spec,describe,resources,label,type Hero} from '../game/catalog'
import {blocked,priceText} from '../game/orders'
import {idle,resOf,soldier,type Entity} from '../game/world'
import {dist2} from '../game/land'
import {gift,remaining} from '../game/heroes'
import {empty,rank,ranks,unspent,returning,talents,thresholds,type Talent} from '../game/service'
import {art,icon,type Icon} from './icons'
import type {Client} from './state'

export const departments=['将领','民生','军务','营造'] as const
const symbols:Icon[]=['Crown','Wheat','Formation','Hammer']
const roles=['主公','武将','军师','武将']
const groups={idle:'空闲',food:'采粮',wood:'伐木',stone:'采石',gold:'采金',build:'营造',busy:'其他',safe:'驻守'}
type Group=keyof typeof groups
const titles=Object.keys(groups) as Group[]
const menuButton=(key:string,text:string,cls='',off=false,title='')=>'<button class="edict '+cls+'" data-cmd="office:'+key+'" '+(off?'disabled':'')+(title?' title="'+title+'"':'')+'>'+text+'</button>'
export function offices(u:Client){
 const h=u.office
 const tabs=departments.map((k,i)=>menuButton('tab.'+i,icon(symbols[i],16)+k,h===i?'gold':'')).join('')
 const stock=resources.map(k=>'<span>'+art(k)+Math.floor(u.player.stock[k]).toLocaleString()+'</span>').join('')
 const local=u.game.options.retinue||u.game.options.rivalBand?'<button class="edict levyBook" data-cmd="d:bands">'+icon('Formation',16)+'六路部曲</button>':''
 const rival=u.game.options.rivals?'<button class="edict redRegister" data-cmd="d:rivals">'+icon('BookOpen',15)+'赤旗四将</button>':''
 return '<div class="officeNav">'+tabs+'</div><div class="officeStock">'+stock+'<span>'+icon('UsersRound',17)+' '+u.game.counts[1]+' / '+u.game.limits[1]+'</span>'+local+rival+'</div>'+
 '<section class="officeContent">'+[commanders,labor,army,production][h](u)+'</section><div class="dispatchResult" role="status">'+(u.officeResponse||'调度时暂停，关闭幕府后执行指令。')+'</div>'
}

const halls=(u:Client)=>u.game.structures.filter(e=>e.side===1&&e.kind==='hall'&&e.build===1).sort((a,b)=>a.queue.length-b.queue.length||dist2(a,u.game.geo.HOME)-dist2(b,u.game.geo.HOME))
function commanders(u:Client){
 const w=u.game,origin=halls(u)[0]
 const cards=columns.map((k,i)=>{
  const e=u.heroes.find(a=>a.kind===k)
  const s=spec[k],v=u.player.roster?.[k]??empty(),r=rank(v),points=unspent(v)
  const earned=v.earned,next=thresholds[r+1]??thresholds[r]
  const last=thresholds[r]
  const task=returning(w,1,k)
  const title=roles[i]+' · '+ranks[r]
  const cd=e?remaining(w,e):0
  const health=e?Math.ceil(e.hp)+' / '+w.max(1,e.kind):task?'迎还中':'退阵休养'
  const status=e?.host?'驻守'+spec[w.all.get(e.host)!.kind].name:health
  const ability=gift(k)!
  const ribbon=Object.entries(talents).map(([j,t])=>{
   const seen=v.talents.includes(j as Talent)
   return menuButton('learn.'+k+'.'+j,seen?icon('Check',12)+t.name:t.name,seen?'learned':points?'can':'',seen||points===0,t.desc)
  }).join('')
  const job=task?.queue.find(q=>q.job===k)
  const eta=job?Math.ceil((s.time*10-job.done)/10):s.time
  const reason=origin?blocked(w,origin,k):'没有建成的府衙'
  const show=e?menuButton('focus.'+(e.host||e.id),icon('Focus',15)+' 定位')+
    (e.host?menuButton('leave.'+e.host+'.'+e.id,'出驻'):menuButton('ride.'+k,icon('Horse',16)+' 亲临'))+
    menuButton('ability.'+e.id,cd?cd+' 秒':ability.name,'gold',!!cd||!!e.host&&k!=='liang',ability.desc):
    task?menuButton('focus.'+task.id,'定位府衙 · 还需训练 '+eta+' 秒'):(menuButton('restore.'+k,'迎还 · '+eta+' 秒','gold',!!reason)+'<small>'+priceText(s.cost)+(reason?' · '+reason:'')+'</small>')
  return '<section class="appointment '+(!e?'absent':'')+'"><div class="officer">'+art(k)+'<div><h3>'+s.name+'<small>'+title+'</small></h3><p>'+status+'　·　'+ability.name+'</p>'+
   '<div class="level"><i style="width:'+(next===last?100:(earned-last)*100/(next-last))+'%"></i></div><small>功勋 '+earned+' / '+next+(points?'　可选 '+points+' 项':'')+'</small></div></div><p>'+s.desc+'</p><div class="changes">'+ribbon+'</div><div class="manage">'+show+'</div></section>'
 }).join('')
 return '<div class="appointments">'+cards+'</div><p class="explain">施令、交战和医治积累功勋。每次晋阶可择一项才能，本局保留。将领退阵后可在府衙迎还。'+Object.values(talents).map(t=>'<b>'+t.name+'</b> '+t.desc).join(' ')+'</p>'
}
function civilians(u:Client){
 const result=Object.fromEntries(titles.map(k=>[k,[] as Entity[]])) as Record<Group,Entity[]>
 for(const e of u.game.units){
  if(e.side!==1||e.kind!=='worker'||e.hp<=0)continue
  const order=e.orders[0]
  let k:Group
  if(e.host)k='safe'
  else if(!order)k=idle(e)?'idle':'busy'
  else if(order.act==='repair'||order.act==='build')k='build'
  else if(order.act==='drop'||order.act==='work'){
   const o=e.orders.find(o=>o.act==='work')
   const target=o?u.game.item(o.target):undefined
   k=o?.resource??(target?resOf(target):e.bag)
  }else k='busy'
  result[k].push(e)
 }
 return result
}
function priorities(u:Client){
 const w=u.game,adviser=mandate(w,1),active=u.player.auto||w.options.pilot
 const sites=w.structures.filter(e=>e.side===1&&e.kind==='hall')
 const stock=w.teams[1].stock
 const plan=Object.entries(mandates).map(([k,v])=>menuButton('plan.'+k,v.name,active&&adviser===k?'gold':'',false,v.note)).join('')
 const towns=sites.map((b,i)=>{
  const workers=w.units.filter(e=>e.side===1&&e.kind==='worker'&&!e.host&&dist2(b,e)<15**2).length
  const name=dist2(w.geo.HOME,b)<16**2?w.geo.HOME.name:'外城 '+(i+1)
  const status=b.build<1?'营造 '+Math.round(b.build*100)+'%':'附近 '+workers+' 人'
  return menuButton('focus.'+b.id,icon('MapPin',14)+name+'<small>'+status+'</small>','address')
 }).join('')
 const deficit='木差 '+Math.max(0,Math.ceil((spec.hall.cost.wood??0)-stock.wood))+'　石差 '+Math.max(0,Math.ceil((spec.hall.cost.stone??0)-stock.stone))
 const recovery=w.options.mode==='free'&&!sites.length?'　重建所需 '+deficit:''
 const hint=active?mandates[adviser].note+(adviser==='expand'?' 当前发展阶段最多筹建 '+townLimit(w,1)+' 座府衙。':''):'选择方略后托管内政。你仍可自行调度百姓和军队。'
 return '<div class="administration"><div class="mandates"><h3>'+icon('Feather',18)+' 施政</h3>'+plan+menuButton('plan.manual','亲理',active?'':'gold',!!w.options.pilot,'收回内政调度权')+'</div><p>'+hint+recovery+'</p><div class="settlements">'+towns+'</div></div>'
}
function labor(u:Client){
 const w=u.game,teams=civilians(u)
 const n=titles.reduce((v,k)=>v+teams[k].length,0)
 const home=halls(u)[0]
 const stats=titles.map(k=>menuButton('workers.'+k,'<small>'+groups[k]+'</small><b>'+teams[k].length+'</b>','counter',!teams[k].length)).join('')
 const from=u.source as Group
 const resourcesPanel=resources.map(r=>{
  const group=teams[r]
  const income=Math.floor(u.player.stats.earned[r])
  const load=Math.ceil(group.filter(a=>a.bag===r).reduce((v,a)=>v+a.load,0))
  return '<section>'+art(r)+'<h3>'+label[r]+'</h3><p>入库 '+income+' · 携带 '+load+'</p><div class="level"><i style="width:'+group.length*100/Math.max(1,n)+'%"></i></div><div class="manage">'+[1,5,0].map(cnt=>menuButton('assign.'+r+'.'+cnt,cnt?'调 '+cnt+' 人':'全调','',from===r||!teams[from].length||cnt>teams[from].length)).join('')+'</div></section>'
 }).join('')
 const pick=titles.slice(0,5).map(k=>menuButton('from.'+k,groups[k]+' '+teams[k].length,from===k?'gold':'')).join('')
 const wagons=w.units.filter(e=>e.side===1&&['trader','fisher','ferry'].includes(e.kind)).length
 return priorities(u)+'<div class="boxRow">'+stats+'</div><h3>调配百姓 <small>从以下工种调出</small></h3><div class="changes">'+pick+'</div><div class="resourceBoard">'+resourcesPanel+'</div><div class="manage">'+menuButton('auto',u.player.auto?'收回内政':'托管内政',u.player.auto?'gold':'',!home)+menuButton('reseed',u.player.replant?'关闭续种':'自动续种','',!home)+menuButton('open.hall','选中府衙','',!home)+'</div><p>共 '+n+' 名百姓，另有 '+wagons+' 支商队和民船。上方人数可点选。入库总量包含赋纳和其他入库来源。正在营造、驻守的百姓不会被抽调。'+(u.player.auto?'幕府将继续按物资需求调配百姓。':'')+'</p>'
}
const soldiers=(u:Client,k:string)=>u.game.units.filter(e=>e.side===1&&e.kind===k&&e.hp>0)
const selectArmy=(u:Client)=>u.game.units.filter(e=>e.side===1&&soldier(e)&&!e.host&&e.hp>0)
function army(u:Client){
 const units=selectArmy(u)
 const cards=troops.map(k=>{
  const a=soldiers(u,k)
  if(!a.length||!soldier(a[0]))return ''
  const active=a.filter(e=>!e.host),hurt=active.filter(e=>e.hp<u.game.max(1,k)),rest=active.filter(idle)
  return '<section>'+art(k)+'<h3>'+u.game.name(1,k)+' <b>'+a.length+'</b></h3><p>在外 '+active.length+'　驻守 '+(a.length-active.length)+'</p><div class="manage">'+menuButton('force.'+k+'.all','在外','',!active.length)+menuButton('force.'+k+'.idle','空闲 '+rest.length,'',!rest.length)+menuButton('force.'+k+'.hurt','受伤 '+hurt.length,'',!hurt.length)+'</div></section>'
 }).join('')
 const garrisons=u.game.people.filter(a=>a.side===1&&a.inside.length)
 return '<div class="manage">'+menuButton('army.all','在外全军 '+units.length,'gold',!units.length)+menuButton('army.idle','空闲 '+units.filter(idle).length,'',!units.some(idle))+menuButton('army.wounded','全部受伤部队','',!units.some(a=>a.hp<u.game.max(1,a.kind)))+'</div><div class="resourceBoard">'+cards+'</div>'+(garrisons.length?'<h3>驻地与船只</h3><div class="changes">'+garrisons.map(e=>menuButton('focus.'+e.id,spec[e.kind].name+' '+e.inside.length+' / '+spec[e.kind].seats)).join('')+'</div>':'')+'<p>选中后返回战场，可按 Ctrl 或 ⌘ 加数字编队。驻守人员须先撤出。</p>'
}
const facilities=(u:Client,k?:string)=>u.game.structures.filter(e=>e.side===1&&e.build===1&&(!k||e.kind===k))
function production(u:Client){
 const sites=facilities(u)
 const operating=sites.filter(e=>e.queue.length||e.loop)
 const constructing=u.game.structures.filter(e=>e.side===1&&e.build<1)
 const eligible=buildings.filter(k=>sites.some(e=>e.kind===k)&&spec[k].train.length)
 const choices=eligible.map(k=>{
  const group=sites.filter(a=>a.kind===k)
  const train=recruits(u.game.options,1,k).map(j=>{
   const reason=group.map(e=>blocked(u.game,e,j)).every(Boolean)?blocked(u.game,group[0],j):''
   return menuButton('queue.'+k+'.'+j,art(j)+u.game.name(1,j),'',!!reason,priceText(spec[j].cost)+' · '+spec[j].time+' 秒 '+reason)
  }).join('')
  return '<section>'+menuButton('open.'+k,art(k)+spec[k].name+' × '+group.length,'head')+'<div class="changes">'+train+'</div></section>'
 }).join('')
 const queues=operating.map(b=>{
  const jobs=queuePlan(u.game,b).map((v,i)=>{
   const s=describe(v.job,u.player.age)
   const eta=Math.ceil(v.due/10)
   return menuButton('cancel.'+b.id+'.'+i,s.name+' '+(v.delay||eta+'秒')+icon('X',12),'',false,'取消并退还资源')
  }).join('')
  return '<div class="changes">'+menuButton('focus.'+b.id,spec[b.kind].name+' #'+b.id)+(b.loop?menuButton('loop.'+b.id+'.'+b.loop,icon('Repeat2',13)+spec[b.loop].name,'gold',false,'停止自动招募'):'')+jobs+'</div>'
 }).join('')
 return '<h3>招募 <small>按预计完工时间自动分配，队列显示累计等待时间</small></h3><div class="facilities">'+choices+'</div><h3>队列 · '+operating.length+' 座</h3><div class="ordersTable">'+(queues||'<p>暂时没有招募与研习项目。</p>')+'</div><h3>在建 · '+constructing.length+' 座</h3><div class="changes">'+constructing.map(b=>menuButton('focus.'+b.id,spec[b.kind].name+' '+Math.floor(b.build*100)+'%')).join('')+'</div>'
}
export function handleOffice(u:Client,action:string,repaint:()=>void){
 const [cmd,x,y]=action.split('.'),w=u.game
 u.officeResponse=''
 const show=()=>{
  const old=document.querySelector('.modal article')?.scrollTop??0
  repaint()
  const next=document.querySelector('.modal article')
  if(next&&cmd!=='tab')next.scrollTop=old
 }
 const pick=(list:Entity[])=>{
  if(!list.length)return
  if(u.follow)u.toggleRide()
  u.open('none');u.select(list,false,true);u.lens.goal=18
 }
 if(cmd==='tab'){u.office=+x;show();return}
 if(cmd==='focus'){const e=w.all.get(+x);if(e)pick([e]);return}
 if(cmd==='ride'){u.open('none');u.toggleRide(x);return}
 if(cmd==='workers'){pick(Array.from(new Set(civilians(u)[x as Group].map(a=>w.all.get(a.host)??a))));return}
 if(cmd==='open'){pick(facilities(u,x));return}
 if(cmd==='army'||cmd==='force'){
  const kind=cmd==='army'?x:y
  const list=(cmd==='army'?selectArmy(u):soldiers(u,x)).filter(e=>!e.host&&(kind==='all'||(kind==='idle'?idle(e):e.hp<w.max(1,e.kind))))
  pick(list);return
 }
 if(cmd==='from'){u.source=x;show();return}
 if(u.film||u.workshop?.active||w.result)return
 const base=halls(u)[0]
 const act=(name:import('../game/dispatch').Operation,ids:number[],x?:string)=>{
  const r=u.dispatch({op:'action',name,ids,x})
  u.officeResponse=r.notice??(r.n?'已下达指令':'未能执行')
  if(r.n)u.start()
 }
 if(cmd==='plan'&&(isMandate(x)||x==='manual')){
  const r=u.dispatch({op:'mandate',plan:x})
  u.officeResponse=r.notice??''
  if(r.n)u.start()
 }
 if(cmd==='restore'&&base)act('queue',[base.id],x)
 if(cmd==='queue')act('queue',facilities(u,x).map(e=>e.id),y)
 if(cmd==='cancel'||cmd==='loop')act(cmd,[+x],y)
 if(cmd==='ability')act('gift',[+x],x)
 if(cmd==='leave')act('out',[+x],y)
 if((cmd==='auto'||cmd==='reseed')&&base)act(cmd,[base.id])
 if(cmd==='learn'){
  const r=u.dispatch({op:'appoint',hero:x as Hero,talent:y as Talent})
  u.officeResponse=r.n?spec[x as Hero].name+' · '+talents[y as Talent].name:r.notice??''
 }
 if(cmd==='assign'){
  const pool=civilians(u)[u.source as Group].sort((a,b)=>a.load-b.load)
  if(pool.length&&u.source!==x)act('gather',pool.slice(0,+y||pool.length).map(e=>e.id),x)
 }
 show()
}
