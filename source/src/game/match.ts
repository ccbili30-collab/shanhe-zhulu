import {coversLanding} from './landing'
import {openWater,riverHeld,secureTime,waterContest} from './river'
import {spec,type Building,type Unit} from './catalog'
import {align,cell,dist2,spiral,type Point} from './land'
import {pTime,TICK,opposed,type World,type Side} from './world'

export const rules={
 rule:{name:'逐鹿',short:'攻下雒县府衙',desc:'率军攻下对方的全部府衙。'},
 race:{name:'争城',short:'限时争夺四县',desc:'时间到时先比较归附县数，其次比较人口、击破数和物资收入。平手则加时。'},
 lands:{name:'安邦',short:'安定三县',desc:'同时控制至少三县，连续 120 秒没有失去其中的优势。双方在县旗附近对峙时，该县不算安定。'},
 seals:{name:'承统',short:'收集三枚汉印',desc:'在己方学宫同时保有至少三枚汉印 120 秒。探明县邑后，用方士或诸葛亮把印运回学宫。'},
 wealth:{name:'商都',short:'商贸入库 2,500',desc:'县邑货车到站、商队交货和毛市所得计入商贸总量。先入库 2,500 货值的一方获胜。市集买卖、采集和日常赋纳不计入。'},
 river:{name:'争渡',short:'控制两处渡口',desc:'开局各有舟埠、渔舟、渡船和楼船。派船占渡 10 秒，每渡每 5 秒进账 5 金。同时控制两渡 100 秒获胜。争夺时暂停占领并中断守成，无船时控制力递减。'},
 free:{name:'自由',short:'自由发展成都',desc:'无胜负结算。可直接经营，也可边观察边进入造境。'}
} as const
export type Mode=keyof typeof rules
export const supplies={
 lean:{name:'清贫',stock:{food:180,wood:220,stone:90,gold:80}},
 normal:{name:'寻常',stock:{food:520,wood:560,stone:290,gold:320}},
 rich:{name:'富庶',stock:{food:1200,wood:1150,stone:680,gold:725}},
 treasury:{name:'府库充盈',stock:{food:4800,wood:4800,stone:3300,gold:3400}}
}
export const terrainNames={plain:'平原 · 均衡',groves:'密林 · 多林果',quarry:'丘陵 · 多矿藏',open:'疏林 · 多空地'}
export const strategies={mixed:'均衡发展',raids:'机动袭扰',court:'经营县邑',fortify:'坚城守成',fleet:'水陆并进'}
export const hosts={normal:'府兵 · 19 人',column:'出师 · 34 人',army:'会战 · 79 人'}
export const times=[10,15,20,30,45,60]
export type MatchOptions={
 opening?:number,supply?:keyof typeof supplies,terrain?:keyof typeof terrainNames,
 army?:keyof typeof hosts,strategy?:keyof typeof strategies,minutes?:number,
 glory?:boolean,governor?:boolean
}
export function objective(w:World){
 const o=w.options
 const extra=o.mode==='rule'?'':'也可攻下对方的全部府衙。'
 const goal=o.concord?'也可停战会盟。两方各需有属县，我方至少扩建一处。停战期间跨境交货累计四趟以上，其中至少两趟由我方完成。信义达到 70 后，按 Shift + L 签盟书。':''
 return rules[o.mode].desc+goal+(o.mode==='free'?'':extra+(o.glory!==false?'也可以建成九重台，守护五分钟获胜。':'九重台胜利已关闭。')+'失去全部府衙即落败。')
}
export function countdown(w:World){return Math.max(0,(w.options.minutes??20)*60-w.tick/TICK)}
export function secured(w:World,s:Side){
 return w.towns.filter(t=>t.side===s&&!t.civic.debated).length
}
export function heldFor(w:World,s:Side){
 const from=w.teams[s].since
 return from===undefined?0:(w.tick-from)/TICK
}
export function targets(w:World,s:Side){
 const mode=w.options.mode
 if(mode==='river')return riverHeld(w,s)
 if(mode==='lands')return secured(w,s)
 if(mode==='seals')return w.teams[s].relics
 return w.teams[s].commerce??0
}
export function mission(w:World){
 const mode=w.options.mode
 if(mode==='river')return '扼守渡口 '+riverHeld(w,1)+' / 2'+(w.teams[1].since!==undefined?' · '+Math.ceil(secureTime-heldFor(w,1))+' 秒':'')
 if(mode==='race')return '归附 '+w.towns.filter(t=>t.side===1).length+' 县 · '+(countdown(w)?pTime(countdown(w)):'加时中')
 if(mode==='lands'||mode==='seals'){
  const active=w.teams[1].since!==undefined
  return (mode==='lands'?'安定县邑 ':'入藏汉印 ')+targets(w,1)+' / 3'+(active?' · 守 '+Math.ceil(120-heldFor(w,1))+' 秒':'')
 }
 if(mode==='wealth')return '商贸 '+Math.floor(targets(w,1))+' / 2,500'
 if(mode==='rule')return '攻下'+w.geo.RIVAL.name+'府衙'
 return '自由发展'+w.geo.HOME.name
}
export function prizeLocation(w:World):Point{
 switch(w.options.mode){
 case 'river':return w.beacons?.find(p=>p.side!==1||p.debated)??w.beacons?.[1]??w.geo.HOME
 case 'seals':return [...w.nodes.values()].find(n=>n.kind==='relic'&&w.known(n))??w.towns.find(t=>t.side!==1)??w.towns[0]
 case 'wealth':case 'race':case 'lands':return w.towns.find(t=>t.side!==1||t.civic.debated)??w.towns[0]
 case 'free':return w.geo.HOME
 default:return w.geo.RIVAL
 }
}
export function priority(w:World,s:Side){
 return [w.towns.filter(t=>t.side===s).length,w.counts[s],w.teams[s].stats.kills,Math.round(Object.values(w.teams[s].stats.earned).reduce((a,b)=>a+b,0))]
}
function tieBreak(w:World){
 const a=priority(w,1),b=priority(w,2)
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i]?1:2
 return 0
}
export function contest(w:World){
 const o=w.options,mode=o.mode
 if(w.result||w.story||mode==='free'||mode==='rule')return
 if(mode==='river'){waterContest(w);return}
 if(mode==='race'){
  if(countdown(w))return
  const s=tieBreak(w)
  if(s)w.result={side:s,tick:w.tick,reason:(o.minutes??20)+' 分钟争城'}
  return
 }
 for(const s of [1,2] as const){
  const t=w.teams[s]
  if(mode==='wealth'){
   if((t.commerce??0)<2500)continue
   if(targets(w,s)<targets(w,opposed(s)))continue
   if(targets(w,s)===targets(w,opposed(s))&&tieBreak(w)!==s)continue
   w.result={side:s,tick:w.tick,reason:'商都 · 商贸入库达到 2,500'}
   return
  }
  const item=mode==='lands'?'三县安定':'三枚汉印入藏'
  if(targets(w,s)>=3){
   if(t.since===undefined){
    t.since=w.tick
    w.tell(2,(s===2?'我方':'对方')+item+' · 守成计时两分钟',w.capital(s),s===2?'done':'danger')
    w.note((s===1?'我方':'对方')+item+' · 守成计时两分钟',w.capital(s),s===1?'done':'danger')
   }
   if(heldFor(w,s)>=120){w.result={side:s,tick:w.tick,reason:item+'两分钟'};return}
  }else if(t.since!==undefined){
   delete t.since;w.tell(2,(s===2?'我方':'对方')+'守成中断',w.capital(s));w.note((s===1?'我方':'对方')+'守成中断',w.capital(s))
  }
 }
}

export function foundation(w:World,s:Side,p:Point,kind:Building){
 const size=spec[kind].size
 const pick=spiral(p,25,i=>{
  const a=align(cell(i),size)
  if(w.canPlace(kind,a,s,false))return false
  if(w.structures.some(b=>Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z))<(size+spec[b.kind].size)/2+1))return false
  if(w.units.some(b=>Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z))<size/2+.4))return false
  return !coversLanding(w.geo,a,size)&&!w.nav.divides(a,size,s)&&!w.nav.divides(a,size,opposed(s))
 })
 if(pick>=0)return w.spawn(s,kind,cell(pick))
}
export function openMatch(w:World){
 const o=w.options
 if(o.chapter!==undefined)return
 for(const s of w.cityOrder){
  const team=w.teams[s],p=w.capital(s)
  if(s===1&&o.governor)team.auto=true
  if(o.supply)team.stock={...supplies[o.supply].stock}
  if(s===2&&o.strategy==='raids')team.nextWave=Math.round(team.nextWave*.58)
  if(s===2&&o.strategy==='fortify')team.nextWave=Math.round(team.nextWave*1.52)
  team.age=o.opening??0
  if(team.age>=1){
   for(const kind of ['market','range','stable','school','smith'] as const)foundation(w,s,p,kind)
   if(team.age>=2)foundation(w,s,p,'keep')
  }
  if(o.army&&o.army!=='normal'){
   const count=o.army==='army'?60:15
   const unitList:Unit[]=team.age>=1?['guard','rider','pike','archer','guard','rider','archer','guard','healer',team.age>=2?'engine':'scout']:['guard','pike','guard']
   for(let j=0;j<Math.ceil(count/8);j++)foundation(w,s,p,'house')
   const anchor={x:p.x,z:p.z+4}
   const id=w.nav.network(s)[w.nav.nearest(anchor,s)]
   for(let j=0;j<count;j++){
    const k=spiral(anchor,30,i=>!!id&&w.nav.network(s)[i]===id&&!w.nav.occupied[i]&&w.units.every(a=>dist2(a,cell(i))>.48))
    if(k>=0)w.spawn(s,unitList[j%unitList.length],cell(k))
   }
  }
 }
 if(o.mode==='river')openWater(w)
 if(o.opening||o.army&&o.army!=='normal'){w.reindex();w.recount();w.reveal()}
}
