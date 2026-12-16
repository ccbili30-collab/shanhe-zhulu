import {solo} from '../assets'
import {inCouncil} from '../game/envoys'
import {bandChoices} from './bands'
import {bands} from '../game/bands'
import {ages,spec,techs} from '../game/catalog'
import {boardFor,fronts,regions} from '../game/geography'
import {times} from '../game/match'
import {codePattern,games,nickname,settings,tables,type Setting} from '../network/protocol'
import {art,icon,button,tip,type Icon} from './icons'
import type {Client} from './state'

const act=(cmd:string,body:string,ic?:Icon,bright=false,disabled=false)=>'<button class="line '+(bright?'bright':'')+'" data-cmd="'+cmd+'" '+(disabled?'disabled':'')+'>'+(ic?icon(ic,18):'')+body+'</button>'
const select=(k:string,t:string,opts:Record<string,string>,current:string|number,disabled=false)=>'<label>'+t+'<select id="table-'+k+'" '+(disabled?'disabled':'')+'>'+Object.entries(opts).map(([a,b])=>'<option value="'+a+'" '+(a===String(current)?'selected':'')+'>'+b+'</option>').join('')+'</select></label>'
const read=(name:string)=>document.getElementById('table-'+name) as HTMLInputElement
const flavors={bold:'险途',normal:'进取',calm:'从容'}
function fromForm(){
 const value=(k:string)=>read(k).value
 return settings({table:value('table'),region:value('region'),mode:value('mode'),age:+value('age'),difficulty:value('difficulty'),seed:+value('seed'),
  retinue:value('retinue')||undefined,rivalBand:value('table')==='coop'&&value('rivalBand')||undefined,
  swapStarts:read('swapStarts').checked,observe:read('observe').checked,cap:+value('cap'),minutes:+value('minutes')})
}
function configuration(s:Setting){
 const minutes=Object.fromEntries(times.map(t=>[t,t+' 分钟']))
 queueMicrotask(()=>{
  const box=document.getElementById('roomSettings')
  if(!box)return
  const start=document.getElementById('roomOrigin')!
  const update=()=>{
   const id=regions.find(r=>r===read('region').value)
   start.textContent='房主从'+boardFor(id,read('swapStarts').checked).HOME.name+'出发'
  }
  update()
  box.onchange=()=>{
   update()
   read('minutes').disabled=read('mode').value!=='race'
   const coop=read('table').value==='coop'
   read('difficulty').disabled=!coop;read('rivalBand').disabled=!coop
   if(!coop)read('rivalBand').value=''
  }
 })
 return '<div class="roomSettings" id="roomSettings">'+select('table','方式',tables,s.table)+
  select('region','战场',Object.fromEntries(regions.map(k=>[k,fronts[k].name])),s.region)+
  select('mode','规则',games,s.mode)+select('age','城邑',Object.fromEntries(ages.map((v,i)=>[i,v])),s.age)+
  select('difficulty','对手',flavors,s.difficulty,s.table!=='coop')+select('minutes','时限',minutes,s.minutes,s.mode!=='race')+
  select('cap','人口',{'100':'100','240':'240','500':'500'},s.cap)+
  '<label>种子<input id="table-seed" value="'+s.seed+'" inputmode="numeric" type="number" min="0" max="4294967295"></label>'+
  select('retinue','本方部曲',bandChoices,s.retinue??'')+
  select('rivalBand','电脑部曲',bandChoices,s.table==='coop'&&s.rivalBand||'',s.table!=='coop')+
  '<label class="watchChoice"><input id="table-swapStarts" type="checkbox" '+(s.swapStarts?'checked':'')+'>换边　·　<span id="roomOrigin"></span></label>'+
  '<label class="watchChoice"><input id="table-observe" type="checkbox" '+(s.observe?'checked':'')+'>允许观战　·　最多四席，跟随房主视野</label></div>'
}
function preview(s:Setting){
 const g=boardFor(s.region,s.swapStarts),coop=s.table==='coop'
 return '<div class="roomPreview"><div><small>'+tables[s.table]+'　·　'+fronts[s.region].name+'</small><b>'+g.HOME.name+' <i>'+icon(coop?'HeartHandshake':'Swords',26)+'</i> '+g.RIVAL.name+'</b></div><span>'+games[s.mode]+(s.mode==='race'?' '+s.minutes+' 分钟':'')+'　·　'+ages[s.age]+'　·　人口 '+s.cap+'　·　种子 '+s.seed+'</span></div>'
}
function identity(u:Client){
 const n=u.net
 return '<label class="nickname">称呼<input id="table-name" maxlength="12" autocomplete="off" value="'+n.nick+'" placeholder="'+(n.dialog==='host'?'玄德':'子龙')+'"></label>'
}
const closeText={leave:'离开这场演武并返回原局？对战进行中离开会认输，协力模式由房主继续。',close:'解散房间并返回原局？其他席位也将离开当前对局。',concede:'确认认输？本场演武将立即结束。'}
function prompt(u:Client){
 const n=u.net
 if(!n.confirm)return ''
 return '<div class="roomConfirm" role="alert"><span>'+closeText[n.confirm]+'</span>'+act('net:cancel','取消')+act('net:yes','确认',undefined,true)+'</div>'
}
const status=(u:Client)=>'<div role="status" class="roomStatus '+(u.net.error?'bad':'')+'">'+u.net.info+'</div>'
function bannerRack(u:Client){
 const n=u.net,l=n.lobby!,s=l.setting,duel=s.table==='duel'
 const pick=duel&&n.seat===2?s.rivalBand:s.retinue
 const f=pick?bands[pick]:undefined
 const edit=l.phase==='ready'&&!n.watching&&(duel||n.host)
 const rack=edit?'<div class="bannerRack" role="group" aria-label="选择本方部曲">'+['',...regions].map(r=>{
  const h=r?bands[r as keyof typeof bands]:undefined
  const name=h?.name??'本部常军',text=h?spec[h.unit].name+' · '+techs[h.book].name+'　'+h.perk:'保留全部通用兵种与技艺。'
  return '<button data-cmd="net:company.'+(r||'base')+'" aria-label="'+name+'" aria-pressed="'+((r||undefined)===pick)+'" title="'+name+'　'+text+'">'+art(h?.unit??'guard')+'<small>'+(h?.style??'本部')+'</small></button>'
 }).join('')+'</div>':''
 const description=f?'<b>'+f.name+'</b>　'+spec[f.unit].name+' · '+techs[f.book].name+'　'+f.perk:'<b>本部常军</b>　使用通用兵种与技艺。'
 const help=duel?'双方各选本方部曲。':'协作共用部曲，房主可在调整开局时选电脑部曲。'
 const enemy=duel?'':'<div class="machineCompany">电脑部曲　'+(s.rivalBand?bands[s.rivalBand].name:'本部常军')+'</div>'
 return '<section class="tableBands">'+rack+'<div class="teamLore">'+description+'</div>'+enemy+
  (l.phase==='ready'&&!n.watching?'<small>'+help+'改选后客将需重新准备。</small>':'')+'</section>'
}
function lobby(u:Client){
 const n=u.net,l=n.lobby!,s=l.setting,ready=l.phase==='ready'
 const team=l.members.filter(t=>t.seat).sort((a,b)=>a.seat-b.seat)
 const guests=l.members.filter(t=>!t.seat)
 const allies=s.table==='coop',g=boardFor(s.region,s.swapStarts)
 const seats=[1,2].map(i=>{
  const m=team.find(t=>t.seat===i)
  const label=i===1||allies?g.HOME.name:g.RIVAL.name
  const id=i===1||allies?s.retinue:s.rivalBand
  const sign=id?art(bands[id].unit):icon('Flag',22)
  return '<div class="roomChair '+(i===2&&!allies?'red':'')+'"><div>'+sign+'</div><span><b>'+(m?m.name:'等待加入')+(n.seat===i?' · 我':'')+'</b><small>'+label+'　'+(i===1?'房主':allies?'同盟':'对手')+(id?' · '+bands[id].name:'')+'</small></span><small>'+(m?!m.connected?'暂离':!ready?l.phase==='finished'?'已结算':'在场':m.ready?'已准备':'等待准备':'空席')+'</small></div>'
 }).join('')
 const observers=s.observe?'观战　'+(guests.map(t=>t.name).join('、')||'暂无观众'):'观战席已关闭'
 const leave=act('net:leave',n.host?'解散房间':'离开房间','LogOut')
 const duel=allies?'共用城池、府库与兵力，可各自亲临不同将领。按住 Alt 点击小地图，提醒同伴。':'两座城各有同样的四名将领。演武时己方穿青衣，对方穿红衣。'
 const start=n.host?act('net:start','开始演武','Play',true,!team[1]?.ready||!team[1]?.connected):
  n.watching?'':act('net:ready',team[1]?.ready?'取消准备':'准备就绪','ShieldCheck',true)
 const play=n.host?act('net:adjust','调整开局','SlidersHorizontal'):''
 const adjust=n.dialog==='host'&&n.host&&ready
 const code='<div class="roomCode" data-revision="'+l.revision+'"><span>房号 <strong>'+l.code+'</strong></span>'+button('net:copy','复制房号','BookMarked')+act('net:another','新窗口加入','SquareArrowOutUpRight')+'</div>'
 const controls=ready?play+start:act('close',l.phase==='finished'?'查看结算':'回到战场','Play',true)
 return code+(adjust?configuration(n.card):preview(s)+'<div class="roomSeats">'+seats+'</div>'+bannerRack(u)+'<div class="watchers">'+observers+'</div>'+
  '<p class="roomHelp">'+(n.watching?'观战席可自由移动镜头，跟随房主一方的视野。':duel)+(l.interrupted?'　有玩家断开，等待重连。':'')+'</p>')+
  status(u)+(prompt(u)||'<div class="roomActions">'+(adjust?act('net:cancelEdit','返回')+act('net:apply','保存设置','Check',true):
    leave+controls)+'</div>')
}
export function hall(u:Client){
 if(solo)return '<div class="roomSplash"><b>离线单机版</b><p>当前战局只在这台设备上运行。</p></div>'+
  '<h3>双人演武</h3><p>回到游戏文件夹，双击「联机逐鹿.command」。在打开的页面按 F10，可以创建房间、加入或观战。单机存档需要先导出，再到新页面导入。</p><nav>'+act('close','回到战场','Undo2',true)+'</nav>'
 const n=u.net
 if(n.status==='retry'||n.status==='dialing'){
  return '<div class="routeLoader" role="status">'+icon('Route',22)+' <span>'+n.info+'</span></div><nav>'+act('net:disconnect','返回原局','Undo2')+(n.status==='retry'?act('net:connect','立即重连','RefreshCw',true):'')+'</nav>'
 }
 if(n.lobby)return lobby(u)
 if(n.dialog==='host')return identity(u)+configuration(n.card)+status(u)+'<nav>'+act('net:home','返回','ChevronLeft')+act('net:create','创建房间','Flag',true)+'</nav>'
 if(n.dialog==='join')return identity(u)+'<label class="roomInput">六位房号<input id="table-code" value="'+n.invite+'" autocomplete="off" maxlength="6" placeholder="请输入房号"></label><p class="roomHelp">请和房主连接同一个演武场。选择观战无需占用第二个玩家席位。</p>'+status(u)+'<div class="roomActions">'+act('net:home','返回','ChevronLeft')+act('net:watch','观战','Eye')+act('net:enter','加入','LogOut',true)+'</div>'
 return '<div class="roomSplash"><b>会师蜀中</b><span>两城对弈　·　同心共守</span></div>'+
  '<nav>'+act('net:host','创建房间','Flag',true)+act('net:join','加入或观战','UsersRound')+'</nav>'+status(u)+
  '<p class="roomHelp">一人建房，另一人输入房号。也可从房间打开第二个窗口，在本机双人演武。原单机进度会保留到退出房间。</p>'+
  '<small>默认只限本机。联机服务未启动时，双击游戏文件夹中的「联机逐鹿.command」。</small>'
}

function actions(u:Client){
 const n=u.net
 return prompt(u)||'<nav>'+(n.canConcede?act('net:concede','认输','Flag'):'')+act('net:leave',n.host?'解散房间':'离开房间','LogOut')+'</nav>'
}
export function onlineMenu(u:Client){
 const n=u.net,l=n.lobby!
 const note=l.interrupted?'等待断线玩家重连':n.paused?'演武暂停':'菜单打开时，战局仍会继续'
 return '<p class="center">'+tables[l.setting.table]+'　·　房号 '+l.code+'　·　往返 '+n.ping+' ms<br>'+note+'</p><nav>'+
  act('close','回到战场','Play',true)+act('d:hall','查看房间','UsersRound')+
  (!n.watching?act('net:pause',n.paused?'继续演武':'暂停演武',n.paused?'Play':'Pause',false,l.interrupted):'')+
  (n.host?act('net:rate','速度 '+l.rate+'×','FastForward'):'')+
  act('d:tree','发展与技艺','BookOpen')+act('d:goal','本局目标','ScrollText')+
  (!n.watching?act('d:office','幕府调度','Columns3'):'')+
  (inCouncil(u.game)?act('d:envoys','国书与互市','HeartHandshake'):'')+act('d:counties','郡县与商路','Landmark')+act('d:market','锦市买卖','Coins')+act('d:calendar','天时与农收','CloudSun')+
  act('d:log','军情簿','Bell')+act('d:options','偏好设置','Settings')+act('d:help','操作指南','Keyboard')+'</nav>'+status(u)+actions(u)
}
export function netFinish(u:Client){
 const n=u.net
 return '<nav>'+(n.host?act('net:rematch','再来一局','RotateCcw',true)+act('net:reverse','换边再战','Shuffle'):act('d:hall','查看房间','UsersRound'))+
  act('net:download','导出演武录像','Download')+'</nav><div class="roomStatus" role="status">'+n.replay+'</div>'+actions(u)
}
export function networkStrip(u:Client){
 const n=u.net,l=n.lobby!
 const name=n.watching?'观战':n.cooperative?'协作':n.host?'房主':'客将'
 const handshake=n.cooperative&&!n.watching
 return '<div class="agenda roomStrip"><button data-cmd="hall" '+tip('演武房间','查看两席、房间设置和连接状态。'+(handshake?'按住 Alt 点击小地图，提醒同伴。':''),'F10')+'>'+
 icon(handshake?'HeartHandshake':n.watching?'Eye':'Swords',18)+'<b>'+name+'　'+l.code+'</b>'+icon('ChevronRight',14)+'</button>'+
 '<button data-cmd="goal"><i></i>'+games[l.setting.mode]+' · '+u.game.geo.HOME.name+'</button></div>'
}
export function handleNet(u:Client,x:string,repaint:()=>void){
 const n=u.net,l=n.lobby
 // Acknowledgements refer to the settings actually on screen. Network
 // state may already be one frame ahead of the dialogue.
 const revision=Number(document.querySelector<HTMLElement>('.roomCode')?.dataset.revision??l?.revision??0)
 if(x.startsWith('company.')){
  const band=regions.find(k=>k===x.slice(8))
  if(l?.phase==='ready'&&!n.watching&&(n.host||l.setting.table==='duel')&&(band||x==='company.base')){
   const current=n.host?l.setting.retinue:l.setting.rivalBand
   if(band!==current&&n.send({type:'company',band:band??null,revision})){
    for(const b of document.querySelectorAll<HTMLButtonElement>('.roomActions [data-cmd="net:start"],.roomActions [data-cmd="net:ready"]'))b.disabled=true
   }
  }
  return
 }
 switch(x){
 case 'home':case 'host':case 'join':case 'adjust':case 'cancelEdit':
  n.card={...(l?.setting??n.card)}
  n.dialog=x==='host'||x==='adjust'?'host':x==='join'?'join':'login'
  n.info='';n.error=false;n.confirm=undefined
  break
 case 'create':case 'enter':case 'watch':{
  const raw=read('name').value.trim()
  const name=nickname(raw||(x==='create'?'玄德':x==='watch'?'观澜':'子龙'))
  if(!name){n.notice('请用一至十二位文字、数字或空格作为称呼。',true);return}
  n.nick=name
  if(x==='create'){
   const s=fromForm()
   if(!s||!read('seed').value){n.notice('种子应为 0 到 4294967295 之间的整数。',true);return}
   n.card=s
   n.connect({type:'host',setting:s,name})
  }else{
   const code=read('code').value.trim().toUpperCase()
   if(!codePattern.test(code)){n.notice('请输入准确的六位房号。',true);return}
   n.invite=code
   n.connect({type:'join',code,name,observer:x==='watch'})
  }
  return
 }
 case 'apply':{
  const setting=fromForm()
  if(!setting||!read('seed').value){n.notice('种子应为 0 到 4294967295 之间的整数。',true);return}
  n.send({type:'settings',setting,revision});n.dialog='login';break
 }
 case 'ready':n.send({type:'ready',revision,value:!l?.members.find(t=>t.seat===2)?.ready});return
 case 'start':n.send({type:'start',revision});return
 case 'rematch':case 'reverse':case 'download':n.confirm=undefined;n.send({type:x});return
 case 'connect':n.connect();return
 case 'pause':n.toggle();return
 case 'rate':n.rate();return
 case 'another':if(l)window.open(location.origin+'/?room='+l.code,'_blank','noopener,noreferrer');return
 case 'copy':
  if(!l)return
  if(navigator.clipboard)void navigator.clipboard.writeText(l.code).then(()=>n.notice('房号已复制。')).catch(()=>n.notice('请手动复制房号 '+l.code))
  else n.notice('请手动复制房号 '+l.code)
  return
 case 'disconnect':n.leave();return
 case 'cancel':n.confirm=undefined;break
 case 'leave':n.confirm=n.host?'close':'leave';break
 case 'concede':n.confirm='concede';break
 case 'yes':{
  const choice=n.confirm
  n.confirm=undefined
  if(choice==='concede'&&n.canConcede)n.dispatch({op:'concede'})
  else if(choice==='leave'||choice==='close')n.leave()
  return
 }
 }
 repaint()
}
