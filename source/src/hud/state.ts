import type {Household} from '../game/renewal'
import {dockTurn} from '../game/river'
import {Link} from '../network/link'
import {entryYaw} from '../game/geography'
import type {Good} from '../game/market'
import {record} from '../game/report'
import {Road} from './north'
import {Campaign} from './campaign'
import type {Caravan} from '../game/counties'
import {Chronicle,Replay,type Tape} from '../game/chronicle'
import {type Command,type Response} from '../game/dispatch'
import {Workshop,branch} from '../game/sandbox'
import {takeOver,type Take} from '../game/takeover'
import {canPilot} from '../game/maneuver'
import {muster,drillMode,type Drill} from '../game/drill'
import {Game} from '../game/game'
import {type Entity,type Formation,type Notice,type Stance,type Options} from '../game/world'
import {N,align,clamp,pos,type Point} from '../game/land'
import {approach,type Viewpoint} from '../view/observer'
import {isHero,mobile,spec,type Building} from '../game/catalog'
import {type Intent} from '../game/orders'
import {Stage,type Ghost} from '../view/scene'
import {Sound} from './audio'
export type Menu='envoys'|'pasture'|'author'|'plays'|'bands'|'rivals'|'annals'|'hall'|'road'|'market'|'calendar'|'office'|'campaign'|'counties'|'review'|'main'|'help'|'save'|'new'|'options'|'report'|'tree'|'goal'|'exit'|'finish'|'log'|'delete'|'none'
export type Sub='main'|'plan'|'military'|'stances'|'trade'|'special'|'tech'|'inside'|'formations'
export type IconTarget={x:number,y:number,id:number}
import {Vault,type Slot} from './vault'
export type {Slot} from './vault'
export const speeds=[.5,1,1.5,2,4,8]
export const stances:Record<Stance,string>={free:'主动迎战',guard:'守卫原地',hold:'坚守不移',peace:'不作反击'}
export const formations:Record<Formation,string>={line:'横列',wedge:'雁行',spread:'疏阵',box:'方阵'}
export class Client{
 net=new Link(this)
 vault=new Vault()
 campaign=new Campaign()
 road=new Road()
 workshop?:Workshop
 branchId?:string
 fresh=true
 get canReturn(){return !!this.parent||!!this.branchId&&this.vault.meta.origin?.backup===this.branchId}
 parent?:{game:Game,journal:Chronicle,sel:Set<number>,groups:number[][],pause:boolean,ready:boolean,camera:{x:number,z:number,goal:number,tilt:number,yaw:number}}
 game=new Game()
 journal=new Chronicle(this.game)
 session?:{
  taking?:{at:Take,saved:ReturnType<Client['park']>,trial:Drill,division:number}
  drill?:Drill,player?:Replay,joined:boolean,seeking?:number,tracking?:boolean,
  parked:{game:Game,journal:Chronicle,selected:Set<number>,groups:number[][],pause:boolean,ready:boolean,fresh:boolean,speed:number,viewLead:number,closeView?:Viewpoint,wagon?:Client['wagon'],
  workshop?:Workshop,parent?:Client['parent'],branchId?:string,camera:{x:number,z:number,size:number,goal:number,tilt:number,pitch:number,yaw:number,azimuth:number,inclination:number,chase:number}}
 }
 get film(){return this.session&&!this.session.joined?this.session.player:undefined}
 stage:Stage
 sound=new Sound()
 selected=new Set<number>()
 groups:number[][]=Array.from({length:10},()=>[])
 hover=0
 menu:Menu='none'
 menuRevision=0
 lots=1
 marketNote=''
 terms?:{key:Good,buy:boolean}
 sub:Sub='main'
 page=0
 inspecting=false
 showRoutes=false
 routeUntil=0
 aiming?:{target:Point,angle:number}
 intent:Intent='smart'
 build?:Building
 turn=0
 wall?:Point
 formation:Formation='box'
 keepPace=false
 ready=true
 pause=false
 speed=1
 ui=true
 hp=false
 labels=true
 production=true
 tips=true
 detailed=false
 edge=false
 isTouch=false
 minimal=false
 mission=true
 dirty=1
 mouse={x:-100,y:-100}
 drag?:{x:number,y:number}
 message=''
 until=0
 marks:{p:Point,time:number,danger:boolean,beacon?:boolean}[]=[]
 focusTime=0
 private watching=0
 closeView?:Viewpoint
 get viewLead(){return this.watching}
 set viewLead(id:number){
  // Existing changes of selection, manual movement and minimap navigation
  // all drop the leader. Keep their new destination but restore the scale.
  if(this.closeView){
   const {goal,tilt,yaw}=this.closeView
   Object.assign(this.lens,{goal,tilt,yaw})
   this.closeView=undefined
  }
  this.watching=id
 }
 get canWatch(){
  const e=this.own[0]
  return !!e&&mobile(e.kind)&&!this.follow&&!this.film&&!this.workshop?.active&&!this.net.watching
 }
 closeUp(){
  const back=this.closeView
  if(back){
   this.viewLead=back.lead
   if(!back.lead)this.lens.jump(back)
  }else{
   if(!this.canWatch)return
   const e=this.own[0],{x,z,goal,tilt,yaw}=this.lens,lead=this.viewLead
   this.viewLead=e.id
   this.closeView={x,z,goal,tilt,yaw,lead}
   this.wagon=undefined
   approach(this.lens,this.game,e)
   this.toast(this.isTouch?'近看 · 单指环顾，双指缩放':'近看 · [ ] 环顾，右键下令，Q 返回',1750)
  }
  this.dirty++
 }
 minitime=0
 lastNotice?:Notice
 county=0
 wagon?:Caravan|Household
 centerCycle=0
 idler=0
 army=0
 cameraMode=false
 jumpOrder=0
 division=0
 leaf='advance'
 bookTab=0
 studyResponse=''
 office=0
 officeResponse=''
 source='idle'
 get lens(){return this.stage.lens}
 get player(){return this.game.teams[1]}
 get heroes(){return this.game.units.filter(e=>e.side===1&&['liubei','zhao','liang','zhang'].includes(e.kind))}
 get follow(){return !this.film&&this.game.manual?this.game.all.get(this.game.manual.id):undefined}
 get list(){return [...this.selected].map(i=>this.game.all.get(i)).filter((e):e is Entity=>!!e&&!e.host&&e.hp>0)}
 get own(){return this.list.filter(e=>e.side===1)}
 get held(){return this.session?.seeking!==undefined||!!this.film?.finished||!!this.workshop?.active||this.ready||this.pause||this.menu!=='none'||!!this.game.result}
 get stateKey(){return 'zhulu-public-v1/'}
 get place():Point{return this.lens.point(this.mouse.x,this.mouse.y)}
 constructor(canvas:HTMLCanvasElement){
  this.stage=new Stage(canvas,this.game)
  this.selected.add(this.game.units.find(e=>e.kind==='liubei')!.id)
  this.prefs(false)
 }
 ghostAt(p:Point):Ghost[]{
  if(!this.build)return []
  const k=this.build,pt=align(p,spec[k].size)
  let slots=[pt]
  if(k==='wall'&&this.wall){
   const a=this.wall,n=Math.min(63,Math.max(Math.abs(pt.x-a.x),Math.abs(pt.z-a.z)))
   if(n>0)slots=Array.from({length:n+1},(_,i)=>({x:Math.round(a.x+(pt.x-a.x)*i/n),z:Math.round(a.z+(pt.z-a.z)*i/n)}))
  }
  return slots.map((p,i)=>({p,kind:k,turn:k==='dock'?dockTurn(this.game.geo,p,this.turn):this.turn,valid:!this.game.canPlace(k,p,1)&&this.game.afford(1,spec[k].cost,i+1)}))
 }
 prefs(save:boolean){
  try{
   const key=this.stateKey+'preferences'
   if(save){
    const {hp,labels,edge,tips,mission,production,keepPace}=this
    localStorage.setItem(key,JSON.stringify({hp,labels,edge,tips,mission,production,keepPace,music:this.sound.music,sound:this.sound.enabled,quality:this.stage.quality,aperture:this.stage.aperture.enabled,lighting:this.stage.lighting}))
   }else{
    const p=JSON.parse(localStorage.getItem(key)||'null')
    if(!p)return
    this.hp=p.hp;this.labels=p.labels;this.edge=p.edge;this.tips=p.tips;this.mission=p.mission;this.production=p.production!==false;this.keepPace=p.keepPace===true
    this.sound.enabled=p.sound;this.sound.music=p.music;this.stage.quality=p.quality;this.stage.aperture.enabled=p.aperture!==false;this.stage.lighting=Number.isInteger(p.lighting)&&p.lighting>=0&&p.lighting<=4?p.lighting:p.cycle?4:0;this.stage.resize()
   }
  }catch{}
 }
 cancel(){
  this.page=0;this.aiming=undefined;this.intent='smart';this.build=undefined;this.wall=undefined;this.turn=0;this.drag=undefined;this.sub='main';this.dirty++
 }
 select(list:Array<{id:number}>,add=false,center=false){
  this.viewLead=0;this.cancel()
  if(!add)this.selected.clear()
  for(const t of list){if(add&&list.length===1&&this.selected.has(t.id))this.selected.delete(t.id);else this.selected.add(t.id)}
  if(center)this.focus()
  if(list.length)this.sound.pick()
 }
 focus(){
  const a=this.game.item([...this.selected][0])
  if(a&&!this.follow){this.lens.jump(a);this.focusTime=performance.now()+1e3}
 }
 toast(text:string,d=2400){this.message=text;this.until=performance.now()+d;this.dirty++}
 mark(p:Point,danger=false,beacon=false){
  this.routeUntil=performance.now()+2250
  this.marks.push({p:pos(p),time:performance.now(),danger,beacon});this.sound.command()
 }
 start(){this.ready=false;this.dirty++}
 dispatch(cmd:Command):Response{
  if(this.net.member)return this.net.dispatch(cmd)
  if(this.film){this.toast('点击接管，可从此刻开始指挥');return {n:0}}
  const r=this.journal.apply(cmd)
  if(r.notice)this.toast(r.notice)
  return r
 }
 beginJournal(){record(this.game);this.journal=new Chronicle(this.game)}
 step(){
  const film=this.film
  if(film){
   film.step()
   if(film.finished){this.pause=true;this.dirty++}
  }else this.journal.step()
 }
 private park(){
  const {x,z,size,goal,tilt,pitch,yaw,azimuth,inclination,chase}=this.lens
  const {game,journal,selected,groups,pause,ready,fresh,speed,workshop,parent,branchId,viewLead,closeView,wagon}=this
  this.viewLead=0;this.wagon=undefined
  return {game,journal,selected,groups,pause,ready,fresh,speed,workshop,parent,branchId,viewLead,closeView,wagon,camera:{x,z,size,goal,tilt,pitch,yaw,azimuth,inclination,chase}}
 }
 // Keep the player's trial behind the new branch. Its simulation, input
 // log and original campaign all remain available on return.
 enterExercise(at:Take){
  const session=this.session
  if(!session?.drill||this.net.member||this.workshop?.active)return false
  const next=takeOver(at)
  if(!next)return false
  const {game,drill,lead,opponent}=next
  session.taking??={at,saved:this.park(),trial:session.drill,division:this.division}
  session.drill=drill
  this.game=game;this.beginJournal()
  this.viewLead=0;this.wagon=undefined;this.division=0
  this.groups=Array.from({length:10},()=>[]);this.groups[1]=drill.allies.slice()
  this.groups[2]=drill.allies.filter(id=>spec[game.all.get(id)!.kind].range>2)
  this.selected=new Set([lead.id])
  this.pause=true;this.ready=false;this.speed=0;this.fresh=false
  this.stage.refresh();this.stage.resetMotion();this.clearView()
  this.lens.jump(lead)
  this.lens.size=this.lens.goal=drill.mode==='field'?19:8
  this.lens.tilt=this.lens.pitch=.77
  this.lens.yaw=.21
  this.toggleRide()
  if(game.manual){
   game.manual.lock=opponent.id
   this.lens.azimuth=Math.atan2(opponent.x-lead.x,opponent.z-lead.z)
   this.lens.inclination=.218
   this.lens.chase=spec[lead.kind].range>2?4.38:drill.mode==='foot'?3.42:4.59
  }
  return true
 }
 leaveExercise(){
  const s=this.session,t=s?.taking
  if(!s||!t)return
  const {camera,...data}=t.saved
  s.drill=t.trial
  s.taking=undefined
  this.division=t.division
  Object.assign(this,data);Object.assign(this.lens,camera)
  this.stage.refresh();this.stage.resetMotion();this.clearView()
  return t.at
 }
 drill(key:string){
  if(key==='again'&&this.session?.taking){this.enterExercise(this.session.taking.at);return}
  const mode=key==='again'?this.session?.drill?.mode:key
  if(!drillMode(mode)||this.net.member||this.workshop?.active||this.session&&!this.session.drill)return
  const {game,drill}=muster(mode)
  const parked=this.session?.parked??this.park()
  this.session={drill,joined:true,parked}
  this.workshop=undefined;this.parent=undefined;this.branchId=undefined
  this.viewLead=0;this.wagon=undefined
  this.game=game;this.beginJournal()
  this.groups=Array.from({length:10},()=>[]);this.groups[1]=drill.allies.slice()
  this.selected=new Set([drill.lead])
  this.speed=1;this.pause=false;this.ready=false;this.fresh=false
  this.stage.refresh();this.clearView()
  const lead=game.all.get(drill.lead)!
  this.lens.jump(lead);this.lens.tilt=.69;this.lens.yaw=.17
  this.lens.size=this.lens.goal=mode==='field'?Math.min(27,Math.max(16,14.8*this.lens.height/this.lens.width)):9.3
  if(mode==='volley'){
   this.lens.x=59;this.lens.z=51.24
   this.lens.yaw=.061
   this.lens.pitch=this.lens.tilt=.773
   this.lens.size=this.lens.goal=Math.min(17,Math.max(7.62,8.33*this.lens.height/this.lens.width))
   this.speed=0
   this.groups[2]=drill.allies.slice(3)
   this.toast(this.isTouch?'半速开局　·　编队 2 选中远程':'半速开局　·　按 2 选中远程，V 亲临',3600)
  }else if(mode==='field'){
   this.lens.x=97
   this.toast(this.isTouch?'百人会战　·　点右侧编队 1 选中全军':'百人会战　·　按 1 选中全军，V 亲临',4600)
  }else{
   this.toggleRide()
   this.lens.chase=mode==='foot'?3.36:4.56
   this.lens.inclination=.223
   if(game.manual)game.manual.lock=drill.opponent
   this.toast(this.isTouch?'按住交战，点击守势挡下攻击':'已锁定　·　按住 R 交战　 Z 守势　 B '+(mode==='foot'?'疾步':'驰阵'),5100)
  }
 }
 watch(tape:Tape){
  if(this.net.member||this.session)return
  if(this.follow)this.toggleRide()
  const player=new Replay(tape)
  this.session={player,joined:false,tracking:true,parked:this.park()}
  this.workshop=undefined;this.parent=undefined;this.branchId=undefined
  this.game=player.world
  this.groups=Array.from({length:10},()=>[]);this.selected=new Set()
  this.stage.refresh();this.lens.jump(this.game.geo.HOME);this.lens.goal=39;this.lens.yaw=0;this.lens.tilt=.8
  this.speed=2;this.pause=false;this.ready=false;this.fresh=false
  this.clearView()
 }
 private clearView(){
  this.stage.onFoot=false;this.lens.third=false;this.hover=0;this.message='';this.marks=[]
  this.lastNotice=this.game.notices[0];this.ui=true
  this.cancel();this.open(this.game.result&&!this.film?'finish':'none')
 }
 live(){
  if(!this.session)return
  const {camera,...data}=this.session.parked
  this.session=undefined
  Object.assign(this,data)
  Object.assign(this.lens,camera);this.stage.refresh()
  this.clearView()
 }
 join(){
  if(!this.session||!this.film||this.session.seeking!==undefined||this.game.result)return
  this.session.joined=true
  this.game=new Game({},this.game.snapshot());this.beginJournal()
  this.pause=true;this.speed=1;this.stage.refresh()
  this.clearView();this.toast('已接管'+this.game.geo.HOME.name+'，空格继续。可随时返回原局。')
 }
 seek(tick:number,play=false){
  const film=this.film,session=this.session
  if(!film||!session)return
  const target=clamp(Math.round(tick),film.tape.initial.tick,film.tape.end)
  session.seeking=target;this.pause=true;this.cancel()
  film.beginSeek(target)
  this.game=film.world;this.stage.refresh()
  const advance=()=>{
   if(session!==this.session||session.seeking!==target||!this.film)return
   const now=performance.now()
   while(!film.finished&&film.world.tick<target){
    film.step()
    if(performance.now()-now>17){requestAnimationFrame(advance);return}
   }
   session.seeking=undefined;this.pause=!play||film.finished
   this.lastNotice=this.game.notices[0]
   this.dirty++
  }
  advance()
 }
 edit(){
  if(this.net.member)return
  if(this.session){this.toast('请先返回原局再进入造境');return}
  if(this.follow)this.toggleRide()
  this.viewLead=0
  if(!this.workshop){
   const backup=this.snapshot('造境前的原局')
   const id=crypto.randomUUID()
   backup.backup=id
   void this.vault.write('origin',backup).catch(()=>this.toast('原局暂存于内存，请在关闭页面前返回原局并导出'))
   this.branchId=id
   const {x,z,goal,tilt,yaw}=this.lens
   this.parent={game:this.game,journal:this.journal,sel:this.selected,groups:this.groups,pause:this.pause,ready:this.ready,camera:{x,z,goal,tilt,yaw}}
   this.game=branch(this.game)
   this.workshop=new Workshop()
   this.selected=new Set()
   this.groups=structuredClone(this.groups)
   this.stage.refresh()
  }
  this.workshop.active=true
  this.cancel();this.open('none');this.hover=0
 }
 async unbranch(){
  if(!this.parent){
   try{
    const previous=this.game,slot=await this.vault.read('origin')
    if(previous!==this.game)return
    if(slot&&this.branchId&&slot.backup===this.branchId){this.reset({},slot);return}
   }catch{}
   this.toast('找不到对应原局，请从存档菜单选取')
   return
  }
  const {game,journal,sel,groups,pause,ready,camera}=this.parent
  this.journal=journal
  this.game=game;this.groups=groups;this.selected=sel;this.pause=pause;this.ready=ready
  this.parent=undefined;this.workshop=undefined;this.branchId=undefined
  Object.assign(this.lens,camera)
  this.lens.third=false;this.stage.onFoot=false;this.stage.refresh()
  this.cancel();this.open('none')
 }
 leaveEdit(){
  this.beginJournal()
  if(this.workshop)this.workshop.active=false
  this.dirty++;this.ready=false;this.pause=false;this.cancel()
  void this.save('auto')
 }
 toggleRun(){
  if(this.net.member)return this.net.toggle()
  if(this.session?.seeking!==undefined)return
  if(this.film?.finished){this.seek(this.film.tape.initial.tick,true);return}
  if(this.workshop?.active){this.leaveEdit();return}
  if(this.ready){this.ready=false;this.pause=false}
  else this.pause=!this.pause
  this.dirty++
 }
 toggleRide(key?:string){
  if(this.net.watching)return this.toast('观战席不能亲临')
  if(this.film){this.toast('接管对局后可亲临');return}
  if(this.game.manual&&!key){this.dispatch({op:'manual',id:0});this.lens.third=false;this.stage.onFoot=false;this.cancel();return}
  const selected=this.own
  const requested=key??(selected.length===1&&isHero(selected[0].kind)?selected[0].kind:'liubei')
  const room=this.session?.taking
  const soldier=room&&!key?(selected.find(e=>canPilot(this.game,e))??this.game.all.get(this.session!.drill!.lead)??this.game.units.find(e=>canPilot(this.game,e))):undefined
  const lord=soldier??this.heroes.find(e=>e.kind===requested)
  if(room&&!lord)return this.toast('青军已退阵，可重试或返回慢放')
  if(!lord||lord.host)return this.toast('所选将领须在场上，试试其他将领')
  if(this.net.companion===lord.id)return this.toast('同伴正在指挥该将，试试其他将领')
  if(lord===this.follow)return
  if(!this.dispatch({op:'manual',id:lord.id}).n)return
  this.start();this.select([lord]);this.lens.azimuth=lord.angle;this.lens.inclination=.247
  this.jumpOrder=0;this.wagon=undefined;this.hover=0;this.lens.third=true
 }
 open(m:Menu){
  if(m==='hall'&&(this.session||this.workshop?.active)){this.toast('请先返回原局再参加演武');return}
  if(this.net.member){
   if(m!=='none'&&this.net.inPlay)this.net.brake()
   if(this.net.lobby?.phase==='ready'||['road','campaign','new','review','save'].includes(m))m='hall'
   if(m==='main'&&this.net.lobby?.phase==='finished')m='finish'
  }
  if(m!==this.menu)this.net.confirm=undefined
  if(m==='road'){
   this.road.open(this)
   void this.vault.opened.then(()=>{if(this.menu==='road')this.menuRevision++})
  }
  if(m==='market'){this.marketNote='';this.terms=undefined;this.lots=1}if(m==='office')this.officeResponse='';if(m==='tree')this.studyResponse='';if(m!=='none')this.wagon=undefined;this.aiming=undefined;this.menu=m;this.menuRevision++;this.dirty++;this.drag=undefined;this.hover=0;this.sound.pick()}
 reset(opts:Partial<Options>,slot?:Slot){
  if(this.net.member)return
  this.viewLead=0;this.wagon=undefined
  this.game=new Game(opts,slot?.state);this.parent=undefined;this.workshop=undefined;this.game.manual=undefined
  this.session=undefined;this.beginJournal()
  this.fresh=false;this.branchId=slot?.experiment
  if(this.branchId){
   this.workshop=new Workshop()
   this.workshop.active=!!slot?.editing
  }
  this.cancel();this.hover=0;this.marks=[];this.message='';this.lastNotice=undefined;this.groups=slot?.groups??Array.from({length:10},()=>[])
  this.selected=new Set(slot?.sel??[this.heroes.find(e=>e.kind==='liubei')!.id])
  this.speed=1;this.ready=slot?.ready??true;this.pause=!!slot&&!this.ready
  Object.assign(this.lens,slot?.camera??{x:this.game.geo.HOME.x+.55,z:this.game.geo.HOME.z+1.3,size:19,yaw:entryYaw(this.game.geo),tilt:.788})
  this.lens.goal=this.lens.size;this.lens.third=false;this.stage.refresh();this.stage.onFoot=false
  this.open(this.game.result?'finish':'none')
 }
 snapshot(title:string):Slot{
  const {x,z,size,yaw,tilt}=this.lens
  return {title,date:new Date().toLocaleString('zh-CN',{hour12:false}),state:this.game.snapshot(),camera:{x:clamp(x,0,N-1),z:clamp(z,0,N-1),size,yaw,tilt},groups:structuredClone(this.groups),sel:[...this.selected],ready:this.ready,experiment:this.branchId,editing:this.workshop?.active}
 }
 async save(i:string){
  if(this.net.member||this.film||this.session&&i==='auto')return false
  try{
   const id=i==='auto'&&this.branchId?'experiment':i==='auto'&&this.game.options.north&&this.road.linked.has(this.game)?'north':i
   const slot=this.snapshot(id==='north'?'北征':id==='experiment'?'造境副本':i==='auto'?'自动存档':'存档 '+i)
   await this.vault.write(id,slot)
   if(i!=='auto'&&i!=='north')this.toast('已写入本机存档 '+i)
   return true
  }catch{this.toast('本机写入失败，请导出对局');return false}
 }
 async load(i:string,valid?:()=>boolean){
  if(this.net.member)return false
  try{
   const current=this.game,slot=await this.vault.read(i)
   if(current!==this.game||valid&&!valid())return false
   if(slot){this.reset({},slot);if(i==='north'&&this.game.options.north)this.road.linked.add(this.game);return true}
   this.toast('存档为空')
  }catch{this.toast('无法读取，当前对局已保留')}
  return false
 }
}
