import {label} from '../game/catalog'
import {atMarket,basePrices,batch,goods,interval,isGood,lot,premium,quote,status,validLimit,type Good} from '../game/market'
import {pTime,TICK} from '../game/world'
import {art,icon} from './icons'
import type {Client} from './state'
const disabled=(u:Client)=>!!(u.film||u.game.result||u.workshop?.active)
const count=(x:number)=>Math.floor(x).toLocaleString('en-US')
const btn=(cmd:string,c:string,text:string,off=false)=>'<button class="'+c+'" data-cmd="desk:'+cmd+'"'+(off?' disabled':'')+'>'+text+'</button>'
const field=(id:string,title:string,n:number,price=false)=>'<label>'+title+'<input type="number" required min="'+(price?1:0)+'" max="'+(price?500:50000)+'" id="desk'+id+'" value="'+n+'" inputmode="numeric"></label>'
function ticket(u:Client,k:Good,off:boolean){
 const w=u.game,stock=u.player.stock,book=w.exchange?.desks[1]
 const order=book?.limits[k],change=premium(w,k)
 const heading='<div class="askHead">'+art(k)+'<div><strong>'+label[k]+'</strong><span>库存 '+count(stock[k])+'</span></div><em class="'+(change>0?'costUp':'costDown')+'">'+(change===0?'常价':change>0?'+'+change:change)+'</em></div>'
 const face=(buy:boolean)=>{
  const price=quote(w,k,buy,u.lots)
  const shortage=buy?price.total-Math.floor(stock.gold):lot*u.lots-Math.floor(stock[k])
  const unavailable=shortage>0
  const message=unavailable?'缺 '+count(shortage)+' '+(buy?'金铢':label[k]):'下批首价 '+ price.next
  return btn((buy?'buy-':'sell-')+k,'ask '+(buy?'acquire':'consign'),'<b>'+(buy?'买入':'卖出')+'</b><strong>'+count(price.total)+'</strong><span>首价 '+price.first+'</span><small>'+message+'</small>',off||unavailable)
 }
 const note=order?(order.buy?'买 · 补至 ':'卖 · 留足 ')+count(order.target)+' · '+(order.buy?'≤':'≥')+order.price+' 金铢':'设置委托'
 const state=order?'<small>'+icon('Repeat2',14)+(status(w,1,k,order)||'等待执行')+'</small>':''
 const info=order?'<div class="limitInfo">'+state+btn('cancel-'+k,'cancelOrder','撤销',disabled(u))+'</div>':''
 return '<section class="ticket">'+heading+'<div class="askPair">'+face(true)+face(false)+'</div>'+btn('edit-'+k,'openLimit'+(u.terms?.key===k?' chosen':''),icon('SlidersHorizontal',14)+note,off)+info+'</section>'
}
function editor(u:Client){
 if(!u.terms)return ''
 const {key:k,buy}=u.terms
 const saved=u.game.exchange?.desks[1].limits[k]
 const l=saved?.buy===buy?saved:undefined
 const help=buy?'不足时每次买入 100，买后至少保留指定金铢。':'每次卖出 100，卖后库存不得低于此数。'
 const select=[true,false].map(b=>btn('side-'+(b?'buy':'sell'),b===buy?'chosen':'',b?'补仓':'售余')).join('')
 const fields=field('Target',buy?'库存低于':'库存留足',l?.target??(buy?200:550))+field('Price',buy?'最高买价':'最低售价',l?.price??basePrices[k][buy?0:1],true)+(buy?field('Reserve','保留金铢',l?.reserve??150):'')
 return '<div class="deskOrder"><div class="deskTop"><strong>'+label[k]+'委托</strong><div class="deskChoices">'+select+'</div><small>'+help+'</small></div><div class="limitFields">'+fields+btn('submit','line bright',icon('Check',17)+'挂出委托')+btn('dismiss','line','取消')+'</div></div>'
}
export function market(u:Client){
 const w=u.game,f=u.player,d=w.exchange?.desks[1],active=atMarket(w,1),off=disabled(u)||!active
 const lots='<div class="deskChoices">'+batch.map(n=>btn('lots-'+n,n===u.lots?'chosen':'',count(n*lot))).join('')+'</div>'
 const statusLine=disabled(u)?'查看行情中':!active?'晋升郡城后，派百姓修建市集即可交易。':u.marketNote||'以金铢结算，按钮显示本次总价。'
 const intro='<div class="deskTop">'+art('gold')+'<strong>'+count(f.stock.gold)+' 金铢</strong><span>每次买卖</span>'+lots+'</div><div class="deskFeedback" role="status">'+statusLine+'</div>'
 const cards='<div class="deskCards">'+goods.map(k=>ticket(u,k,off)).join('')+'</div>'
 const timer=Math.ceil((interval-w.tick%interval)/TICK)
 const when='<p>双方共用行情。每买卖 100 份涨跌 4 金铢，每 3 秒向常价恢复 1。每 '+interval/TICK+' 秒核对一次委托，距下次 '+timer+' 秒。交易不计入商贸胜利。</p>'
 const head='<div class="deskTop"><strong>'+w.geo.HOME.name+' · 交易簿</strong><span>累计支出 '+count(d?.spent??0)+'　收入 '+count(d?.received??0)+'</span><button class="deskRoute" data-cmd="d:counties">'+icon('Route',16)+'商路'+icon('ChevronRight',14)+'</button></div>'
 const rows=d?.journal.length?d.journal.map(e=>'<div><time>'+pTime(e.tick/TICK)+'</time><span>'+(e.auto?'委托':'现货')+'</span><b>'+(e.buy?'买入':'卖出')+' '+label[e.key]+' '+count(e.lots*lot)+'</b><strong class="'+(e.buy?'costUp':'costDown')+'">'+(e.buy?'−':'+')+count(e.total)+' 金铢</strong></div>').join(''):'<p>尚无成交。建成的市集也能招募商队，沿商路赚取金铢。</p>'
 return '<div class="marketBoard">'+intro+cards+editor(u)+when+head+'<div class="deskJournal">'+rows+'</div></div>'
}
export function dealAction(u:Client,x:string,repaint:()=>void){
 const [mode,k]=x.split('-')
 const el=document.querySelector('.marketModal article')!
 const y=el.scrollTop
 const tradeAllowed=atMarket(u.game,1)&&!disabled(u)
 u.marketNote=''
 if(mode==='lots'&&batch.includes(+k))u.lots=+k
 else if(mode==='cancel'&&isGood(k)&&!disabled(u)){
  u.marketNote=u.dispatch({op:'limit',key:k,order:null}).notice??''
  u.terms=undefined
 }else if(!tradeAllowed)return
 else if(mode==='edit'&&isGood(k))u.terms={key:k,buy:u.game.exchange?.desks[1].limits[k]?.buy??true}
 else if(mode==='side'&&u.terms)u.terms.buy=k==='buy'
 else if(mode==='dismiss')u.terms=undefined
 else if(mode==='submit'&&u.terms){
  const {key,buy}=u.terms
  const val=(id:string)=>(document.getElementById('desk'+id) as HTMLInputElement).valueAsNumber
  const order={buy,target:val('Target'),price:val('Price'),reserve:buy?val('Reserve'):0}
  if(!validLimit(order)){
   for(const a of el.querySelectorAll('input'))if(!a.reportValidity())break
   return
  }
  u.marketNote=u.dispatch({op:'limit',key,order}).notice??''
  u.terms=undefined
 }else if((mode==='buy'||mode==='sell')&&isGood(k)){
  u.marketNote=u.dispatch({op:'market',key:k,lots:u.lots,buy:mode==='buy'}).notice??''
  u.terms=undefined
 }
 repaint()
 const next=document.querySelector('.marketModal article')!
 next.scrollTop=y
 if(mode==='edit'||mode==='side')next.querySelector('.deskOrder')?.scrollIntoView({block:'nearest'})
}
