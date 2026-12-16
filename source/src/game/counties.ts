import {mutual} from './envoys'
import {capacity,countyChange} from './renewal'
import {direction,length2} from './numeric'
import {approach} from './movement'
/** County production, traffic and loyalties are fictional game rules.
 * Locations alone come from the atlas. */
import {spec,label,type Cost,type Res} from './catalog'
import {boxDistance,cell,clamp,dist,index,pos,spiral,type Point} from './land'
import {closest,priceText,make,setOrder,nextOrder} from './orders'
import {TICK,soldier,type World,type Side,type Town,type Entity} from './world'

export type Policy='fair'|'settle'|'tribute'
export type Civic={
 households:number,improvements:number,next:number,policy:Policy,
 diplomatic:number[],delivered:number,debated:boolean,lots:number[]
}
export type Caravan=Point&{
 kind:'freight'|'envoy',side:Side,town:number,resource:Res,quantity:number,previous:Point,angle:number,
 walk:number,target:number,delay:number,launched:number
}
export const policies:Record<Policy,string>={fair:'平赋',settle:'安民',tribute:'加征'}
export const specialties:Res[]=['food','wood','gold','stone']
export const countyWork=['稻作','山林','商旅','石作']
export const aidPrice={food:110,wood:40}
export const investPrice=(t:Town):Cost=>t.civic.improvements?{wood:190,stone:120}:{wood:105,stone:60}
export const civic=(i:number):Civic=>({households:[28,21,32,24][i]??20,improvements:0,next:0,policy:'fair',diplomatic:[0,0,0],delivered:0,debated:false,lots:[]})
export const level=(t:Town)=>t.civic.households>=60?2:t.civic.households>=36?1:0
export const freightInterval=(t:Town)=>(78-t.civic.improvements*13)*TICK
export const freightAmount=(t:Town)=>Math.round((34+t.civic.households*.87+t.civic.improvements*15)*(t.civic.policy==='tribute'?1.45:t.civic.policy==='settle'?.78:1))
export const rent=(t:Town)=>{
 if(!t.side||t.civic.debated)return {food:0,gold:0}
 switch(t.civic.policy){
  case 'settle':return {food:1,gold:0}
  case 'tribute':return {food:3,gold:1.5}
  default:return {food:2,gold:1}
 }
}
const plots=[[-2,-2],[2,-2],[-2,2],[0,-3],[-3,0],[3,0],[0,3],[3,2]]
export function expand(w:World,t:Town,i:number){
 const c=t.civic
 const desired=2+level(t)+c.improvements
 if(c.lots.length>=desired)return
 for(const [dx,dz] of plots){
  const k=index(t.x+dx,t.z+dz)
  if(!w.nav.pass(k,1)||w.nav.occupied[k]||w.villages[k]||w.buckets[k].some(e=>!e.host))continue
  if(w.nav.divides(cell(k),1,1)||w.traffic.some(a=>index(a.x,a.z)===k))continue
  c.lots.push(k)
  w.villages[k]=i+1;w.nav.block[k]=1;w.nav.invalidate();w.topology++
  if(c.lots.length>=desired)break
 }
}
export function settle(w:World,restoring=false){
 w.villages.fill(0)
 w.towns.forEach((t,i)=>{
  t.civic??=civic(i)
  w.villages[index(t.x,t.z)]=i+1
  if(restoring){
   t.civic.lots=t.civic.lots.filter(k=>!w.nav.occupied[k])
   for(const k of t.civic.lots){w.villages[k]=i+1;w.nav.block[k]=1}
  }else expand(w,t,i)
 })
 w.nav.invalidate()
}
function change(w:World,t:Town,owner:Side|0){
 if(t.side===owner)return
 t.side=owner;countyChange(w,t,owner)
 const c=t.civic
 c.policy='fair';c.next=w.tick+Math.round(freightInterval(t)*.6)
 w.tell(2,t.name+(owner===2?'归附':owner===1?'易主':'恢复自治'),t,owner===2?'done':owner===1?'danger':'info')
 w.note(t.name+(owner===1?'归附':owner===2?'易主':'恢复自治'),t,owner===1?'done':owner===2?'danger':'info')
}
export function influence(w:World,t:Town,delta:number){
 t.control=clamp(t.control+delta,-12,12)
 if(t.control===12)change(w,t,1)
 else if(t.control===-12)change(w,t,2)
 else if(t.side===1&&t.control<=0||t.side===2&&t.control>=0)change(w,t,0)
}
function terminal(e:Entity,s:Side){return e.hp>0&&e.side===s&&e.build===1&&(e.kind==='hall'||e.kind==='market')}
function start(w:World,i:number,s:Side,kind:Caravan['kind']){
 const t=w.towns[i],fromTown=kind==='freight'
 const port=closest(t,w.structures,b=>terminal(b,s)&&w.nav.canApproach(t,b,s,spec[b.kind].size,.9))
 if(!port)return false
 const size=spec[port.kind].size
 const k=fromTown?w.nav.nearest(t,s,1):spiral(port,size+1,j=>w.nav.pass(j,s)&&boxDistance(cell(j),port,size)<1&&w.nav.canApproach(cell(j),t,s,0,.8))
 if(k<0)return false
 const p=cell(k)
 w.traffic.push({
  ...p,previous:pos(p),kind,side:s,town:i,target:port.id,angle:0,walk:0,delay:0,launched:w.tick,
  resource:fromTown?specialties[i]??'food':'food',quantity:fromTown?freightAmount(t):aidPrice.food
 })
 return true
}
export const decrees=['envoy','improve','fair','settle','tribute'] as const
export type Decree=typeof decrees[number]
export function decree(w:World,s:Side,i:number,op:Decree){
 const t=w.towns[i];if(!t)return '县邑不存在'
 const c=t.civic
 if(op==='envoy'){
  if(w.armistice&&t.side&&t.side!==s)return '停战期间不能向对方所属县邑遣使'
  if(w.traffic.some(a=>a.town===i&&a.side===s&&a.kind==='envoy'))return '已有乡使在路上'
  if(c.diplomatic[s]>w.tick)return '还需 '+Math.ceil((c.diplomatic[s]-w.tick)/TICK)+' 秒才能再派'
  if(!w.afford(s,aidPrice))return '遣使需要 '+priceText(aidPrice)
  if(!start(w,i,s,'envoy'))return '没有可到达此地的府衙或市集'
  w.pay(s,aidPrice)
  c.diplomatic[s]=w.tick+90*TICK
  w.tell(s,'乡使前往'+t.name,t)
  return ''
 }
 if(t.side!==s)return '请先取得县邑支持'
 if(op==='improve'){
  if(c.improvements>=2)return '已完成两次营建'
  const cost=investPrice(t)
  if(!w.pay(s,cost))return '营建需要 '+priceText(cost)
  if(s===1&&w.story?.chapter===1)w.story.improved=true
  c.improvements++;c.households=Math.min(capacity(w,t),c.households+9)
  c.next=Math.min(c.next,w.tick+freightInterval(t));expand(w,t,i)
  w.tell(s,t.name+'街市扩建',t,'done')
 }else c.policy=op
 return ''
}
function travel(w:World,a:Caravan){
 const escortSpeed=2.5/TICK
 const {town:i,side:s,kind}=a,t=w.towns[i]
 if(!t||w.tick-a.launched>240*TICK)return false
 a.previous.x=a.x;a.previous.z=a.z
 let b=w.all.get(a.target)
 if(kind==='freight'&&(!b||!terminal(b,s))){
  b=closest(a,w.structures,e=>terminal(e,s)&&w.nav.canApproach(a,e,s,spec[e.kind].size,.9))
  if(!b)return false
  a.target=b.id
 }
 const dest=kind==='envoy'?t:b!,size=kind==='envoy'?0:spec[b!.kind].size
 let pressure=0
 if(w.enemies(a,2.7,s))w.nearby(a,2.7,e=>{if(soldier(e))pressure+=e.side===s?-1:1})
 if(pressure<=0&&boxDistance(a,dest,size)<.91){
  if(kind==='envoy'){
   cedeAid(w,t,s)
  }else{
   const extra=w.shipment(s,a.resource,a.quantity)
   const bonus=extra?' · 合券 +'+extra+' 金':''
   t.civic.delivered+=a.quantity
   if(s===1||w.options.table==='duel'){
    if(w.story?.received&&!w.story.received.includes(i))w.story.received.push(i)
    w.tell(s,t.name+'来货 · '+a.quantity+' '+label[a.resource]+bonus,dest,'done')
    w.fx('yield',dest,dest,s,'+'+a.quantity+' '+label[a.resource]+bonus)
   }
  }
  return false
 }
 const q=pressure<=0?w.nav.next(a,dest,s,size,.9):undefined
 if(q){
  const dx=q.x-a.x,dz=q.z-a.z,d=length2(dx,dz)
  if(d>1e-4){
   const n=Math.min(escortSpeed/d,1),x=a.x+dx*n,z=a.z+dz*n
   if(w.nav.canStep(a,x,z,s)){
    a.x=x;a.z=z;a.walk+=d*n;a.angle=direction(dx,dz);a.delay=0
    return true
   }
  }
 }
 a.delay++
 if(a.delay===TICK*2)w.tell(s,t.name+'车队受阻',a,'danger')
 if(a.delay>=TICK*22){w.tell(s,t.name+'车队折返，本次未送达',a);return false}
 return true
}
function cedeAid(w:World,t:Town,s:Side){
 t.civic.households=Math.min(capacity(w,t),t.civic.households+5)
 if(!w.armistice||!t.side||t.side===s)influence(w,t,s===1?12:-12)
 w.tell(s,t.name+'收到赈济 · 民户增加',t,'done')
}
export function traffic(w:World){
 if(w.traffic.length)w.traffic=w.traffic.filter(a=>travel(w,a))
}
export function counties(w:World){
 for(const [i,t] of w.towns.entries()){
  const c=t.civic
  let a=0,b=0
  if(!w.armistice)w.nearby(t,5,e=>{if(soldier(e)){if(e.side===1)a++;else b++}})
  c.debated=Boolean(a&&b)
  if(a!==b)influence(w,t,clamp(a-b,-3,3))
  if(!(w.tick%100)){
   const growth=c.debated?-1.9:c.policy==='tribute'?-1.25:c.policy==='settle'?2.4:.48
   c.households=clamp(c.households+growth+(c.debated?0:c.improvements*.2),8,capacity(w,t))
   if(c.households<=10&&c.policy==='tribute'){t.control=0;change(w,t,0)}
   expand(w,t,i)
  }
  if(!t.side||c.debated)continue
  const {food,gold}=rent(t)
  w.gain(t.side,'gold',gold);w.gain(t.side,'food',food)
  if(c.next<=w.tick){
   const underway=w.traffic.some(a=>a.town===i&&a.kind==='freight')
   if(!underway&&start(w,i,t.side,'freight'))c.next=w.tick+freightInterval(t)
   else c.next=w.tick+10*TICK
  }
 }
}

/** A market can maintain a two-way route to a neutral or allied settlement. */
export function connect(w:World,side:Side,i:number,merchants:Entity[]){
 const t=w.towns[i]
 if(!t||t.side&&t.side!==side&&!w.armistice)return 0
 let n=0
 for(const m of merchants){
  if(m.kind!=='trader'||m.host||m.side!==side||m.hp<=0)continue
  const b=closest(m,w.structures,b=>b.kind==='market'&&terminal(b,side)&&w.nav.canApproach(m,b,side,spec.market.size,.91))
  if(!b||!w.nav.canApproach(m,t,side,0,1.2))continue
  setOrder(m,{...make('exchange',b,b.id),other:i,repeat:false})
  n++
 }
 return n
}
export function tradeRoute(w:World,m:Entity){
 const o=m.orders[0],t=w.towns[o.other??-1],b=w.all.get(o.target!)
 if(!t||t.side&&t.side!==m.side&&!w.armistice||!b||b.kind!=='market'||!terminal(b,m.side)){
  w.tell(m.side,'商路中断，请重新安排',m)
  nextOrder(m);return
 }
 const dest=o.repeat?t:b
 const result=approach(w,m,dest,o.repeat?0:spec.market.size,o.repeat?1.2:.91)
 if(result<0){nextOrder(m);return}
 if(result===0)return
 if(o.repeat){
  const partner=t.side&&t.side!==m.side
  const revenue=Math.max(5,Math.round((partner?1.25:1)*dist(t,b)*(1+t.civic.improvements*.15)*(w.tech(m.side,'silk')?1.35:1)))
  const bonus=w.shipment(m.side,'gold',revenue);w.fx('yield',m,m,m.side,'+'+(revenue+bonus)+' 金')
  t.civic.households=Math.min(capacity(w,t),t.civic.households+.65)
  if(partner)mutual(w,m.side,revenue)
  else influence(w,t,m.side===1?2:-2)
  if(m.orders.length>1)return nextOrder(m)
 }
 o.repeat=!o.repeat;o.to=pos(o.repeat?t:b)
}
