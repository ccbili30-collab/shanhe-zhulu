import {fronts} from '../game/geography'
import {ages} from '../game/catalog'
import {clamp} from '../game/land'
import {allMetrics,canCompare,closestMoment,series,type Analysis,type Moment} from '../game/report'
import {pTime,TICK,type Side,type World,type Notice} from '../game/world'
import {icon,tip,type Icon} from './icons'
import type {Client} from './state'
const ink='#0e1d1e',gold='#f6cf8f',jade='#7fe2bd',red='#ff8e6d'
const value=(n:number|null)=>n===null?'—':Math.floor(n).toLocaleString('en-US')
const stamp=(tick:number)=>pTime(tick/TICK)
const tabs:Analysis[]=['population','army','inflow','commerce','towns','seals']
const maxDisplay=2200
function camp(w:World,s:Side){
 const theme=s===1?'jadeCamp':'redCamp'
 const f=w.teams[s]
 const head='<section class="camp '+theme+'"><h3>'+icon('Flag',15)+w.capital(s).name+(s===1?' · 刘备':' · 赤旗')+'</h3>'
 if(s===2&&!canCompare(w)){
  const count=w.units.filter(e=>!e.host&&e.side===2&&w.visible(e)).length
  return head+'<b>'+icon('ScanEye',15)+' 已侦察</b><dl><dt>视野内人员</dt><dd>'+value(count)+'</dd><dt>已探明建筑</dt><dd>'+w.records.size+'</dd></dl><small>终局可查双方统计</small></section>'
 }
 const number=(k:string,n:number)=>'<dt>'+k+'</dt><dd>'+value(n)+'</dd>'
 const stats=f.stats
 return head+'<b>'+ages[f.age]+' · '+f.tech.length+' 项技艺</b><dl>'+number('现有人口',w.counts[s])+number('累计招募',stats.born)+number('累计营建',stats.built)+number('击破',stats.kills)+number('损失',stats.lost)+number('总收入',Object.values(stats.earned).reduce((a,b)=>a+b,0))+'</dl></section>'
}
function watchable(u:Client,tick:number){
 if(u.session?.joined||u.workshop?.active)return false
 const start=(u.film?.tape.initial??u.journal.initial).tick
 return tick>=start&&tick<=(u.film?.tape.end??u.game.tick)&&u.game.tick>start
}
function review(u:Client,tick:number,n?:Notice){
 if(!watchable(u,tick))return
 if(!u.film)u.watch(u.journal.seal(u.game.geo.HOME.name+'纪事'))
 if(!u.film||!u.session)return
 u.open('none')
 u.seek(tick)
 u.session.tracking=!n
 if(n){u.lens.jump(n);u.lens.goal=20}
}
function bulletin(u:Client,n:Notice,i:number){
 const type:Icon=n.type==='danger'?'Flame':n.type==='done'?'Check':'Bell'
 const visit=!u.game.result||!!u.film
 const can=watchable(u,n.tick)
 const go=(why:string,a:Icon,cmd:string)=>'<button data-'+cmd+'="'+i+'" '+tip(why)+' aria-label="'+why+'">'+icon(a,16)+'</button>'
 return '<li class="'+n.type+'"><time>'+stamp(n.tick)+'</time>'+icon(type,15)+'<span>'+n.text+'</span>'+
  (visit?go('在当前地图定位','LocateFixed','pin'):'')+(can?go('回放此刻','History','moment'):'')+'</li>'
}
export function report(u:Client){
 const w=u.game,all=Object.keys(allMetrics) as Analysis[]
 const options=all.filter(k=>!tabs.includes(k)).map(k=>'<option value="'+k+'">'+allMetrics[k][0]+'</option>').join('')
 const choices=tabs.map(k=>'<button data-stat="'+k+'">'+allMetrics[k][0]+'</button>').join('')
 const notes=w.notices.map((n,i)=>bulletin(u,n,i)).join('')
 const comparison=canCompare(w)
 const start=u.film?.tape.initial.tick??u.journal.initial.tick
 const revision=u.menuRevision
 requestAnimationFrame(()=>{if(u.menuRevision===revision)bind(u,revision)})
 return '<div id="report">'+
  '<div class="reportHead"><b>'+(w.result?w.result.reason:fronts[w.geo.id].name+' · '+(comparison?'全图':w.geo.HOME.name+'视野'))+'</b><span>'+icon('Timer',16)+' '+stamp(w.tick)+'</span></div>'+
  '<div class="balance"><aside>'+camp(w,1)+camp(w,2)+'</aside><section class="trend">'+
  '<div class="measureTabs">'+choices+'<select id="resourceView" aria-label="更多统计"><option value="">更多</option>'+options+'</select></div>'+
  '<div class="legend"><strong id="readingTime"></strong><i></i>'+w.geo.HOME.name+' <output id="one"></output>'+(comparison?'<i></i>'+w.geo.RIVAL.name+' <output id="two"></output>':'')+'</div>'+
  '<canvas id="timeline" aria-label="战局统计趋势，点击或拖动选择时刻"></canvas>'+
  '<input type="range" id="cursor" step="1" min="0" max="0" aria-label="选择统计时刻">'+
  '<div class="reportHint"><p id="definition"></p><button id="watchHere" class="line" type="button">'+icon('History',16)+'回看此刻</button></div>'+
  '<small id="fromTick">'+(w.tick>start&&!u.session?.joined&&!u.workshop?.active?'自 '+stamp(start)+' 起可回放。':'当前没有可回放的记录。')+'每 10 秒取样，含当前时刻。</small></section></div>'+
  '<div class="reportHead"><b>军情记录</b><span>最近 '+w.notices.length+' 条</span></div>'+
  '<ul class="bulletins">'+notes+'</ul>'+(notes?'':'<p>暂未接到军情。下达首令或按空格开始。</p>')+'</div>'
}
const compact=(n:number)=>n>=10000?(n/10000).toFixed(n%10000?1:0)+'万':String(Math.round(n))
function ceiling(top:number){
 if(top<=4)return 4
 const unit=10**Math.floor(Math.log10(top/4))
 return Math.ceil(top/4/unit)*unit*4
}
const inset=47,margin=15
function draw(node:HTMLCanvasElement,points:Moment[],selection:number,compare:boolean){
 const c=node.getContext('2d')
 if(!c||!node.isConnected)return
 const w=node.clientWidth,h=node.clientHeight,dpr=Math.min(2,window.devicePixelRatio)
 if(w<50||h<42)return
 if(node.width!==Math.floor(w*dpr)||node.height!==Math.floor(h*dpr)){node.width=Math.floor(w*dpr);node.height=Math.floor(h*dpr)}
 c.setTransform(dpr,0,0,dpr,0,0)
 c.clearRect(0,0,w,h)
 const from=points[0].tick,to=points.at(-1)!.tick,first=inset,last=w-margin,bottom=h-25,pad=14
 let max=0
 for(const p of points)max=Math.max(max,p.one??0,p.two??0)
 max=ceiling(max)
 const x=(t:number)=>first+(t-from)/Math.max(1,to-from)*(last-first)
 const y=(v:number)=>bottom-(bottom-pad)*v/max
 const line=(x1:number,y1:number,x2:number,y2:number,col:string)=>{
  c.strokeStyle=col;c.lineWidth=1;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()
 }
 c.font='11px system-ui';c.textAlign='right';c.textBaseline='middle'
 for(let i=0;i<=4;i++){
  const v=max*i/4,b=Math.round(y(v))+.5
  line(first,b,last,b,'#dcc89a29');c.fillStyle='#bbccbf';c.fillText(compact(v),first-9,b)
 }
 const ticks=from===to?0:Math.max(1,Math.min(6,Math.floor((last-first)/71)))
 for(let j=0;j<=ticks;j++){
  const v=mixTime(from,to,ticks?j/ticks:0),a=x(v)
  line(a,pad,a,bottom,'#bbdbc018')
  c.textAlign=!j?'left':j===ticks?'right':'center';c.fillStyle='#bbccbf'
  c.fillText(stamp(v),a,bottom+14)
 }
 function plot(side:'one'|'two',col:string){
  const color=c!.createLinearGradient(0,pad,0,bottom)
  color.addColorStop(0,col+'43');color.addColorStop(1,col+'05')
  const path=new Path2D(),step=Math.ceil(points.length/maxDisplay)
  let begin:number|undefined,end=0
  for(let i=0;i<points.length+step-1;i+=step){
   const row=points[Math.min(points.length-1,i)],v=row[side]
   if(v===null)continue
   end=x(row.tick)
   if(begin===undefined){begin=end;path.moveTo(end,y(v))}
   else path.lineTo(end,y(v))
  }
  if(begin===undefined)return
  c!.strokeStyle=col;c!.lineWidth=2.25;c!.lineJoin='round'
  if(side==='two')c!.setLineDash([6,3])
  c!.stroke(path);c!.setLineDash([])
  path.lineTo(end,bottom);path.lineTo(begin,bottom);path.closePath()
  c!.fillStyle=color;c!.fill(path)
 }
 plot('one',jade)
 if(compare)plot('two',red)
 const now=points[selection],a=x(now.tick)
 line(a,pad-2,a,bottom,gold+'b5')
 for(const side of ['two','one'] as const){
  const v=now[side];if(v===null)continue
  c.beginPath();c.arc(a,y(v),4.4,0,Math.PI*2);c.fillStyle=side==='one'?jade:red;c.fill()
  c.lineWidth=1.45;c.strokeStyle=ink;c.stroke()
 }
}
const mixTime=(a:number,b:number,f:number)=>Math.round(a+(b-a)*f)
function bind(u:Client,revision:number){
 const root=document.getElementById('report')
 if(!root||root.dataset.ready)return
 root.dataset.ready=String(revision)
 const elm=<T extends HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!
 const w=u.game,slider=elm<HTMLInputElement>('cursor'),select=elm<HTMLSelectElement>('resourceView')
 const canvas=elm<HTMLCanvasElement>('timeline'),watch=elm<HTMLButtonElement>('watchHere')
 let points:Moment[]=[],at=0
 const compare=!!root.querySelector('#two')
 const paint=()=>{if(u.menuRevision===revision)draw(canvas,points,at,compare)}
 function move(i:number){
  at=clamp(i,0,points.length-1)
  const p=points[at]
  slider.value=String(at)
  slider.setAttribute('aria-valuetext',stamp(p.tick))
  elm('readingTime').textContent=stamp(p.tick)
  elm('one').textContent=value(p.one)
  if(compare)elm('two').textContent=value(p.two)
  watch.disabled=!watchable(u,p.tick)
  paint()
 }
 function choose(k:Analysis){
  if(u.menuRevision!==revision)return
  const prev=points[at]?.tick??w.tick
  points=series(w,k)
  slider.max=String(points.length-1)
  slider.disabled=points.length<2
  for(const b of root!.querySelectorAll('button[data-stat]')){
   b.classList.toggle('selected',b.getAttribute('data-stat')===k)
   b.setAttribute('aria-pressed',String(b.classList.contains('selected')))
  }
  select.value=tabs.includes(k)?'':k;select.classList.toggle('selected',!!select.value)
  elm('definition').textContent=allMetrics[k][1]
  move(closestMoment(points,prev))
 }
 choose('population')
 watch.onclick=()=>review(u,points[at].tick)
 slider.oninput=()=>move(Number(slider.value))
 select.onchange=()=>choose((select.value||'population') as Analysis)
 const pick=(e:PointerEvent)=>{
  const r=canvas.getBoundingClientRect(),f=clamp((e.clientX-r.left-inset)/(r.width-inset-margin),0,1)
  move(closestMoment(points,mixTime(points[0].tick,points.at(-1)!.tick,f)))
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pick(e)}
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))pick(e)}
 root.onclick=e=>{
  const b=(e.target as Element).closest<HTMLButtonElement>('button')
  if(!b)return
  const {stat,pin,moment}=b.dataset
  if(stat){choose(stat as Analysis);return}
  const n=w.notices[Number(pin??moment)]
  if(!n)return
  if(pin!==undefined){
   if(u.follow)u.toggleRide()
   if(u.session)u.session.tracking=false
   u.lens.jump(n);u.lens.goal=20;u.open('none')
   u.marks.push({p:n,time:performance.now(),danger:n.type==='danger'})
  }
  if(moment!==undefined)review(u,n.tick,n)
 }
 const resize=new ResizeObserver(()=>{if(!canvas.isConnected)resize.disconnect();else paint()})
 resize.observe(canvas)
}
