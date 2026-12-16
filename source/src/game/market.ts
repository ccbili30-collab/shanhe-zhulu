import {label,type Res} from './catalog'
import {clamp} from './land'
import {TICK} from './time'
import type {Side,World} from './world'

export const goods=['food','wood','stone'] as const
export type Good=typeof goods[number]
export type Limit={buy:boolean,target:number,price:number,reserve:number}
export type Sale={tick:number,key:Good,buy:boolean,lots:number,total:number,auto:boolean}
type Price={tick:number,delta:number}
type Desk={spent:number,received:number,journal:Sale[],limits:Partial<Record<Good,Limit>>}
export type Exchange={rates:Partial<Record<Good,Price>>,desks:Record<Side,Desk>}
const desk=():Desk=>({spent:0,received:0,journal:[],limits:{}})
const open=(w:World)=>w.exchange??={rates:{},desks:{1:desk(),2:desk()}}
export const basePrices={food:[115,65],wood:[115,65],stone:[145,85]}
export const batch=[1,2,5,10]
export const lot=100
export const interval=15*TICK
export const receipts=32
export const floor=-45,ceiling=90
export const atMarket=(w:World,s:Side)=>w.structures.some(e=>e.side===s&&e.hp>0&&e.build===1&&e.kind==='market')
export function isGood(k:unknown):k is Good{return typeof k==='string'&&goods.some(r=>r===k)}
export function validLimit(l:Limit){
 return !!l&&typeof l.buy==='boolean'&&Number.isInteger(l.target)&&l.target>=0&&l.target<=50000&&Number.isInteger(l.price)&&l.price>=1&&l.price<=500&&Number.isInteger(l.reserve)&&l.reserve>=0&&l.reserve<=50000
}
/** Each lot changes the next quote, including within a single bulk purchase.
 * Between trades the local premium decays by one coin every three seconds. */
export function premium(w:World,k:Good){
 const last=w.exchange?.rates[k]
 if(!last)return 0
 const remaining=Math.max(0,Math.abs(last.delta)-Math.floor((w.tick-last.tick)/(3*TICK)))
 return remaining?Math.sign(last.delta)*remaining:0
}
export function quote(w:World,k:Good,buy:boolean,lots=1){
 const base=basePrices[k][buy?0:1]
 let delta=premium(w,k)
 const first=base+delta
 let total=0
 for(let i=0;i<lots;i++){
  total+=base+delta
  delta=clamp(delta+(buy?4:-4),floor,ceiling)
 }
 return {total,first,delta,next:base+delta}
}
export function exchange(w:World,s:Side,k:Res,buy:boolean,lots=1,auto=false){
 if(!isGood(k)||!batch.includes(lots)||typeof buy!=='boolean'||!atMarket(w,s))return 0
 const price=quote(w,k,buy,lots)
 const stock=w.teams[s].stock
 if(buy?stock.gold<price.total:stock[k]<lots*lot)return 0
 const sign=buy?1:-1
 stock.gold-=sign*price.total
 stock[k]+=sign*lot*lots
 const store=open(w),d=store.desks[s]
 if(buy)d.spent+=price.total
 else d.received+=price.total
 d.journal.unshift({tick:w.tick,key:k,buy,lots,total:price.total,auto})
 if(d.journal.length>receipts)d.journal.length=receipts
 store.rates[k]={tick:w.tick,delta:price.delta}
 return price.total
}
export function setLimit(w:World,s:Side,k:Good,l:Limit|null){
 if(!isGood(k))return false
 if(l===null){
  const desk=w.exchange?.desks[s]
  if(!desk?.limits[k])return false
  delete desk.limits[k]
  return true
 }
 if(!validLimit(l)||!atMarket(w,s))return false
 open(w).desks[s].limits[k]={...l}
 return true
}
export function status(w:World,s:Side,k:Good,l:Limit){
 const stock=w.teams[s].stock
 const price=quote(w,k,l.buy).total
 if(!atMarket(w,s))return '等待市集'
 if(l.buy){
  if(stock[k]>=l.target)return '已达库存'
  if(price>l.price)return '等待降价'
  if(stock.gold<price+l.reserve)return '保留金铢'
 }else{
  if(stock[k]-lot<l.target)return '保留库存'
  if(price<l.price)return '等待涨价'
 }
 return ''
}
export function clearLimits(w:World){
 if(!w.exchange||w.tick%interval!==0)return
 // Alternate precedence when both sides are in the market on the same tick.
 for(const s of (w.tick/interval%2?[1,2]:[2,1]) as Side[])for(const k of goods){
  const l=w.exchange.desks[s].limits[k]
  if(l&&!status(w,s,k,l))exchange(w,s,k,l.buy,1,true)
 }
}
export function deal(w:World,s:Side,k:Res,buy:boolean,lots=1){
 if(!isGood(k)||!batch.includes(lots))return {n:0,notice:'无效的交易'}
 if(!atMarket(w,s))return {n:0,notice:'需要一处建成的市集'}
 const total=exchange(w,s,k,buy,lots),amount=lot*lots
 if(!total)return {n:0,notice:buy?'金铢不足，共需 '+quote(w,k,buy,lots).total:label[k]+'不足，共需 '+amount}
 return {n:lots,notice:(buy?'买入':'售出')+amount+' '+label[k]+'，'+(buy?'付出':'收入')+total+' 金铢'}
}
/** The computer may cover one bottleneck per clearing. It pays the public price,
 * follows its own available stock and never treats conversions as shipments. */
export function balance(w:World,s:Side){
 if(w.tick<90*TICK||w.tick%interval!==0||!atMarket(w,s))return
 const {stock,age}=w.teams[s]
 const protectedGoods=w.exchange?.desks[s].limits
 const available=goods.filter(k=>!protectedGoods?.[k])
 if(stock.gold<150){
  const k=available.sort((a,b)=>stock[b]-stock[a]).find(k=>stock[k]>(k==='stone'?650:820)&&quote(w,k,false).total>=45)
  if(k)exchange(w,s,k,false,1,true)
 }else if(stock.gold>=(age<2?560:700)){
  const k=available.sort((a,b)=>stock[a]-stock[b]).find(k=>stock[k]<(k==='stone'?65:150)&&quote(w,k,true).total<=basePrices[k][0]+25)
  if(k)exchange(w,s,k,true,1,true)
 }
}
