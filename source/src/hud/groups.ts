import {isStructure,spec,type Kind} from '../game/catalog'
import type {Entity} from '../game/world'
import {keycap,tip,art} from './icons'
import type {Client} from './state'

const roster=(u:Client,i:number)=>u.groups[i].map(id=>u.game.all.get(id)).filter((e):e is Entity=>!!e&&e.side===1&&e.hp>0)
type Mode='replace'|'add'|'subtract'
export function regroup(u:Client,i:number,mode:Mode){
 const original=mode==='replace'?[]:roster(u,i).map(e=>e.id)
 const members=new Set(original)
 const selection=u.own
 if(!selection.length&&mode!=='replace')return u.toast('请先选择要调整的成员')
 for(const e of selection){
  if(mode==='subtract')members.delete(e.id)
  else members.add(e.id)
 }
 u.groups[i]=[...members]
 const n=members.size
 const text=mode==='replace'?'已编入':mode==='add'?'已增编':'已调整'
 u.toast(n?text+'第 '+i+' 队 · '+n+' 个单位':'已清空第 '+i+' 队')
}
export function recall(u:Client,i:number,add:boolean,focus:boolean){
 const team=roster(u,i)
 if(!team.length)return u.toast('第 '+i+' 队为空')
 const free=team.filter(e=>!e.host)
 if(!free.length){
  const hosts=[...new Set(team.map(e=>u.game.all.get(e.host)))].filter((e):e is Entity=>!!e&&e.side===1)
  if(hosts.length)u.select(hosts,false,true)
  return u.toast('第 '+i+' 队正在驻守，已选中所在驻地')
 }
 if(free.length!==team.length)u.toast((team.length-free.length)+' 名成员在驻地中')
 if(add){
  const combine=new Set(u.own)
  for(const e of free)combine.add(e)
  u.select([...combine],false,false)
  if(focus)u.lens.jump(free[0])
 }else u.select(free,false,focus)
 if(focus&&u.lens.goal>43)u.lens.goal=24
}
export function groupButtons(u:Client){
 let result=''
 for(let a=1;a<=10;a++){
  const i=a%10
  if(!u.groups[i].length)continue
  const team=roster(u,i)
  if(!team.length)continue
  let live=0,total=0,chosen=0,stationed=0
  const types=new Map<Kind,number>()
  for(const e of team){
   live+=e.hp;total+=u.game.max(1,e.kind)
   if(e.host)stationed++
   else if(u.selected.has(e.id))chosen++
   types.set(e.kind,(types.get(e.kind)??0)+1)
  }
  const selected=chosen?' squadActive':''
  const title='第 '+i+' 队 · '+team.length+(isStructure(team[0].kind)?' 座':' 人')
  const details=[...types].map(([k,n])=>spec[k].name+' '+n).join('　')+(stationed?'~含驻守 '+stationed+' 人':'')
   +'~双击定位，Shift 加选。Ctrl + Shift + 数字增编，Alt + 数字移出选中者。'
  const f=total?Math.min(100,100*live/total):0
  result+='<button class="groupCard'+selected+'" data-cmd="group:'+i+'" '+tip(title,details,String(i))+'>'+art(team[0].kind)+keycap(String(i))+'<span>'+team.length+'</span><em style="width:'+Math.ceil(f)+'%;background:'+(f<40?'#ee8963':'#71d6b3')+'"></em></button>'
 }
 return result
}
