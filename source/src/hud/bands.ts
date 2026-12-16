import {bands,compact,barracks,type Company} from '../game/bands'
import {ages,requirements,spec,techs} from '../game/catalog'
import {priceText} from '../game/orders'
import {regions} from '../game/geography'
import type {Options,Side} from '../game/world'
import {art,icon} from './icons'
import type {Client} from './state'

export const bandChoices={'':'本部常军',...Object.fromEntries(regions.map(r=>[r,bands[r].name+' · '+bands[r].style]))}
function featureNote(f:Company){
 const soldier=spec[f.unit],book=techs[f.book]
 const previous=(requirements[f.book]??[]).map(t=>techs[t].name).join('、')
 return '<div class="regimentNote"><b>'+soldier.name+'</b> · '+ages[soldier.age]+' · '+spec[barracks(f.unit)].name+'<p>'+soldier.desc+'</p><b>'+book.name+'</b> · '+ages[book.age]+' · '+spec[book.at].name+' · 先习'+previous+'<p>'+book.desc+'</p></div>'
}
export function compareBands(o:Options){
 if(!o.retinue&&!o.rivalBand)return ''
 return ([1,2] as Side[]).map(side=>{
  const f=compact(o,side),title=(side===1?'我方':'敌方')+' · '
  if(!f)return '<div class="conscript">'+icon('Formation',30)+'<div><b>'+title+'本部常军</b><small>保留通用兵种与技艺。</small></div></div>'
  return '<details class="pickBanner"><summary>'+art(f.unit)+'<span><b>'+title+f.name+icon('ChevronDown',13)+'</b><small>'+f.perk+'</small></span></summary>'+featureNote(f)+'</details>'
 }).join('')
}
export function contingency(u:Client){
 const w=u.game
 const cards=([1,2] as Side[]).map(side=>{
  const f=compact(w.options,side),own=side===1
  const team=own?'我方':'敌方'
  if(!f)return '<section class="standard">'+art('guard')+'<h3>'+team+' · 本部常军</h3><p>使用通用兵种与技艺。</p></section>'
  const soldier=spec[f.unit],book=techs[f.book]
  const enroll=own?w.units.filter(e=>e.side===1&&e.hp>0&&e.kind===f.unit).length:0
  const pending=(item:string)=>w.structures.reduce((n,b)=>b.side===1?n+b.queue.filter(q=>q.job===item).length:n,0)
  const actions=own?'<div class="levyActions"><button class="edict" data-cmd="band:unit">'+icon('Formation',16)+'在役 '+enroll+' · 待募 '+pending(f.unit)+'</button>'+
    '<button class="edict" data-cmd="band:book">'+icon('BookOpen',15)+book.name+' · '+(w.tech(1,f.book)?'已掌握':pending(f.book)?'研习中':'查阅')+'</button></div>':'<small class="bandSecret">'+icon('Eye',14)+' 敌军招募、研习进度保密</small>'
  return '<section><div class="levyLead">'+art(f.unit)+'<div><em>'+team+'　/　'+f.style+'</em><h3>'+f.name+'</h3><p>'+f.perk+'</p></div></div>'+featureNote(f)+
   '<div class="tallies"><span>'+soldier.name+'</span><span>'+priceText(soldier.cost)+'</span>'+soldier.time+' 秒<span>'+book.name+'</span><span>'+priceText(book.cost)+'</span>'+book.time+' 秒</div>'+actions+'</section>'
 }).join('')
 return '<div class="levies">'+cards+'</div><footer><p>此处为基础用度与时长。点击我方兵种或技艺，可在发展册内下令。部曲与技艺为架空设定。</p>'+(u.film?'':'<button class="line" data-cmd="d:office">'+icon('Columns3',17)+'幕府调度</button>')+'</footer>'
}
export function lookupBand(u:Client,key:string){
 const f=compact(u.game.options)
 if(!f||key!=='book'&&key!=='unit')return
 u.leaf=f[key]
 u.bookTab=key==='book'?0:2
 u.open('tree')
}
