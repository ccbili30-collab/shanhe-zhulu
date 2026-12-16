import {label,resources} from '../game/catalog'
import {policies} from '../game/counties'
import {fronts} from '../game/geography'
import {N,clamp,type Point} from '../game/land'
import {allowance,charterStatus,chronicleYear,type Annal} from '../game/renewal'
import {pTime,TICK,type World} from '../game/world'
import {art,icon,tip} from './icons'
import type {Client} from './state'
import {drawTerrain} from './topography'

const sides=[1,2] as const
const colors=['#ffdd9f','#8fe4cf','#ffa07b']
const ink=(team:number)=>'style="--clan:'+colors[team]+'"'
const name=(w:World,s:number)=>s===1?w.geo.HOME.name:s===2?w.geo.RIVAL.name:'自治'
const toggle=(u:Client)=>{
 const pilot=u.game.options.pilot
 return u.film||u.workshop?.active||u.net.member?'':'<button data-cmd="annals:switch" class="regency" '+tip(pilot?'接管军政':'双方自治',pilot?'结束我方自治。各部将继续执行已有命令。':'交给两方自行发展，可随时接管。练习局会改为标准强度。')+'>'+icon(pilot?'Hand':'UsersRound',15)+(pilot?'接管军政':'双方自治')+'</button>'
}
export function annalsStrip(u:Client){
 const w=u.game,n=w.renewal!.families.length
 return '<aside class="chronicleBar"><button data-cmd="annals" '+tip('乡里志','查看县仓、民户迁居及两方兴替。','Shift + J')+'>'+icon('BookOpen',18)+'乡里志<b>'+(n?n+' 队在途':'第 '+chronicleYear(w)+' 年')+'</b></button>'+toggle(u)+'</aside>'
}

function map(w:World){
 const c=document.querySelector<HTMLCanvasElement>('#annalPlate')?.getContext('2d')
 if(!c||!w.renewal)return
 const scale=c.canvas.width/N
 c.save();c.scale(scale,scale);drawTerrain(c,w.geo)
 c.fillStyle='#162c31a1';c.fillRect(0,0,N,N)
 for(const n of w.nodes.values())if(n.kind==='tree'){
  c.fillStyle='#1534279e';c.fillRect(n.x-.31,n.z-.31,.95,1.02)
 }
 for(const b of w.structures){
  if(b.hp<=0)continue
  c.fillStyle=colors[b.side]
  c.fillRect(b.x-1,b.z-1,2,2)
 }
 for(const v of w.units)if(!v.host){
  c.fillStyle=colors[v.side]+'b0';c.fillRect(v.x-.4,v.z-.4,.93,.93)
 }
 function point(at:Point,r:number,color:string){
  c!.beginPath();c!.arc(at.x,at.z,r,0,Math.PI*2)
  c!.fillStyle=color;c!.fill();c!.strokeStyle='#151e19';c!.lineWidth=.67;c!.stroke()
 }
 for(const v of w.renewal.families){
  const a=w.towns[v.from],d=w.towns[v.returning?v.from:v.to]
  c.lineWidth=.83;c.strokeStyle='#fff4bb';c.setLineDash([2.5,1.9])
  c.beginPath();c.moveTo(a.x,a.z);c.lineTo(v.x,v.z);c.lineTo(d.x,d.z);c.stroke()
  c.setLineDash([]);point(v,2.3,'#ffdd88')
 }
 for(const t of w.towns)point(t,1.93,colors[t.side])
 for(const b of w.structures)if(b.kind==='hall'){
  c.save();c.translate(b.x,b.z);c.rotate(Math.PI/4)
  c.fillStyle=colors[b.side];c.fillRect(-2,-2,4,4)
  c.lineWidth=.8;c.strokeStyle='#172626';c.strokeRect(-2,-2,4,4)
  c.restore()
 }
 c.restore()
}
function account(w:World,i:number){
 const t=w.towns[i],d=t.civic,a=w.renewal!.accounts[i]
 const stock=resources.map(k=>'<span class="'+(a.store[k]>=allowance[k]?'full':'')+'" title="'+label[k]+' · '+a.store[k]+' / '+allowance[k]+'">'+art(k)+a.store[k]+'</span>').join('')
 const status=sides.map(s=>{
  const reason=charterStatus(w,i,s)
  return reason?'<em '+ink(s)+'>'+name(w,s)+' · '+reason+'</em>':''
 }).join('')
 return '<button data-cmd="annals:town-'+i+'" class="annalTown" '+ink(t.side)+'><strong>'+t.name+'<b>'+Math.floor(d.households)+' 户</b>'+icon('ChevronRight',14)+'</strong><small>'+name(w,t.side)+' · '+(d.debated?'争夺中':policies[d.policy])+'　迁出 '+a.sent+'　安置 '+a.received+'</small><span class="annalStock">'+stock+'</span>'+status+'</button>'
}
function entry(w:World,a:Annal){
 const from=w.towns[a.from]?.name,to=w.towns[a.to]?.name,side=name(w,a.side)
 switch(a.kind){
  case 'leave':return from+'的 '+a.count+' 户启程前往'+to
  case 'return':return a.count+' 户折返'+from
  case 'settle':return a.count+' 户从'+from+'迁入'+to
  case 'change':return from+(a.side?'归附'+side:'恢复自治')
  case 'charter':return from+'拨出钱粮，八户助'+side+'一方重立府衙'
  case 'restore':return side+'一方重建府衙'
  case 'exile':return side+'一方失去所有府衙'
 }
}
export function annalsDialog(u:Client){
 const w=u.game,r=w.renewal
 if(!r)return '<p>在新对局中选「乡里兴替」，或在造境中开启此规则。</p>'
 const heads=sides.map(s=>{
  const line=r.lines[s],halls=w.structures.filter(e=>e.side===s&&e.kind==='hall'&&e.hp>0)
  const n=halls.filter(e=>e.build===1).length
  const status=n?n+' 府衙':halls.length?'营建中':line.lost===undefined?'失城':'流亡 '+pTime((w.tick-line.lost)/TICK)
  return '<button class="annalClan" data-cmd="annals:capital-'+s+'" '+ink(s)+'>'+icon('Tile',21)+'<b>'+name(w,s)+'</b><small>'+status+'　'+w.counts[s]+' 人 · 受助 '+(line.round-1)+' 次</small></button>'
 }).join('')
 const labels=w.towns.map((t,i)=>'<button data-cmd="annals:town-'+i+'" style="left:'+clamp(t.x*100/N,15,85)+'%;top:'+clamp((t.z-10)*100/N,7,93)+'%;--clan:'+colors[t.side]+'">'+t.name+'</button>').join('')
 const history=r.annals.map((a,i)=>'<button data-cmd="annals:event-'+i+'" '+ink(a.side)+'><time>'+pTime(a.tick/TICK)+'</time><i></i><span>'+entry(w,a)+'</span>'+icon('MapPin',14)+'</button>').join('')
 const onroad=r.families.map(v=>'<button data-cmd="annals:follow-'+v.id+'">'+icon('Footprints',15)+'<span>'+w.towns[v.from].name+' → '+w.towns[v.to].name+'</span><small>'+v.number+' 户 · '+(v.returning?'归乡':v.wait?'暂候':'迁居')+'</small><b>跟随 '+icon('ChevronRight',13)+'</b></button>').join('')
 const leave=r.accounts.reduce((a,b)=>a+b.sent,0),reach=r.accounts.reduce((a,b)=>a+b.received,0)
 requestAnimationFrame(()=>map(w))
 return '<div class="annalTitle"><h3>'+fronts[w.geo.id].name+' · 第 '+chronicleYear(w)+' 年</h3><small>在途 '+(leave-reach)+' 户　累计安置 '+reach+' 户</small>'+toggle(u)+'</div>'+
  '<div class="annalGrid"><section><div class="annalMap"><canvas id="annalPlate" width="800" height="800" aria-label="聚落与在途民户"></canvas>'+labels+'<i>北</i></div>'+
  '<div class="annalKey"><span>◆ 府衙</span><span>● 县邑</span><span>┄ 迁居方向</span></div></section>'+
  '<section><div class="annalClans">'+heads+'</div><div class="annalTowns">'+r.accounts.map((_,i)=>account(w,i)).join('')+'</div>'+
  '<div class="annalTravel">'+(onroad||'<small>暂时没有在途民户。县邑每 36 秒择地迁居，安民和扩建能吸引民户。</small>')+'</div></section></div>'+
  '<div class="annalLower"><div><h3>乡里纪事</h3><div class="annalEvents">'+(history||'<small>迁居、归附与府衙兴废都会记在这里。</small>')+'</div></div>'+
  '<div><h3>县仓与重建</h3><p>县仓与军资分开记账。失去全部府衙 90 秒后，满 30 户的县邑可拨 8 户、粮 '+allowance.food+'、木 '+allowance.wood+'、石 '+allowance.stone+'、金 '+allowance.gold+'，择地重建。每县两次出资至少相隔 5 分钟。</p><p>敌军逼近或无地可建时暂缓。失城满 3 分钟后，别方治下的县也可相助。推演每 6 分钟为一年，户数与兴替均为架空。</p></div></div>'
}
export function annalAction(u:Client,x:string,paint?:()=>void){
 const w=u.game,r=w.renewal
 if(!r)return
 const [a,n]=x.split('-'),i=Number(n)
 if(a==='switch'){
  if(u.film||u.workshop?.active||u.net.member)return
  u.dispatch({op:'regent',pilot:!w.options.pilot});u.dirty++;paint?.();return
 }
 if(a==='town'&&w.towns[i]){u.county=i;u.open('counties');return}
 let at:Point|undefined
 if(a==='follow'){
  const v=r.families.find(v=>v.id===i)
  if(v){u.wagon=v;at=v}
 }
 if(a==='capital'&&(i===1||i===2))at=w.all.get(r.lines[i].capital??0)??w.structures.find(b=>b.kind==='hall'&&b.side===i)??w.capital(i)
 if(a==='event')at=r.annals[i]
 if(!at)return
 if(u.follow)u.toggleRide()
 if(u.session)u.session.tracking=false
 u.viewLead=0;u.lens.jump(at);u.lens.goal=a==='follow'?12:20;u.open('none')
}
