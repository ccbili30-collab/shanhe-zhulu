import {isHero,isRival,spec,type Officer,type Kind} from './catalog'
import type {World,Entity,Side} from './world'
/** Each commander's record belongs to the faction. The field unit can be
 * replaced without invalidating rank, appointments or the old cooldown. */
export const talents={
 resolve:{name:'坚毅',desc:'自身防御提高 2。'},
 stride:{name:'神行',desc:'移动速度提高 12%，亲临疾行消耗减少四分之一。'},
 counsel:{name:'筹策',desc:'主动能力的恢复时间缩短 20%。'},
 prestige:{name:'威望',desc:'施令时使附近 8 格内的友军提速 20%，持续 12 秒。'}
} as const
export type Talent=keyof typeof talents
export const ranks=['初阵','历练','宿将','名将'] as const
export const thresholds=[0,50,145,300]
export type Service={earned:number,talents:Talent[],wounded?:number,resume?:number}
export type Roster=Partial<Record<Officer,Service>>
export const empty=():Service=>({earned:0,talents:[]})
export const rank=(v:Service)=>v.earned>=thresholds[3]?3:v.earned>=thresholds[2]?2:v.earned>=thresholds[1]?1:0
export const unspent=(v:Service)=>rank(v)-v.talents.length
export function trained(w:World,e:Entity,k:Talent){
 return isHero(e.kind)&&!!w.teams[e.side].roster?.[e.kind]?.talents.includes(k)
}
export function award(w:World,e:Entity,n:number){
 if(!isHero(e.kind)||n<=0)return
 const roster=w.teams[e.side].roster??={}
 const entry=roster[e.kind]??=empty()
 if(entry.earned>=thresholds[3])return
 const old=rank(entry)
 entry.earned=Math.min(thresholds[3],entry.earned+n)
 const now=rank(entry)
 if(now>old&&(e.side===1||w.options.table==='duel')){
  const p=w.all.get(e.host)??e
  w.tell(e.side,spec[e.kind].name+' · '+ranks[now]+'，可在幕府择才',p,'done')
  w.fx('rise',p,p,e.side,ranks[now])
 }
}
export function appoint(w:World,side:Side,k:Officer,t:Talent){
 const v=w.teams[side].roster?.[k]
 if(!v||unspent(v)<=0||v.talents.includes(t))return false
 v.talents.push(t)
 return true
}
export function retire(w:World,e:Entity){
 if(!isHero(e.kind))return
 const roster=w.teams[e.side].roster??={}
 const v=roster[e.kind]??=empty()
 v.wounded=w.tick
 v.resume=e.cooldown??0
 w.tell(e.side,spec[e.kind].name+' 退阵 · 可在幕府迎还',e,'danger')
}
export function restoreService(w:World,e:Entity){
 if(!isHero(e.kind))return
 const v=w.teams[e.side].roster?.[e.kind]
 if(v){
  e.cooldown=v.resume??0
  delete v.wounded;delete v.resume
 }
 w.tell(e.side,spec[e.kind].name+' 已回到府衙',e,'done')
}
export const returning=(w:World,s:Side,k:Officer)=>w.structures.find(b=>b.side===s&&b.hp>0&&b.queue.some(q=>q.job===k))
export function recoverable(w:World,side:Side,k:Kind){
 if(isRival(k)&&(!w.options.rivals||side!==2)||side===2&&w.options.rivals&&!isRival(k))return false
 return isHero(k)&&!w.units.some(e=>e.hp>0&&e.side===side&&e.kind===k)&&(w.teams[side].roster?.[k]?.wounded!==undefined||side===1)
}
