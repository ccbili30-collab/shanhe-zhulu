import {useArtwork} from './assets'
import './hud/style.css'
import './hud/north.css'
import './hud/hall.css'
import './hud/water.css'
import './hud/annals.css'
import './hud/touch.css'
import './hud/arts.css'
import './hud/drill.css'
import './hud/gallery.css'
import {exercises,isExercise,subframes} from './game/rehearsal'
import './hud/rivals.css'
import './hud/bands.css'
import './hud/scripts.css'
import './hud/pasture.css'
import './hud/envoys.css'
import {Client,speeds} from './hud/state'
import {Hud} from './hud/hud'
import {Overlay} from './hud/overlay'
import {Input} from './hud/input'
useArtwork()
const u=new Client(document.querySelector('canvas')!)
const hud=new Hud(u),overlay=new Overlay(u),input=new Input(u,hud,overlay)
Object.assign(window,{u,stage:u.stage,hud,overlay,input})
Object.defineProperty(window,'game',{get:()=>u.game})
document.getElementById('load')!.remove()
window.addEventListener('resize',()=>{u.stage.resize();overlay.resize()})
u.net.boot()
const query=new URL(location.href).searchParams
const practice=query.get('drill'),study=query.get('study')
if(isExercise(study)&&u.menu==='none'){
 u.drill(exercises[study].ground)
 input.openGallery(study,query.get('close')??'')
}else if(practice&&u.menu==='none')u.drill(practice)
let last=performance.now(),acc=0
let previousGame:typeof u.game|undefined,presentedTick=-1,shown=1
function frame(t:number){
 const game=u.game,dt=Math.max(0,Math.min((t-last)*.001,.22))
 last=t
 if(input.gallery.active){input.gallery.show(dt);requestAnimationFrame(frame);return}
 const take=u.session?.taking?.at
 const fraction=take&&game.tick===Math.floor(take.frame/subframes)+1?take.frame%subframes/subframes:undefined
 if(game!==previousGame||game.tick!==presentedTick)acc=fraction??0
 input.update(dt)
 if(u.net.member){u.net.control(t);acc=0}
 else if(!u.held&&!document.hidden){
  acc+=dt*speeds[u.speed]*10
  while(acc>=1&&!u.held){
   u.step();acc--
   if(!u.film&&game.tick%900===0)void u.save('auto')
  }
  if(game.result&&!u.film){u.campaign.complete(u);if(game.options.north&&u.road.linked.has(game)&&!u.session)void u.save('north');u.open('finish');acc=0}
  if(u.held)acc=0
 }
 if(!u.film&&game.manual&&!u.follow){game.manual=undefined;u.cancel()}
 const n=game.notices[0]
 if(n&&n!==u.lastNotice){
  u.lastNotice=n
  if(n.type==='danger')u.sound.alert()
  if(n.type==='done')u.sound.success()
 }
 if(!document.hidden){u.sound.update();u.sound.combat(game,u.lens,u.held);u.sound.rainfall(u.stage.paint.climate.value.w);if(!u.held)u.sound.playerCues(u.follow)}
 for(const id of u.selected){const e=game.item(id);if(!e||'side'in e&&(e.host||e.side===2&&!game.visible(e))){u.selected.delete(id);u.dirty++}}
 if(u.wagon){
  if('kind' in u.wagon?game.traffic.includes(u.wagon):game.renewal?.families.includes(u.wagon))u.lens.jump(u.wagon)
  else u.wagon=undefined
 }
 if(u.film&&u.session?.tracking){
  const actor=u.heroes.find(e=>e.kind==='liubei')
  if(actor){
   const f=1-Math.exp(-dt*6.5),p=game.all.get(actor.host)??actor
   u.lens.x+=(p.x-u.lens.x)*f;u.lens.z+=(p.z-u.lens.z)*f
  }
 }
 // Pausing mid-stride must not snap the units to the end of the tick
 // and then rewind them on resume. A load or seek starts at its own tick.
 const same=game===previousGame&&game.tick===presentedTick
 const frozen=u.held||document.hidden
 const alpha=u.net.active?u.net.alpha(t):frozen?(same?shown:fraction??1):same&&shown>acc?shown:acc
 previousGame=game;presentedTick=game.tick;shown=alpha
 input.track(dt,alpha)
 u.stage.draw(game,dt,alpha,u.selected,u.hover,u.ghostAt(u.place),u.follow,u.closeView?u.viewLead:0)
 if(!u.held&&!document.hidden){
  u.sound.footfalls(u.stage.effects.tracks.landed,u.lens,u.follow)
  u.sound.work(u.stage.effects.work.struck,u.lens)
 }
 overlay.draw(t,alpha)
 hud.update(t)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
