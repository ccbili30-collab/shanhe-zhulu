import {drillStrip} from './drill'
import {asset} from '../assets'
import type {Client} from './state'
import {pTime} from '../game/world'
import type {Tape} from '../game/chronicle'
import {subtitle,boardFor} from '../game/geography'
import {clamp} from '../game/land'
import {validateTape} from './vault'
import {button,corner,icon,tip} from './icons'

const $=(id:string)=>document.getElementById(id)!
function status(text:string){
 const a=$('tapeStatus')
 if(a)a.textContent=text
}
function loadFile(u:Client){
 const input=document.createElement('input')
 input.type='file';input.accept='.json'
 input.onchange=async()=>{
  const file=input.files?.[0];if(!file)return
  try{
   if(file.size>48e6)throw Error()
   const tape=validateTape(JSON.parse(await file.text()))
   if(u.menu==='review')u.watch(tape)
  }catch{status('无法打开，请选择由逐鹿导出的回放文件。')}
 }
 input.click()
}
export async function tapeAction(u:Client,x:string){
 if(x==='return'){u.live();return}
 if(x==='join'){u.join();return}
 if(x==='restart'){if(u.film)u.seek(u.film.tape.initial.tick,true);return}
 if(x==='track'&&u.session){u.session.tracking=!u.session.tracking;u.dirty++;return}
 if(x==='import'){loadFile(u);return}
 if(x==='earlier'||x==='later'){
  const film=u.film;if(!film)return
  const pins=film.tape.pins??[],tick=u.game.tick
  const next=x==='earlier'?pins.filter(n=>n.tick<tick-25).at(-1):pins.find(n=>n.tick>tick+5)
  const t=next?.tick??(x==='earlier'?film.tape.initial.tick:film.tape.end)
  u.seek(t,!u.pause)
  if(u.session)u.session.tracking=false
  if(next){u.lens.jump(next);u.lens.goal=25;u.toast(next.text)}
  else if(!t)u.lens.jump(u.game.geo.HOME)
  return
 }
 if(u.session||u.workshop?.active)return
 const current=u.game
 try{
  if(x==='sample'||x==='saved'){
   status('读取战局…')
   const tape=x==='sample'?validateTape(await (await fetch(asset('/replays/chengdu.json'))).json()):await u.vault.readTape()
   if(!tape){status('这台设备还没有收藏回放。');return}
   if(current===u.game&&u.menu==='review')u.watch(tape)
   return
  }
  if(u.game.tick===u.journal.initial.tick){status('发出首令并推进对局后可回看。');return}
  const tape=u.journal.seal(u.game.options.mode==='free'?'造境纪事':subtitle(u.game.geo))
  if(x==='current')u.watch(tape)
  if(x==='export'){
   const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(tape)],{type:'application/json'}))
   a.href=url;a.download='逐鹿-回放-'+tape.end+'.json';a.click()
   setTimeout(()=>URL.revokeObjectURL(url),3000)
  }
  if(x==='store'){
   await u.vault.writeTape(tape)
   status('已收藏本局 · '+pTime(tape.end/10)+' · '+tape.date)
  }
 }catch{status('回放读写失败。原局已保留。')}
}
function panel(tape:Tape){
 const city=boardFor(tape.initial.options.region,tape.initial.options.swapStarts).HOME.name
 const {initial,end,title,pins=[]}=tape
 const dots=pins.map(n=>{
  const fraction=(n.tick-initial.tick)/Math.max(1,end-initial.tick)
  const x=clamp(fraction*100,0,100)
  return '<i class="'+(n.type==='danger'?'hot':'')+'" style="left:'+x+'%" '+tip(pTime(n.tick/10),n.text)+'></i>'
 }).join('')
 return '<div class="filmPanel lacquer">'+corner+
 '<div class="filmTitle">'+icon('History',17)+'<b>'+title+'</b><span id="tapeState"></span></div>'+
 '<div class="seekBar">'+button('tape:restart','重新播放','RotateCcw')+button('tape:earlier','上一段','ChevronLeft','退到上一条军情。')+
 '<div class="filmLine">'+dots+'<input id="seek" aria-label="回放进度" type="range" min="'+initial.tick+'" max="'+end+'" step="1"></div>'+button('tape:later','下一段','ChevronRight','跳至下一条军情。')+'<span id="replayTime"></span></div>'+
 '<div class="filmButtons"><button data-cmd="tape:track" '+tip('跟随刘备','镜头以刘备为中心，手动平移会退出跟随。')+'>'+icon('LocateFixed',16)+'随军</button><button data-cmd="tape:join" '+tip('从这里开始游玩','接管'+city+'，可返回原局。请用手动存档保留这段新进展。')+'>'+icon('Flag',16)+'接管'+city+'</button><button data-cmd="tape:return">'+icon('Undo2',16)+'回到原局</button></div></div>'
}
const mounted=new WeakMap<HTMLElement,Tape>()
export function theater(u:Client){
 const el=$('film'),session=u.session,player=u.film
 if(!session){mounted.delete(el);if(el.childElementCount)el.replaceChildren();return}
 if(session.drill){drillStrip(u,el,session.drill);return}
 if(!player){
  if(!el.querySelector('.joined'))el.innerHTML='<button class="joined lacquer" data-cmd="tape:return" '+tip('结束接管','返回之前的对局。请用手动存档保留接管进度。')+'>'+icon('History',17)+'接管中　·　回到原局</button>'
  return
 }
 if(!$('seek')||mounted.get(el)!==player.tape){
  mounted.set(el,player.tape)
  el.innerHTML=panel(player.tape)
  const slider=$('seek') as HTMLInputElement
  slider.oninput=()=>{$('replayTime').textContent=pTime(+slider.value/10)}
  slider.onchange=()=>{u.seek(+slider.value);slider.blur()}
 }
 const slider=$('seek') as HTMLInputElement
 if(document.activeElement!==slider){
  slider.value=String(u.game.tick)
  $('replayTime').textContent=pTime(u.game.tick/10)+' / '+pTime(player.tape.end/10)
 }
 $('tapeState').textContent=session.seeking!==undefined?'定位中…':player.finished?(player.verified?'终局已核对':'终局有差异'):(u.pause?'暂停':'回放中')
 el.querySelector('button[data-cmd="tape:track"]')!.classList.toggle('on',!!session.tracking)
 ;(el.querySelector('button[data-cmd="tape:join"]') as HTMLButtonElement).disabled=!!u.game.result||session.seeking!==undefined
}
