import {bonusNames} from '../game/maneuver'
import {flockTitle} from './pasture'
import {isKnown} from '../game/grazing'
import {playing} from './scenarios'
import {flagRadius,banners} from '../game/river'
import {terrainPlate} from './topography'
import {reticle} from './ride'
import {Guides} from './guides'
import {previewBrush} from './editor'
import {isHero,isStructure,isBoat,mounted,spec,nodeNames,label} from '../game/catalog'
import {N,dist2,index,mix,type Point} from '../game/land'
import {World,type Entity} from '../game/world'
import {Client} from './state'
export const altOf=(e:Entity)=>isStructure(e.kind)?spec[e.kind].height*e.build:mounted(e.kind)&&!e.foot?1.74:e.kind==='clipper'?1.95:e.kind==='barge'?2.63:e.kind==='ferry'?2.08:e.kind==='fisher'?1.2:1.13
const rival='#f36e4b',ally='#40ebc2',gold='#ffe4a0',ink='#102020'
function panel(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,bg:string,border:string){
 c.beginPath();c.roundRect(x,y,w,h,3);c.fillStyle=bg;c.fill()
 c.strokeStyle=border;c.lineWidth=1;c.stroke()
}
export class Overlay{
 guides:Guides
 c:CanvasRenderingContext2D
 map:CanvasRenderingContext2D
 relief:ImageData
 ratio=1
 mapTick=-5
 old?:World
 lastMap=""
 constructor(public u:Client){
  this.guides=new Guides(u)
  this.c=document.querySelector<HTMLCanvasElement>('#effects')!.getContext('2d')!
  this.map=document.querySelector<HTMLCanvasElement>('#map')!.getContext('2d')!
  this.relief=new ImageData(N,N)
  this.resize()
 }
 resize(){
  const {canvas}=this.c
  this.ratio=Math.min(2,window.devicePixelRatio)
  canvas.width=Math.floor(window.innerWidth*this.ratio);canvas.height=Math.floor(window.innerHeight*this.ratio)
  this.c.setTransform(this.ratio,0,0,this.ratio,0,0)
 }
 countyAt(x:number,y:number){
  const {u}=this
  if(!u.labels||u.lens.third)return -1
  return u.game.towns.findIndex(p=>{
   const a=u.lens.project(p,2.9)
   return a.d<1&&Math.abs(a.x-x)<32&&y>a.y-37&&y<a.y+3
  })
 }
 private displayed=1
 unitPoint(e:Entity){
  const a=this.displayed
  return this.u.lens.project({x:mix(e.previous.x,e.x,a),z:mix(e.previous.z,e.z,a)},altOf(e)*.47)
 }
 pick(x:number,y:number){
  const u=this.u,l=u.lens,w=u.game
  let id=0,score=Infinity
  const p=l.point(x,y),s=Math.max(5,l.height/l.size)
  for(const e of w.units){
   if(e.host||e.side===2&&!w.visible(e))continue
   if(u.closeView&&u.stage.paint.clearance.obscured(e.id))continue
   const q=this.unitPoint(e)
   if(q.d>1||q.d< -1)continue
   const scale=l.size<12?l.pixels(q.d):s
   const dx=q.x-x,dy=q.y-y
   const width=Math.max(u.isTouch?18:9,(isBoat(e.kind)?e.kind==='fisher'?.69:1:mounted(e.kind)&&!e.foot?.53:.392)*scale)
   const d=dx*dx/(width*width)+dy*dy/((width+(isBoat(e.kind)?.48:.19)*scale)**2)
   const weight=u.closeView&&u.stage.paint.clearance.subject(e.id)?.63:1
   if(d<1&&d*weight<score){id=e.id;score=d*weight}
  }
  if(id)return id
  const thing=w.at(p)
  if(thing&&w.known(thing)&&(!('side'in thing)||thing.side===1||w.visible(thing)))return thing.id
  for(const e of w.structures)if(e.side===1||w.visible(e)){
   const a=l.project(e,spec[e.kind].height*.43*e.build)
   if(a.d>1||a.d< -1)continue
   const width=(l.size<12?l.pixels(a.d):s)*spec[e.kind].size*.518
   const d=((x-a.x)**2+(y-a.y)**2)/(width*width)
   if(d<1&&d<score){score=d;id=e.id}
  }
  if(id)return id
  if(s>=9)for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const v=w.at({x:p.x+i,z:p.z+j})
   if(!v||v.id>=0||!w.known(v))continue
   const q=l.project(v,v.kind==='tree'?1.2:.36)
   if(q.d>1||q.d< -1)continue
   const r=v.kind==='tree'?.75:.58
   const d=((x-q.x)**2+(y-q.y)**2)/((l.size<12?l.pixels(q.d):s)*r)**2
   if(d<1&&d<score){score=d;id=v.id}
  }
  return id
 }
 private minimap(){
  const u=this.u,g=u.game,l=u.lens,c=this.map,n=N
  const {HOME,RIVAL}=g.geo
  const time=performance.now(),signals=u.marks.filter(m=>m.beacon&&time-m.time<3600)
  const camStamp=[g.tick,signals.length?Math.floor(time/45):0,l.x,l.z,l.yaw,l.size.toFixed(1),l.pitch.toFixed(2),l.width,l.height,l.third,Math.round(l.bearing*40)].join("/")
  if(g===this.old&&camStamp===this.lastMap&&!u.dirty)return
  this.lastMap=camStamp
  const src=this.relief.data
  if(g!==this.old||g.tick!==this.mapTick||u.dirty){
   this.mapTick=g.tick;this.old=g
   const rgb=terrainPlate(g.geo).data
   for(let i=0;i<n*n;i++){
    const shade=g.sight[i]?1:g.seen[i]?.62:.27
    const n4=i*4
    src[n4]=rgb[n4]*shade+1-shade
    src[n4+1]=rgb[n4+1]*shade+(1-shade)*15
    src[n4+2]=rgb[n4+2]*shade+(1-shade)*20
    src[i*4+3]=255
   }
   for(const a of g.landscape())if(g.known(a)){
    const i=index(a.x,a.z)*4
    const rgb=a.kind==='tree'?[43,90,58]:a.kind==='ore'||a.kind==='relic'?[255,216,73]:a.kind==='rock'?[185,184,174]:[230,144,72]
    src[i]=rgb[0];src[i+1]=rgb[1];src[i+2]=rgb[2]
   }
  }
  const crowd=g.units.length>800
  if(crowd)for(const e of g.units){
   if(!e.host&&(e.side===1||g.visible(e))){
    const a=index(e.x,e.z)*4
    src[a]=e.side===1?60:255;src[a+1]=e.side===1?227:107;src[a+2]=e.side===1?188:63
   }
  }
  c.putImageData(this.relief,0,0)
  const dot=(p:Point,r:number,col:string)=>{c.fillStyle=col;c.fillRect(p.x+.5-r,p.z+.5-r,2*r,2*r)}
  for(const v of g.renewal?.families??[]){dot(v,2.3,'#251d17');dot(v,1.6,'#fff1a3')}
  for(const a of g.traffic)if(a.side===1||g.visible(a)){dot(a,1.8,'#1f1b1b');dot(a,1.3,a.side===1?gold:rival)}
  if(g.pasture)for(const f of g.pasture.flocks){
   if(isKnown(g,f)){dot(f,1.59,ink);dot(f,.964,f.side===1?ally:f.side===2?rival:'#fff4c1')}
  }
  for(const t of g.towns){dot(t,2.1,'#352819');dot(t,1.4,t.side===1?ally:t.side===2?rival:'#eec67e')}
  for(const e of g.records.values())if(!g.visible(e))dot(e,Math.max(1,spec[e.kind].size*.5),'#86534a')
  for(const e of crowd?g.structures:g.people)if(!e.host&&(e.side===1||g.visible(e))){
   const r=Math.max(1,spec[e.kind].size*.5)
   dot(e,r+.45,'#18201a');dot(e,r,e.side===1?ally:rival)
  }
  for(const p of g.beacons??[]){
   const color=p.debated?'#fff':p.side===1?ally:p.side===2?rival:gold
   c.lineWidth=2.6;c.strokeStyle=ink
   c.beginPath();c.arc(p.x,p.z,flagRadius,0,Math.PI*2);c.stroke()
   c.lineWidth=1.45;c.strokeStyle=color;c.stroke();dot(p,1.65,color)
  }
  for(const [p,co] of [[HOME,ally],[RIVAL,rival]] as const){
   c.strokeStyle=co;c.lineWidth=1.5;c.beginPath();c.arc(p.x,p.z,4.2,0,Math.PI*2);c.stroke()
  }
  if(!l.third){
   const list=[l.point(0,0),l.point(l.width,0),l.point(l.width,l.height),l.point(0,l.height)]
   c.beginPath();for(const p of list)c.lineTo(p.x+.5,p.z+.5)
   c.closePath();c.strokeStyle='#21170494';c.lineWidth=2.1;c.stroke();c.strokeStyle='#fff7c9';c.lineWidth=1.03;c.stroke()
  }else{
   c.fillStyle='#fff2b65e';c.beginPath();c.moveTo(l.x,l.z)
   for(const a of [-.61,.61])c.lineTo(l.x+Math.sin(l.bearing+a)*22,l.z+Math.cos(l.bearing+a)*22)
   c.closePath();c.fill()
   dot(l,2.6,'#171913');dot(l,1.8,'#fff4a5')
  }
  if(g.playbook)for(const {p,r} of playing(u)){
   c.beginPath();c.arc(p.x,p.z,Math.max(r??5,4),0,Math.PI*2)
   c.lineWidth=2.4;c.strokeStyle=ink;c.stroke();c.lineWidth=1.29;c.strokeStyle='#fff39c';c.stroke()
  }
  for(const m of signals){
   const r=4+((time-m.time)%900)*.014
   c.beginPath();c.arc(m.p.x,m.p.z,r,0,Math.PI*2)
   c.strokeStyle='#17261f';c.lineWidth=3;c.stroke()
   c.strokeStyle='#ffe598';c.lineWidth=1.5;c.stroke();dot(m.p,1.9,'#fff8d8')
  }
  for(const n of g.notices)if(n.type==='danger'&&g.tick-n.tick<65){c.strokeStyle='#ff8566';c.beginPath();c.arc(n.x,n.z,4+(g.tick-n.tick)%9,0,6.29);c.stroke()}
 }
 draw(t:number,alpha:number){
  this.displayed=alpha
  const u=this.u,g=u.game,l=u.lens,c=this.c
  const {HOME,RIVAL}=g.geo
  c.clearRect(0,0,l.width,l.height)
  if(!u.ui)return
  this.minimap()
  previewBrush(u,c)
  this.guides.draw(c,t)
  const bubble=(p:Point,dy:number,text:string,col:string=gold,small=false)=>{
   const a=l.project(p,dy)
   if(a.d>1||a.x<0||a.x>l.width||a.y<0||a.y>l.height)return
   const h=small?18:23
   c.font=small?'600 11px PingFang SC, sans-serif':'bold 14px Songti SC, serif'
   const w=c.measureText(text).width+17,x=Math.round(a.x),y=Math.round(a.y)
   panel(c,x-w/2,y-h-4,w,h,'rgba(12,30,29,.87)',col+'96')
   c.fillStyle=col;c.textAlign='center';c.fillText(text,x,y-4-h/2+(small?4:5))
   c.beginPath();c.moveTo(x-3,y-4);c.lineTo(x,y);c.lineTo(x+3,y-4);c.fill()
  }
  if(g.playbook){
   const next=playing(u)
   for(const [i,{p,r}] of next.entries()){
    const a=l.project(p,1.74)
    if(a.d>1||a.x< -150||a.x>l.width+150||a.y< -150||a.y>l.height+150)continue
    if(!l.third){
     c.save();c.beginPath()
     for(let j=0;j<=72;j++){
      const angle=j*Math.PI/36,q={x:Math.min(N-1,Math.max(0,p.x+Math.cos(angle)*(r??4))),z:Math.min(N-1,Math.max(0,p.z+Math.sin(angle)*(r??4)))}
      const v=l.project(q,.09)
      if(!j)c.moveTo(v.x,v.y);else c.lineTo(v.x,v.y)
     }
     c.closePath();c.lineWidth=2;c.strokeStyle='#fff1a6d6';c.fillStyle='#fbda6021';c.setLineDash([6,5]);c.fill();c.stroke();c.restore()
    }
    bubble(p,l.third?3.4:2.75,'目标'+(next.length>1?' '+(i+1):''),'#fff2aa',l.size>45)
   }
  }
  if(g.pasture&&u.labels&&(l.third||l.size<59))for(const f of g.pasture.flocks){
   if(!isKnown(g,f)||l.third&&dist2(f,l)>192)continue
   bubble(f,1.09,flockTitle(f),f.side===1?ally:f.side===2?rival:gold,true)
  }
  if(g.beacons&&!l.third)for(const [i,p] of g.beacons.entries()){
   const sign=p.control>0?ally:p.control<0?rival:gold,color=p.debated?'#ffb26c':sign
   const a=l.project(p,2.22)
   if(a.d>1)continue
   c.save()
   c.beginPath()
   for(let step=0;step<=48;step++){
    const angle=step*Math.PI/24
    const q={x:p.x+Math.cos(angle)*flagRadius,z:p.z+Math.sin(angle)*flagRadius}
    const v=l.project(q,.08)
    if(!step)c.moveTo(v.x,v.y);else c.lineTo(v.x,v.y)
   }
   c.closePath()
   c.fillStyle=color+'16';c.fill();c.strokeStyle=color+'c0';c.lineWidth=1.65
   c.setLineDash([6,6]);c.stroke();c.restore()
   const label=p.debated?'争夺':!p.side&&Math.abs(p.control)>0?Math.abs(p.control)+'%':''
   bubble(p,2.22,l.size<88?banners[i]+(label?' · '+label:''):['壹','贰','叁'][i],color,l.size>38)
   if(l.size<64&&p.control){
    c.fillStyle=ink;c.fillRect(a.x-24,a.y+2,48,5);c.fillStyle=sign
    c.fillRect(a.x-23,a.y+3,Math.abs(p.control)*.46,3)
   }
  }
  if(u.labels&&!l.third){
   for(const p of g.towns){
    bubble(p,2.9,p.name,p.side===1?ally:p.side===2?rival:gold)
    if(Math.abs(p.control)>0&&Math.abs(p.control)<12||p.civic.debated){
     const q=l.project(p,2.9)
     c.fillStyle=ink;c.fillRect(q.x-23,q.y+1,46,5)
     c.fillStyle=p.control>=0?ally:rival;c.fillRect(q.x-22,q.y+2,44*Math.abs(p.control)/12,3)
    }
   }
   if(g.renewal){
    if(l.size<70)for(const v of g.renewal.families){
     const target=g.towns[v.returning?v.from:v.to].name
     bubble(v,1.6,v.number+' 户'+(v.wait?' · 暂候':v.returning?' · 返乡':' → '+target),'#fff1a3',true)
    }
    for(const s of [1,2] as const){
     const e=g.all.get(g.renewal.lines[s].capital??0),origin=g.capital(s)
     if(e&&dist2(e,origin)>49)bubble(e,5,origin.name+(e.build<1?' · 复建':' · 行府'),s===1?ally:rival)
    }
   }
   if(l.size<55)for(const a of g.traffic)if(a.side===1||g.visible(a)){
    const text=a.delay?'受阻':a.kind==='envoy'?'乡使':label[a.resource]+' '+a.quantity
    bubble(a,1.8,text,a.side===1?gold:rival,true)
   }
   for(const [p,name,col] of [[HOME,HOME.name,gold],[RIVAL,RIVAL.name,rival]] as const){
    const tier=p===HOME?g.teams[1].age:g.visible(p)?g.teams[2].age:[...g.records.values()].find(e=>e.kind==='hall'&&dist2(e,p)<2)?.age??0
    bubble(p,l.size>45?3.6:tier>=2?6.15:5.03,name,col)
   }
  }
  const crowded=u.selected.size>150
  const army=g.units.length>420,markAll=u.selected.size>150&&!u.hp&&!l.third
  const size=markAll&&l.size<48?3:2
  for(const e of g.people){
   if(e.host||e.side===2&&!g.visible(e))continue
   const selected=u.selected.has(e.id),hover=u.hover===e.id
   const hero=isHero(e.kind)
   if(army&&!u.hp&&!selected&&!hover&&!hero&&!spec[e.kind].size)continue
   if(crowded&&!hover&&!hero&&!selected&&!u.hp&&g.tick-e.hit>28&&e.build>=1)continue
   if(!hover&&!selected&&!hero&&!u.hp&&g.tick-e.hit>35&&e.build>=1&&!e.inside.length&&e.kind!=='wonder')continue
   if(l.third&&(u.follow===e||dist2(l,e)>32*32))continue
   const p={x:mix(e.previous.x,e.x,alpha),z:mix(e.previous.z,e.z,alpha)}
   const dy=altOf(e)+.22+((e.kind==='hall'||e.kind==='gate')&&g.teams[e.side].age>=2?1.18:0)
   const a=l.project(p,dy)
   if(a.x<0||a.x>l.width||a.y<0||a.y>l.height||a.d>1)continue
   const x=Math.round(a.x),y=Math.round(a.y)
   if(markAll&&selected&&!hover&&!hero&&!spec[e.kind].size){
    c.fillStyle='#ffdc7b';c.fillRect(x-1,y-1,size,size)
    continue
   }
   if(l.size>48&&!l.third&&mobileUnit(e)){
    c.fillStyle=selected?gold:e.side===1?ally:rival;c.beginPath();c.arc(x,y,hero?4:2,0,6.3);c.fill();continue
   }
   if(e.inside.length&&!hover)bubble(p,dy+.23,'驻守 '+e.inside.length,ally,true)
   if(e.kind==='wonder'&&e.until&&g.options.mode!=='free'&&g.options.glory!==false)bubble(p,dy+.1,'守成 '+Math.ceil((e.until-g.tick)/10)+' 秒',gold,true)
   if((hover||hero&&selected)&&e.kind!=='hall'||e.build<1)bubble(p,dy+.114,g.name(e.side,e.kind)+(e.build<1?' '+Math.floor(e.build*100)+'%':''),e.side===2?rival:gold,true)
   if(!hover&&!selected&&hero&&!u.hp&&g.tick-e.hit>35){
    c.fillStyle=gold;c.strokeStyle='#392f1f';c.lineWidth=1.5;c.beginPath();c.moveTo(x,y-10);c.lineTo(x+4,y-5);c.lineTo(x,y+1);c.lineTo(x-4,y-5);c.closePath();c.stroke();c.fill();continue
   }
   const wh=isStructure(e.kind)?56:hero?41:29
   c.fillStyle='#091411d9';c.fillRect(x-wh*.5-1,y,wh+2,5)
   c.fillStyle=e.build<1?gold:e.side===1?ally:rival
   c.fillRect(x-wh*.5,y+1,wh*(e.build<1?e.build:e.hp/g.max(e.side,e.kind)),3)

  }
  const n=g.nodes.get(u.hover)
  if(n&&!l.third)bubble(n,n.kind==='tree'?2.3:.96,nodeNames[n.kind]+(g.visible(n)?'  ':' · 上次 ')+Math.ceil(g.stockAt(n)))
  // Preserve the units' silhouettes in large engagements. Leave space
  // between floating numbers, even when several hits land on one target.
  const occupied=new Set<number>()
  const canLabel=(x:number,y:number,span=0)=>{
   const c=Math.floor(x/19),r=Math.floor(y/11),k=r*8192+c
   for(let i=-1-span;i<=1+span;i++)for(let j=-1;j<=1;j++)if(occupied.has(k+j*8192+i))return false
   for(let i=-span;i<=span;i++)occupied.add(k+i)
   return true
  }
  const cues=g.effects.some(f=>f.bonus)?g.effects.filter(f=>f.bonus).concat(g.effects.filter(f=>!f.bonus)):g.effects
  for(const f of cues){
   const v=(g.tick+alpha-f.start)/12
   if(v>1)continue
   if(f.type==='pulse'){
    const q=l.project(f,.1),r=f.to.x*(1-(1-v)**2)*l.height/(l.third?6:l.size)
    c.strokeStyle='#ffda7f';c.lineWidth=3;c.globalAlpha=1-v
    c.beginPath();c.ellipse(q.x,q.y,r,r*(l.third?.28:Math.sin(l.pitch)),0,0,Math.PI*2);c.stroke()
    c.globalAlpha=1;continue
   }
   if(!f.value||f.type==='cast'&&v<.24)continue
   const p=l.project(f.to,(f.destination??.77)+.27+v*.77+(f.bonus?.11:0))
   if(p.d>1||p.x< -180||p.x>l.width+180||p.y< -150||p.y>l.height+150)continue
   c.globalAlpha=Math.min(1,(1-v)*2)
   if(f.value&&(f.type!=='yield'||l.size<28)&&(l.size<39||l.third)&&(f.type==='rise'||(!army||l.size<15||l.third||f.type==='yield'||f.bonus)&&canLabel(p.x,p.y,f.bonus==='both'?2:f.bonus?1:0))){
    const label=f.bonus?bonusNames[f.bonus]+' '+f.value:f.value
    c.fillStyle=f.bonus?'#ffe59c':f.type==='yield'?gold:f.type==='rise'?'#afffd3':'#fff3dc';c.textAlign='center';c.font=f.bonus?'bold 16px system-ui':'bold 13px system-ui'
    c.lineWidth=f.bonus?4:3;c.strokeStyle=f.bonus?'#45210bf2':'#211c15aa';c.strokeText(label,p.x,p.y);c.fillText(label,p.x,p.y)
   }
   c.globalAlpha=1
  }
  u.marks=u.marks.filter(m=>t-m.time<(m.beacon?3600:580))
  for(const m of u.marks){
   const p=l.project(m.p),age=m.beacon?Math.max(0,t-m.time)%900/900:(t-m.time)/580
   if(m.beacon){if(p.d>1)continue;bubble(m.p,2,'同伴标记',gold)}
   c.globalAlpha=1-age;c.strokeStyle=m.beacon?gold:m.danger?rival:gold;c.lineWidth=3
   c.beginPath();c.ellipse(p.x,p.y,10+20*age,6+12*age,0,0,6.3);c.stroke();c.globalAlpha=1
  }
  if(u.follow)reticle(u,c,alpha)
  if(u.drag){
   const x=u.drag.x,y=u.drag.y,w=u.mouse.x-x,h=u.mouse.y-y
   c.lineWidth=1;c.fillStyle='#89ffc321';c.strokeStyle='#b2ffcc';c.fillRect(x,y,w,h);c.strokeRect(x,y,w,h)
  }
 }
}
const mobileUnit=(e:Entity)=>!isStructure(e.kind)
