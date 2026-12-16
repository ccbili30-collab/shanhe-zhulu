import {label} from '../game/catalog'
import {aidPrice,countyWork,freightAmount,freightInterval,investPrice,level,policies,rent,specialties,type Decree,type Policy} from '../game/counties'
import {priceText} from '../game/orders'
import type {Client} from './state'
import {art,icon,tip,type Icon} from './icons'
const styles=['neutral','jade','vermilion']
const policyInfo:Record<Policy,string>={
 fair:'每秒 2 粮、1 金，民户自然增长。',
 settle:'每秒 1 粮，民户快速增长。货量较少。',
 tribute:'每秒 3 粮、1.5 金，货量更大。民户流失到 10 户会恢复自治。'
}
const option=(action:string,ic:Icon,text:string,desc:string,active=false,disabled=false)=>
 '<button data-cmd="county:'+action+'" class="line '+(active?'bright':'')+'" '+tip(text,desc)+(disabled?' disabled':'')+'>'+icon(ic,16)+text+'</button>'
export function council(u:Client){
 const g=u.game,idx=u.county,t=g.towns[idx],c=t.civic,s=t.side,own=s===1
 const allegiance=['自治',g.geo.HOME.name,g.geo.RIVAL.name]
 const stage=level(t),kind=specialties[idx],income=rent(t)
 const neutral=s===0
 const relief=g.traffic.find(a=>a.side===1&&a.kind==='envoy'&&a.town===idx)
 const road=g.traffic.find(a=>a.side===1&&a.kind==='freight'&&a.town===idx)
 const tabs=g.towns.map((b,i)=>'<button data-cmd="county:tab-'+i+'" class="districtTab '+styles[b.side]+(idx===i?' chosen':'')+'">'+art(specialties[i])+'<span>'+b.name+'<small>'+allegiance[b.side]+'</small></span></button>').join('')
 const cooldown=Math.max(0,Math.ceil((c.diplomatic[1]-g.tick)/10))
 const readonly=!!u.film||!!u.workshop?.active||!!g.result
 const entry=relief??road
 const find=option('pan','MapPin','定位县邑','移动视角至县城。')
 const more=g.renewal?'<button class="line" data-cmd="d:annals">'+icon('BookOpen',16)+'乡里志</button>':''
 const watch=entry?option('track','Route',entry.delay?'查看受阻':'跟随车队','镜头跟随当前乡使或货车。移动镜头解除。'):''
 const commerce=road?(road.delay?'货车受阻':'运往'+allegiance[1]+' · '+road.quantity+' '+label[road.resource]):Math.ceil(Math.max(0,c.next-g.tick)/10)+' 秒后发车'
 const tab='<div class="districtTabs">'+tabs+'</div>'
 const control='<div class="allegiance"><span>'+allegiance[2]+'</span><div><i style="left:'+((t.control+12)*100/24)+'%"></i></div><span>'+allegiance[1]+'</span></div>'
 const top='<div class="countyHead"><div><h3>'+t.name+' · '+countyWork[idx]+'</h3><small class="'+styles[s]+'">'+(c.debated?'县邑争夺中':neutral?'乡里自治':'归附'+allegiance[s])+'　'+['村落','街市','繁邑'][stage]+'　'+Math.floor(c.households)+' 户</small></div>'+find+watch+more+'</div>'
 const info='<ul><li><b>来往</b><span>'+(own?commerce+'，累计送达 '+c.delivered+' '+label[kind]:'驻军或派乡使赈济，取得支持后周期性运来'+label[kind]+'。')+'</span></li>'+
  (own?'<li><b>赋纳</b><span>'+ (c.debated?'两军对峙，暂缓赋纳和发车。':'每秒 '+income.food+' 粮、'+income.gold+' 金　·　每 '+freightInterval(t)/10+' 秒发 '+freightAmount(t)+' '+label[kind])+'</span></li>':'')+
  '<li><b>赈济</b><span>'+(relief?(relief.delay?'乡使受阻，请派人接应。':'乡使已出发。'):'消耗 '+priceText(aidPrice)+'，到达后增加 5 户，支持度向我方移动 12。')+'</span></li>'+
  (own?'<li><b>营建</b><span>'+c.improvements+' / 2　'+(c.improvements<2?priceText(investPrice(t))+'，增 9 户，缩短发车间隔。':'两次扩建已完成。')+'</span></li>':'')+'</ul>'
 const traders=u.own.filter(e=>e.kind==='trader').length
 const trade=!traders||s===2&&!g.armistice?'':option('trade','HandCoins',(s===2?'互市':'通商')+' × '+traders,s===2?'停战期间交货收入提高四分之一，对方另收关税。':'令选中的商队往返此地与市集。每趟提高 2 点支持度，获得金铢。',false,readonly)
 const works='<nav>'+trade+option('envoy','HeartHandshake',cooldown?'再等 '+cooldown+' 秒':'遣使赈济','沿陆路前往。路遇敌军会停下，连续受阻 22 秒则折返。',false,readonly||!!cooldown||!!relief||g.armistice&&s===2)+(own?option('improve','House','扩建街市','缩短发车间隔，增加民户及货量。',false,readonly||c.improvements>=2):'')+'</nav>'
 const policy=own?'<h3>本县赋制</h3><div class="policies">'+(Object.keys(policies) as Policy[]).map(k=>option(k,k==='fair'?'Landmark':k==='settle'?'UsersRound':'Coins',policies[k],policyInfo[k],k===c.policy,readonly)).join('')+'</div><p>'+policyInfo[c.policy]+'</p>':''
 return '<section class="county">'+tab+top+control+info+works+policy+'<p id="civicStatus" role="status"></p><small>'+(g.armistice?'停战中，驻军无法改变县邑归属。':'在县旗 5 格内保持人数优势即可改变归属。')+'区位、物产、民户和赋制均为游戏设定。</small></section>'
}
export function councilAction(u:Client,x:string,paint:()=>void){
 const t=u.game.towns[u.county]
 if(x==='pan'||x==='track'){
  u.wagon=x==='track'?u.game.traffic.find(a=>a.side===1&&a.town===u.county&&a.kind==='envoy')??u.game.traffic.find(a=>a.side===1&&a.town===u.county):undefined
  if(u.session)u.session.tracking=false
  u.lens.jump(u.wagon??t);u.lens.goal=18;u.open('none')
  return
 }
 if(x.startsWith('tab-')){u.county=+x.slice(4);paint();return}
 const r=x==='trade'?u.dispatch({op:'trade',i:u.county,ids:[...u.selected]}):u.dispatch({op:'county',i:u.county,order:x as Decree})
 if(r.n){u.start();paint()}
 const el=document.getElementById('civicStatus')
 if(el)el.textContent=r.notice||(x==='envoy'?'已遣乡使 · 关闭面板后继续行进':x==='improve'?'街市扩建完成':'已改为'+policies[x as Policy])
}
