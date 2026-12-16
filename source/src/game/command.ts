import {validWrite} from './envoys'
import {isMandate} from './settlement'
import {type Command,actions as operations} from './dispatch'
import {validLimit,isGood,batch} from './market'
import {talents} from './service'
import {decrees} from './counties'
import {divisions,signals} from './ride'
import {buildings,columns,spec,resources,techs} from './catalog'
import {inside,type Point} from './land'
import {policies,maxFlocks} from './grazing'
function ok(v:unknown):asserts v{if(!v)throw new Error('不支持这条指令')}
function array(v:unknown,n:number):asserts v is any[]{ok(Array.isArray(v)&&v.length<=n)}
function finite(...v:number[]){ok(v.every(k=>Number.isFinite(k)&&Math.abs(k)<1e12))}
function point(p:Point){finite(p.x,p.z);ok(inside(p.x,p.z,-.51))}
function string(s:string){ok(typeof s==='string'&&s.length<240&&!/[<>"&]/.test(s))}
function integer(...v:number[]){ok(v.every(i=>Number.isSafeInteger(i)&&Math.abs(i)<1e9))}

/** Live games and imported replays share the same bounded command schema.
 * A seat and a team are assigned by the host, never read from the command. */
export function validateCommand(input:unknown,towns:number):asserts input is Command{
  const cmd=input as Command
  ok(cmd&&typeof cmd==='object'&&!Array.isArray(cmd))
  if(cmd.op==='treat'){ok(validWrite(cmd));return}
  if(cmd.op==='concede')return
  if(cmd.op==='pasture'){ok(typeof cmd.mode==='string'&&Object.hasOwn(policies,cmd.mode));return}
  if(cmd.op==='herd'){integer(cmd.leader);integer(cmd.i);ok(cmd.leader>0&&cmd.i>=0&&cmd.i<maxFlocks&&typeof cmd.append==='boolean');return}
  if(cmd.op==='regent'){ok(typeof cmd.pilot==='boolean');return}
  if(cmd.op==='mandate'){ok(cmd.plan==='manual'||isMandate(cmd.plan));return}
  if(cmd.op==='market'){ok(isGood(cmd.key)&&typeof cmd.buy==='boolean'&&batch.includes(cmd.lots));return}
  if(cmd.op==='limit'){ok(isGood(cmd.key)&&(cmd.order===null||validLimit(cmd.order)));return}
  if(cmd.op==='county'){integer(cmd.i);ok(cmd.i>=0&&cmd.i<towns&&decrees.includes(cmd.order));return}
  if(cmd.op==='manual'){integer(cmd.id);ok(cmd.id>=0);return}
  if(cmd.op==='appoint'){ok(columns.includes(cmd.hero)&&typeof cmd.talent==='string'&&Object.hasOwn(talents,cmd.talent));return}
  if(cmd.op==='maneuver'){ok(cmd.key==='guard'||cmd.key==='move');finite(cmd.yaw);ok(Math.abs(cmd.yaw)<=Math.PI+.00001);return}
  if(cmd.op==='mount')return
  if(cmd.op==='signal'){
   integer(cmd.group);finite(cmd.yaw);point(cmd.p)
   ok(cmd.group>=0&&cmd.group<divisions.length&&signals.includes(cmd.order))
   return
  }
  if(cmd.op==='drive'){
   if(cmd.lock!==undefined)integer(cmd.lock)
   if(cmd.sprint!==undefined)ok(typeof cmd.sprint==='boolean')
   finite(cmd.x,cmd.z,cmd.yaw)
   ok(typeof cmd.attack==='boolean'&&Math.hypot(cmd.x,cmd.z)<=1.00001)
   return
  }
  array(cmd.ids,30000);ok(cmd.ids.every(Number.isSafeInteger)&&new Set(cmd.ids).size===cmd.ids.length)
  if(cmd.op==='trade'){integer(cmd.i);ok(cmd.i>=0&&cmd.i<towns);return}
  if(cmd.op==='order'){
   point(cmd.p);integer(cmd.id)
   ok(['smart','walk','march','patrol','shelter','follow','convert','repair','unload','cross'].includes(cmd.intent))
   if(cmd.formation!==undefined)ok(['line','box','wedge','spread'].includes(cmd.formation))
   if(cmd.keepPace!==undefined)ok(typeof cmd.keepPace==='boolean')
   if(cmd.heading!==undefined)finite(cmd.heading)
   ok(cmd.append===undefined||typeof cmd.append==='boolean')
  }else if(cmd.op==='build'){
   array(cmd.plan,64);cmd.plan.forEach(point);integer(cmd.turn);ok(buildings.includes(cmd.kind)&&cmd.turn>=0&&cmd.turn<=3&&typeof cmd.append==='boolean')
  }else if(cmd.op==='action'){
   ok(operations.includes(cmd.name)&&(cmd.shift===undefined||typeof cmd.shift==='boolean'))
   const x=cmd.x??''
   string(x)
   if(cmd.name==='stance')ok(['free','guard','hold','peace'].includes(x))
   if(cmd.name==='queue'||cmd.name==='loop')ok(x==='advance'||Object.hasOwn(spec,x)||Object.hasOwn(techs,x))
   if(['gift','priority','cancel','out'].includes(cmd.name))integer(Number(x))
   if(['buy','sell','gather'].includes(cmd.name))ok(resources.some(k=>k===x))
  }else ok(false)
}
