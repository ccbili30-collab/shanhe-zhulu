import {tend} from './grazing'
import {engage,canReach} from './engagement'
export {strike} from './engagement'
import {waiting} from './ferries'
import {direction,sin,cos} from './numeric'
import {isHero,isBoat,mobile,spec} from './catalog'
import {N,index,cell,clamp,boxDistance,dist2,pos} from './land'
import {approach} from './movement'
import {assists,deploy,issue,make,nextOrder,setOrder,stop} from './orders'
import {World,TICK,layer,civilian,opposed,type Entity,type Order} from './world'
import {task} from './economy'
export function seek(w:World,e:Entity,range:number,heal=false){
 const r=range+3,side=e.side,desired=heal?side:opposed(side)
 if(!heal&&!w.enemies(e,r,side))return undefined
 const x=e.x,z=e.z,xmin=Math.max(0,Math.ceil(x-r)),xmax=Math.min(N-1,x+r),zmax=Math.min(N-1,z+r)
 let target:Entity|undefined,best=Infinity
 // Ignore empty and friendly cells before reading individual actors. A lower
 // score always wins, so units farther than the best score cannot improve it.
 const rows=w.buckets,mask=w.bucketSides,known=w.options.reveal
 for(let j=Math.max(0,Math.ceil(z-r));j<=zmax;j++){
  for(let i=xmin+j*N,end=xmax+j*N;i<=end;i++){
   if(!(mask[i]&desired))continue
   const group=rows[i]
   for(let k=0;k<group.length;k++){
    const b=group[k]
    if(e===b||b.side!==desired||b.hp<=0||b.host)continue
    const dx=x-b.x,dz=z-b.z,d=dx*dx+dz*dz
    if(d>r*r||!heal&&d>=best)continue
    const unit=spec[b.kind]
    if(unit.size?boxDistance(e,b,unit.size)>range:d>range*range)continue
    let score
    if(heal){
     if(unit.size)continue
     const max=w.max(b.side,b.kind)
     if(b.hp>=max)continue
     score=b.hp/max*60+d*.25
    }else{
     if(!canReach(e,b)||!known&&!w.visible(b,side))continue
     score=d+(unit.power?0:48)+(b.kind==='wall'?180:b.kind==='field'?200:0)
    }
    if(score<best){best=score;target=b}
   }
  }
 }
 return target
}
export function fight(w:World,e:Entity,target:Entity,auto:boolean,heal=false){
 const size=spec[target.kind].size,r=w.range(e)
 if(target.hp<=0||target.host||target.side===e.side!==heal)return false
 if(!heal&&(w.armistice||!w.visible(target,e.side)))return false
 if(heal&&target.hp>=w.max(target.side,target.kind))return false
 if(auto&&e.origin&&dist2(e.origin,target)>(e.stance==='guard'?7:13)**2)return false
 const inRange=boxDistance(e,target,size)<=r
 if(!inRange&&(!mobile(e.kind)||auto&&e.stance==='hold'))return false
 if(!inRange&&approach(w,e,target,size,r*.94)<0)return false
 if(inRange){
  if(mobile(e.kind))e.angle=direction(target.x-e.x,target.z-e.z)
  engage(w,e,target,heal)
 }
 return true
}
export function sentry(w:World,e:Entity){
 if(!spec[e.kind].power||e.cool>0||e.build<1||e.stance==='peace'||(w.tick+e.id)%3)return
 const b=seek(w,e,w.range(e))
 if(b)engage(w,e,b)
}
/** Consecutive patrol commands form a circuit. A later non-patrol command
 * drains the remaining leg(s) once, so no repeated order starves the queue. */
function visit(e:Entity,o:Order){
 const loop=e.orders.every(a=>a.act==='patrol')
 nextOrder(e)
 if(!loop)return
 if(o.origin){
  // Only the initial order has a return point. Older saves may store more.
  for(const a of e.orders)a.origin=undefined
  if(e.orders.length<64)e.orders.push({act:'patrol',to:o.origin,pace:o.pace})
  o.origin=undefined
 }
 e.orders.push(o)
}
function escort(w:World,e:Entity,o:Order){
 const target=w.all.get(o.target!)
 if(!target||target.side!==e.side||target.hp<=0)return nextOrder(e)
 const a=target.host?w.all.get(target.host):target
 if(!a||a===e||a.hp<=0||a.side!==e.side)return nextOrder(e)
 const post=o.escort
 let progress
 if(post&&mobile(a.kind)&&!target.host){
  const s=layer(e)
  if(!o.slot||!w.nav.clear(o.slot.x,o.slot.z,s)||(e.id+w.tick)%4===0&&dist2(a,o.to)>.24){
   const angle=a.angle,c=cos(angle),sn=sin(angle)
   const p={x:clamp(a.x+post.x*c+post.z*sn,0,N-1),z:clamp(a.z-post.x*sn+post.z*c,0,N-1)}
   const j=w.nav.reachable(e,p,s,4)
   let q=j<0?undefined:j===index(p.x,p.z)?p:cell(j)
   // A post on the opposite bank of a narrow river can be technically
   // reachable, yet cost an entire detour. Fold in until the road opens up.
   if(q&&dist2(a,q)<68&&!w.nav.line(a,q,s))q=undefined
   o.to=pos(a);o.slot=q??pos(a);o.facing=angle
  }
  const close=dist2(o.slot,a)<.05
  progress=approach(w,e,o.slot,0,close?1.65:.46,!!o.grouped&&dist2(e,o.slot)>190)
  if(progress===1&&o.facing!==undefined)e.angle=o.facing
  if(progress<0){o.slot=undefined;progress=approach(w,e,a,0,1.85)}
 }else{
  o.slot=undefined;o.to=pos(a)
  progress=approach(w,e,a,spec[a.kind].size,1.85)
 }
 if(progress<0||progress===1&&e.orders.length>1)nextOrder(e)
}
export function act(w:World,e:Entity){
 const o=e.orders[0],heals=assists(e)
 if(w.armistice&&(o?.act==='fight'||o?.act==='convert'))return nextOrder(e)
 if(o?.act==='fight'||o?.act==='heal'){
  const b=w.all.get(o.target!)
  if(o.act==='fight'&&b&&b.side!==e.side){
   if(!w.visible(b,e.side)){
    const k=w.nav.reachable(e,o.to,layer(e),8)
    if(k<0)nextOrder(e)
    else e.orders[0]=make('march',cell(k))
    return
   }
   o.to=pos(b)
  }
  if(!b||!fight(w,e,b,false,o.act==='heal'))nextOrder(e)
  return
 }
 if(o?.act==='follow'){
  const leader=w.all.get(o.target!)
  if(!leader||leader.side!==e.side||leader.hp<=0)return nextOrder(e)
 }
 if(!o||o.act==='march'||o.act==='patrol'||o.act==='follow'){
  const aggro=e.stance!=='peace'&&(heals||spec[e.kind].power>0)&&!civilian(e.kind)
  if(e.aim&&!aggro)e.aim=0
  if(aggro&&!e.aim&&(e.id+w.tick)%5===0){
   const r=w.range(e)
   const aim=seek(w,e,e.stance==='hold'?r:Math.max(r,e.stance==='guard'?3.4:7.2),heals)
   if(aim){e.aim=aim.id;e.origin=pos(e)}
  }
  if(e.aim){
   const a=w.all.get(e.aim)
   if(a&&fight(w,e,a,true,heals))return
   e.aim=0
   if(!o&&e.origin&&e.stance==='guard')setOrder(e,make('walk',e.origin))
  }
 }
 if(!o){
  if(e.anchor&&(e.id+w.tick)%8===0&&dist2(e,e.anchor)>1.22&&!w.enemies(e,10,e.side)){
   const pt=e.anchor
   if(w.nav.clear(pt.x,pt.z,e.side)&&dist2(e,pt)<36)setOrder(e,make('walk',pt))
   else e.anchor=undefined
  }
  return
 }
 switch(o.act){
 case 'tend':return tend(w,e,o)
 case 'board':{
  if(!waiting(w,e,o).length){nextOrder(e);return}
  const a=approach(w,e,o.to,0,.25)
  if(a===1&&!e.until)e.until=w.tick+70*TICK
  if(a<0||e.until&&e.until<=w.tick){
   w.tell(e.side,'渡船未能接齐乘员',e)
   nextOrder(e)
  }
  return
 }
 case 'walk':case 'march':case 'patrol':case 'scout':case 'unload':{
  if(o.grouped&&dist2(e,o.to)<210)o.grouped=false
  const a=approach(w,e,o.to,0,.29,!!o.grouped,o.pace)
  if(a!==0){
   if(a===1&&o.facing!==undefined)e.angle=o.facing
   if(o.act==='patrol'&&a===1)visit(e,o)
   else if(o.act==='scout'&&e.orders.length===1){
    let q={x:0,z:0}
    for(let i=0;i<30;i++){
     q={x:Math.floor(w.rand()*158+1),z:Math.floor(w.rand()*158+1)}
     if(w.nav.clear(q.x,q.z,e.side)&&!w.known(q,e.side))break
    }
    o.to=q
   }else{
    if(a===1&&(o.act==='walk'||o.act==='march')&&!isBoat(e.kind)&&e.orders.length===1)e.anchor=pos(o.to)
    if(o.act==='unload'){
     const group=e.inside.map(id=>w.all.get(id)).filter((u):u is Entity=>!!u)
     if(a<0||!deploy(w,e,o.origin))w.tell(e.side,'请靠近空旷的岸边',e)
     else{
      const landed=group.filter(u=>!u.host)
      if(o.slot)issue(w,landed,o.slot,undefined,o.repeat?'march':'walk')
      w.tell(e.side,landed.length+' 人已登岸',o.origin??e,'done')
     }
    }
    if(a<0&&o.act==='walk')w.tell(e.side,'道路受阻，请改换目的地',e)
    nextOrder(e)
   }
  }
  break
 }
 case 'follow':escort(w,e,o);break
 case 'convert':{
  const a=w.all.get(o.target!)
  if(!a||a.host||a.side===e.side||!mobile(a.kind)||isHero(a.kind)||!heals||a.inside.length){e.until=0;nextOrder(e);break}
  const r=approach(w,e,a,0,5)
  if(r<0){e.until=0;nextOrder(e);break}
  if(!r){e.until=0;break}
  if(!e.until)e.until=w.tick+80
  e.working=true
  if(e.until<=w.tick){
   if(a.supported)a.supported=false
   a.side=e.side;w.bucketSides[index(a.previous.x,a.previous.z)]|=a.side;w.bucketSides[index(a.x,a.z)]|=a.side;stop(a);e.until=0
   w.fx('rise',a,a,e.side,'归附');nextOrder(e);w.recount()
  }
  break
 }
 default:task(w,e,o)
 }
}
