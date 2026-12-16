import {boardFor,fronts,isNorthRegion as isRegion,type NorthRegion as Region} from '../game/geography'
import {access,bookCap,challenge,finished,freshLoad,goods,held,knownBooks,march,nextFront,openRoute,packages,provision,reinforcements,returnFrom,rosterCap,suggested,total,trials,tribute,used,volume,type Expedition,type Parcel,type Route,type Challenge} from '../game/north'
import {ages,columns,spec,techs} from '../game/catalog'
import {rank,ranks} from '../game/service'
import {seasons} from '../game/seasons'
import {rules,strategies} from '../game/match'
import {pTime,type World} from '../game/world'
import {art,icon,type Icon} from './icons'
import {roadChart} from './roadChart'
import type {Client} from './state'

export class Road {
 linked=new WeakSet<World>()
 plan=suggested(openRoute())
 focus:Region='chengdu'
 pane:'brief'|'prepare'|'register'='brief'
 current?:Region
 confirm?:'fresh'|'replace'|'retry'|'withdraw'
 warning=''
 fresh=false
 loading=false
 open(u:Client){
  const w=u.game,a=w.options.north,route=a?returnFrom(w):openRoute()
  this.loading=false
  this.current=a&&!w.result?a.region:undefined
  this.plan=a&&this.current?structuredClone(a):suggested(route,a&&w.result?.side===2?a.region:nextFront(route))
  this.focus=this.plan.region
  this.fresh=!a
  this.pane=finished(route)?'register':'brief'
  this.confirm=undefined;this.warning=''
 }
}
const choice=(x:string,t:string,active=false,disabled=false)=>'<button data-cmd="road:'+x+'" class="edict '+(active?'gold':'')+'" '+(disabled?'disabled':'')+'>'+t+'</button>'
const action=(x:string,t:string,ic:Icon,primary=false)=>'<button data-cmd="'+x+'" class="line '+(primary?'bright':'')+'">'+icon(ic,18)+t+'</button>'
const tag=(k:Region)=>trials[k].tag
function veterans(r:Route){
 const men=[...new Set(r.retinue)].map(k=>spec[k].name+' × '+r.retinue.filter(a=>a===k).length)
 return men.join('　')||'无'
}
function campHeader(f:Region,r:Route,current?:Region){
 const a=trials[f],b=boardFor(f)
 const badge=current===f?'交战中':held(r,f)?'已平定':access(r,f)?'未通':'可出师'
 return '<div class="campHead"><div><small>'+badge+'　·　'+fronts[f].name+'　·　'+seasons[a.first]+'</small><h3>'+a.title+'　'+b.HOME.name+icon('ArrowRight',21)+b.RIVAL.name+'</h3></div><i>'+rules[a.mode].name+'</i></div>'
}
function arrivals(e:Expedition){
 const msg=reinforcements(e),inc=tribute(e)
 const support=[inc.food?'粮 '+inc.food:'',inc.wood?'木 '+inc.wood:'',inc.gold?'金 '+inc.gold:''].filter(Boolean)
 return (support.length?'<div><b>每两分钟</b>'+support.join('　')+'</div>':'')+(msg.number?
  '<div><b>敌方增援</b>'+pTime(msg.turn)+'　预计 '+msg.number+' 人抵达</div>':'')
}
function earned(r:Route){
 const last=r.legs.at(-1)
 if(!last)return '首战军资 '+total(r)+' 点'
 return '军资 '+total(r)+'　·　基础 '+(2+ +(r.difficulty==='calm'))+'　已平定 +'+r.legs.length+(held(r,'fu')?'　商路 +1':'')+'　上战 +'+last.merit
}
function overview(u:Client){
 const d=u.road,e=d.plan,f=d.focus,r=e.route,a=trials[f]
 const won=r.legs.find(s=>s.region===f),here=f===d.current,lock=access(r,f)
 const active=here||(!lock&&!d.current)
 const message=won?'耗时 '+pTime(won.tick/10)+'　安定 '+won.towns+' 县　战后储备 '+won.wealth:
  here?'第 '+(r.legs.length+1)+' 战进行中　·　'+pTime(u.game.tick/10):lock||(!active?'本战结束后可以调动军队。':'')
 const settings=d.fresh?'<div class="roadLevel"><b>难度</b>'+Object.entries(challenge).map(([k,v])=>choice('level-'+k,v,k===r.difficulty)).join('')+'</div>':''
 const notes=f==='chengdu'?'拿下成都后，可走涪县、剑阁其中一路，也可先取两地再入汉中。':a.reward
 const plan=f===e.region?e:suggested(r,f)
 return campHeader(f,r,d.current)+'<p class="annals">'+a.story+'</p>'+
  '<div class="roadGoal"><b>'+icon('Flag',17)+' 战局目标</b>'+a.objective+'</div>'+
  '<div class="northIntel"><div><b>起始城邑</b>'+ages[a.age]+'　·　赤旗军'+strategies[a.strategy]+'</div>'+
  (won?'':arrivals(plan))+'<div><b>'+(won?'战果':'平定后')+'</b><span>'+notes+'</span></div></div>'+
  (message?'<div class="roadNote">'+message+'</div>':'')+settings+
  (active?'<div class="cargoOverview"><b>行装</b><span>'+goods.filter(k=>e.load[k]).map(k=>packages[k].name+' × '+e.load[k]).join('　')+(used(e.load)?'':'轻装出发')+'</span>'+choice('prepare',here?'查看':'调配')+'</div>':'')+
  (here?'<div class="roadTools">'+choice('retry','从本战开局重试')+(r.legs.length?choice('withdraw','撤回后方，重新选路'):'')+'</div>':'')
}
const drawings={farmers:'worker',cart:'trader',archers:'archer',horse:'rider',heal:'healer'} as const
function prepare(u:Client){
 const d=u.road,e=d.plan,f=e.region,r=e.route
 const left=total(r)-used(e.load)
 const editable=!d.current&&!finished(r)
 const learned=knownBooks(r,f)
 const troops=goods.map(k=>{
  const a=packages[k],n=e.load[k]
  return '<div class="parcel">'+art(drawings[k])+'<span><b>'+a.name+' <small>'+a.cost+' 军资</small></b><small>'+a.about+'</small></span>'+
   '<button data-cmd="road:less-'+k+'" aria-label="减少'+a.name+'" '+(!editable||n<=0?'disabled':'')+'>'+icon('Minus',16)+'</button><em>'+n+'</em>'+
   '<button data-cmd="road:more-'+k+'" aria-label="增加'+a.name+'" '+(!editable||n>=a.limit||left<a.cost?'disabled':'')+'>'+icon('Plus',16)+'</button></div>'
 }).join('')
 const books=learned.map((k,i)=>choice('book-'+i,techs[k].name,e.books.includes(k),!editable)).join('')
 return '<div class="prepareHead"><h3>'+tag(f)+'军资　余 '+left+' / '+total(r)+'</h3>'+(editable?choice('reset','重配')+choice('defaults','推荐'):'')+'</div><small>'+earned(r)+'</small>'+
  '<div class="parcels">'+troops+'</div><div class="roadBooks"><b>随行技艺　'+e.books.length+' / '+bookCap(r)+'</b>'+
  (books?'<div>'+books+'</div>':'<small>战后会收录已研究的技艺。下次可携带符合起始城邑等级的项目。</small>')+'</div>'+
  '<small>本战剩余军资不结转。下一战按已平定地区和本战表现重新核算。</small>'
}
function ledger(r:Route){
 const totalTime=r.legs.reduce((n,g)=>n+g.tick,0)/10
 const done=finished(r)
 const text=done?(r.legs.length===5?'两路皆通。家书循着来时路越过剑阁，回到了成都。':'旌旗已至长安。山道间还有未归的城，你的北征就此写入新史。'):'每平定一地，后续每战军资加 1。上战安定两县、结余物资合计 2,400，各为下战增加 1 点。'
 return '<div class="ledger"><h3>'+(done?'克定关中':'行军簿')+'　·　'+r.legs.length+' 地</h3><p>'+text+'</p>'+
  '<div class="legList">'+r.legs.map(l=>'<div><b>'+tag(l.region)+'</b><em>'+pTime(l.tick/10)+'</em><span>安定 '+l.towns+' 县　击破 '+l.kills+'　损失 '+l.lost+'</span></div>').join('')+'</div>'+
  '<div class="roadNote">'+challenge[r.difficulty]+'　·　胜局共 '+pTime(totalTime)+'　·　败退 '+r.losses+' 次</div>'+
  '<p>将领保留功勋和已选才能，休整后归队。按骑军、方士、弓手、长戟卫、步卒、斥候，从生还者中各选一人，循环至 '+rosterCap(r)+' 名。</p>'+
  '<small>书库　'+(r.library.map(k=>techs[k].name).join('、')||'未收录')+'</small></div>'
}
function portraits(r:Route){
 return '<div class="journeyRoster">'+columns.map(k=>{
  const e=r.services[k]
  return '<div>'+art(k)+'<span><b>'+spec[k].name+'</b><small>'+ranks[rank(e)]+' · '+Math.floor(e.earned)+'</small></span></div>'
 }).join('')+'</div>'
}
const cautions={
 fresh:'重新从成都规划。出师后将替换北征专用存档，当前进度可先存入普通存档。',
 replace:'这次出师会替换本机的北征专用存档。其他手动存档继续保留。',
 retry:'用同一套行装重开本战，替换北征进度。先前胜局仍然保留。',
 withdraw:'本战记作一次败退，退回选路。出师后将替换北征进度。'
}
export function roadDialog(u:Client){
 const d=u.road,e=d.plan,r=e.route,w=u.game,meta=u.vault.meta.north
 if(d.loading)return '<div class="routeLoader" role="status">'+icon('History',24)+' 读取北征存档…</div>'
 const end=finished(r),active=!!d.current,chosen=trials[e.region]
 const register=d.pane==='register'
 const returning=!w.options.north&&meta
 const primary=active?action('close','返回战场','Play',true):end?action('road:fresh','另起北征','RotateCcw',true):
  access(r,d.focus)?action('road:recommend','查看可选战场','MapPinned',true):
   action('road:depart','出师'+chosen.tag,'Flag',true)
 const warn=d.confirm?'<div class="campaignWarning" role="alert"><span>'+cautions[d.confirm]+'</span>'+choice('cancel','取消')+choice('accept','确认',true)+'</div>':''
 const help=returning?'上次在'+fronts[meta.region??'chengdu'].name+'　'+pTime(meta.tick/10):active?'每 90 游戏秒保留进度，失去全部府衙即败退。':end?'可从专用存档查看此行的战绩。':d.fresh?'新战局会替换当前对局，请先保存要保留的进度。':'出师后更新北征专用存档，普通存档保留。'
 return '<div class="roadBody"><section class="marchMap">'+roadChart(r,d.focus,d.current)+
  portraits(r)+'<div class="remnants"><b>随军旧部　'+r.retinue.length+' / '+rosterCap(r)+'</b><span>'+veterans(r)+'</span></div></section>'+
  '<section class="roadSheet"><div class="roadTabs">'+choice('brief','军议',d.pane==='brief')+choice('prepare','调配',d.pane==='prepare',end)+choice('register','行记',register)+'</div>'+
   '<div class="roadContent">'+(register?ledger(r):d.pane==='prepare'?prepare(u):overview(u))+'</div></section></div>'+
  '<div class="chartSource">公开试玩版 · 城镇位置、山川、战事和路线均为游戏设计。</div>'+
  (warn||'<div class="marchFooter"><div>'+(d.warning||help)+'</div>'+
    (returning?action('road:resume','续上次北征','History',true):!end&&w.options.north&&!d.fresh?action('road:fresh','另起北征','RotateCcw'):action('d:save','存档','Save'))+
    primary+'</div>')
}
export function roadFinish(u:Client){
 const w=u.game,r=returnFrom(w),win=w.result?.side===1,over=finished(r),f=w.options.north!.region
 const message=over?'自成都至长安，已有 '+r.legs.length+' 处战场写入行记。':
  win?'本战留下 '+r.retinue.length+' 名旧部。下一战可调配 '+total(r)+' 点军资。':'此前的战果、旧部和功勋保留。可重新调配，也可选择其他已通的战场。'
 return '<div class="marchResult"><div><b>'+icon('Map',18)+'　北征 · '+(over?'克定关中':win?tag(f)+'已定':'收军')+'</b><small>'+message+'</small></div>'+
  action('d:road',over?'北征行记':win?'继续北征':'重整旗鼓','ArrowRight',true)+'</div>'
}
function launch(u:Client,e:Expedition){
 u.reset(march(e))
 u.road.linked.add(u.game)
 u.mission=true
 void u.save('north')
 u.toast('北征 · '+trials[e.region].tag+'　点击左上角查看目标和后方补给。',3600)
}
export function roadAction(u:Client,s:string,repaint:()=>void){
 const d=u.road,e=d.plan,r=e.route,w=u.game
 if(d.loading)return
 const [a,k]=s.split('-')
 d.warning=''
 if(d.confirm&&a!=='accept'&&a!=='cancel'){d.confirm=undefined;repaint();return}
 if(a==='accept'){
  const c=d.confirm
  d.confirm=undefined
  if(c==='fresh'){
   d.fresh=true;d.plan=suggested(openRoute());d.focus='chengdu';d.current=undefined;d.pane='brief'
  }
  if(c==='replace')return launch(u,e)
  if(c==='retry'&&w.options.north)return launch(u,w.options.north)
  if(c==='withdraw'){
   const prior=returnFrom(w)
   prior.losses++
   d.plan=suggested(prior);d.focus=d.plan.region;d.current=undefined;d.pane='brief'
  }
  repaint();return
 }
 d.confirm=undefined
 if(a==='resume'){
  if(d.loading)return
  d.loading=true;repaint()
  void u.load('north',()=>d.loading&&u.menu==='road').then(ok=>{
   d.loading=false
   if(ok){u.road.linked.add(u.game);if(u.game.result)u.open('road')}
   else if(u.menu==='road'){d.warning='未能读取北征专用存档。';repaint()}
  });return
 }
 if(a==='fresh'||a==='retry'||a==='withdraw')d.confirm=a
 if(a==='depart'&&!d.current&&!access(r,d.focus)&&e.region===d.focus){
  if((d.fresh||!d.linked.has(w))&&(u.vault.meta.north||u.vault.pending.has('north')))d.confirm='replace'
  else return launch(u,e)
 }
 if(a==='brief'||a==='prepare'||a==='register'){
  d.pane=a
  if(a==='prepare')d.focus=e.region
 }
 if(a==='level'&&d.fresh&&Object.hasOwn(challenge,k)){
  d.plan=suggested(openRoute(k as Challenge));d.focus='chengdu'
 }
 if(a==='pick'&&isRegion(k)||a==='recommend'){
  const f=a==='recommend'?nextFront(r):k as Region
  if(!d.current&&!access(r,f)&&f!==e.region)d.plan=suggested(r,f)
  d.focus=f;d.pane=finished(r)&&f==='wei'?'register':'brief'
 }
 if(!d.current&&!finished(r)){
  if(a==='book')volume(e,Number(k))
  if(a==='reset')e.load=freshLoad()
  if(a==='defaults')d.plan=suggested(r,e.region)
  if((a==='less'||a==='more')&&goods.includes(k as Parcel))provision(e,k as Parcel,a==='more'?1:-1)
 }
 repaint()
}
