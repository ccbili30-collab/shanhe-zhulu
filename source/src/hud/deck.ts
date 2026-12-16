import {recruits,permits} from '../game/bands'
import {queuePlan,bestSite} from '../game/production'
import {quote,goods as merchandise} from '../game/market'
import {progressRate} from '../game/economy'
import {recoverable} from '../game/service'
import {gift,remaining} from '../game/heroes'
import {ages,isBoat,buildings,isRival,columns,describe,goods,isStructure,label,mobile,nodeNames,spec,techs,type Kind,type Job,type Tech,type Res} from '../game/catalog'
import {blocked,assists,priceText} from '../game/orders'
import {soldier,type Entity,type Action} from '../game/world'
import {Client,formations,stances} from './state'
import {icon,keycap,art,tip,corner,type Icon} from './icons'
type Command={id:string,name:string,i?:Icon,image?:Kind|Res,desc?:string,key?:string,disabled?:string,active?:boolean,prime?:boolean,loop?:boolean}
const back:Command={id:'back',name:'返回',i:'Undo2',key:'Esc'}
export const actName:Record<Action|'cross',string>={tend:'领牧',board:'接渡',cross:'渡江',walk:'移动',march:'进军',fight:'交战',follow:'跟随',patrol:'巡逻',work:'采集',drop:'交存',build:'建造',repair:'修复',shelter:'驻守',heal:'治疗',trade:'通商',relic:'寻印',unload:'下船',scout:'探图',convert:'招降',exchange:'县商'}
export const skills:Record<Tech,Icon>={till:'Wheat',saw:'Trees',mine:'Pickaxe',carry:'Boxes',drill:'ShieldCheck',craft:'Anvil',armor:'Shield',sight:'ScanEye',horse:'Horse',masonry:'Hammer',medicine:'HeartPulse',levy:'Wheat',nets:'Ship',canals:'Wheat',silk:'Coins',sails:'Navigation',hospice:'HeartPulse',census:'UsersRound',beacon:'Flame',script:'BookOpen',veterans:'ShieldCheck',phalanx:'Formation',court:'Crown',levyTraining:'UserRoundPlus',archers:'BowArrow',cavaliers:'Horse',siege:'Boxes',fleet:'Ship',contracts:'Coins',polders:'Wheat',uplands:'Trees',redoubt:'Shield',grazing:'Horse',slipway:'Ship'}
const role=(k:Kind)=>({liubei:'主公',liang:'军师',zhao:'武将',zhang:'武将',escort:'护卫',farmer:'步军',ranger:'远程',sapper:'守军',horsebow:'骑射',clipper:'水师',worker:'民生',guard:'步军',pike:'步军',archer:'远程',rider:'骑军',healer:'辅佐',engine:'器械',scout:'侦察',fisher:'水师',ferry:'水师',barge:'水师',trader:'民生'} as Record<string,string>)[k]??'城建'
function commandCard(x:Command){
 const data=x.image?art(x.image,'face'):icon(x.i!,23)
 return '<button data-cmd="'+x.id+'" class="cmd'+(x.active?' on':'')+(x.prime?' prime':'')+(x.disabled?' dim':'')+(x.image?' illustrated':'')+'" '+tip(x.name,(x.desc??'')+(x.disabled?'~'+x.disabled:''),x.key)+'>'+data+'<span>'+x.name+'</span>'+(x.loop?'<i class="loopMark">'+icon('Repeat2',15)+'</i>':'')+(x.key&&x.key!=='Esc'?keycap(x.key):'')+'</button>'
}
export function commands(u:Client):Command[]{
 const actions=actionList(u)
 if(actions.length<=10)return actions
 const pages=Math.ceil(actions.length/9),p=Math.min(u.page,pages-1)
 return [...actions.slice(p*9,p*9+9),{id:'page:'+((p+1)%pages),name:'翻页 '+(p+1)+'/'+pages,i:'ChevronRight'}]
}
function actionList(u:Client):Command[]{
 const list=u.own,e=list[0],w=u.game,t=u.player
 if(!e&&w.options.rivals&&u.list.some(a=>isRival(a.kind)&&w.visible(a)))return [{id:'rivals',name:'四将',i:'BookOpen',desc:'查看赤旗四将的职守和能力。',prime:true}]
 if(!e||u.film)return []
 const a:Command[]=[]
 const push=(id:string,name:string,i:Icon,desc='',key='',active=false,prime=false)=>a.push({id,name,i,desc,key,active,prime})
 if(u.sub==='stances'){
  for(const k of Object.keys(stances) as (keyof typeof stances)[]){
   push('stance:'+k,stances[k],({free:'Swords',guard:'Shield',hold:'ShieldCheck',peace:'ShieldOff'} as const)[k],({free:'主动接敌并追击。',guard:'小范围迎战，结束后返回原位。',hold:'仅对射程内目标作战。',peace:'不主动迎战。'})[k],'',e.stance===k)
  }
  return [...a,back]
 }
 if(u.sub==='formations'){
  for(const k of Object.keys(formations) as (keyof typeof formations)[])push('formation:'+k,formations[k],({line:'Rows3',box:'Grid2X2',spread:'Expand',wedge:'Triangle'} as const)[k],'下次移动时使用。','',k===u.formation)
  push('pace',u.keepPace?'齐步':'各速','Footprints','齐步时，移动、进军和巡逻按照最慢同类地面或水面单位的速度出发。交战时恢复各自速度。','C',u.keepPace)
  return [...a,back]
 }
 if(u.sub==='plan'||u.sub==='military'){
  const page=u.sub==='plan'
  const inds=page?[1,2,3,0,8,9,15,14]:[4,5,6,7,10,11,12,13]
  inds.forEach((n,i)=>{
   const k=buildings[n],s=spec[k]
   a.push({id:'build:'+k,name:s.name,image:k,desc:priceText(s.cost)+' · '+s.time+' 秒~'+s.desc,key:'QWERTYUI'[i],
    disabled:t.age<s.age?'需要'+ages[s.age]:!w.afford(1,s.cost)?'资源不足':''})
  })
  push(page?'sub:military':'sub:plan',page?'军务':'民生',page?'Swords':'House','切换建筑类别','B')
  return [...a,back]
 }
 if(u.sub==='trade'){
  for(const buy of [true,false])for(const r of merchandise){
   const amt=quote(w,r,buy).total,bulk=quote(w,r,buy,5).total
   a.push({id:(buy?'buy:':'sell:')+r,name:(buy?'买 ':'卖 ')+amt,image:r,desc:(buy?'花费 '+amt+' 金铢，购入 100 ':'卖出 100 ')+label[r]+(buy?'':'，获得 '+amt+' 金铢')+'。~按住 Shift 交易 500 份，共 '+bulk+' 金铢。',disabled:buy?t.stock.gold<amt?'金铢不足':'':t.stock[r]<100?label[r]+'不足':''})
  }
  push('market','锦市','HandCoins','批量交易，设置自动委托，查阅最近成交。','L')
  return [...a,back]
 }
 if(u.sub==='inside'){
  push('out','全部撤出','LogOut')
  for(const id of e.inside){
   const j=w.all.get(id)!
   if(j)a.push({id:'out:'+id,name:spec[j.kind].name,image:j.kind,desc:'令其离开驻地 · 体力 '+Math.ceil(j.hp)+' / '+w.max(1,j.kind)})
  }
  return [...a,back]
 }
 if(isStructure(e.kind)){
  const k=e.kind,s=spec[k]
  if(e.build<1)return [{id:'resume',name:'增派百姓',i:'Hammer',desc:'调来最近的百姓协力修建。'},{id:'demolish',name:'取消建造',i:'Trash2',desc:'收回未完成部分的物资。'}]
  const train=(job:Job,key:string)=>{
   const info=describe(job,t.age)
   const image=job in spec?job as Kind:undefined
   a.push({id:'queue:'+job,name:image?w.name(1,image):info.name,image,i:job==='advance'?'ChevronsUp':skills[job as Tech],desc:priceText(info.cost)+' · '+Math.ceil(info.time/progressRate(w,e,job))+' 秒~'+info.desc+(image?'~按住 Shift 连续招募 5 人。右键切换自动招募。':''),key,disabled:list.length>1&&bestSite(w,list,job)?'':blocked(w,e,job),prime:job==='advance',loop:e.loop===job})
  }
  for(const [i,j] of recruits(w.options,e.side,e.kind).entries())train(j,'QWER'[i])
  if(k==='hall'&&t.age<3)train('advance','U')
  if(k==='hall'&&columns.some(j=>recoverable(w,1,j)))push('office:0','迎还','Crown','在幕府迎还退阵的将领。','F7',false,true)
  for(const j of Object.keys(techs) as Tech[])if(permits(w.options,e.side,j)&&techs[j].at===k&&!t.tech.includes(j))train(j,'QWERTYIO'[a.length])
  if(k==='gate')push('gate',e.locked?'开门':'闭锁',e.locked?'LogOut':'Shield','开放时友军可通过，闭锁时阻止所有人员通过。','G',!!e.locked)
  if(k==='market'){push('sub:trade','买卖','Coins','在市集买入或卖出物资。','B');push('market','锦市','HandCoins','行情、批量买卖与自动委托。','L')}
  if(k==='field'&&!e.left)push('replant','补种','Wheat','花费 '+w.seedCost(1)+' 木材重新播种。')
  if(k==='field'||k==='depot'||k==='hall')push('reseed','续种','RefreshCw','田地收尽后自动扣除 '+w.seedCost(1)+' 木材补种。','',t.replant)
  if(s.train.length)push('rally','集结','Flag','右键地图指定去向，右键资源可派新百姓前往采集。右键本按钮取消集结点。','F',!!e.rally)
  if(k==='hall'){
   const alarm=w.units.some(a=>a.alarm?.hall===e.id)
   push('bell',alarm?'复工':'鸣金','Bell','召集附近百姓入府避难，再点一次恢复工作。','G',alarm)
  }
  const advisor=e.inside.map(i=>w.all.get(i)).find(a=>a?.kind==='liang')
  if(advisor){const cd=remaining(w,advisor);a.push({id:'gift:'+advisor.id,name:cd?cd+' 秒':'劝农',i:'Wheat',desc:gift('liang')!.desc,prime:true,disabled:cd?'冷却中':''})}
  if(e.inside.length)push('sub:inside','驻军 '+e.inside.length,'UsersRound','查看或派出驻军。')
  if(k==='hall')push('auto','托管','Feather','由内政助手调度百姓、建造和发展。军队仍由你指挥。','',t.auto)
  if(e.hp<w.max(1,k))push('resume','修复','Hammer','调最近的百姓修复建筑。')
  push('demolish','拆除','Trash2','拆除已选建筑，无法恢复。')
  return a
 }
 const farm=list.some(e=>e.kind==='worker'),war=list.some(soldier)
 const ability=gift(e.kind)
 if(ability&&list.length===1){
  const cd=remaining(w,e)
  push('office:0','幕府','Columns3','查看功勋与才能，调度百姓和部队。','F7')
  a.push({id:'gift:'+e.id,name:cd?cd+' 秒':ability.name,i:e.kind==='liubei'?'Crown':e.kind==='liang'?'Wheat':e.kind==='zhao'?'Horse':'Flame',desc:ability.desc+'~冷却 '+ability.cool+' 秒。',key:'R',prime:true,disabled:cd?'冷却中':''})
 }
 if(farm){
  push('sub:plan','建造','Hammer','选择民生建筑，放到地图上。','B',false,true)
  push('sub:military','军务','Castle','建造军营、望楼与城墙。','V')
  push('act:repair','修复','Anvil','点击受损的己方建筑。','R')
  push('return','交存','Package','将现有收获送往最近的仓廪。','D')
 }else if(e.kind==='trader'){
  push('counties','通县','HandCoins','选择自治或己方县邑，往返市集并获取金铢。','B',false,true)
 }else if(e.kind==='ferry'){
  push('act:unload','靠岸','Ship','选择岸边目的地，抵达后全员下船。','D')
  if(e.inside.length)push('sub:inside','乘员 '+e.inside.length,'UsersRound','查看乘员，靠岸后可逐一离船。')
 }else if(assists(e)&&list.length===1){
  push('act:convert','招降','HeartHandshake','点击普通敌方单位，保持 8 秒接触使其归附。','C')
  push('seek','寻印','Seal','取回最近的可见汉印。需有学宫供奉。','X')
 }
 if(!isBoat(e.kind)&&w.units.some(a=>a.side===1&&a.kind==='ferry'))push('act:cross','渡江','Ship','选定对岸目的地，空渡船会靠岸接人，分批转运并自动下船。','⇧G')
 if(war&&!farm){
  push('act:march','进军','Swords','向目的地进发，途中主动迎战。左键拖动可指定阵形朝向。','A',false,true)
  push('act:patrol','巡逻','Route','在起点与目标间往返。按住 Shift 追加多个巡逻点，松开后按 Esc 结束选点。','P')
 }
 push('act:walk','移动','Footprints','前往指定地点，也可直接右键地图。','M')
 push('stop','停止','Hand','清除已选单位的指令。','S')
 if(!isBoat(e.kind))push('act:shelter','驻守','Castle','令所选人员进入府衙、望楼、城塞、民舍或渡船。','G')
 if(war){
  push('sub:stances','姿态','Shield',stances[e.stance],'T')
  push('sub:formations','阵形','Formation','当前使用'+formations[u.formation]+(u.keepPace?' · 齐步':' · 各速'),'F')
 }
 if(!farm&&a.length<9)push('act:follow','跟随','Flag','紧随指定友军。多名随从会在后方展开，Shift 追加命令可在会合后转场。','W')
 if(!farm&&a.length<10)push('scout','探索','Compass','自动前往尚未探明的区域。','E')
 if(war&&a.length<10)push('all','全军','UsersRound','选中所有未驻守的陆军与水军。','Z')
 return a
}
function itinerary(u:Client,e:Entity,many:boolean){
 const total=e.orders.length
 if(u.film||!total||e.side!==1||isStructure(e.kind)||total===1&&!u.showRoutes&&!u.viewLead)return ''
 const n=innerWidth<=880?5:6
 const route=e.orders.slice(0,n).map((o,i)=>{
  const how=actName[o.act]
  const title=(many?'首位 · ':'')+u.game.name(e.side,e.kind)+' · '+(i+1)+' / '+total
  return '<button class="order phase" data-cmd="phase:'+i+'" '+tip(title,how+'，点击定位。按住 Shift 查看路径。')+'><small>'+(i+1)+'</small>'+how+'</button>'
 }).join('')
 const rest=total>n?'<button class="order phase" data-cmd="phase:'+(total-1)+'" '+tip('定位队尾','其余 '+(total-n)+' 项指令。')+'>+'+(total-n)+'</button>':''
 const trim=total>1?'<button class="order phase" data-cmd="trim" '+tip('撤回队尾','每名已选单位各撤回最后一个待执行指令，保留当前任务。','Shift + 退格')+'>'+icon('Undo2',17)+'</button>':''
 return route+rest+trim
}
export function deck(u:Client){
 const g=u.game,units=u.list,e=units[0],n=g.nodes.get([...u.selected][0]),many=units.length>1
 let summary=''
 if(n){
  const r=goods[n.kind]
  summary=art(r,'portrait')+'<div class="info"><h3>'+nodeNames[n.kind]+'</h3><b>'+label[r]+' '+Math.ceil(g.stockAt(n))+(g.visible(n)?'':' · 上次探明')+'</b><small>'+(n.kind==='relic'?'方士可取回供奉':n.kind==='fish'?'派渔舟前往捕捞':'选中百姓后右键采集')+'</small></div>'
 }else if(e){
  const k=e.kind,s=spec[k]
  const status=e.side===2&&isRival(k)?gift(k)!.name:e.build<1?'修建中 '+Math.floor(e.build*100)+'%':e.queue.length?describe(e.queue[0].job,g.teams[e.side].age).name:e.loop?'自动招募中':
   k==='gate'?(e.locked?'闭锁':'自动通行'):k==='field'?'余粮 '+Math.ceil(e.left):e.aim?'交战中':e.orders.length?actName[e.orders[0].act]:isStructure(k)?s.seats?'驻守 '+e.inside.length+'/'+s.seats:k==='wonder'&&e.until?pTimeLocal(e.until-g.tick):'运转中':'待命'
  const hp=units.reduce((v,a)=>v+a.hp,0),total=units.reduce((v,a)=>v+g.max(a.side,a.kind),0)
  const header='<h3 class="'+(many?'multi':'')+'">'+ (e.id===u.viewLead?icon('Eye',14):'')+(many?units.length+(isStructure(k)?' 座':' 人'):g.name(e.side,k))+'<em class="'+(e.side===2?'enemy':'')+'">'+(e.side===2?'敌方':e.supported&&!many?'商行护卫':many&&!isStructure(k)?formations[u.formation]+(u.keepPace?' · 齐步':''):role(k))+'</em></h3>'
  const life='<div class="life '+(e.side===2?'enemy':'')+'"><i style="width:'+Math.min(100,100*hp/total)+'%"></i><b>'+Math.ceil(hp)+' / '+total+'</b></div>'
  const stats='<div class="stats">'+(s.power?icon('Swords',14)+g.power(e):'')+icon('Shield',14)+g.armor(e)+(g.range(e)>2?icon('Target',14)+g.range(e):'')+(e.load?icon('Package',14)+Math.ceil(e.load)+label[e.bag]:'')+'<small>'+status+'</small></div>'
  const kinds=Array.from(new Set(units.map(a=>a.kind)))
  const members='<div class="members">'+kinds.map(j=>'<button data-cmd="only:'+j+'" '+tip(spec[j].name,'仅选中此类，按住 Shift 移除此类。')+'>'+art(j)+'<b>'+units.filter(a=>a.kind===j).length+'</b></button>').join('')+'</div>'
  summary='<button class="portrait" data-cmd="focus" '+tip(s.name,s.desc+(mobile(k)&&e.side===1?'~Shift 点击可随行。':''),'Y')+'>'+art(k)+'</button><div class="info">'+header+life+(many?members:stats)+'</div>'
 }else if(u.film){
  return ''
 }else{
  summary='<div class="empty"><b>建安十九年 · '+g.geo.HOME.name+'</b><small>点击选择　拖动框选　右键下令</small></div>'
 }
 const actions=commands(u)
 const cards=actions.map(commandCard).join('')
 const queue=e&&mobile(e.kind)?itinerary(u,e,many):e?.side===1?queuePlan(g,e).map((a,i)=>{
  const job=describe(a.job,u.player.age)
  const f=a.fraction
  return '<button class="order" data-cmd="cancel:'+i+'" '+tip(job.name,(a.delay||'预计 '+Math.ceil(a.due/10)+' 秒完成')+'。点击取消并退还全部花费。'+(i?'~Shift 点击可调至队首，已有进度保留。':''))+'>'+(a.job in spec?art(a.job as Kind):icon('Hourglass',18))+'<b style="width:'+f*100+'%"></b>'+(i===0?'<span>'+(a.delay?'受阻':Math.ceil(a.due/10)+'s')+'</span>':'')+'</button>'
 }).join(''):''
 return '<div id="deck" class="lacquer '+(cards?'':'short')+'">'+corner+'<div class="summary">'+summary+'</div>'+(cards?'<div class="commands '+(actions.length<6?'single':'')+'">'+cards+'</div>':'')+(queue?'<div class="orders">'+queue+'</div>':'')+'</div>'
}

const pTimeLocal=(v:number)=>Math.ceil(Math.max(0,v)/10)+' 秒'
