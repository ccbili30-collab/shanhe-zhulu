import {award,trained} from './service'
import {isHero,spec,type Kind} from './catalog'
import {TICK,type World,type Entity} from './world'
import {dist2} from './land'
export const gifts={
 shen:{name:'整军',desc:'周围 8 格内的同伴防御提高 3，持续 14 秒。',cool:54,duration:14,radius:8},
 huan:{name:'飞旌',desc:'周围 7 格内的同伴提速四成，持续 12 秒。自己的视野额外增加 5 格。',cool:46,duration:12,radius:7},
 shao:{name:'杏林',desc:'周围 8 格内的同伴立即恢复 36 点体力，15 秒内加快恢复。',cool:53,duration:15,radius:8},
 wen:{name:'缮垒',desc:'周围 7 格内已落成的己方建筑恢复 120 点耐久。',cool:70,duration:0,radius:7},
 liubei:{name:'仁望',desc:'立即为身边 8 格内的同伴恢复 42 点体力，12 秒内加快恢复。',cool:55,duration:12,radius:8},
 zhao:{name:'疾行',desc:'与周围 6 格内的同伴一同提速 40%，持续 15 秒。赵云的视野额外增加 5 格。',cool:52,duration:15,radius:6},
 liang:{name:'劝农',desc:'补充每块已建稻田 80 粮，百姓在 25 秒内采粮加快一半。驻守府衙时仍可施令。',cool:105,duration:25,radius:9},
 zhang:{name:'虎威',desc:'周围 6 格内的敌军受震慑，移动变慢，攻击降低，持续 9 秒。',cool:48,duration:9,radius:6}
} as const
export function gift(k:Kind){return isHero(k)?gifts[k]:undefined}
export function casting(w:World,e:Entity){return (e.active??0)>w.tick}
export function remaining(w:World,e:Entity){return Math.ceil(Math.max(0,(e.cooldown??0)-w.tick)/TICK)}
export function ability(w:World,e:Entity){
 const data=gift(e.kind)
 if(w.armistice&&e.kind==='zhang')return '停战期间不可震慑对方'
 if(!data||e.hp<=0)return '无法施令'
 if(e.host&&e.kind!=='liang')return '请先离开驻地'
 const cooldown=remaining(w,e)
 if(cooldown)return '还需 '+cooldown+' 秒'
 const p=w.all.get(e.host)??e
 if(e.kind==='liang'){
  const fields=w.structures.filter(a=>a.side===e.side&&a.kind==='field'&&a.build>=1)
  if(!fields.length)return '请先建成稻田'
  for(const a of fields){
   a.left=Math.min(a.left+80,w.tech(e.side,'till')?730:530)
   w.fx('rise',a,a,e.side,'劝农')
  }
  w.teams[e.side].harvestUntil=w.tick+data.duration*TICK
 }else if(e.kind==='wen'){
  const sites=w.structures.filter(b=>b.side===e.side&&b.build===1&&b.hp>0&&b.hp<w.max(b.side,b.kind)&&dist2(b,e)<=data.radius**2)
  if(!sites.length)return '附近没有需要修护的建筑'
  for(const b of sites){
   const n=Math.min(120,w.max(b.side,b.kind)-b.hp)
   b.hp+=n
   w.fx('rise',b,b,b.side,'+'+Math.round(n))
  }
 }else{
  if(e.kind==='zhang'&&!w.units.some(a=>a.side!==e.side&&dist2(a,p)<36&&a.hp>0&&!a.host))return '附近没有敌军'
  for(const u of w.units){
   if(u.hp<=0||u.host||dist2(p,u)>data.radius**2)continue
   const end=w.tick+data.duration*TICK
   if((e.kind==='liubei'||e.kind==='shao')&&u.side===e.side){
    u.hp=Math.min(w.max(u.side,u.kind),u.hp+(e.kind==='shao'?36:42))
    u.morale=end
    w.fx('heal',e,u,e.side)
   }
   if((e.kind==='zhao'||e.kind==='huan')&&u.side===e.side)u.haste=end
   if(e.kind==='shen'&&u.side===e.side)u.rampart=end
   if(e.kind==='zhang'&&u.side!==e.side){u.shaken=end;u.cool=Math.max(u.cool,TICK)}
  }
 }
 if(trained(w,e,'prestige'))for(const a of w.units){
  if(a.side===e.side&&!a.host&&a.hp>0&&dist2(a,p)<=64)a.inspired=w.tick+12*TICK
 }
 award(w,e,25)
 e.cooldown=w.tick+Math.round(data.cool*TICK*(trained(w,e,'counsel')?.8:1))
 e.active=w.tick+data.duration*TICK
 w.fx('pulse',p,{x:data.radius,z:0},e.side,data.name)
 w.tell(e.side,spec[e.kind].name+' · '+data.name,p,'done')
 return ''
}
