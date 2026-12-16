import {isStructure,mobile,spec} from '../game/catalog'
import {boxDistance,clamp,index,pos,type Point} from '../game/land'
import {context,spots} from '../game/orders'
import {Paths} from '../game/path'
import {layer,type Entity,type World} from '../game/world'
import {actName} from './deck'
import type {Client} from './state'

const teal='#75ffd3',gold='#ffdb88',red='#ff9374'
type C=CanvasRenderingContext2D
type Line={path:Point[],color:string,number:number,flag?:boolean}
export class Guides {
 private cached?:World
 private nav=new Paths()
 private revision=''
 private signature=''
 private lines:Line[]=[]
 constructor(private u:Client){}
 /** Route hints have an isolated path cache. Looking at orders cannot evict
  * a simulated route, change the RNG or change how any soldier walks. */
 private refreshGeometry(){
  const g=this.u.game,stamp=g.treeVersion+'-'+g.topology
  if(this.cached!==g||this.revision!==stamp||this.nav.block!==g.nav.block){
   this.nav.invalidate();this.nav.land=g.geo;this.nav.block=g.nav.block;this.nav.gates=g.nav.gates
   this.nav.occupied=g.nav.occupied;this.signature=''
   this.cached=g;this.revision=stamp
  }
 }
 private trace(e:Entity,start:Point,target:Point,size:number,reach:number){
  const path=[start],seen=new Set<number>()
  let p=start
  const s=layer(e)
  for(let i=0;i<360;i++){
   if(boxDistance(p,target,size)<=reach)break
   const q=this.nav.next(p,target,s,size,reach)
   if(!q||seen.has(index(q.x,q.z)))break
   path.push(q);seen.add(index(q.x,q.z));p=q
  }
  return path
 }
 private buildRoute(e:Entity){
  const w=this.u.game
  this.refreshGeometry()
  const id=e.id+'@'+Math.floor(w.tick/4)+':'+JSON.stringify(e.rally??e.orders.slice(0,16))
  if(this.signature===id)return
  this.signature=id;this.lines=[]
  if(e.rally){
   this.lines.push({path:[pos(e),pos(e.rally)],color:gold,number:0,flag:true});return
  }
  let p=pos(e)
  const route=e.orders.slice(0,16)
  if(route.length&&route.length===e.orders.length&&route.every(a=>a.act==='patrol')){
   const start=route[0].origin
   if(start)route.push({act:'patrol',to:start})
   else if(route.length>1)route.push(route[0])
  }
  for(const [i,a] of route.entries()){
   const goal=a.act==='exchange'&&a.repeat?undefined:w.item(a.target)
   if(goal&&'side'in goal&&goal.side!==1&&!w.visible(goal))break
   const size=goal&&'side'in goal?spec[goal.kind].size:goal?.85:0
   const target=a.act==='unload'?a.to:a.act==='shelter'&&a.origin?a.origin:a.slot??goal??a.to
   const path=this.trace(e,p,target,size,a.act==='fight'?w.range(e):a.target?.85:.29)
   if(path.length>1){
    const color=a.act==='march'||a.act==='fight'?red:a.act==='work'||a.act==='drop'||a.act==='repair'?gold:teal
    this.lines.push({path,color,number:i+1})
    p=path.at(-1)!
   }
  }
 }
 private renderOrder(c:C,t:number,e:Entity){
  const l=this.u.lens
  this.buildRoute(e)
  for(const line of this.lines){
   const {color,path,flag,number}=line
   c.beginPath()
   for(const [i,p] of path.entries()){
    const a=l.project(i===0&&number<2?e:p,.1)
    c.lineTo(a.x,a.y)
   }
   c.setLineDash([6,5]);c.lineDashOffset=-t*.012
   c.lineWidth=3.5;c.strokeStyle='#0c232564';c.stroke()
   c.lineWidth=1.7;c.strokeStyle=color;c.stroke();c.setLineDash([])
   const b=l.project(path.at(-1)!,.09)
   if(b.d>1||b.x<-25||b.x>l.width+25||b.y<-30||b.y>l.height+32)continue
   c.save();c.translate(b.x,b.y)
   if(flag){
    const k=Math.sin(t*.006)*1.7
    c.strokeStyle='#3e2a15';c.lineWidth=3.8
    c.beginPath();c.moveTo(0,2);c.lineTo(0,-31);c.stroke()
    c.strokeStyle=gold;c.lineWidth=1.6;c.stroke()
    c.fillStyle='#144737';c.beginPath();c.moveTo(1,-30);c.lineTo(22,-30+k)
    c.lineTo(17,-23+k*.7);c.lineTo(22,-16+k);c.lineTo(1,-16);c.closePath();c.fill();c.stroke()
    c.fillStyle=gold;c.translate(9,-23);c.rotate(Math.PI/4);c.fillRect(-2.5,-2.5,5,5)
   }else{
    c.fillStyle='#0d2a27e3';c.strokeStyle=color;c.lineWidth=1.45
    c.beginPath();c.arc(0,0,8,0,6.29);c.fill();c.stroke()
    c.font='bold 10px system-ui';c.textAlign='center';c.fillStyle=color;c.fillText(String(number),0,3.3)
   }
   c.restore()
  }
 }
 ring(c:C,p:Point,r:number,color:string,fill=false,size=0){
  const l=this.u.lens
  c.strokeStyle=color;c.fillStyle=color+'0f';c.lineWidth=1.5
  c.beginPath()
  // Rounded rectangles correctly reflect boxDistance against a footprint.
  for(let j=0;j<=4;j++)for(let i=0;i<=24;i++){
   if(j===4&&i>0)break
   const a=(j+i/24)*Math.PI/2
   const dx=([1,-1,-1,1,1][j])*size*.5,dz=([1,1,-1,-1,1][j])*size*.5
   const b=l.project({x:p.x+dx+r*Math.cos(a),z:p.z+dz+r*Math.sin(a)},.065)
   c.lineTo(b.x,b.y)
  }
  c.closePath();if(fill)c.fill();c.setLineDash([5,4]);c.stroke();c.setLineDash([])
 }
 private formation(c:C){
  const u=this.u,l=u.lens,aim=u.aiming!
  const {angle,target}=aim
  const army=u.own.filter(e=>mobile(e.kind))
  if(!army.length)return
  const points=spots(army.length,u.formation,target,target,angle)
  const step=Math.ceil(army.length/245),ri=clamp(l.height/l.size*.25,2.5,13)
  const s=layer(army[0]),sn=Math.sin(angle),cs=Math.cos(angle)
  c.save()
  for(let i=0;i<points.length;i+=step){
   const p=points[i],a=l.project(p,.1)
   if(a.x<-12||a.x>l.width+12||a.y<-12||a.y>l.height+12)continue
   const ok=u.game.nav.clear(p.x,p.z,s)
   c.fillStyle=ok?'#0d4538a6':'#54211cd2';c.strokeStyle=ok?teal:red;c.lineWidth=1.5
   c.beginPath();c.ellipse(a.x,a.y,ri,ri*Math.sin(l.pitch),0,0,Math.PI*2);c.fill();c.stroke()
   const b=l.project({x:p.x+sn*.43,z:p.z+cs*.43},.15)
   c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()
  }
  const o=l.project(target,.3),direction=l.project({x:target.x+sn,z:target.z+cs},.3)
  c.translate(o.x,o.y);c.rotate(Math.atan2(direction.y-o.y,direction.x-o.x))
  const d=clamp(Math.hypot(u.mouse.x-o.x,u.mouse.y-o.y),34,180)
  c.fillStyle=gold;c.strokeStyle='#332211';c.lineWidth=1.6
  c.beginPath();c.moveTo(1,-3);c.lineTo(d-14,-3);c.lineTo(d-18,-10);c.lineTo(d,0)
  c.lineTo(d-18,10);c.lineTo(d-14,3);c.lineTo(1,3);c.closePath();c.stroke();c.fill()
  c.restore()
 }
 private hint(c:C,e:Entity){
  const u=this.u,w=u.game,x=u.mouse.x,y=u.mouse.y
  const o=w.item(u.hover)
  if(!o||o===e||u.isTouch||x<0||!u.tips||u.intent!=='smart'||('side'in o&&o.side!==1&&!w.visible(o)))return
  const act=context(w,e,o)
  if(act==='walk'&&!isStructure(e.kind))return
  if(isStructure(e.kind)&&!spec[e.kind].train.length)return
  const label=isStructure(e.kind)?'集结':act==='shelter'&&o.kind==='ferry'?'唤船接应':actName[act]
  const col=act==='fight'?red:act==='work'?gold:teal
  c.font='600 12px PingFang SC,sans-serif';c.textAlign='left'
  const text='右键 · '+label,wd=c.measureText(text).width+15
  const l=Math.min(x+19,u.lens.width-wd-7),top=Math.min(y+18,u.lens.height-30)
  c.fillStyle='#10211fec';c.strokeStyle=col+'b2';c.lineWidth=1
  c.beginPath();c.roundRect(l,top,wd,23,4);c.fill();c.stroke()
  c.fillStyle=col;c.fillText(text,l+7,top+16)
 }
 draw(c:C,t:number){
  const u=this.u,w=u.game
  if(u.follow||u.menu!=='none'||u.workshop?.active||!u.selected.size)return
  c.save()
  if(u.build){
   const ghosts=u.ghostAt(u.place)
   for(const g of ghosts){
    const size=spec[g.kind].size
    if(spec[g.kind].power)this.ring(c,g.p,spec[g.kind].range+(w.tech(1,'sight')&&['keep','tower'].includes(g.kind)?2:0),g.valid?gold:red)
    this.ring(c,g.p,.02,g.valid?teal:red,true,size)
   }
  }else if(u.aiming)this.formation(c)
  else if(!u.drag){
   const e=w.all.get(u.selected.values().next().value??0)
   if(e&&e.side===1){
    if(u.inspecting){
     if(w.range(e)>0)this.ring(c,e,w.range(e),gold,true)
     this.ring(c,e,spec[e.kind].vision+(w.long(e)?2:0),teal)
    }
    if(e.rally||(e.orders.length&&(u.showRoutes||u.routeUntil>t)))this.renderOrder(c,t,e)
    this.hint(c,e)
   }
  }
  c.restore()
 }
}
