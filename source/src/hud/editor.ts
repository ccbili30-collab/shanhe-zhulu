import {grazing} from '../game/grazing'
import {enterShelf} from './scenarios'
import {revise} from './author'
import {compact,permits} from '../game/bands'
import {renewal} from '../game/renewal'
import {calendar,cycle,seasonName,harvest,resetSeason,seasons,skies,type Season,type Sky} from '../game/seasons'
import {brushes,muster,type Brush,type Category} from '../game/sandbox'
import {align} from '../game/land'
import {nodeNames,spec,isSpecial,type Unit,type Building,type Kind,type NodeKind} from '../game/catalog'
import {Client} from './state'
import {icon,art,button,corner,tip,type Icon} from './icons'

const types:Record<Category,string>={nature:'山林',people:'人物',town:'城建',erase:'清理'}
const icons:Record<string,Icon>={tree:'Trees',fruit:'Flower2',rock:'Mountain',ore:'Coins',deer:'Footprints',relic:'Seal',fish:'Ship',clear:'Paintbrush',dismiss:'UsersRound',clearTown:'House'}
const brushName=(k:Brush)=>Object.hasOwn(spec,k)?spec[k as Kind].name:nodeNames[k as NodeKind]??({clear:'清资源',dismiss:'撤单位',clearTown:'拆建筑'} as Record<string,string>)[k]
const btn=(k:string,name:string,active=false,desc='')=>'<button data-cmd="edit:'+k+'" class="'+(active?'active':'')+'" '+tip(name,desc)+'>'+name+'</button>'
export function editor(u:Client){
 const ed=u.workshop
 if(!ed)return ''
 const {category,brush,side,radius}=ed
 const tabs=(Object.keys(types) as Category[]).map(k=>btn('cat-'+k,types[k],k===category&&!ed.almanac)).join('')+btn('season','天时',ed.almanac)
 const w=u.game,opts=w.options,phase=calendar(w).phase,live=opts.climate==='living'
 const fixed=opts.fixed||!opts.climate||opts.climate==='steady'
 const climate='<div class="switchers">'+cycle.map(s=>btn('phase-'+s,seasons[s],s===phase)).join('')+'</div>'+
 '<div class="switchers">'+btn('flow',fixed?'时令固定':'四季流转',!fixed,'点击切换时令是否随时间改变。')+btn('growth',live?'物产再生中':'开启再生',live,'时令影响稻田采集速度，林果和鱼群可以再生。')+'</div>'+
 '<div class="switchers">'+btn('sky-auto','随季',!opts.weather)+Object.entries(skies).map(([k,v])=>btn('sky-'+k,v,k===opts.weather)).join('')+'</div>'+
 '<p class="climateStatus">'+seasonName(w)+'　稻田采集 '+Math.round(100*harvest(w))+'%</p>'
 const list=brushes[category].filter(k=>category!=='people'||permits(opts,side,k as Unit)).map(k=>'<button data-cmd="edit:tool-'+k+'" '+tip(brushName(k),k in spec?spec[k as Kind].desc:'点击放置或按住拖动')+' class="'+(brush===k?'active':'')+'">'+(icons[k]?icon(icons[k],21):art(k as Kind))+'<span>'+brushName(k)+'</span></button>').join('')
 const box='<aside class="editorBox lacquer">'+corner+'<header>'+icon('PencilRuler',19)+'<b>造境</b><em>沙盒副本</em>'+button('edit:run','开始推演','Play','收起画笔并继续游玩。','Space')+'</header>'+
  '<div class="switchers scriptLinks">'+btn('author',w.playbook?'编辑剧本':'编写剧本',!!w.playbook)+btn('shelf','剧本集')+btn('pasture','放牧',!!w.pasture,'让八群羊在野外活动，领回府衙或马厩归栏。关闭会移除羊群，可撤销。')+(w.playbook?btn('clearBook','移除规则',false,'保留地图与部队。可撤销。'):'')+'</div>'+
  '<div class="switchers">'+tabs+'</div>'+(ed.almanac?climate:'<div class="swatches">'+list+'</div>'+
  '<div class="switchers">'+btn('side1',w.geo.HOME.name+' · 青',side===1)+btn('side2',w.geo.RIVAL.name+' · 赤',side===2)+'</div>'+
  (category==='town'?'<div class="switchers">'+btn('rotate','转向 '+ed.rotation*90+'°')+'</div>':'<div class="switchers"><small>半径</small>'+[0,1,2,4].map(i=>btn('rad'+i,i===0?'单点':i+' 格',i===radius)).join('')+'</div>'))+
  '<div class="switchers">'+btn('undo','撤销',false,'回到上一个笔画前的世界。')+btn('redo','重做')+btn('supply','补给',false,'选中势力每项资源增加 500。')+'</div>'+
  '<div class="switchers">'+btn('pilot',u.game.options.pilot?'双方自治中':'双方自治',!!u.game.options.pilot,'让两方发展城镇、编军、争夺领地。')+btn('renewal','乡里兴替',!!u.game.renewal,'民户自行迁居，县邑积蓄物资帮助败方重建。关闭会清空本轮乡里志，在途民户返乡。')+btn('age','提升阶段')+'</div>'+
  '<div class="switchers"><small>会战</small>'+[100,1000,10000].map((n,i)=>btn('mass'+n,['百人','千人','万人'][i],false,'补充双方队伍至指定总人数，预置进军命令。')).join('')+'</div>'+
  '<footer>'+(u.canReturn?btn('restore','回到原局'):'')+btn('run','开始推演',true)+'</footer></aside>'
 return box
}
export function editAction(u:Client,k:string){
 if(k==='enter'){u.edit();return}
 const ed=u.workshop,g=u.game
 if(!ed)return
 const side=g.teams[ed.side]
 u.dirty++
 if(k==='shelf'){enterShelf(u);return}
 if(k==='author'){revise(u);return}
 if(k==='clearBook'&&g.playbook){ed.remember(g);ed.changed=true;g.playbook=undefined;u.toast('已清除剧本事件，可撤销');return}
 if(k==='restore'){u.unbranch();return}
 if(k==='run'){u.leaveEdit();return}
 if(k==='season')ed.almanac=true
 else if(k.startsWith('cat-'))ed.choose(k.slice(4) as Category)
 else if(k.startsWith('tool-'))ed.choose(ed.category,k.slice(5) as Brush)
 else if(k==='rotate')ed.rotation=(ed.rotation+1)%4
 else if(k.startsWith('rad'))ed.radius=Number(k.slice(3))
 else if(k.startsWith('side')){
  ed.side=k==='side1'?1:2
  if(ed.category==='people'&&isSpecial(ed.brush as Unit))ed.choose('people',compact(g.options,ed.side)?.unit)
 }
 else if(k==='undo'||k==='redo'){
  if(!ed.back(g,k==='redo'))u.toast(k==='redo'?'没有可重做的笔画':'已到副本起点')
  u.stage.refresh()
 }else{
  ed.remember(g)
  const o=g.options
  if(k.startsWith('phase-'))resetSeason(g,k.slice(6) as Season)
  if(k==='flow'){
   const hold=!o.fixed&&!!o.climate&&o.climate!=='steady'
   resetSeason(g,calendar(g).phase);o.fixed=hold
  }
  if(k==='growth')o.climate=o.climate==='living'?'cycle':'living'
  if(k.startsWith('sky-')){
   if(k==='sky-auto')delete o.weather
   else o.weather=k.slice(4) as Sky
  }
  if(k==='pasture'){grazing(g,!g.pasture);u.toast(g.pasture?'放牧已开启 · 试演时按 Shift + Y 查看牧野':'羊群已移除 · 可撤销')}
  if(k==='renewal'){renewal(g,!g.renewal);u.toast(g.renewal?'乡里兴替已开启，按 Shift + J 查看乡里志':'乡里志已清空，在途民户返乡。可撤销') }
  if(k==='pilot'){
   g.options.pilot=!g.options.pilot
   if(g.options.pilot&&g.options.difficulty==='learn'){
    g.options.difficulty='normal'
    for(const t of [g.teams[1],g.teams[2]])t.nextWave=g.tick+1800
   }
  }
  if(k==='supply'){
   for(const r of ['wood','food','stone','gold'] as const)side.stock[r]+=500
   u.toast(u.game.capital(ed.side).name+'四项资源各增加 500')
  }
  if(k==='age'){
   if(g.structures.some(x=>x.side===ed.side&&x.queue.some(item=>item.job==='advance'))){
    ed.undo.pop();return u.toast('府衙正在晋升，请等候或取消该任务')
   }
   side.age=Math.min(3,side.age+1);u.toast('当前发展阶段 '+(side.age+1)+' / 4')
  }
  if(k.startsWith('mass')){
   const target=Number(k.slice(4)),n=muster(g,target)
   u.lens.jump({x:80,z:80});u.lens.yaw=0;u.lens.goal=target===10000?177:100
   u.selected.clear();u.toast(n?'已增派 '+n+' 人，按空格开始':'现有人口已达目标')
  }
 }
}
export function brush(u:Client,first=false){
 const ed=u.workshop;if(!ed?.active||ed.almanac)return
 const w=u.game
 if(first)ed.remember(w)
 const n=ed.plot(w,u.place)
 if(n===0&&first&&ed.category==='town'){
  const k=ed.brush as Building
  ed.undo.pop();u.toast(w.canPlace(k,align(u.place,spec[k].size),ed.side,false)||'请避开已有人员')
 }
 u.dirty++
}
export function previewBrush(u:Client,c:CanvasRenderingContext2D){
 const ed=u.workshop
 if(!ed?.active||ed.almanac||u.mouse.x<0||u.menu!=='none')return
 const p=u.place,l=u.lens,w=u.game
 const block=ed.category==='town',k=ed.brush as Building,size=block?spec[k].size:1
 const q=align(p,size),a=l.project(q),r=(ed.radius+.5)*l.height/l.size
 c.fillStyle=ed.category==='erase'?'#f9995633':ed.side===1?'#7affbb36':'#ff603d36'
 c.strokeStyle=ed.side===1?'#bcffcc':'#ffa078';c.lineWidth=2
 c.beginPath()
 if(block){
  const d=size/2
  if(w.canPlace(k,q,ed.side,false)){c.fillStyle='#b6252266';c.strokeStyle='#ff8263'}
  for(const [x,z] of [[-d,-d],[d,-d],[d,d],[-d,d]]){
   const v=l.project({x:q.x+x,z:q.z+z});c.lineTo(v.x,v.y)
  }
  c.closePath()
 }else c.ellipse(a.x,a.y,r,r*Math.sin(l.pitch),0,0,Math.PI*2)
 c.fill();c.stroke()
}
