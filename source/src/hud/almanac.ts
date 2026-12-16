import {calendar,calendars,cycle,harvest,interval,seasonName,seasons,skies,span,yields,type Sky} from '../game/seasons'
import {pTime,TICK,type World} from '../game/world'
import {icon,type Icon} from './icons'
const symbols:Record<Sky,Icon>={clear:'Sun',rain:'CloudRain',snow:'Snowflake',mist:'CloudFog'}
export function day(w:World){
 const f=calendar(w)
 return icon(symbols[f.sky],12)+' '+seasonName(w)
}
export function almanac(w:World){
 const o=w.options,climate=o.climate??'steady',living=climate==='living'
 const f=calendar(w),changed=w.tick-f.since%interval
 const forecast=Array.from({length:4},(_,i)=>{
  const at=changed+interval*i
  const {phase,sky}=calendar(w,at)
  return '<section><span>'+(i?pTime(at/TICK):'当前')+'</span>'+icon(symbols[sky],29)+'<strong>'+seasons[phase]+' · '+skies[sky]+'</strong></section>'
 }).join('')
 const effects=living?'林缘每 15 秒有机会长出新树和果丛，附近有人或房屋时会避让。冬季林木休养，鱼群缓慢恢复。':'当前天时只影响景色和环境音，稻田采集速度不变。新对局选择「四时与物产」可开启再生和农收变化。'
 const next=climate==='steady'||o.fixed?'时令固定':Math.ceil((span-f.since%span)/TICK)+' 秒后入'+seasons[cycle[(f.index+1)%4]]
 return '<h3>'+calendars[climate]+'　·　'+next+'</h3><div class="forecast">'+forecast+'</div>'+
  '<h3>稻田采集速度　'+Math.round(harvest(w)*100)+'%</h3>'+
  (living?'<div class="seasonYield">'+cycle.map(k=>'<b class="'+(k===f.phase?'selected':'')+'">'+seasons[k]+' '+Math.round(yields[k]*100)+'%</b>').join('')+'</div><p>雨天另加 10 个百分点。研习和将领带来的加成另计。</p>':'')+
  '<p>'+effects+'</p><p>一季按游戏内 90 秒推演。天气与年景为架空设定。造境中可以指定时令，控制晴雨。</p>'
}
