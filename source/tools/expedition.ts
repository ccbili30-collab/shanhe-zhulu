import {pathToFileURL} from 'node:url'
import {setup} from '../src/game/campaign'
// A reproducible player script. Starting troops, the visible map, public abilities
// and the regular city governor only. No stock, health or vision changes.
import {Game} from '../src/game/game'
import {Chronicle,Replay} from '../src/game/chronicle'
import {pos,type Point} from '../src/game/land'
import {writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import type {Region} from '../src/game/geography'
import {dist} from '../src/game/land'
import {soldier,idle,type Options,type Entity} from '../src/game/world'

import {spec,type Unit} from '../src/game/catalog'
export function expedition(difficulty:Options['difficulty']='normal',seed=214,detail=false,chapterPath?:0|1,region?:Region){
 const w=new Game(chapterPath===undefined?{difficulty,seed,region}:setup(3,chapterPath))
 return playGame(w,detail,!region&&difficulty==='normal'&&process.argv.includes('record'))
}
export function playGame(w:Game,detail=false,record=false,advisor?:(j:Chronicle)=>void,finish?:(j:Chronicle)=>void){
 const {HOME,RIVAL}=w.geo
 const t=w.teams[1]
 const journal=new Chronicle(w)
 const ability=(_:Game,e:Entity)=>journal.apply({op:'action',ids:[e.id],x:String(e.id),name:'gift'})
 const hall=w.structures.find(e=>e.kind==='hall'&&e.side===1)!
 journal.apply({op:'action',ids:[hall.id],name:'auto'})
 const queue=(_:Game,e:Entity,x:Unit)=>journal.apply({op:'action',name:'queue',ids:[e.id],x})
 const issue=(_:Game,list:Entity[],p:Point,target:Entity|undefined,intent:'smart'|'march',append=false)=>journal.apply({op:'order',ids:list.map(e=>e.id),p:pos(p),id:target?.id??0,intent,append,formation:'box'})
 const troops=()=>w.units.filter(e=>e.side===1&&soldier(e)&&!e.host)
 const vanguard=troops().filter(e=>e.kind==='guard')
 w.towns.forEach((town,i)=>issue(w,[vanguard[i]],town,undefined,'march'))
 let waves=0,launch=0
 const report=()=>[w.tick/10,'A'+(t.age+1),w.counts[1],troops().length,w.towns.filter(t=>t.side===1).length,Object.values(t.stock).map(Math.floor).join(','),w.teams[1].stats.kills]
 for(let i=0;i<=1500&&!w.result;i+=2){
  if(advisor)advisor(journal)
  const group=troops()
  if(detail&&i%60===0)console.log(...report())
  const n=(k:Unit)=>group.filter(e=>e.kind===k).length
  for(const e of group){
   if(e.kind==='liang'&&w.tick>50)ability(w,e)
   if(e.kind==='liubei'&&group.some(b=>b.hp<.7*w.max(1,b.kind)&&dist(b,e)<8))ability(w,e)
   if(e.kind==='zhang')ability(w,e)
  }
  if(advisor&&w.geo.id==='wei'&&!w.structures.some(e=>e.kind==='wonder'&&e.side===1)&&i>120){
   for(let f=0;f<20&&!w.result;f++)journal.step()
   continue
  }
  const bank=(t.age===1&&i>145&&i<380)
  for(const b of w.structures)if(b.side===1&&b.build===1&&!b.queue.length){
   if(b.kind==='camp'&&t.stock.food>(bank?800:185))queue(w,b,n('pike')<4?'pike':'guard')
   if(b.kind==='range'&&t.stock.wood>95&&t.stock.gold>(bank?315:50))queue(w,b,'archer')
   if(b.kind==='school'&&n('healer')<4&&t.stock.gold>(bank?395:130))queue(w,b,'healer')
   if(b.kind==='stable'&&t.stock.food>620&&!bank&&t.stock.gold>185)queue(w,b,'rider')
   if(b.kind==='smith'&&t.age>=2&&n('engine')<6)queue(w,b,'engine')
  }
  const home=group.filter(e=>dist(HOME,e)<29&&idle(e))
  const visible=w.people.filter(e=>e.side===2&&!e.host&&w.visible(e))
  const danger=visible.filter(e=>dist(e,HOME)<18)
  if(danger.length&&home.length)issue(w,home,danger[0],undefined,'march')
  else if((!advisor||w.geo.id!=='wei')&&i>=launch&&home.length>=(waves?16:27)&&(n('engine')>1||home.length>=35)){
   waves++;launch=i+78
   const zhao=group.find(e=>e.kind==='zhao')
   if(zhao)ability(w,zhao)
   const all=group.filter(e=>idle(e))
   issue(w,all,RIVAL,undefined,'march')
   if(detail)console.log('advance',waves,i,all.length)
  }
  const goal=visible.find(e=>e.kind==='hall')
  if(goal){
   const available=group.filter(e=>spec[e.kind].power>0&&dist(e,goal)<16&&e.orders[0]?.target!==goal.id)
   if(available.length)issue(w,available,goal,goal,'smart')
  }
  for(let f=0;f<20&&!w.result;f++)journal.step()
 }
 finish?.(journal)
 if(record){
  const film=journal.seal('成都出师 · 争县之战')
  const content=JSON.stringify(film)
  const movie=new Replay(JSON.parse(content))
  movie.to(film.end)
  console.log('record',film.entries.length,'commands,',content.length,'bytes, end',movie.world.result,'verified',movie.verified)
  assert(movie.verified)
  assert(w.result?.side===1)
  movie.to(1394);movie.to(film.end)
  console.log('after seek',movie.verified)
  assert(movie.verified)
  writeFileSync('public/replays/chengdu.json',content)
 }
 return {result:w.result,waves,age:t.age,techs:t.tech.length,kills:t.stats.kills,trained:t.stats.born,earned:t.stats.earned}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)for(const difficulty of ['normal','bold','calm'] as const){
 const stats=expedition(difficulty,214,process.argv[2]==='detail')
 console.log(difficulty,JSON.stringify(stats))
}
