import {isBoat} from '../game/catalog'
import {banners,secureTime,riverHeld} from '../game/river'
import {heldFor} from '../game/match'
import {dist2} from '../game/land'
import type {Client} from './state'
import {icon,tip} from './icons'

export function waterBar(u:Client){
 const w=u.game
 if(!w.beacons)return ''
 const posts=w.beacons.map((p,i)=>{
  const shade=p.debated?'clash':p.control>0?'mine':p.control<0?'opponent':'free'
  const state=p.debated?'争夺中':p.side===1?'我方控制':p.side===2?'对方控制':p.control?'占领 '+Math.abs(p.control)+'%':'尚无归属'
  return '<button class="'+shade+'" data-cmd="water:'+i+'" '+tip(banners[i]+' · '+state,'点击查看渡口，右键派所选船只前往。选船后按住 Shift 点击也可前往。')+'><i style="width:'+Math.abs(p.control)+'%"></i>'+['壹','贰','叁'][i]+'</button>'
 }).join('')
 const score=(s:1|2)=>w.teams[s].since!==undefined?Math.ceil(secureTime-heldFor(w,s))+'秒':riverHeld(w,s)+'/2'
 return '<div class="riverBar"><div><button data-cmd="goal" '+tip('争渡','派船占渡，至少同时守住两处 100 秒。点击查看规则。')+'>'+
  icon('Flag',16)+'<strong>争渡</strong><b>'+score(1)+'</b><em>·</em><span>'+score(2)+'</span></button>'+
  (u.net.active?'<button data-cmd="hall" '+tip('演武房间','房号 '+u.net.lobby?.code,'F10')+'>'+icon('UsersRound',17)+'</button>':'')+'</div>'+
  '<section><button data-cmd="water:dock" '+tip('舟埠','定位己方舟埠。Shift 加反斜线键也可定位。')+'>'+icon('Landmark',16)+'</button>'+
  '<button data-cmd="water:boats" '+tip('选择船队','选择楼船和渡船。Shift 点击同时选中渔舟。','反斜线键')+'>'+icon('Ship',18)+'</button>'+posts+'</section></div>'
}
export function waterAction(u:Client,key:string,shift=false){
 const w=u.game
 u.viewLead=0;u.wagon=undefined
 if(u.session)u.session.tracking=false
 if(key==='dock'){
  const a=w.structures.filter(e=>e.kind==='dock'&&e.side===1)
  if(!a.length){u.toast('百姓可以在紧靠水岸处建造舟埠');return}
  const h=a[(a.findIndex(e=>u.selected.has(e.id))+1)%a.length]
  u.select([h]);u.lens.jump({x:h.x+[0,1,0,-1][h.turn]*2.6,z:h.z+[1,0,-1,0][h.turn]*2.6})
  u.lens.goal=16
  return
 }
 if(key==='boats'){
  const available=w.units.filter(e=>e.side===1&&e.hp>0&&!e.host&&isBoat(e.kind))
  const group=available.filter(e=>shift||e.kind!=='fisher')
  if(!available.length){u.toast('暂无船只，可在舟埠招募');return}
  u.select(group.length?group:available,false,true)
  u.lens.goal=21
  return
 }
 const p=w.beacons?.[+key]
 if(!p)return
 if(shift){
  const ships=u.own.filter(e=>isBoat(e.kind))
  if(!ships.length){u.toast('先选择渔舟、渡船或楼船');return}
  const {n}=u.dispatch({op:'order',p:{x:p.x,z:p.z},intent:'walk',id:0,formation:'box',ids:ships.map(e=>e.id)})
  if(n){u.start();u.mark(p);u.toast('船队正驶向'+banners[+key])}
 }
 if(dist2(u.lens,p)>16||u.lens.goal>65)u.lens.jump(p)
 u.lens.goal=23
}
