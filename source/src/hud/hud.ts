import {incoming,concordStrip} from './envoys'
import {pastureBadge,ridingHerd} from './pasture'
import {playNotice} from './scriptGoals'
import {groupButtons} from './groups'
import {productionBar} from './production'
import {fronts,subtitle} from '../game/geography'
import {mission as currentMission,rules} from '../game/match'
import {empty,unspent} from '../game/service'
import {updateArts} from './arts'
import {rideDeck} from './ride'
import {day} from './almanac'
import {agenda} from './campaign'
import {theater} from './theater'
import {editor} from './editor'
import {columns,ages,label,resources,spec} from '../game/catalog'
import {actName,deck} from './deck'
import {idle,pTime,resOf} from '../game/world'
import {priceText} from '../game/orders'
import {Client,speeds} from './state'
import {art,button,icon,keycap,tip,corner} from './icons'
import {thumbs,touchTools} from './touch'
import {annalsStrip} from './annals'
import {waterBar} from './water'
import {networkStrip} from './hall'
import {dialog} from './menus'
export const $=(id:string)=>document.getElementById(id)!
const markup=(id:string,html:string)=>{const el=$(id);if(el.dataset.last!==html&&!el.querySelector('button:active')){el.innerHTML=html;el.dataset.last=html}}
const fmt=(n:number)=>n>=10000?(n/10000).toFixed(1)+'万':Math.floor(n).toLocaleString('en-US')
export class Hud{
 last=-1
 lastActive=''
 private oldMenu=-1
 constructor(public u:Client){
  const items=resources.map(r=>'<button class="goods" data-cmd="workers:'+r+'" '+tip(label[r],'小字为采集人数。点击选人，右键派选中的百姓采集。Shift + 右键派出全部空闲百姓。')+'>'+art(r)+'<strong id="n-'+r+'"></strong><small id="p-'+r+'"></small></button>').join('')
  $('app').innerHTML=`
  <div id="shade"></div>
  <div id="chrome">
    <div id="top">
     <div class="lacquer resources">${corner}${items}<button class="population" data-cmd="home" ${tip('人口','当前人口 / 容纳上限。建民舍增加上限。','H')}>${icon('UsersRound',22)}<strong id="pop"></strong></button></div>
     <button id="epoch" data-cmd="tree" ${tip('发展与技艺','查看城邑发展、建筑与技艺。','K')}><i>汉</i><span id="age"></span></button>
     <div id="time" class="lacquer">${corner}<button data-cmd="calendar" id="dateDisplay" ${tip('天时与农收','查看时令、天气预报和稻田采集速度。')}><strong id="clock"></strong><small id="climateNow"></small></button><div id="run"></div><button data-cmd="speed" id="rate" ${tip('切换倍速','点击循环切换，键盘加减号也可调整。','+ / −')}></button><div id="audio"></div>${button('help','操作指南','CircleHelp','查看操作和快捷键。','?')}${button('menu','菜单','Menu','保存、读取、设置或开始新对局。','Esc')}</div>
    </div>
    <div id="film"></div><div id="workshop"></div><div id="task"></div>
    <div id="squad"></div>
    <div id="notice"><div id="postAlert"></div><div id="production"></div><div id="bulletins"></div></div>
    <section id="mapFrame" class="lacquer">${corner}<canvas id="map" width="160" height="160" aria-label="成都平原小地图"></canvas>
     <span id="north">北</span>
     <aside>${button('counties','郡县','Landmark','派遣乡使，扩建街市，调节赋制。','F6')}${button('north','正北朝上','Compass','重置朝向与俯角。','N')}${button('far','全图','Map','俯瞰整个战场。','Tab')}${button('ping','最近消息','Bell','定位最近的战报。','Backspace')}</aside>
    </section>
    <div id="control"></div><div id="groups"></div><div id="shortcuts"></div>${thumbs}
    <div id="prompt"></div><div id="float"></div>
  </div>
  <div id="dialog"></div><aside id="tooltip"></aside>`
  const root=$('app')
  root.addEventListener('pointermove',ev=>{
   const a=(ev.target as Element).closest<HTMLElement>('[data-tip]')
   if(a&&this.u.tips&&ev.pointerType!=='touch')this.tip(a,ev.clientX,ev.clientY)
   else this.hideTip()
  })
  root.addEventListener('pointerout',ev=>{
   if(!(ev.relatedTarget as Element)?.closest?.('[data-tip]'))this.hideTip()
  })
  root.addEventListener('pointerdown',()=>this.hideTip())
  this.update(performance.now())
 }
 hideTip(){this.lastActive='';$('tooltip').style.display='none'}
 tip(el:HTMLElement,x:number,y:number){
  const tt=$('tooltip'),data=el.dataset.tip!
  if(data!==this.lastActive){
   const [name,desc,key]=data.split('|')
   tt.innerHTML='<b>'+name+(key?keycap(key):'')+'</b>'+(desc?desc.split('~').map(d=>'<p>'+d+'</p>').join(''):'')
   this.lastActive=data
  }
  tt.style.display='block'
  tt.style.left=Math.max(7,Math.min(innerWidth-tt.offsetWidth-10,x+16))+'px'
  tt.style.top=Math.max(4,y>innerHeight*.56?y-tt.offsetHeight-22:y+24)+'px'
 }
 update(t:number){
  const u=this.u,w=u.game,team=u.player
  if(!u.dirty&&t-this.last<136)return
  this.last=t
  document.body.classList.toggle('replaying',!!u.film)
  document.body.classList.toggle('editing',!!u.workshop?.active)
  document.body.classList.toggle('riding',!!u.follow)
  document.body.classList.toggle('nohud',!u.ui&&u.menu==='none')
  document.body.classList.toggle('hasMenu',u.menu!=='none')
  if(this.oldMenu!==u.menuRevision){this.oldMenu=u.menuRevision;this.hideTip();$('dialog').innerHTML=dialog(u)}
  if(u.follow)updateArts(w,u.follow)
  theater(u)
  if(u.menu!=='none'){u.dirty=0;return}
  u.dirty=0
  markup('workshop',u.workshop?.active?editor(u):u.workshop?'<div class="sandboxBar lacquer"><button data-cmd="edit:enter">'+icon('PencilRuler',16)+' 继续造境</button>'+(u.canReturn?'<button data-cmd="edit:restore">回到原局</button>':'')+'</div>':'')
  const workers=w.units.filter(a=>a.kind==='worker'&&a.side===1&&!a.host)
  const jobs={food:0,wood:0,stone:0,gold:0}
  let free=0
  for(const a of workers){
   const q=w.item(a.orders.find(o=>o.act==='work')?.target)
   if(q)jobs[resOf(q)]++
   if(idle(a))free++
  }
  for(const r of resources){
   $('n-'+r).textContent=fmt(team.stock[r])
   markup('p-'+r,icon('PersonStanding',12)+jobs[r])
  }
  const excess=w.counts[1]>w.limits[1]
  markup('pop',excess?fmt(w.counts[1])+'<em class="surplus"> 超额</em>':w.counts[1]+'<em>/'+w.limits[1]+'</em>')
  $('pop').parentElement!.dataset.tip=excess?'超出人口上限|当前 '+w.counts[1]+' 人，住房可容纳 '+w.limits[1]+' 人。超额时不能继续招募。造境可直接增派人员。|H':'人口|当前人口 / 容纳上限。建民舍增加上限。|H'
  markup('age',u.session?.drill?'建安十九年 <b>·</b> 校场':(w.options.north?'北征 '+(w.options.north.route.legs.length+1)+' 战':'建安十九年')+' <b>·</b> '+ages[team.age])
  markup('climateNow',day(w))
  $('clock').textContent=pTime(w.tick/10)
  const waiting=u.net.active?u.net.paused:u.held
  markup('run',button('play',waiting?'开始推演':'暂停',waiting?'Play':'Pause',u.ready?'下达首令也会启动计时。':'可在暂停时下令。','Space','play'))
  markup('audio',button('mute',u.sound.enabled?'静音':'开启声音',u.sound.enabled?'Volume2':'VolumeX'))
  markup('rate',(u.net.lobby?.rate??speeds[u.speed])+'×')
  const front=fronts[w.geo.id]
  const mission=currentMission(w),chapter=w.options.mode==='rule'?subtitle(w.geo):rules[w.options.mode].name+' · '+w.geo.HOME.name
  $('map').setAttribute('aria-label',front.name+'小地图')
  const travel=(u.ready||w.options.north)&&!u.session&&!u.workshop?'<div class="openRoad">'+(w.options.north?'':'<button class="openBook" data-cmd="campaign" '+tip('益州战记','四章原创战役，可从任一章开局。')+'>'+icon('BookOpen',15)+' 益州战记</button>')+'<button class="openBook northDoor" data-cmd="road" '+tip('蜀道北征','自成都一路向北，逐战保留功勋和行装。','U')+'>'+icon('MapPinned',15)+(w.options.north?' 北征舆图':' 蜀道北征')+'</button></div>':''
  markup('task',pastureBadge(u)+(w.options.concord?concordStrip(u):w.playbook?playNotice(u):w.renewal?annalsStrip(u):w.beacons?waterBar(u):u.net.active?networkStrip(u):u.mission?w.story?agenda(u):'<div class="agenda"><button data-cmd="goal" '+tip(chapter,'查看胜利条件与地图来源。')+'>'+icon('ScrollText',20)+'<b>'+chapter+'</b>'+icon('ChevronRight',14)+'</button><button data-cmd="destination" '+tip(mission,'点击查看地图位置。')+'><i></i>'+mission+'</button>'+button('mission','收起','ChevronUp')+'</div>'+travel:button('mission','展开目标','ScrollText','','','tiny')))
  markup('squad',columns.map((k,i)=>{
   const e=u.heroes.find(a=>a.kind===k),active=e&&u.selected.has(e.id),max=w.max(1,k)
   return '<button class="general '+(active?'chosen':'')+(!e?' gone':'')+(unspent(team.roster?.[k]??empty())?' promote':'')+'" data-cmd="'+(!e&&!u.film?'office:0':'hero:'+k)+'" '+tip(spec[k].name,e?spec[k].desc+'~F7 打开幕府，查看功勋与才能。':'退阵休养，可在幕府迎还。','F'+(i+1))+' style="--hp:'+((e?.hp||0)*100/max)+'%">'+art(k)+keycap('F'+(i+1))+'</button>'
  }).join(''))
  const hero=u.follow
  markup('control',u.net.watching?'<button class="line" data-cmd="hall">观战 · 返回房间</button>':hero?rideDeck(u,hero)+ridingHerd(u):deck(u))
  const ride='<button class="ride" data-cmd="ride" '+tip(u.follow?'返回俯瞰':'亲临','默认亲临刘备，也可先选中一名将领。','V')+'>'+icon(u.follow?'Map':'Horse',23)+'<span>'+(u.follow?'俯瞰':'亲临')+'</span>'+keycap('V')+'</button>'
  const watch='<button class="watch" data-cmd="watch" aria-pressed="'+!!u.closeView+'" '+tip(u.closeView?'返回原镜头':'近看所选单位','跟随第一名己方单位。仍可下令。~[ ] 转动，滚轮缩放，再按 Q 返回。','Q')+'>'+icon(u.closeView?'Map':'Eye',18)+'<span>'+(u.closeView?'返回':'近看')+'</span>'+keycap('Q')+'</button>'
  markup('shortcuts',touchTools+'<div class="quick lacquer">'+corner+button('idle','空闲百姓','UserRoundSearch','定位下一名空闲百姓。按住 Shift 选中全部。','.','idle')+'<small>'+free+'</small>'+(!u.film?button('office','幕府调度','Columns3','将领、民生、军务、营造。','F7'):'')+button('home','府衙','Tile','定位府衙，Shift 选中全部府衙。','H')+button('all','全军','Swords','选中场上全部作战单位，Shift 仅选择待命部队。','Z')+'</div>'+(u.canWatch?'<div class="ridePair">'+watch+ride+'</div>':ride))
  markup('groups',groupButtons(u))
  const text=u.net.active&&u.net.paused?(u.net.lobby?.interrupted?'对方正在重连　·　战场暂停':u.net.watching?'演武已暂停':'演武已暂停　·　空格继续'):u.workshop?.active?u.workshop.almanac?'调整时令 · 右键拖动画面 · 空格推演':'左键落笔 · 右键拖动画面 · 空格推演':u.build?(spec[u.build].name+'　'+priceText(spec[u.build].cost)+'　·　'+(u.build==='wall'?(u.wall?'点击终点':'点击起点'):'点击放置')+'　R 旋转　右键取消'):u.intent!=='smart'?actName[u.intent]+(['walk','march','patrol'].includes(u.intent)?'　·　点击目标或拖动定向，右键取消':'　·　请选择目标，右键取消'):u.pause?u.session?.taking?(u.isTouch?'已暂停　·　点开战继续':'空格开战　·　R 交战　·　V 指挥'):'已暂停　·　空格继续':u.ready?'下达首令或按空格开始':''
  const resume=u.fresh&&u.ready&&!u.build&&!u.workshop&&u.vault.meta.auto
  markup('prompt',text?'<div>'+text+(resume?'<button data-cmd="resumeAuto">'+icon('History',14)+' 继续上局 '+pTime(resume.tick/10)+'</button>':'')+'</div>':'')
  markup('float',u.message&&t<u.until?'<span>'+u.message+'</span>':'')
  const notes=w.notices.filter(n=>w.tick-n.tick<75).slice(0,3)
  markup('production',productionBar(u))
  markup('postAlert',incoming(u))
  markup('bulletins',notes.map(n=>'<button class="'+n.type+'" data-cmd="note:'+w.notices.indexOf(n)+'">'+icon(n.type==='danger'?'Flame':n.type==='done'?'Check':'Bell',15)+n.text+'</button>').join(''))
 }
}
