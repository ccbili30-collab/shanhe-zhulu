import {compareBands,bandChoices} from './bands'
import {banners} from '../game/river'
import {drawTerrain} from './topography'
import {boardFor,regions,fronts,terrainNote,type Region} from '../game/geography'
import {calendars,seasons} from '../game/seasons'
import {Game} from '../game/game'
import {ages} from '../game/catalog'
import {N,type Point} from '../game/land'
import {rules,strategies,terrainNames,supplies,hosts,times,type Mode} from '../game/match'
import {normal,type Options} from '../game/world'
import {art,icon} from './icons'
import {crimson,spec} from '../game/catalog'
import type {Client} from './state'
const levels={learn:'练习 · 留守',calm:'休闲 · 缓攻',normal:'标准 · 进取',bold:'挑战 · 速攻'}
const presets:[string,Partial<Options>][]=[
 ['成都初定',{region:'chengdu'}],['水乡安居',{mode:'free',difficulty:'learn',supply:'rich',terrain:'groves',governor:true,climate:'living',first:'spring'}],
 ['驿路兴商',{mode:'wealth',opening:1,supply:'rich',strategy:'court',governor:true,first:'autumn'}],
 ['北上争县',{mode:'lands',army:'column',opening:1,strategy:'raids',terrain:'open'}],
 ['王都决战',{mode:'rule',opening:3,supply:'treasury',army:'army',terrain:'quarry',difficulty:'bold',strategy:'fortify',cap:500,first:'winter'}],
 ['峡江争渡',{region:'xia',mode:'river',opening:2,supply:'rich',strategy:'fleet',climate:'living',first:'summer',governor:true}],
 ['乡里兴替',{region:'chengdu',mode:'free',renewal:true,pilot:true,reveal:true,rivals:true,climate:'living',difficulty:'normal'}],
 ['两军对垒',{region:'chengdu',mode:'rule',rivals:true,difficulty:'normal',climate:'living'}],
 ['六路部曲',{region:'chengdu',mode:'rule',opening:1,supply:'rich',rivals:true,difficulty:'normal',climate:'living',retinue:'chengdu',rivalBand:'han'}],
 ['春牧归栏',{region:'chengdu',mode:'free',grazing:true,difficulty:'learn',opening:1,supply:'rich',climate:'living',first:'spring'}],
 ['两地会盟',{mode:'rule',concord:true,rivals:true,opening:1,supply:'rich',difficulty:'normal',climate:'living',first:'spring'}]
]
const initial:Options={...normal,swapStarts:false,opening:0,supply:'normal',terrain:'plain',army:'normal',strategy:'mixed',minutes:20,glory:true,governor:false,grazing:false,concord:false,renewal:false,pilot:false,rivals:false}
const select=(id:string,label:string,record:Record<string,string>,selected:string|number|undefined)=>'<label>'+label+'<select id="'+id+'">'+Object.entries(record).map(([k,v])=>'<option value="'+k+'" '+(String(selected)===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
const check=(id:string,label:string,v:boolean|undefined)=>'<label><input id="'+id+'" type="checkbox" '+(v?'checked':'')+'>'+label+'</label>'
const read=<T extends HTMLElement=HTMLSelectElement>(id:string)=>document.getElementById(id) as T
function names(items:Record<string,{name:string}>){return Object.fromEntries(Object.entries(items).map(([k,v])=>[k,v.name]))}
function formOptions(){
 const pick=<K extends keyof Options>(key:string)=>read(key).value as Options[K]
 const flag=(k:string)=>read<HTMLInputElement>(k).checked
 const renewal=pick<'mode'>('mode')==='free'&&flag('renewal'),pilot=renewal&&flag('pilot')
 return {
  region:pick<'region'>('region'),...(flag('swapStarts')?{swapStarts:true}:{}),mode:pick<'mode'>('mode'),difficulty:pilot&&read('diff').value==='learn'?'normal':pick<'difficulty'>('diff'),seed:Number(read('seed').value)>>>0,
  opening:Number(read('opening').value),minutes:Number(read('minutes').value),cap:Number(read('cap').value),
  climate:pick<'climate'>('climate'),first:pick<'first'>('first'),terrain:pick<'terrain'>('terrain'),army:pick<'army'>('army'),supply:pick<'supply'>('supply'),strategy:pick<'strategy'>('strategy'),
  ...(read('retinue').value?{retinue:pick<'retinue'>('retinue')}:{}),...(read('rivalBand').value?{rivalBand:pick<'rivalBand'>('rivalBand')}:{}),
  reveal:renewal||flag('reveal'),...(pick<'mode'>('mode')==='rule'&&flag('concord')?{concord:true}:{}),...(flag('grazing')?{grazing:true}:{}),...(flag('rivals')?{rivals:true}:{}),...(renewal?{renewal,pilot}:{}),governor:flag('governor'),glory:flag('glory')
 } satisfies Options
}
export function startMatch(u:Client){u.reset(formOptions())}
function drawMap(c:CanvasRenderingContext2D,seed:number,terrain:Options['terrain'],region:Region,mode:Mode,swapStarts=false){
 const w=new Game({seed,terrain,region,mode,swapStarts,difficulty:'learn'})
 const {HOME,RIVAL}=w.geo
 const scale=c.canvas.width/N
 c.save();c.scale(scale,scale)
 drawTerrain(c,w.geo)
 for(const n of w.nodes.values()){
  const size=n.kind==='tree'?1.02:n.kind==='ore'?1.47:1
  c.fillStyle=({tree:'#244c36bb',fruit:'#9c4b25',ore:'#ffdf82',rock:'#766d58',fish:'#74b4ae',relic:'#fff5ae',deer:'#9d6746'})[n.kind]
  c.fillRect(n.x,n.z,size,size)
 }
 const dark=c.createRadialGradient(80,78,41,80,78,109)
 dark.addColorStop(0,'#271e1200');dark.addColorStop(1,'#1e1b12ad')
 c.fillStyle=dark;c.fillRect(0,0,160,160)
 const label=(p:Point,name:string,color:string,main=false)=>{
  const x=p.x+.5,z=p.z+.5,d=main?2.5:1.64
  c.fillStyle=color;c.strokeStyle='#392b18';c.lineWidth=.6
  c.beginPath();c.moveTo(x,z-d);c.lineTo(x+d,z);c.lineTo(x,z+d);c.lineTo(x-d,z);c.closePath();c.fill();c.stroke()
  c.textAlign='center';c.textBaseline='middle';c.font=main?'bold 7px Songti SC,serif':'600 5.4px Songti SC,serif'
  c.strokeStyle='#172322e6';c.fillStyle=main?'#fff5da':'#fff3d3'
  c.lineWidth=1.82;c.lineJoin='round'
  c.strokeText(name,x,z-6.2);c.fillText(name,x,z-6.2)
 }
 for(const t of w.towns)label(t,t.name,'#ffe191')
 for(const [i,p] of w.beacons?.entries()??[]){
  c.fillStyle='#153032df';c.strokeStyle='#b4eced';c.lineWidth=.6;c.beginPath();c.arc(p.x,p.z,4.5,0,6.29);c.fill();c.stroke()
  c.font='bold 5px serif';c.fillStyle='#fbebbf';c.textAlign='center';c.fillText(['壹','贰','叁'][i],p.x,p.z+.1)
 }
 label(HOME,HOME.name,'#33e5ba',true);label(RIVAL,RIVAL.name,'#ef6e4b',true)
 c.restore()
}
function preview(){
 const form=read<HTMLFormElement>('matchForm')
 if(!form||form.dataset.bound)return
 form.dataset.bound='1'
 let last='',pair='∅'
 const display=()=>{
  const o=formOptions(),rule=rules[o.mode]
  const desc=read('ruleDescription')
  const open=o.mode==='free'
  for(const id of ['concord','glory','pilot','renewal','governor']){
   const hide=id==='concord'?o.mode!=='rule':id==='glory'?open:id==='pilot'?!o.renewal:id==='governor'?!!o.pilot:!open
   read(id).parentElement!.hidden=hide
   read(id).disabled=hide
  }
  read('reveal').disabled=!!o.renewal
  if(o.renewal)read<HTMLInputElement>('reveal').checked=true
  if(o.pilot){read('diff').value=o.difficulty;read<HTMLInputElement>('governor').checked=false}
  desc.textContent=o.concord?'可攻城，也可停战通商取胜。两地各有一县，已有市集则各赠商队一支。按 Shift + L 拟写国书。':o.renewal?'全图推演，没有胜负时限。民户自行迁移，县邑可资助失城的一方再起。'+(o.pilot?' 可随时接管军政。':''):rule.desc+(o.climate==='living'?' 四时影响农收，林果鱼群再生。':'')+(o.grazing?' 右键领羊归栏，按 Shift + Y 调整牧政。':'')
  read('minutes').disabled=o.mode!=='race'
  read('glory').disabled=o.mode==='free'
  read('strategy').disabled=o.difficulty==='learn'
  read('redCamp').hidden=!o.rivals
  const key=[o.retinue,o.rivalBand].join('.')
  if(key!==pair){read('levyPair').innerHTML=compareBands(o);pair=key}
  const stock=supplies[o.supply!].stock
  read('supplyNote').textContent='粮 '+stock.food+'　木 '+stock.wood+'　石 '+stock.stone+'　金 '+stock.gold
  const stamp=o.region+':'+!!o.swapStarts+':'+o.terrain+':'+o.seed+':'+o.mode
  if(stamp!==last){
   last=stamp
   const c=read<HTMLCanvasElement>('atlasPreview').getContext('2d')
   const geo=boardFor(o.region,o.swapStarts),front=fronts[geo.id]
   if(c)drawMap(c,o.seed,o.terrain,geo.id,o.mode,o.swapStarts)
   read('atlasPreview').setAttribute('aria-label',front.name+'地形和初始物产预览')
   read('frontName').textContent=geo.HOME.name
   read('frontOther').textContent=geo.RIVAL.name
   read('swapCity').setAttribute('aria-pressed',String(!!o.swapStarts))
   read('swapCity').setAttribute('aria-label','当前入主'+geo.HOME.name+'，换至'+geo.RIVAL.name)
   read('swapCity').title='换边，从'+geo.RIVAL.name+'出发'
   read('frontDetail').textContent=terrainNote(geo)+(o.mode==='river'?' 三处渡口依次为'+banners.join('、')+'。':'')
   read('frontStart').textContent='入主'+geo.HOME.name
  }
 }
 form.onsubmit=e=>e.preventDefault()
 form.onchange=()=>{for(const b of form.querySelectorAll('.preset'))b.classList.remove('gold');display()}
 function exchange(value:boolean){
  const control=read<HTMLInputElement>('swapStarts')
  if(control.checked===value)return
  control.checked=value
  control.dispatchEvent(new Event('change',{bubbles:true}))
 }
 const map=read<HTMLCanvasElement>('atlasPreview')
 const hit=(e:MouseEvent)=>{
  const box=map.getBoundingClientRect(),x=(e.clientX-box.left)*N/box.width,z=(e.clientY-box.top)*N/box.height
  const g=boardFor(read('region').value as Region)
  return [g.HOME,g.RIVAL].findIndex(p=>Math.hypot(x-p.x,z-p.z+2)<Math.max(10,18*N/box.width))
 }
 map.onmousemove=e=>{map.style.cursor=hit(e)<0?'':'pointer'}
 map.onclick=e=>{const i=hit(e);if(i>=0)exchange(!!i)}
 form.onclick=e=>{
  const b=(e.target as Element).closest<HTMLButtonElement>('button')
  if(!b)return
  if(b.id==='swapCity'){exchange(!read<HTMLInputElement>('swapStarts').checked);return}
  if(b.dataset.mapStep){
   const sel=read('region')
   sel.selectedIndex=(sel.selectedIndex+Number(b.dataset.mapStep)+regions.length)%regions.length
   sel.dispatchEvent(new Event('change',{bubbles:true}));return
  }
  if(b.id==='randomize'){
   const a=crypto.getRandomValues(new Uint32Array(1))[0]
   read<HTMLInputElement>('seed').value=String(a);display()
  }
  if(b.dataset.preset!==undefined){
   const o={retinue:'',rivalBand:'',...initial,...presets[Number(b.dataset.preset)][1]}
   for(const [key,v] of Object.entries(o)){
    const control=read<HTMLInputElement>(key==='difficulty'?'diff':key)
    if(!control)continue
    if(typeof v==='boolean')control.checked=v
    else control.value=String(v)
   }
   for(const card of form.querySelectorAll('.preset'))card.classList.toggle('gold',card===b)
   display()
  }
 }
 display()
}
export function setupMatch(u:Client){
 const o={...initial,...u.game.options}
 const picker='<div class="regionPicker"><button type="button" data-map-step="-1" aria-label="上一战场">'+icon('ChevronLeft',18)+'</button><select aria-label="战场" id="region">'+regions.map(r=>'<option value="'+r+'" '+(u.game.geo.id===r?'selected':'')+'>'+fronts[r].name+'</option>').join('')+'</select><button type="button" data-map-step="1" aria-label="下一战场">'+icon('ChevronRight',18)+'</button></div>'
 const origin='<input type="checkbox" id="swapStarts" hidden '+(o.swapStarts?'checked':'')+'>'+
  '<button type="button" id="swapCity"><span><small>我方</small><b id="frontName"></b></span><em>⇄ 换边</em><span><small>对方</small><b id="frontOther"></b></span></button>'
 const options=select('retinue','我方部曲',bandChoices,o.retinue)+select('rivalBand','敌方部曲',bandChoices,o.rivalBand)+
 select('mode','胜利规则',names(rules),o.mode)+select('minutes','争城时限',Object.fromEntries(times.map(k=>[k,k+' 分钟'])),o.minutes)+
 select('diff','对手强度',levels,o.difficulty)+select('strategy','对手作风',strategies,o.strategy)+
 select('opening','起始城邑',Object.fromEntries(ages.map((a,i)=>[i,a])),o.opening)+select('army','初始人数',hosts,o.army)+
 select('supply','双方储备',names(supplies),o.supply)+select('cap','人口上限',{100:'100',240:'240',500:'500',1000:'1,000',10000:'10,000 · 实验'},o.cap)+
 select('terrain','物产分布',terrainNames,o.terrain)+select('first','开局季节',seasons,o.first)+
 select('climate','天时变化',calendars,o.climate)+
 '<label>资源种子<span class="seedChooser"><input id="seed" type="number" step="1" min="0" max="4294967295" value="'+o.seed+'"><button type="button" id="randomize" aria-label="随机种子">'+icon('Shuffle',17)+'</button></span></label>'
 const cards=presets.map(([name],i)=>'<button type="button" class="edict preset" data-preset="'+i+'">'+name+'</button>').join('')
 requestAnimationFrame(preview)
 return '<form id="matchForm"><section class="presets">'+cards+'</section><div class="configBody"><aside>'+picker+'<div class="atlasEmblem"><canvas id="atlasPreview" width="640" height="640" aria-label="成都平原地形和初始物产预览"></canvas><i>北</i></div>'+origin+'<p id="frontDetail"></p><div id="redCamp" hidden>'+crimson.map(k=>'<span title="'+spec[k].desc+'">'+art(k)+spec[k].name+'</span>').join('')+'</div></aside><section><div class="configOptions">'+options+'</div><p id="supplyNote"></p><section class="configFlags">'+check('glory','九重台守成',o.glory)+check('concord','会盟取胜',o.concord)+check('renewal','乡里兴替',o.renewal)+check('pilot','双方自治',o.pilot)+check('governor','托管内政',o.governor)+check('rivals','赤旗四将',o.rivals)+check('grazing','牧野羊群',o.grazing)+check('reveal','显示全图',o.reveal)+'</section><p id="ruleDescription"></p></section></div><section id="levyPair" aria-live="polite"></section><div class="depart"><small>新局会替换当前进度，请先保存需要保留的对局。</small><button type="button" class="line" data-cmd="d:save">'+icon('Save',16)+'先存档</button><button type="button" class="line bright" data-cmd="start">'+icon('Flag',16)+'<span id="frontStart">入主成都</span></button></div></form>'
}
