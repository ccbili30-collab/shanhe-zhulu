import {survey} from './landing'
import {cityTurn} from './geography'
import {settle} from './counties'
import {spec, type Building,type NodeKind,type Unit} from './catalog'
import {N,align,dist,index,noise,pos,random,type Point} from './land'
import {siteSize,World,type Side} from './world'
export function scenario(w:World){
 const {HOME,RIVAL,places,bank,brook,north,pathway}=w.geo
 const rng=random(w.options.seed)
 const spawning=new Set<number>()
 // One worker at each camp awaits the player's first order. Entity
 // numbers differ when the city has an extra wall or starts farther east.
 const onCall=new Set<number>()
 const theme=w.options.terrain??'plain'
 const plant=(p:Point,kind:NodeKind,count:number,r=2)=>{
  for(let i=0;i<count*6&&count>0;i++){
   const x=Math.round(p.x+(rng()*2-1)*r),z=Math.round(p.z+(rng()*2-1)*r)
   if(!pathway[index(x,z)]&&!spawning.has(index(x,z))&&w.addNode(kind,x,z))count--
  }
 }
 function base(s:Side,p:Point){
  const region=w.geo.id,turn=cityTurn(w.geo,s-1)
  const pt=(x:number,z:number)=>turn===1?{x:p.x+z,z:p.z-x}:turn===2?{x:p.x-x,z:p.z-z}:turn===3?{x:p.x-z,z:p.z+x}:{x:p.x+x,z:p.z+z}
  function put(kind:Building,x:number,z:number,rotation=0){
   const q=align(pt(x,z),spec[kind].size)
   const error=w.canPlace(kind,q,s,false)
   if(error)throw Error([kind,x,z,s,error].join(' '))
   const building=w.spawn(s,kind,q)
   building.turn=(turn+rotation)%4
   if(kind==='gate'&&building.turn%2)w.mark(building)
   return building
  }
  const hall=put('hall',0,0)
  put('house',-5.5,-3.5);put('house',region==='fu'?7.5:-8.5,-3.5);put('house',4.5,-4.5)
  put('camp',region==='wei'?-6:-5,3)
  put('depot',5.5,2.5)
  const farms=[put('field',5,6),put('field',1,8),put('field',-3,8)]
  put('tower',-9.5,1.5)
  put('gate',0,-8)
  const eastern=region==='wei'?7:3
  for(let x=-10;x<=eastern;x++)if(Math.abs(x)>=2)put('wall',x,-8)
  put('tower',-11.5,-8.5);put('tower',eastern+1.5,-8.5)
  if(region==='jian'){
   for(let z=-7;z<=5;z++)if(Math.abs(z+1)>1)put('wall',-12,z,1)
   put('gate',-12,-1,1)
  }
  const spawn=(k:Unit,x:number,z:number)=>{
   const e=w.spawn(s,k,pt(x,z));e.angle=(w.options.table==='duel'?.25:e.angle)+turn*Math.PI/2;spawning.add(index(e.x,e.z))
   return e
  }
  for(let i=0;i<3;i++){
   const a=spawn('worker',5-i*3,5.7)
   a.orders=[{act:'work',to:pos(farms[i]),target:farms[i].id}]
  }
  spawn('worker',3.6,1.9);spawn('worker',4.3,.65)
  spawn('worker',-3.7,-.35);spawn('worker',-4.9,-1.1)
  onCall.add(spawn('worker',region==='wei'?-8:-7,region==='wei'?.2:1.55).id)
  spawn('worker',-7.8,2.2)
  for(let i=0;i<6;i++)spawn(i>=4?'pike':'guard',-3.6+i%3*1.04,5.18+Math.floor(i/3)*.86)
  if(s===1||w.options.table==='duel'){
   spawn('liubei',.3,3.97)
   spawn('zhao',1.84,4.47)
   spawn('zhang',-5.5,5.4)
   spawn('liang',-1.33,3.4)
  }else if(w.options.rivals){
   spawn('shen',.3,3.97)
   spawn('huan',1.84,4.47)
   spawn('wen',-5.5,5.4)
   spawn('shao',-1.33,3.4)
  }else for(let i=0;i<4;i++)spawn('guard',i*1.22,3.5)
  plant(pt(-8,6),'fruit',6,1.45);plant(pt(6,-1.2),'fruit',3,.95)
  plant(pt(-11,8),'ore',6,1.6);plant(pt(-14,-3),'rock',7,1.7)
  plant(pt(-11,4),'tree',7,1.5);plant(pt(-9,-6),'tree',4,1)
  plant(pt(5,-6.5),'tree',3,1)
  plant(pt(-15,5),'tree',25,4)
  plant(pt(-9,13),'tree',24,3.7);plant(pt(6,14),'tree',20,2.8)
  return hall
 }
 // Allocate city groves in geographic order, so playing the same seed
 // from the other capital keeps each tree, mine and foraging site in place.
 for(const s of w.cityOrder)base(s,w.capital(s))
 settle(w)
 for(const t of w.towns){w.addNode('relic',t.x+2,t.z+2)}
 function reserved(p:Point){
  return !!pathway[index(p.x,p.z)]||places.some(t=>dist(p,t)<(t===HOME||t===RIVAL?13:5)||((Math.abs(t.x-p.x)<1.55||Math.abs(t.z-p.z)<1.55)&&dist(t,p)<24))
 }
 for(let z=1;z<N-1;z++)for(let x=1;x<N-1;x++){
  const p={x,z}
  if(reserved(p)||bank(x,z)<.67)continue
  if(noise((x+w.options.seed)/9,z/9)*.63+noise(x*.31,z*.31)*.37>(theme==='groves'?.552:theme==='open'?.72:theme==='quarry'?.672:.589)&&rng()<.58)w.addNode('tree',x,z)
 }
 for(let i=0;i<(theme==='quarry'?165:115);i++){
  const p={x:Math.floor(4+rng()*(N-8)),z:Math.floor(4+rng()*(N-8))}
  if(!reserved(p)&&bank(p.x,p.z)>2.5)plant(p,theme==='groves'&&i%3===0?'fruit':theme==='quarry'&&i%3===1?(i%2?'ore':'rock'):(['fruit','rock','ore','deer'] as const)[i%4],4+Math.floor(rng()*3),1.8)
 }
 for(let i=6;i<N-2;i+=9){
  w.addNode('fish',Math.round(brook(i)),i)
  w.addNode('fish',i,Math.round(north(i)))
 }
 survey(w,spawning)
 for(const u of w.units){
  if(!w.nav.clear(u.x,u.z,u.side))throw Error('Invalid spawn '+u.kind+' '+u.x+','+u.z)
  if(u.kind!=='worker'||u.orders.length||onCall.has(u.id))continue
  const h=w.capital(u.side),turn=cityTurn(w.geo,u.side-1)
  const dx=[u.x-h.x,h.z-u.z,h.x-u.x,u.z-h.z][turn]
  const goods=dx< -6?'ore':dx<0?'tree':'fruit'
  let best=Infinity
  for(const n of w.nodes.values())if(n.kind===goods&&dist(n,u)<best&&w.nav.canApproach(u,n,u.side,siteSize(n),.79)){best=dist(n,u);u.orders=[{act:'work',to:pos(n),target:n.id}]}
 }
 w.reindex();w.recount();w.reveal()
}
