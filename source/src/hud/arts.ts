import {active,artOf,arts,restored,waitFor,type Gesture} from '../game/maneuver'
import type {Entity,World} from '../game/world'
import {icon,keycap,type Icon} from './icons'

const keys:Record<Gesture,string>={guard:'Z',move:'B'}
const symbols:Record<keyof typeof arts,Icon>={guard:'ShieldCheck',gallop:'Horse',step:'Footprints',rescue:'HeartPulse'}
const gestures=['guard','move'] as const
/** Keep the actual buttons mounted while the indicators change. On a
 * multi-touch screen the release can occur many ticks after the press. */
export const gesturePad=gestures.map(k=>'<button class="gesture" data-cmd="maneuver:'+k+'" id="gesture-'+k+'"><i></i><span></span><b></b>'+keycap(keys[k])+'</button>').join('')
export function updateArts(w:World,e:Entity){
 const v=restored(e,w.tick)
 for(const key of gestures){
  const btn=document.getElementById('gesture-'+key)!,kind=artOf(e,key),a=arts[kind]
  if(btn.dataset.art!==kind){
   btn.dataset.art=kind
   btn.setAttribute('aria-label',a.name)
   btn.setAttribute('data-tip',a.name+'|'+a.desc+'~气力 '+a.cost+' · 间隔 '+a.cool/10+' 秒|'+keys[key])
   btn.querySelector('i')!.innerHTML=icon(symbols[kind],21)
  }
  const cd=waitFor(w,e,key)
  const held=active(key==='guard'?e.rhythm?.protect:e.rhythm?.burst?.until,w.tick)
  const empowered=active(key==='guard'?e.rhythm?.reply:e.rhythm?.surge,w.tick)
  const value=cd&&!held&&!empowered?(cd/10).toFixed(1):empowered?key==='guard'?'守正':'乘势':a.name
  btn.classList.toggle('recovering',cd>0)
  btn.classList.toggle('empowered',!!empowered)
  btn.classList.toggle('performing',!!held)
  btn.classList.toggle('tired',v<a.cost)
  btn.style.setProperty('--arc',360*(1-cd/a.cool)+'deg')
  btn.querySelector('span')!.textContent=value
  btn.querySelector('b')!.textContent=String(a.cost)
 }
}
