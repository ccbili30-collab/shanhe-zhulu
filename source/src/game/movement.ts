import {direction,sin,cos,length2} from './numeric'
import {N,cells,dist,boxDistance,index,type Point} from './land'
import {World,TICK,layer,type Entity} from './world'
import {shapes,WIDE,FIGHTER,WATER,FIELD,isHero} from './catalog'
// A pair of friendly ranks can pass each other in a full corridor. Complete
// both requested sub-cell moves together, never swapping entity identities or
// jumping to a cell centre. Reservations last only for this simulation step.
function passPair(w:World,e:Entity,x:number,z:number,a:number,to:number){
 const found=w.waits.get(to*cells+a)
 if(found){
  const u=found.who
  if(u.side===e.side&&u.hp>0&&!u.host&&index(u.x,u.z)===to&&index(u.x+found.x,u.z+found.z)===a&&w.nav.canStep(u,u.x+found.x,u.z+found.z,u.side)){
   u.x+=found.x;u.z+=found.z;u.angle=direction(found.x,found.z)
   u.walking=true;u.step+=Math.sqrt(found.x*found.x+found.z*found.z)
   u.stuck=0;w.waits.delete(to*cells+a)
   e.x+=x;e.z+=z;e.angle=direction(x,z);e.walking=true;e.step+=Math.sqrt(x*x+z*z);e.stuck=0
   return true
  }
 }
 w.waits.set(a*cells+to,{who:e,x,z})
 return false
}
export function moveBy(w:World,e:Entity,x:number,z:number,turn=true){
 const s=layer(e)
 const nav=w.nav
 if(!nav.canStep(e,e.x+x,e.z+z,s)){
  if(x&&nav.clear(e.x+x,e.z,s))z=0
  else if(z&&nav.clear(e.x,e.z+z,s))x=0
  else return false
 }
 if(s!==3){
  const a=index(e.x,e.z),to=index(e.x+x,e.z+z)
  if(to!==a){
   // Waiting in a crowd is different from having no path. Never cancel a
   // unit's orders because the preceding rank is momentarily in the way.
   if(nav.load[to]>=4&&!isHero(e.kind)){
    const extra=turn&&e.stuck>=9?e.stuck>=28?2:1:0
    if(nav.load[to]>=4+extra){
     if(turn&&e.stuck>=3&&passPair(w,e,x,z,a,to))return true
     if(turn)e.stuck=Math.min(e.stuck+1,127)
     return true
    }
   }
   if(turn)e.stuck=0
   if(nav.load[a])nav.load[a]--
   nav.load[to]++
  }
 }
 e.x+=x;e.z+=z
 if(turn){e.angle=direction(x,z);e.walking=true;e.step+=Math.sqrt(x*x+z*z)}
 return true
}
// 1 arrived, 0 advancing, -1 no route.
export function approach(w:World,e:Entity,goal:Point,size=0,reach=.18,grouped=false,pace=Infinity){
 if(boxDistance(e,goal,size)<=reach){
  if(size||reach>.5)e.angle=direction(goal.x-e.x,goal.z-e.z)
  e.stuck=0;return 1
 }
 const side=layer(e)
 const q=w.nav.next(e,goal,side,size,reach,grouped,side!==3)
 if(!q)return -1
 const d=dist(e,q)
 if(d<.0001)return boxDistance(e,goal,size)<=reach+.06?1:-1
 const f=Math.min(1,Math.min(w.speed(e),pace)/TICK/d)
 if(!moveBy(w,e,(q.x-e.x)*f,(q.z-e.z)*f)){if(++e.stuck>12)return -1}
 return 0
}

// Keep compact spacing through gates. Combatants make room for shoulders
// and saddles when engaging each other. Neighbour columns use the low bits
// of shapes: narrow, wide, armed narrow, armed wide.
const narrowLine=[.55,.64,.55,.64]
const wideLine=[.64,.73,.64,.73]
const narrowFight=[.55,.64,.835,.99]
const wideFight=[.64,.73,.99,1.142]

// This is performed for every unit at every tick. Reject by squared distance
// before looking at layers. Stop scanning as soon as the contact budget is full.
// Keep the same cell and actor order as World.nearby for reproducible replays.
export function separate(w:World,e:Entity){
 const bodies=w.bodyClass,shape=bodies[e.id]??shapes[e.kind]
 const boat=shape&WATER,wide=!!boat||!!(shape&WIDE)&&!e.foot
 const x=e.x,z=e.z
 const active=!!w.options.timedCombat&&!boat&&!!(shape&FIGHTER)&&(e.cool>0||!!e.aim||e.orders[0]?.act==='fight')
 const reach=active?(wide?wideFight:narrowFight):(wide?wideLine:narrowLine)
 const largest=reach[WIDE|FIGHTER],maxGap=largest*largest
 const strength=e.anchor&&!e.orders.length?.116:active?.422:.32
 const walking=active&&e.walking&&!w.controlled(e.id)
 const vx=x-e.previous.x,vz=z-e.previous.z
 const span=active?1.65:1.3
 const xmin=Math.max(0,Math.ceil(x-span)),xmax=Math.min(N-1,x+span),zmax=Math.min(N-1,z+span)
 let dx=0,dz=0,n=0
 const buckets=w.buckets,mask=w.bucketSides
 rows:for(let j=Math.max(0,Math.ceil(z-span));j<=zmax;j++){
  for(let i=xmin+j*N,end=xmax+j*N;i<=end;i++){
   if(!mask[i])continue
   const b=buckets[i]
   for(let t=0;t<b.length;t++){
    const u=b[t]
    if(e===u)continue
    const qx=x-u.x,qz=z-u.z,d=qx*qx+qz*qz
    if(d>=maxGap||u.hp<=0||u.host||u.build!==1)continue
    const other=bodies[u.id]??shapes[u.kind]
    if((other&(FIELD|WATER))!==boat)continue
    const gap=reach[other&(!boat&&u.foot?FIGHTER:WIDE|FIGHTER)]
    if(d>=gap*gap)continue
    if(d<.00001){dx+=sin(e.id*17+u.id)*.11;dz+=cos(e.id*11+u.id)*.11}
    else{
     const f=Math.sqrt(d)
     // Only cancel the part of a closing step that points into a neighbour.
     // A glancing approach still slides along the first rank to an open slot.
     const closing=walking?Math.min(gap-f,Math.max(0,-(qx*vx+qz*vz)/f)):0
     const power=((gap-f)*strength+.67*closing)/f
     dx+=qx*power;dz+=qz*power
    }
    if(++n===14)break rows
   }
  }
 }
 if(dx||dz){
  const k=Math.max(1,length2(dx,dz)/(walking?(wide?.34:.22):active?.17:.13))
  moveBy(w,e,dx/k,dz/k,false)
 }
}
