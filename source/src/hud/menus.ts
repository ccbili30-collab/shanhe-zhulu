import {postPanel,answerLetter} from './envoys'
import {inCouncil} from '../game/envoys'
import {pastureAction,pasturePanel} from './pasture'
import {shelf,scenarioAction} from './scenarios'
import {authorPanel,authorAction} from './author'
import {playGoals} from './scriptGoals'
import {canRetry} from './scriptFile'
import {hall,onlineMenu,netFinish,handleNet} from './hall'
import {roadDialog,roadAction,roadFinish} from './north'
import {setupMatch,startMatch} from './setup'
import {objective,rules} from '../game/match'
import {boardFor,fronts,subtitle,terrainNote} from '../game/geography'
import {market,dealAction} from './market'
import {research,studyAction} from './research'
import {report} from './report'
import {almanac} from './almanac'
import {lightLabels} from '../view/lamps'
import {contingency,lookupBand} from './bands'
import {rivals,locateRival} from './rivals'
import {annalsDialog,annalAction} from './annals'
import {offices,handleOffice} from './office'
import {book,brief,conclusion,bookAction} from './campaign'
import {council,councilAction} from './counties'
import {tapeAction} from './theater'
import {validate} from './vault'
import {Client,type Menu} from './state'
import {button,corner,icon,type Icon} from './icons'
import {ages} from '../game/catalog'
import {pTime,type Side} from '../game/world'
const titles:Record<Menu,string>={envoys:'国书 · 通好与互市',pasture:'牧野 · 羊群与牧政',author:'造境 · 编写剧本',plays:'剧本集',bands:'六路部曲',rivals:'赤旗四将',annals:'乡里志 · 兴替',hall:'演武 · 双人联机',road:'蜀道 · 北征',market:'成都 · 锦市',calendar:'天时与农收',office:'幕府调度',campaign:'益州战记',counties:'郡县与商路',review:'战局回放',none:'',main:'山河 · 逐鹿',save:'存档与读档',options:'偏好设置',tree:'发展与技艺',report:'两军战况',help:'操作指南',new:'新对局',finish:'对局结束',delete:'拆除建筑',exit:'离开',log:'军情簿',goal:'成都初定'}
const line=(cmd:string,body:string,ic?:Icon,cls='')=>'<button class="line '+cls+'" data-cmd="'+cmd+'">'+(ic?icon(ic,18):'')+body+'</button>'
const row=(a:string,b:string)=>'<li><b>'+a+'</b><span>'+b+'</span></li>'
const check=(cmd:string,label:string,v:boolean)=>line(cmd,label,v?'Check':'Square',v?'yes':'')
export function dialog(u:Client){
 const m=u.menu,w=u.game
 if(m==='none')return ''
 let body='',title=titles[m]
 const front=fronts[w.geo.id],capital=w.geo.HOME.name,rival=w.geo.RIVAL.name
 switch(m){
 case 'envoys':body=postPanel(u);break
 case 'pasture':body=pasturePanel(u);break
 case 'plays':body=shelf(u);break
 case 'author':body=authorPanel(u);break
 case 'hall':body=hall(u);break
 case 'road':body=roadDialog(u);break
 case 'market':title=capital+' · 锦市';body=market(u);break
 case 'calendar':body=almanac(w);break
 case 'bands':body=contingency(u);break
 case 'rivals':body=rivals(u);break
 case 'annals':body=annalsDialog(u);break
 case 'office':body=offices(u);break
 case 'campaign':body=book(u);break
 case 'counties':body=council(u);break
 case 'review':{
  const f=u.vault.meta.replay,start=u.journal.initial.tick
  const recorded=w.tick>start
  body='<h3>成都出师 · 争县之战</h3><p>内置一场使用普通初始资源、标准难度的脚本对局。可跟随刘备出征、按军情跳转，或在结局前接管成都。原局会一直保留在当前页面。</p><nav>'+line('tape:sample','观看示范战局','Play','bright')+line('tape:import','导入回放','Upload')+'</nav>'+
   '<h3>本局记录　'+pTime(start/10)+' – '+pTime(w.tick/10)+'</h3><p>从开局、读档或最近一次造境推演开始记录。接管时请手动保存新进度。不同版本的模拟结果可能有差异。</p>'+
   (recorded?'<nav>'+line('tape:current','回看本局','History','bright')+line('tape:export','导出回放','Download')+line('tape:store',f?'覆盖本机收藏':'收藏本局','Save'): '<nav>')+
   line('tape:saved','播放本机收藏','BookMarked')+'</nav><p id="tapeStatus" role="status">'+(f?'收藏于 '+f.date:'')+'</p>'
  break
 }
 case 'main':
  if(u.net.member){body=onlineMenu(u);break}
  if(u.film){
   body='<p class="center">正在回放　·　'+pTime(w.tick/10)+'</p><nav>'+line('close','继续观看','Play','bright')+line('tape:return','回到原局','Undo2')+line('d:options','偏好设置','Settings')+(w.pasture&&!u.workshop?.active?line('d:pasture','羊群与牧政','Wheat'):'')+(inCouncil(w)&&!u.workshop?.active?line('d:envoys','国书与互市','HeartHandshake'):'')+line('d:counties','郡县与商路','Landmark')+line('d:market','锦市买卖','Coins')+line('d:calendar','天时与农收','CloudSun')+line('d:log','军情簿','Bell')+line('d:help','操作指南','Keyboard')+'</nav>'
   break
  }
  body='<p class="center">'+front.name+'　·　建安十九年　·　'+pTime(w.tick/10)+'</p><nav>'+line('close','继续对局','Play','bright')+(!u.session&&!u.workshop?.active?line('drill:foot','临阵试招','Horse','bright'):'')+(!u.session&&!u.workshop?.active?line('d:road',w.options.north?'北征舆图':'蜀道北征','MapPinned','bright'):'')+line('d:campaign','益州战记','BookMarked','bright')+(!u.session?line('play:shelf','剧本集','Feather'):'')+line('d:new','新对局','Flag')+(!u.session&&!u.workshop?.active?line('d:hall','双人演武','UsersRound'):'')+line('d:save','保存与读取','Save')+line('d:options','偏好设置','Settings')+line('d:tree','发展与技艺','BookOpen')+(w.options.retinue||w.options.rivalBand?line('d:bands','六路部曲','Formation'):'')+line('d:goal','目标与史料','ScrollText')+(!u.workshop?.active?line('d:office','幕府调度','Columns3'):'')+(w.pasture&&!u.workshop?.active?line('d:pasture','羊群与牧政','Wheat'):'')+(inCouncil(w)&&!u.workshop?.active?line('d:envoys','国书与互市','HeartHandshake'):'')+line('d:counties','郡县与商路','Landmark')+line('d:market','锦市买卖','Coins')+line('d:calendar','天时与农收','CloudSun')+line('d:log','军情簿','Bell')+(u.session?line('tape:return','回到原局','Undo2'):line('editor','造境沙盒','PencilRuler'))+(!u.session&&!u.workshop?.active?line('d:review','战局回放','History'):'')+line('d:help','操作指南','Keyboard')+'</nav>'
  break
 case 'help':
  body='<p>先选百姓，右键树木或矿石开始采集。选中府衙招募百姓、晋升城邑。用军营训练部队，争取'+rival+'。</p><ul>'+
   row('演武','F10 创建、加入或观战。联机中打开菜单不会停表，空格可暂停。协作局按住 Alt 点击小地图提示同伴。')+
   row('北征','按 U 规划北征，从成都经涪县或剑阁，过汉中抵长安。胜后保留将领功勋、技艺和部分旧部。')+
   row('选择','左键点选，拖动框选。双击选中视野内同类，Ctrl 或 ⌘ 点击选中全图己方同类。Shift 加选，Ctrl 框选含百姓。')+
   row('指令','右键移动、采集、修复或交战。Shift 追加路径，Shift 加退格撤回队尾，左键选择行动后点击目标。')+
   row('国书','逐鹿、商都与自由对局可按 Shift + L 交换物资、议定停战，派商队到对方属县互市。停战暂时冻结驻军对县邑的影响。')+
   row('队形','A 进军，M 移动，P 巡逻，S 停止，W 跟随。选 A、M 或 P 后左键拖动来指定阵形朝向。Shift + 右键拖动可追加定向移动。按住 Shift 查看队列，Alt 查看范围。')+
   row('巡逻','选 P 后按住 Shift 点击多处，再按 Esc。部队按顺序巡回，追加其他行动可结束循环。F 阵形里可以切换齐步。')+
   row('经济','右键顶部资源可让选中的百姓开工，配合 Shift 派出所有空闲百姓。右键训练图标可切换自动招募。')+
   row('集结','选中生产建筑，右键目的地或资源点。右键集结图标可取消。Ctrl 点击同类建筑可批量生产。')+
   row('生产','右上方显示招募和研究，点击定位，Shift 点击选中相关建筑。下方队列点击取消，Shift 点击提前，保留进度。')+
   row('建造','选百姓后按 B / V 打开民生或军务。R 旋转，右键取消。按住 Shift 可连建。')+
   row('人物','单独选中刘备、赵云、诸葛亮或张飞，按 R 使用专属能力。')+
   row('镜头','方向键或右键拖动，滚轮缩放。按 [ ] 或 Alt + 右键拖动旋转，N 朝北，Tab 全图。')+
   row('渡江','选中陆上人员，按 Shift + G 点对岸，空闲渡船会自动分批接送。也可右键渡船上船，再选渡船，按 D 点岸边或右键目的地。')+
   row('水路','反斜线键选船，Shift 加反斜线键定位舟埠。派渔舟开往鱼群可以采鱼。争渡时点左上角的渡口查看，右键派选中的船前往。')+
   row('小地图','左键定位，右键调度所选部队。')+
   row('定位','H 府衙，句号找空闲百姓，逗号找待命部队。按住 Shift 可选中全部符合条件者。Z 全军，Y 当前选择，Shift 加 Y 镜头随行，Q 近看所选单位或返回原镜头，方括号环顾，F1–F4 四位人物。')+
   row('编队','Ctrl / ⌘ 加数字编队，同时按 Shift 增编。Alt 加数字移出选中者。数字选队，Shift 加选，双击数字定位。')+
   row('市集','L 查看行情、委托和成交。选市集按 B 直接交易，Shift 一次买卖 500 份。')+
   row('幕府','F7 查看将领功勋、调配百姓、选择部队与统一招募，点头像可迎还退阵的将领。')+
   row('临阵','Z 守势，头半秒内迎到敌军首次交锋会恢复气力。B 骑行时驰阵、步行时疾步，诸葛亮可救急。消耗的气力与疾行共用。')+
   row('亲临','V 进入或返回。F1–F4 换将，WASD 行进，Shift 疾行，拖动或 Q/E 环顾。F 上下马，Tab 或右键锁定，左键或按住 R 交战，诸葛亮可医治友军。G 施令。')+
   row('马上号令','1–5 选择全军、步军、骑军、远程或亲随，C 跟随，X 坚守，T 向准星进军。调动范围为陆军。')+
   row('时间','空格启停，加减号变速，普通对局按 I 隐藏或恢复界面，Esc 取消操作或打开菜单。')+
   row('造境','按 O 打开沙盒副本，拖动画笔布置山林、人物或城邑。空格推演。自动存档分开存放，最近一次原局另有备份。')+
   row('存档','F5 快存至第一格，F9 快读。每 90 游戏秒自动存档，另可导出本地文件。')+
   row('郡县','按 F6 或点地图上的县名。遣使赈济可赢得支持，扩建和赋制会改变户数与车队收益。')+
   row('回放','F8 回看本局、导出指令记录或观看示范。可拖动进度条定位，点击接管可从该时刻接手指挥。')+
   row('触控','点选人员后点空地移动。拖动平移，双指缩放。点框选再拖动可选队伍，追加可多选或连续下令，取消可退出。长按资源派工、长按渡口派船，长按兵种可循环招募。')+
   row('临阵试招','菜单可进步战、骑战、弓骑合射或百人会战，试阵后可回原局。新战局出招需要 0.2 秒，近战命中前可以拉开距离。远程在飞行结束时结算。')+
   row('校场慢放','试阵中按 I。数字 1–9 切换演练，T 接手青军，空格启停，左右键逐帧，加 Shift 跳到相邻动作，拖动环顾，C 复位，D 切换近景景深，Esc 返回。')+
   row('触屏亲临','左手推摇杆，推过外圈疾行。右手拖动环顾，可锁定目标，按住交战或医治。点右下地图图标返回俯瞰。')+'</ul>'
  break
 case 'new':body=setupMatch(u);break
 case 'options':
  body='<p>设置保存在此浏览器。较高画质会增加图形负载。</p><nav>'+
  check('hp','显示所有血条',u.hp)+check('production','战场生产进度',u.production)+check('labels','县邑地名',u.labels)+check('edge','边缘滚屏',u.edge)+check('mission','显示任务',u.mission)+check('tips','悬停说明',u.tips)+line('cycle','天光 · '+lightLabels[u.stage.lighting],u.stage.lighting===2?'Moon':'Sun')+check('audio','游戏声音',u.sound.enabled)+check('music','环境音乐',u.sound.music)+line('quality','画质 · '+['流畅','均衡','精细'][u.stage.quality],'Mountain')+check('aperture','近景景深'+(u.stage.quality?'':' · 流畅时停用'),u.stage.aperture.enabled)+line('fs','全屏切换','Maximize')+'</nav>'
  break
 case 'tree':body=research(u);break
 case 'goal':
  if(w.playbook){title='剧本目标';body=playGoals(u);break}
  title=w.options.mode==='rule'?subtitle(w.geo):rules[w.options.mode].name+' · '+capital
  if(w.story){title='战役目标';body=brief(u);break}
  body='<h3>建安十九年 · '+front.name+'</h3><p>'+terrainNote(w.geo)+' 本局从刘备入蜀后分叉。你从'+capital+'出发，'+rival+'由架空的赤旗军占据。</p><ul>'+
  row('本局',objective(w))+
  row('县邑','派兵驻县或按 F6 遣使赈济。平赋每秒获 2 粮、1 金，车队另送特产。双方人数影响归属，两军对峙会暂停赋纳。')+
  row('内政','府衙可开启托管。幕府的民生页可选择均衡、开拓、屯田或守备，也可收回内政。开拓会派百姓另建府衙。军队仍由你指挥。')+
  row('人物动作','KayKit Character Animations 1.1 · Kay Lousberg · CC0 1.0。按本作人物比例重新绑定。')+
  row('史料','《三国志·蜀书·先主传》建安十九年记刘璋出降。入蜀后的战局、位置安排和经济数值为架空设定。')+
  row('地图','公开试玩版。地势与城镇均为游戏设计，坐标以棋盘格标注。')+'</ul><nav>'+(w.options.north&&!u.session?line('d:road','北征舆图与后援','MapPinned','bright'):'')+line('rival','定位'+rival,'Flag')+line('d:tree','查看发展','BookOpen')+'</nav><h3>城镇定位</h3><ul class="geoSources">'+w.geo.places.map((p,i)=>'<li><button data-cmd="site:'+i+'">'+icon('MapPin',15)+(p.historical_name??(p.name==='成都'?'成都（蜀汉都城）':p.name))+'</button><span>'+p.x+'，'+p.z+'</span><small>游戏坐标</small></li>').join('')+'</ul>'
  break
 case 'save':
  body='<p>本机存档仅用于当前浏览器和地址。可导出文件跨地址迁移。读取或覆盖前请确认进度。</p>'+
  ['auto','north','origin','experiment','1','2','3'].map(i=>{
   const s=u.vault.meta[i],auto=({north:'北征 · 自动',auto:'对局 · 自动',origin:'造境前 · 原局',experiment:'造境 · 自动'} as Record<string,string>)[i]
   if(!s&&(i==='north'||i==='origin'||i==='experiment'))return ''
   return '<div class="slot"><div><b>'+(auto||'存档 '+i+(s?.experiment?' · 造境':''))+'</b>　'+(s?(s.swapStarts?boardFor(s.region,true).HOME.name:fronts[s.region??'chengdu'].name)+' · '+ages[s.age]+' · '+pTime(s.tick/10)+'<small>'+s.date+'</small>':'空')+'</div>'+(!auto?line('write:'+i,s?'覆盖':'保存'):'')+(s?line('read:'+i,'读取',undefined,'bright'):'')+'</div>'
  }).join('')+'<nav>'+line('export','导出本局','Download')+line('import','导入对局','Upload')+'</nav><p id="saveStatus" role="status"></p>'
  break
 case 'delete':
  body='<p>确定拆除所选建筑？拆除最后一座府衙会导致落败。未完工的建筑退回剩余物资。</p><nav>'+line('close','取消')+line('remove','确认拆除','Trash2')+'</nav>'
  break
 case 'log':case 'report':body=report(u);break
 case 'finish':{
  const win=w.result
  if(win)title=win.side===1?'大局已定 · 胜':'战局失利'
  body='<p class="center">'+(win?win.reason+'　·　':'')+pTime(w.tick/10)+'</p><div class="summaryLog">'+([1,2] as Side[]).map(s=>{
   if(s===2&&!win&&!w.options.reveal){
    const visible=w.units.filter(e=>!e.host&&e.side===2&&w.visible(e)).length
    return '<section><h3>'+rival+' · 赤旗</h3>视野内 '+visible+' 人<p>已探明建筑 '+w.records.size+' 座<br>其它军情未明<br>终局可查双方战报</p></section>'
   }
   const f=w.teams[s],stats=f.stats
   return '<section><h3>'+(s===1?capital+' · 刘备':rival+' · 赤旗')+'</h3>'+ages[f.age]+' · 人口 '+w.counts[s]+'<p>招募 '+stats.born+'　营建 '+stats.built+'<br>击破 '+stats.kills+'　损失 '+stats.lost+'<br>总收入 '+Math.floor(Object.values(stats.earned).reduce((a,b)=>a+b,0))+'</p></section>'
  }).join('')+'</div>'
  if(win&&w.playbook&&!u.session)body='<nav>'+(canRetry(u)?line('play:retry','重新试演','RotateCcw','bright'):'')+line('d:goal','剧本纪事','Feather')+(u.canReturn?line('play:home','回到原局','Undo2'):'')+'</nav>'+body
  if(win&&w.options.north&&!u.session)body=roadFinish(u)+body
  if(win&&w.story&&!u.session)body=conclusion(u)+body
  body+='<nav>'+line('d:report','战局趋势与军情','History','bright')+(w.pasture&&!u.workshop?.active?line('d:pasture','羊群与牧政','Wheat'):'')+(inCouncil(w)&&!u.workshop?.active?line('d:envoys','国书与互市','HeartHandshake'):'')+line('d:counties','郡县与商路','Landmark')+'</nav>'
  if(win&&u.net.member)body+=netFinish(u)
  else if(win&&!u.film)body+='<nav>'+line('d:new','再开一局','Flag','bright')+(canExchange(u)?line('switchCapital','换边再战','Shuffle'):'')+line('continue','转为沙盒','Sun')+(u.session?line('tape:return','回到原局','Undo2'):line('d:review','战局回放','History'))+line('d:save','存档与读档','Save')+'</nav>'
  body+='<ul>'+w.notices.map(n=>row(pTime(n.tick/10),n.text)).join('')+'</ul>'
  break
 }
 }
 return '<section class="modal lacquer '+(m==='envoys'?'postModal':m==='pasture'?'pastureModal':m==='author'?'authorModal':m==='plays'?'scriptsModal':m==='goal'&&w.playbook?'goalModal':m==='bands'?'bandModal':m==='rivals'?'rivalModal':m==='annals'?'annalsModal':m==='hall'?'hallModal':m==='road'?'roadModal':m==='market'?'marketModal':m==='report'||m==='log'?'reportModal':m==='new'?'newMatch':m==='tree'?'treeModal':m==='office'?'officeModal':m==='campaign'||w.story&&(m==='goal'||m==='finish')?'storyModal':'')+'" role="dialog" aria-modal="true" aria-label="'+title+'">'+corner+'<header>'+(m!=='main'&&m!=='finish'&&!(m==='hall'&&(u.net.lobby?.phase==='ready'||['dialing','retry'].includes(u.net.status)))?button('d:main','菜单','ChevronLeft'):'<i></i>')+'<h2>'+title+'</h2>'+button('close','返回','X')+'</header><article>'+body+'</article></section>'
}
const $=(s:string)=>document.getElementById(s) as HTMLInputElement
export function handleMenu(u:Client,str:string){
 const [cmd,x]=str.split(':'),w=u.game
 const repaint=()=>{
  const y=$('dialog').querySelector('article')?.scrollTop??0
  $('dialog').innerHTML=dialog(u)
  if(u.menu==='envoys'||u.menu==='pasture'||u.menu==='road'||u.menu==='annals'||u.menu==='author'||u.menu==='plays')$('dialog').querySelector('article')!.scrollTop=y
 }
 switch(cmd){
  case 'drill':u.drill(x);return
  case 'author':authorAction(u,x,repaint);return
  case 'post':answerLetter(u,x,repaint);return
  case 'herd':pastureAction(u,x,repaint);return
  case 'play':scenarioAction(u,x,repaint);return
  case 'net':handleNet(u,x,repaint);return
  case 'road':roadAction(u,x,repaint);return
  case 'desk':dealAction(u,x,repaint);return
  case 'study':studyAction(u,x,repaint);return
  case 'band':lookupBand(u,x);return
  case 'rival':
   if(x){locateRival(u,x);return}
   if(u.follow)u.toggleRide()
   u.viewLead=0
   if(u.session)u.session.tracking=false
   u.lens.jump(w.geo.RIVAL);u.lens.goal=22;u.open('none');return
  case 'annals':annalAction(u,x,repaint);return
  case 'office':handleOffice(u,x,repaint);return
  case 'book':bookAction(u,x,repaint);return
  case 'county':councilAction(u,x,repaint);return
  case 'tape':void tapeAction(u,x);return
  case 'editor':u.edit();return
  case 'close':
   if(u.net.confirm){u.net.confirm=undefined;repaint();return}
   if(u.menu==='hall'){
    if(u.net.status==='dialing'||u.net.status==='retry'){u.net.leave();return}
    if(u.net.dialog!=='login'){handleNet(u,'home',repaint);return}
    if(u.net.lobby?.phase==='ready'){handleNet(u,'leave',repaint);return}
    if(!u.net.member){u.net.leave();return}
   }
   u.open(w.result&&!u.film?'finish':'none');return
  case 'd':u.open(x as Menu);if(x==='save')void u.vault.opened.then(()=>{if(u.menu==='save')repaint()});return
  case 'site':u.lens.jump(w.geo.places[+x]);u.viewLead=0;if(u.session)u.session.tracking=false;u.lens.goal=22;u.open('none');return
  case 'continue':w.playbook=undefined;w.beacons=undefined;w.options.mode='free';delete w.options.concord;delete w.teams[1].since;delete w.teams[2].since;delete w.options.north;delete w.options.chapter;delete w.options.path;w.story=undefined;w.result=undefined;u.beginJournal();u.open('none');return
  case 'switchCapital':if(canExchange(u))u.reset({...w.options,swapStarts:!w.options.swapStarts});return
  case 'start':startMatch(u);return
  case 'remove':
   u.dispatch({op:'action',name:'remove',ids:[...u.selected]});u.select([]);u.open('none');return
  case 'production':case 'hp':case 'edge':case 'labels':case 'mission':case 'tips':u[cmd]=!u[cmd];break
  case 'audio':u.sound.toggle();break
  case 'music':u.sound.music=!u.sound.music;break
  case 'aperture':u.stage.aperture.enabled=!u.stage.aperture.enabled;break
  case 'quality':u.stage.quality=(u.stage.quality+1)%3;u.stage.resize();break
  case 'cycle':u.stage.lighting=(u.stage.lighting+1)%lightLabels.length;break
  case 'fs':if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen();return
  case 'write':{
   $('saveStatus').textContent='正在保存…'
   void u.save(x).then(()=>{if(u.menu==='save'){repaint();$('saveStatus').textContent=u.message}})
   return
  }
  case 'read':void u.load(x).then(ok=>{if(!ok&&u.menu==='save')$('saveStatus').textContent=u.message});return
  case 'export':{
   const link=document.createElement('a')
   const url=URL.createObjectURL(new Blob([JSON.stringify(u.snapshot(subtitle(w.geo)))],{type:'application/json'}))
   link.href=url;link.download='逐鹿-'+w.tick+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);return
  }
  case 'import':{
   const input=document.createElement('input')
   input.type='file';input.accept='.json';input.onchange=async()=>{
    const file=input.files?.[0];if(!file)return
    try{
     if(file.size>48e6)throw Error()
     u.reset({},validate(JSON.parse(await file.text())))
    }catch{if($('saveStatus'))$('saveStatus').textContent='无法读取，请选择本版本导出的有效对局。'}
   };input.click();return
  }
 }
 u.prefs(true);repaint()
}

function canExchange(u:Client){
 const w=u.game
 return !!w.result&&!w.story&&!w.options.north&&!w.options.table&&!u.session&&!u.workshop&&!w.playbook&&!u.net.member
}
