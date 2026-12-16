import {solo} from '../assets'
import {refreshPost} from '../hud/envoys'
import {codePattern,opening,path,port,protocol,standard,type Lobby,type Message,type Request,type Seat,type Setting} from './protocol'
import {screenGame,updateField} from './project'
import type {Client} from '../hud/state'
import type {Command,Response} from '../game/dispatch'
import type {Point} from '../game/land'
import {entryYaw} from '../game/geography'
import {packTemporary,unpackTemporary,validateTape} from '../hud/vault'

const sessionKey='zhulu-table/seat1',rescueKey='zhulu-table/single1'
const url=()=> (location.protocol==='https:'?'wss:':'ws:')+'//'+location.hostname+':'+port+path
type Ticket={code:string,token:string}
type Parked=NonNullable<Client['session']>['parked']&{ui:boolean,mission:boolean}
export class Link {
 lobby?:Lobby
 seat:Seat=0
 stepTime=0
 companion?:number
 card:Setting={...standard}
 nick=''
 invite=''
 info=''
 error=false
 dialog:'login'|'host'|'join'='login'
 confirm?:'leave'|'concede'|'close'
 status:'off'|'dialing'|'online'|'retry'='off'
 ping=0
 replay=''
 private parked?:Parked
 private socket?:WebSocket
 private ticket?:Ticket
 private pending?:Request
 private serial=0
 private tries=0
 private heard=0
 private retry?:number
 private pulse?:number
 private driveAt=0
 private panel=false
 private drive=''
 private need=false
 get active(){return !!this.parked}
 get member(){return !!this.lobby}
 get watching(){return this.member&&!this.seat}
 get host(){return this.seat===1}
 get paused(){return this.status!=='online'||!this.lobby||this.lobby.paused||this.lobby.interrupted}
 get cooperative(){return this.lobby?.setting.table==='coop'}
 get inPlay(){return this.active&&this.lobby?.phase==='playing'}
 get canConcede(){return this.inPlay&&!this.watching&&(!this.cooperative||this.host)}
 constructor(public u:Client){}
 boot(){
  if(solo)return
  try{
   const ticket=JSON.parse(sessionStorage.getItem(sessionKey)??'null')
   if(ticket&&codePattern.test(ticket.code)&&/^[0-9a-f]{48}$/.test(ticket.token)){
    this.ticket=ticket
    this.u.open('hall')
    void this.recover(ticket)
   }
  }catch{}
  const entry=new URL(location.href),invite=entry.searchParams.get('room')?.toUpperCase()
  if(invite&&codePattern.test(invite)){
   entry.searchParams.delete('room')
   history.replaceState(null,'',entry)
   if(!this.ticket){this.invite=invite;this.dialog='join';this.u.open('hall')}
  }
  window.addEventListener('online',()=>{if(this.ticket&&this.status==='retry')this.connect()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.brake()})
 }
 private async recover(ticket:Ticket){
  const u=this.u
  this.status='dialing';this.info='正在读取演武前的单机进度…';this.redraw()
  try{
   const note=JSON.parse(sessionStorage.getItem(rescueKey)??'null')
   if(note&&note.code===ticket.code){
    const slot=await unpackTemporary(note.data)
    if(this.ticket!==ticket)return
    u.reset({},slot)
    if(note.linked&&u.game.options.north)u.road.linked.add(u.game)
    u.open('hall')
   }
  }catch{u.toast('未能读取单机暂存，已保留原有存档。',4500)}
  if(this.ticket===ticket){this.status='off';this.connect()}
 }
 private async backup(code:string){
  const u=this.u
  if(u.ready&&u.fresh&&u.game.tick===0&&!u.branchId)return
  try{
   const linked=u.road.linked.has(u.game)
   const data=await packTemporary(u.snapshot('演武前的单机原局'))
   if(this.ticket?.code===code)sessionStorage.setItem(rescueKey,JSON.stringify({code,data,linked}))
  }catch{
   if(this.ticket?.code===code)this.notice('原单机进度只保留在当前页面，请避免刷新。',true)
  }
 }
 private remember(data?:Ticket){
  this.ticket=data
  try{
   if(data)sessionStorage.setItem(sessionKey,JSON.stringify(data))
   else {sessionStorage.removeItem(sessionKey);sessionStorage.removeItem(rescueKey)}
  }catch{}
 }
 private redraw(){
  this.u.dirty++
  if(['hall','finish','main'].includes(this.u.menu))this.u.menuRevision++
 }
 notice(text:string,bad=false){
  this.info=text;this.error=bad
  if(this.u.menu==='none')this.u.toast(text,3400)
  this.redraw()
 }
 connect(next?:Request){
  if(solo)return
  if(next)this.pending=next
  if(this.status==='online'&&this.socket?.readyState===WebSocket.OPEN){
   if(next){this.send(next);this.pending=undefined}
   return
  }
  if(this.status==='dialing')return
  window.clearTimeout(this.retry);window.clearInterval(this.pulse)
  this.info=this.ticket?'正在恢复原席位…':'正在连接演武场…'
  this.error=false
  this.status='dialing';this.redraw()
  let ws:WebSocket
  try{ws=new WebSocket(url())}catch{this.closed();return}
  this.socket=ws
  const initial=window.setTimeout(()=>{if(this.socket===ws&&this.status==='dialing')ws.close()},6500)
  ws.onmessage=event=>{
   if(this.socket!==ws)return
   this.heard=performance.now()
   try{this.receive(JSON.parse(event.data) as Message)}
   catch{
    if(this.need)return
    this.need=true
    this.send({type:'refresh'})
    this.notice('正在重新校准战场…',true)
   }
  }
  ws.onclose=()=>{
   window.clearTimeout(initial)
   if(this.socket===ws){this.socket=undefined;this.closed()}
  }
 }
 private closed(){
  window.clearInterval(this.pulse)
  this.status='off'
  if(this.ticket){
   this.status='retry';this.tries++
   const timeout=Math.min(5000,600*this.tries)
   this.notice('连接中断，正在尝试回到原席位。',true)
   if(this.u.menu!=='hall')this.u.open('hall')
   this.retry=window.setTimeout(()=>this.connect(),timeout)
   return
  }
  this.pending=undefined
  if(this.member)this.restore()
  this.notice('未连上演武场，请在游戏目录双击「联机逐鹿.command」。',true)
 }
 send(msg:Request){
  if(this.status!=='online'||this.socket?.readyState!==WebSocket.OPEN)return false
  this.socket.send(JSON.stringify(msg));return true
 }
 private receive(msg:Message){
  const u=this.u
  switch(msg.type){
   case 'welcome':
    if(msg.protocol!==protocol){
     this.teardown()
     this.notice('演武场版本不同，请重新启动联机服务。',true)
     return
    }
    this.status='online';this.info='';this.error=false
    if(this.ticket)this.send({type:'resume',...this.ticket})
    else if(this.pending)this.send(this.pending)
    this.pending=undefined
    this.send({type:'ping',clock:performance.now()})
    this.pulse=window.setInterval(()=>{
     if(performance.now()-this.heard>11500)this.socket?.close()
     else this.send({type:'ping',clock:performance.now()})
    },3000)
    this.redraw()
    return
   case 'pong':
    this.ping=Math.round(Math.max(0,performance.now()-msg.clock))
    return
   case 'error':
    if(msg.expired){this.restore();this.remember()}
    this.notice(msg.reason,true);return
   case 'closed':
    this.teardown()
    this.notice(msg.reason,true);return
   case 'enter':
    const initialJoin=!this.ticket
    this.seat=msg.seat;this.tries=0
    this.remember(this.seat?{code:msg.lobby.code,token:msg.token}:undefined)
    this.info='';this.error=false
    this.setLobby(msg.lobby)
    if(this.seat&&initialJoin)void this.backup(msg.lobby.code)
    return
   case 'lobby':
    this.setLobby(msg.lobby)
    return
   case 'field':{
    const l=this.lobby
    if(!l)return
    const f=msg.frame
    if(f.fresh){
     if(!this.parked)this.park()
     const side=this.seat===2&&l.setting.table==='duel'?2:1
     const restoring=u.game.options.table&&u.game.geo.id===l.setting.region&&f.tick>0&&this.active
     const w=screenGame(opening(l.setting),side)
     u.game=w
     u.hover=0;u.drag=undefined;u.marks=[];u.wagon=undefined
     u.ready=false;u.pause=false;u.ui=true;u.fresh=false;u.lastNotice=undefined
     u.stage.refresh();u.cancel()
     if(!restoring){
      this.replay=''
      u.selected=new Set();u.groups=Array.from({length:10},()=>[])
      const h=w.geo.HOME
      Object.assign(u.lens,{x:h.x+.55,z:h.z+1.3,size:19,goal:19,tilt:.788,yaw:entryYaw(w.geo),third:false})
     }
     this.need=false
    }
    const w=u.game,last=w.manual?.id
    const ended=!!w.result
    updateField(w,f)
    this.companion=f.other
    this.stepTime=performance.now()
    if(w.manual&&w.manual.id!==last){
     u.lens.azimuth=w.manual.yaw;u.lens.inclination=.247
     this.drive='';this.driveAt=0
    }
    if(f.fresh){
     if(!u.selected.size&&u.heroes[0])u.select([u.heroes[0]])
     u.open(w.result?'finish':'none')
     u.toast(l.paused?'席位已恢复 · 空格继续':this.watching?'观战 · 房主视野':this.cooperative?'协作开局 · Alt 点击小地图呼应同伴':'双人演武 · 从'+w.geo.HOME.name+'出发',3900)
    }
    if(!w.manual&&last){u.lens.third=false;u.stage.onFoot=false;u.cancel()}
    if(u.menu==='envoys'){if(f.embassy)u.menuRevision++;else refreshPost(u)}
    if(this.panel){
     if(['goal','office','counties','market','tree','log'].includes(u.menu))u.menuRevision++
     this.panel=false
    }
    if(!ended&&w.result&&l.phase==='finished'&&u.menu!=='finish'){u.open('finish')}
    u.dirty++
    return
   }
   case 'answer':{
    if(!msg.n||msg.notice){
     const text=msg.notice||(msg.n?'':'命令未执行')
     if(u.menu==='office')u.officeResponse=text
     else if(u.menu==='market')u.marketNote=text
     else if(u.menu==='tree')u.studyResponse=text
     else if(u.menu==='none')u.toast(text)
     else this.notice(text,!msg.n)
    }
    this.panel=true
    return
   }
   case 'beacon':
    u.mark(msg.p,true,true);u.sound.alert()
    u.toast(msg.from+' 标记了位置　·　看小地图',3300)
    return
   case 'film':{
    const tape=validateTape(msg.tape)
    const obj=URL.createObjectURL(new Blob([JSON.stringify(tape)],{type:'application/json'}))
    const a=document.createElement('a');a.href=obj;a.download='逐鹿-演武-'+this.lobby?.code+'.json';a.click()
    window.setTimeout(()=>URL.revokeObjectURL(obj),5000)
    this.replay='录像已导出，可从单机战局回放导入。'
    this.redraw()
    return
   }
  }
 }
 private setLobby(l:Lobby){
  const previous=this.lobby
  this.lobby=l
  if(previous?.phase!==l.phase){this.confirm=undefined;this.dialog='login';this.info='';this.error=false}
  if(l.phase==='ready'){
   if(this.dialog!=='host')this.card={...l.setting}
   if(this.u.menu!=='hall')this.u.open('hall')
  }
  if(l.phase==='playing'&&l.interrupted&&!previous?.interrupted)this.notice('同伴或对手暂时离线，三分钟内可重连。')
  if(l.phase==='playing'&&!l.interrupted&&previous?.interrupted)this.notice('已恢复连接 · 空格继续')
  if(l.phase==='playing'&&previous?.paused&&!l.paused){this.driveAt=0;this.drive=''}
  this.redraw()
 }
 private park(){
  const u=this.u
  const {game,journal,selected,groups,pause,ready,fresh,speed,workshop,parent,branchId,ui,mission,wagon,viewLead,closeView}=u
  const {x,z,size,goal,tilt,pitch,yaw,azimuth,inclination,chase}=u.lens
  this.parked={game,journal,selected,groups,pause,ready,fresh,speed,workshop,parent,branchId,ui,mission,wagon,viewLead,closeView,camera:{x,z,size,goal,tilt,pitch,yaw,azimuth,inclination,chase}}
  u.viewLead=0;u.wagon=undefined
  u.workshop=undefined;u.parent=undefined;u.branchId=undefined
 }
 private restore(){
  const u=this.u,back=this.parked
  this.parked=undefined;this.lobby=undefined;this.seat=0
  this.dialog='login';this.confirm=undefined
  this.replay='';this.tries=0;this.companion=undefined
  if(back){
   const {camera,...data}=back
   Object.assign(u,data);Object.assign(u.lens,camera)
   u.stage.refresh();u.stage.onFoot=!!u.follow?.foot;u.lens.third=!!u.follow
   u.hover=0;u.marks=[];u.message=''
   u.cancel();u.lastNotice=u.game.notices[0]
  }
  if(u.menu!=='hall')u.open('hall')
 }
 private teardown(){
  window.clearTimeout(this.retry);window.clearInterval(this.pulse)
  this.remember()
  this.socket?.close();this.socket=undefined
  this.status='off';this.pending=undefined;this.info='';this.error=false
  this.restore()
 }
 leave(){
  this.send({type:'leave'})
  this.teardown()
  this.u.open(this.u.game.result?'finish':'none')
 }
 dispatch(cmd:Command):Response{
  if(this.watching){this.u.toast('观战席不能下令');return {n:0}}
  if(this.lobby?.interrupted||this.lobby?.phase!=='playing')return {n:0}
  const sent=this.send({type:'command',serial:++this.serial,cmd})
  if(!sent)return {n:0,notice:'连接中断'}
  return {n:1}
 }
 toggle(){
  if(this.watching)return this.u.toast('由对局双方控制时间')
  if(this.inPlay)this.send({type:'pause'})
 }
 rate(delta?:number){
  if(!this.host)return this.u.toast('由房主设定对局速度')
  const list=[.5,1,1.5,2],i=list.indexOf(this.lobby!.rate)
  this.send({type:'rate',value:list[delta?Math.max(0,Math.min(list.length-1,i+delta)):(i+1)%list.length]})
 }
 beacon(p:Point){
  if(this.cooperative&&!this.watching){
   this.send({type:'beacon',p})
   this.u.mark(p,true,true)
  }
 }
 brake(){
  const m=this.u.game.manual
  if(!m||!this.inPlay)return
  this.drive='';this.driveAt=0
  this.dispatch({op:'drive',x:0,z:0,yaw:m.yaw,attack:false,sprint:false})
 }
 control(t:number){
  const u=this.u
  if(!this.inPlay||!u.game.manual||this.paused||u.menu!=='none'||document.hidden||t-this.driveAt<39)return
  const {x,z,attack,sprint,lock,yaw}=u.game.manual
  const sign=[x,z,attack,sprint,lock,yaw].join(',')
  if(sign===this.drive&&t-this.driveAt<185)return
  this.dispatch({op:'drive',x,z,attack,sprint,lock,yaw})
  this.driveAt=t;this.drive=sign
 }
 alpha(t:number){return this.paused?1:Math.min(1,Math.max(0,(t-this.stepTime)*.01*(this.lobby?.rate??1)))}
}
