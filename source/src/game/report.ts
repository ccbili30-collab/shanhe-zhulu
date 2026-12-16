import {TICK,soldier,type Side,type World} from './world'

// Rows in a save are pairs of numbers, one pair per measurement. Keep the
// original population and troop columns at the front for early saved games.
export const statistics={
 population:['人口','所有在册单位，含将领、驻守人员和船只。'],
 army:['兵力','不计百姓、商队、渔舟和渡船。包括将领及方士。'],
 receipts:['总收入','累计入库的四种物资。含采集、赋纳和商贸，不含初始储备、市场兑换。'],
 commerce:['商贸','商队和县邑货车实际送达的货值。'],
 towns:['归附县','当前归附的县邑数量，含暂时对峙的县邑。'],
 seals:['汉印','当前收藏在学宫的汉印。'],
 food:['粮食','府库中的粮食结余，已预付的费用不计在内。'],
 wood:['木材','府库中的木材结余。'],
 stone:['石料','府库中的石料结余。'],
 gold:['金铢','府库中的金铢结余。'],
 kills:['击破','累计击破的对方人员或建筑。'],
 lost:['损失','累计损失的人员或建筑，包括自行拆除。'],
 tech:['技艺','已经研习完成的技艺数量。'],
 built:['营建','累计新建成的建筑数量，不含开局建筑。'],
 born:['招募','累计招募的人数，包括将领迎还。']
} as const
export type Statistic=keyof typeof statistics
export const measures=Object.keys(statistics) as Statistic[]
export const indexOf=(metric:Statistic,s:Side)=>measures.indexOf(metric)*2+s
export const rowSize=measures.length*2+1
export function measure(w:World){
 const sizes=[0,0,0]
 for(const e of w.units)if(e.hp>0&&soldier(e))sizes[e.side]++
 const row=[w.tick]
 for(const s of [1,2] as const){
  const f=w.teams[s],stats=f.stats
  const totals:Record<Statistic,number>={
   population:w.counts[s],army:sizes[s],receipts:Object.values(stats.earned).reduce((a,b)=>a+b,0),
   commerce:f.commerce??0,towns:w.towns.filter(t=>t.side===s).length,seals:f.relics,
   food:f.stock.food,wood:f.stock.wood,stone:f.stock.stone,gold:f.stock.gold,
   kills:stats.kills,lost:stats.lost,built:stats.built,born:stats.born,tech:f.tech.length
  }
  for(const [i,key] of measures.entries())row[i*2+s]=Math.max(0,Math.floor(totals[key]))
 }
 return row
}
export function record(w:World){
 const row=measure(w)
 if(w.history.at(-1)?.[0]===w.tick)w.history.pop()
 w.history.push(row)
}
export const canCompare=(w:World)=>!!w.result||w.options.reveal
export type Moment={tick:number,one:number|null,two:number|null}
export type Analysis=Statistic|'inflow'
export const allMetrics={...statistics,inflow:['近期收入','向前取至多 60 秒的四种物资入库量，换算为每分钟收入。'] as const}
export function series(w:World,key:Analysis):Moment[]{
 const rows=[...w.history]
 if(rows.at(-1)?.[0]===w.tick)rows.pop()
 rows.push(measure(w))
 let start=0
 const compare=canCompare(w)
 return rows.map((row,i)=>{
  const tick=row[0]
  while(start<i&&rows[start+1][0]<=tick-TICK*60)start++
  const read=(s:Side)=>{
   if(key!=='inflow')return row[indexOf(key,s)]??null
   const k=indexOf('receipts',s)
   if(row[k]===undefined||rows[start][k]===undefined)return null
   const span=tick-rows[start][0]
   if(span<=0)return null
   return Math.round((row[k]-rows[start][k])*60*TICK/span)
  }
  return {tick,one:read(1),two:compare?read(2):null}
 })
}
export function closestMoment(points:Moment[],tick:number){
 let low=0,high=points.length-1
 while(low<high){
  const mid=(low+high)>>1
  if(points[mid].tick<tick)low=mid+1
  else high=mid
 }
 return low>0&&tick-points[low-1].tick<points[low].tick-tick?low-1:low
}
