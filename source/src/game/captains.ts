import {columns,crimson,isRival,type Job,type Officer} from './catalog'
import {ability,remaining} from './heroes'
import {dist2} from './land'
import {appoint,recoverable,returning,unspent,type Talent} from './service'
import {TICK,soldier,type World,type Entity,type Side} from './world'

const interests:Record<Officer,Talent[]>={
 liubei:['prestige','counsel','resolve'],shen:['resolve','prestige','counsel'],
 zhao:['stride','prestige','resolve'],huan:['stride','counsel','resolve'],
 liang:['counsel','resolve','prestige'],shao:['counsel','prestige','resolve'],
 zhang:['resolve','counsel','stride'],wen:['resolve','counsel','prestige']
}
/** Both automated houses use the same appointment and recruitment system.
 * A commander cannot reclaim their rank without also paying the return cost. */
export function staff(w:World,s:Side,sites:Entity[],force:Entity[],train:(e:Entity,k:Job)=>boolean){
 const t=w.teams[s],titles=s===1?columns:crimson
 let paid=false
 for(const k of titles){
  const v=t.roster?.[k]
  if(!v)continue
  if(unspent(v)>0){
   const next=interests[k].find(a=>!v.talents.includes(a))
   if(next)appoint(w,s,k,next)
  }
  if(paid||v.wounded===undefined||w.tick-v.wounded<20*TICK||returning(w,s,k)||!recoverable(w,s,k))continue
  if(t.stock.food<205||t.stock.gold<130)continue
  paid=sites.some(b=>b.kind==='hall'&&train(b,k))
 }
 if(s!==2)return
 for(const e of force){
  if(!isRival(e.kind)||remaining(w,e))continue
  if(e.kind==='wen'){
   if(w.structures.some(b=>b.side===s&&b.hp>0&&b.build>=1&&w.max(s,b.kind)-b.hp>=90&&dist2(e,b)<=49))ability(w,e)
   continue
  }
  let danger=0,company=0,missing=0
  w.nearby(e,8,(a,d)=>{
   if(a.side!==s){if(w.visible(a,s)&&soldier(a))danger++;return}
   if(!soldier(a))return
   missing+=Math.min(60,w.max(s,a.kind)-a.hp)
   if(d<=49)company++
  })
  if(e.kind==='shao'&&missing>=57||e.kind==='shen'&&danger&&(company>=3||e.hp<w.max(s,e.kind)*.62)||
     e.kind==='huan'&&danger>=2&&company>=3)ability(w,e)
 }
}
