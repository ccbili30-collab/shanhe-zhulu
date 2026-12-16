import {negotiate,type Diplomacy} from './envoys'
import {mandates,isMandate,type Mandate} from './settlement'
import {bestSite,prioritize} from './production'
import {deal,setLimit,type Good,type Limit} from './market'
import {appoint,type Talent} from './service'
import type {Hero} from './catalog'
import {assign,resumeFlock,type HerdOrder} from './grazing'
import {canPilot,maneuver,type Gesture} from './maneuver'
import {mount,signal,type Drive,type Signal} from './ride'
import {connect,decree,type Decree} from './counties'
/** Game commands are data. The HUD, recorded matches and scripted opponents
 * use this same entry point and the same resource and ownership checks. */
import {spec,isStructure,isBoat,type Job,type Res,type Building} from './catalog'
import {nearestWork,returnGoods,workOrder} from './economy'
import type {Game} from './game'
import {ability} from './heroes'
import {type Point} from './land'
import {cancel,closest,deploy,issue,make,place,queue,replace,setOrder,soundBell,stop,toggleLoop,type Intent} from './orders'
import {TICK,idle,soldier,type Entity,type Formation,type Side,type Stance} from './world'

export const actions=['gate','gift','gather','stance','trim','clearRally','stop','scout','return','loop','queue','priority','cancel','replant','buy','sell','auto','reseed','bell','out','resume','seek','remove','call'] as const
export type Operation=typeof actions[number]
export type Command=HerdOrder|Diplomacy
 |{op:'order',ids:number[],p:Point,id:number,intent:Intent,append?:boolean,formation?:Formation,heading?:number,keepPace?:boolean}
 |{op:'build',ids:number[],kind:Building,plan:Point[],append:boolean,turn:number}
 |{op:'action',ids:number[],name:Operation,x?:string,shift?:boolean}
 |{op:'regent',pilot:boolean}
 |{op:'mandate',plan:Mandate|'manual'}
 |{op:'market',key:Good,buy:boolean,lots:number}
 |{op:'limit',key:Good,order:Limit|null}
 |{op:'trade',ids:number[],i:number}
 |{op:'county',i:number,order:Decree}
 |{op:'manual',id:number}
 |({op:'drive'}&Drive)
 |{op:'appoint',hero:Hero,talent:Talent}
 |{op:'mount'}
 |{op:'maneuver',key:Gesture,yaw:number}
 |{op:'concede'}
 |{op:'signal',group:number,order:Signal,p:Point,yaw:number}
export type Response={n:number,notice?:string}
const fail=(notice?:string):Response=>({n:0,notice})
const done=(n=1,notice?:string):Response=>({n,notice})
export function dispatch(w:Game,cmd:Command,s:Side=1,seat:Side=s):Response{
 if(w.result)return fail('对局已结束')
 if(cmd.op==='concede'){
  if(!w.options.table)return fail()
  w.result={side:s===1?2:1,tick:w.tick,reason:w.capital(s).name+'一方认输'}
  return done()
 }
 if(cmd.op==='treat')return negotiate(w,cmd,s)
 if(cmd.op==='herd'||cmd.op==='pasture')return assign(w,s,cmd)
 if(cmd.op==='regent'){
  if(s!==1||w.options.table||w.options.mode!=='free'||!w.renewal||typeof cmd.pilot!=='boolean')return fail()
  w.options.pilot=cmd.pilot
  if(cmd.pilot&&w.options.difficulty==='learn'){
   w.options.difficulty='normal'
   for(const i of [1,2] as const)w.teams[i].nextWave=w.tick+180*TICK
  }
  if(!cmd.pilot)w.teams[1].auto=false
  return done(1,cmd.pilot?'双方自治 · 已下达的命令会继续执行':'已接管军政 · 原有命令继续执行')
 }
 if(cmd.op==='mandate'){
  const team=w.teams[s]
  if(cmd.plan==='manual'){
   if(w.options.pilot)return fail(w.renewal?'请先在乡里志里接管军政':'请先在造境里关闭双方自治')
   team.auto=false
   return done(1,'已收回内政调度权')
  }
  if(!isMandate(cmd.plan))return fail('没有这条施政方略')
  team.mandate=cmd.plan;team.auto=true
  return done(1,'幕府主持内政 · '+mandates[cmd.plan].name)
 }
 if(cmd.op==='market')return deal(w,s,cmd.key,cmd.buy,cmd.lots)
 if(cmd.op==='limit')return setLimit(w,s,cmd.key,cmd.order)?done(1,cmd.order?'委托已挂出':'委托已撤销'):fail('市集或委托条件无效')
 if(cmd.op==='appoint'){
  return appoint(w,s,cmd.hero,cmd.talent)?done():fail('暂无可用功勋或已习得')
 }
 if(cmd.op==='county'){
  const reason=decree(w,s,cmd.i,cmd.order)
  return reason?fail(reason):done()
 }
 const m=w.controller(seat)
 const other=w.controller(seat===1?2:1)
 if(cmd.op==='manual'){
  if(!cmd.id){w.control(seat);return done()}
  if(other?.id===cmd.id)return fail('另一位主公正在亲临这名将领')
  const lord=w.all.get(cmd.id)
  if(!lord||lord.side!==s||!canPilot(w,lord)||lord.host||lord.hp<=0)return fail('所选将领须在场上才能亲临')
  stop(lord);resumeFlock(w,lord)
  w.control(seat,{id:lord.id,x:0,z:0,yaw:lord.angle,attack:false,pace:0,running:false})
  return done()
 }
 if(cmd.op==='mount'||cmd.op==='signal'||cmd.op==='maneuver'){
  const hero=m&&w.all.get(m.id)
  if(!hero||hero.side!==s||hero.host||hero.hp<=0)return fail()
  if(cmd.op==='signal')return signal(w,hero,cmd.group,cmd.order,cmd.p,cmd.yaw)
  if(cmd.op==='maneuver'){
   const why=maneuver(w,hero,cmd.key,cmd.yaw)
   return why?fail(why):done()
  }
  const err=mount(w,hero)
  if(err)return fail(err)
  m!.pace=0;m!.running=false
  return done()
 }
 if(cmd.op==='drive'){
  if(!m||w.all.get(m.id)?.side!==s)return fail()
  const {x,z,yaw,attack,sprint,lock}=cmd
  Object.assign(m,{x,z,yaw,attack,sprint,lock});return done()
 }
 const list=cmd.ids.map(i=>w.all.get(i)).filter((a):a is Entity=>!!a&&a.hp>0&&!a.host&&a.side===s&&a.id!==other?.id)
 const e=list[0],team=w.teams[s]
 if(cmd.op==='trade'){
  const n=connect(w,s,cmd.i,list)
  return n?done(n,'已派出 '+n+' 支商队'):fail('请检查市集、商路与县邑归属')
 }
 if(cmd.op==='order'){
  if(!e)return fail('先选择己方单位')
  const target=w.item(cmd.id)
  if(target&&'side'in target&&target.side!==s&&!w.visible(target,s))return fail('目标已离开视野')
  if(w.armistice&&(cmd.intent==='fight'||cmd.intent==='convert'||target&&'side'in target&&target.side!==s&&['smart','march'].includes(cmd.intent)))return fail('停战期间不可交战或劝降')
  const n=issue(w,list,cmd.p,target,cmd.intent,cmd.append,cmd.formation,cmd.heading,cmd.keepPace)
  if(cmd.intent==='cross')return n?done(n,'已调渡船接应 '+n+' 人，满载后分批往返'):fail('请选中陆上人员，并备好空闲渡船')
  if(!n)return fail(cmd.intent==='smart'?'无法执行，请检查目的地或单位类型':'请选择合适的目标')
  return done(n)
 }
 if(cmd.op==='build'){
  let n=0,notice=''
  for(const p of cmd.plan){
   const reason=place(w,s,cmd.kind,p,list,cmd.append||n>0,cmd.turn)
   if(!reason)n++;else notice=reason
  }
  return {n,notice}
 }
 const {name,x='',shift}=cmd
 const workers=()=>w.units.filter(a=>a.kind==='worker'&&a.side===s&&!a.host&&a.hp>0)
 if(name==='gift'){
  const hero=w.all.get(+x)
  if(!hero||hero.side!==s||hero.id===other?.id)return fail()
  const reason=ability(w,hero)
  return reason?fail(reason):done()
 }
 if(name==='gather'){
  const selected=list.filter(a=>a.kind==='worker')
  const group=shift||!selected.length?workers().filter(idle):selected
  if(!group.length)return fail('请选中百姓，或等待有空闲百姓')
  let n=0
  for(const a of group){
   const job=nearestWork(w,a,x as Res,a,60)
   if(job){setOrder(a,workOrder(job));n++}
  }
  return n?done(n,'已安排 '+n+' 名百姓采集'):fail('周围没有可采集的此类资源')
 }
 if(!e)return fail('请先选择己方单位')
 switch(name){
  case 'gate':{
   const gates=list.filter(a=>a.kind==='gate'&&a.build===1)
   if(!gates.length)return fail('请选择建成的城门')
   const close=gates.some(b=>!b.locked)
   if(close&&gates.some(b=>w.units.some(a=>!a.host&&Math.abs(a.x-b.x)<=1.5&&Math.abs(a.z-b.z)<=1.5)))return fail('门洞中有人，请先移开')
   for(const b of gates){b.locked=close;w.mark(b)}
   return done(gates.length,close?'城门已闭锁':'城门恢复自动通行')
  }
  case 'stance':
   for(const a of list){a.stance=x as Stance;a.aim=0}
   return done(list.length)
  case 'trim':{
   let n=0
   for(const e of list)if(e.orders.length>1){e.orders.pop();n++}
   return n?done(n,'已撤回 '+n+' 个队尾指令'):fail('没有待执行的指令')
  }
  case 'clearRally':
   for(const b of list)b.rally=undefined
   return done(list.length,'已清除集结点')
  case 'stop':for(const a of list)if(!isStructure(a.kind))stop(a);return done()
  case 'scout':for(const a of list)if(!isStructure(a.kind))setOrder(a,make('scout',a));return done()
  case 'return':for(const a of list)if(a.kind==='worker'||a.kind==='fisher')returnGoods(w,a,false);return done()
  case 'loop':{
   const n=toggleLoop(w,list,x as Job)
   if(!n)return fail('发展阶段不足或无法招募')
   return done(Math.abs(n),n>0?'已开自动招募，资源或人口不足时等待':'自动招募已关闭，当前队列保留')
  }
  case 'queue':{
   let n=0,notice=''
   for(let i=0;i<(shift?5:1);i++){
    const q=bestSite(w,list,x as Job)??e
    notice=queue(w,q,x as Job)
    if(notice)break
    n++
   }
   return {n,notice}
  }
  case 'priority':return prioritize(e,+x)?done(1,'已调至队首，原进度保留'):fail('该项目已在队首或已完成')
  case 'cancel':if(!e.queue[+x])return fail();cancel(w,e,+x);return done()
  case 'replant':return replace(w,e)?done():fail('补种需要 '+w.seedCost(e.side)+' 木材')
  case 'buy':case 'sell':return deal(w,s,x as Res,name==='buy',shift?5:1)
  case 'auto':
   if(e.kind!=='hall')return fail()
   if(w.options.pilot)return fail(w.renewal?'请先在乡里志里接管军政':'请先在造境里关闭双方自治')
   team.auto=!team.auto
   return done(1,team.auto?'内政交由幕府调度':'已收回内政调度权')
  case 'reseed':team.replant=!team.replant;return done()
  case 'bell':{
   const n=soundBell(w,e)
   if(!n)return fail('没有可召集的百姓，或府衙已满')
   return done(Math.abs(n),n>0?'召集 '+n+' 名百姓入府避难':-n+' 名百姓已恢复原有工作')
  }
  case 'out':return deploy(w,e,undefined,x?+x:undefined)?done():fail('附近没有可用的出口')
  case 'resume':{
   const a=closest(e,workers(),b=>!b.orders.some(o=>o.target===e.id)&&w.nav.canApproach(b,e,s,spec[e.kind].size,.91))
   if(!a||!isStructure(e.kind))return fail('没有可调派的百姓')
   setOrder(a,make('repair',e,e.id));return done()
  }
  case 'seek':{
   if(e.kind!=='liang'&&e.kind!=='healer')return fail()
   const a=closest(e,w.nodes.values(),n=>n.kind==='relic'&&w.visible(n,s))
   if(!a)return fail('尚未发现汉印')
   setOrder(e,make('relic',a,a.id));return done()
  }
  case 'remove':
   for(const a of list)if(spec[a.kind].size){if(a.build<1)w.pay(s,spec[a.kind].cost,-(1-a.build));a.hp=0}
   w.removeDead();return done()
  case 'call':{
   const army=w.units.filter(a=>a.side===s&&!a.host&&a!==e&&!w.controlled(a.id)&&soldier(a)&&!isBoat(a.kind))
   const n=issue(w,army,e,e,'follow')
   return n?done(n,'已令 '+n+' 人跟随'):fail('没有可跟随的陆军')
  }
 }
}
