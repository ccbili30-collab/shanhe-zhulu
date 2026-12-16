import {crimson,isRival,spec,type Rival} from '../game/catalog'
import {gifts} from '../game/heroes'
import {strategies} from '../game/match'
import {art,icon} from './icons'
import type {Client} from './state'

const roles:Record<Rival,string>={shen:'太守',huan:'骑督',shao:'医正',wen:'校尉'}
const stories:Record<Rival,string>={
 shen:'郡府粮吏出身，守城时常巡田。离开府衙八格之外，便顾不到农事。',
 huan:'从西陲驿道走来的领队人，长于辨路。骑军出营时，常由她举起第一面旗。',
 shao:'行医多年，熟悉乡间小径。每逢两军相持，便跟随受伤的同伴一同行进。',
 wen:'随父修过栈道、城门。交锋后，会抽身照应附近受损的城防。'
}
function find(u:Client,k:Rival){
 const w=u.game
 return w.units.find(e=>e.side===2&&!e.host&&e.kind===k&&e.hp>0&&w.visible(e))
}
export function rivals(u:Client){
 const w=u.game
 if(!w.options.rivals)return ''
 const cards=crimson.map(k=>{
  const s=spec[k],v=find(u,k),a=gifts[k]
  const seen=v?'<button class="edict" data-cmd="rival:'+k+'">'+icon('Focus',16)+'定位 · '+Math.ceil(v.hp)+' / '+w.max(2,k)+'</button>':'<small>'+icon('Eye',14)+' 当前视野内未见</small>'
  return '<section><div class="rivalLead">'+art(k)+'<div><h3>'+s.name+'<b>'+roles[k]+'</b></h3><p>'+stories[k]+'</p>'+seen+'</div></div><div class="redAbility"><b>'+a.name+'</b>'+a.desc+'<small>间隔 '+a.cool+' 秒</small></div></section>'
 }).join('')
 return '<div class="redTitle"><strong>'+w.geo.RIVAL.name+' · 赤旗军</strong><span>'+strategies[w.options.strategy??'mixed']+'　/　架空人物</span></div>'+
  '<div class="redLine">'+cards+'</div><footer><p>沈谟巡田时，周围十二格的百姓采粮加快四分之一。将领退阵可以在府衙迎还。这里只能定位视野内的将领。</p>'+
  (u.film?'':'<button class="line" data-cmd="d:office">'+icon('Columns3',17)+'幕府调度</button>')+'</footer>'
}
export function locateRival(u:Client,x:string){
 if(!u.game.options.rivals||!isRival(x as Rival))return
 const e=find(u,x as Rival)
 if(!e)return
 if(u.follow)u.toggleRide()
 if(u.session)u.session.tracking=false
 u.select([e],false,true);u.lens.goal=12;u.open('none')
}
