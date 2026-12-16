import type {Embassy} from '../game/envoys'
import type {CrossingFlag} from '../game/river'
import {isRegion,type Region} from '../game/geography'
import {times} from '../game/match'
import type {Entity,Fx,Notice,Options,Result,Faction,Side,Sighting,Site,Town} from '../game/world'
import type {Manual} from '../game/ride'
import type {Exchange} from '../game/market'
import type {Caravan} from '../game/counties'
import type {Command} from '../game/dispatch'
import type {Tape} from '../game/chronicle'
import type {Point} from '../game/land'

export const protocol='zhu-network-5'
export const port=8943
export const path='/hall'
export const tables={duel:'双人对战',coop:'双人协作'} as const
export type Table=keyof typeof tables
export const games={rule:'逐鹿',lands:'安邦',wealth:'商都',seals:'承统',race:'争城',river:'争渡'} as const
export type Setting={
 swapStarts?:boolean,retinue?:Region,rivalBand?:Region,region:Region,mode:keyof typeof games,table:Table,age:number,minutes:number,
 difficulty:'calm'|'normal'|'bold',seed:number,observe:boolean,cap:number
}
export const standard:Setting={region:'chengdu',mode:'rule',table:'duel',age:0,minutes:20,difficulty:'normal',seed:214,observe:false,cap:240}
export function settings(v:unknown):Setting|undefined{
 if(!v||typeof v!=='object')return
 const {region,mode,table,age,minutes,difficulty,seed,observe,cap,retinue,rivalBand,swapStarts}=v as Setting
 if(swapStarts!==undefined&&typeof swapStarts!=='boolean')return
 for(const r of [retinue,rivalBand])if(r!==undefined&&!isRegion(r))return
 if(!isRegion(region)||typeof mode!=='string'||!Object.hasOwn(games,mode)||typeof table!=='string'||!Object.hasOwn(tables,table))return
 if(![0,1,2,3].includes(age)||!times.includes(minutes)||!['calm','normal','bold'].includes(difficulty)||![100,240,500].includes(cap))return
 if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff||typeof observe!=='boolean')return
 return {region,mode,table,age,minutes,difficulty,seed,observe,cap,...(swapStarts?{swapStarts}:{}),...(retinue?{retinue}:{}),...(rivalBand?{rivalBand}:{})}
}
export function opening(s:Setting):Options{
 return {...(s.swapStarts?{swapStarts:true}:{}),...(s.retinue?{retinue:s.retinue}:{}),...(s.rivalBand?{rivalBand:s.rivalBand}:{}),region:s.region,seed:s.seed,difficulty:s.table==='duel'?'learn':s.difficulty,table:s.table,cap:s.cap,mode:s.mode,minutes:s.minutes,opening:s.age,climate:'cycle',first:'summer',reveal:false}
}
export const nickname=(name:unknown)=>{
 const text=typeof name==='string'?name.trim():''
 return /^[\p{L}\p{N} _.·-]{1,12}$/u.test(text)?text:''
}
export const codePattern=/^[A-HJ-NP-Z2-9]{6}$/
export type Seat=Side|0
export type Member={seat:Seat,name:string,ready:boolean,connected:boolean}
export type Lobby={
 code:string,setting:Setting,revision:number,phase:'ready'|'playing'|'finished',paused:boolean,rate:number,
 members:Member[],interrupted:boolean
}
export type Field={
 tick:number,beacons?:CrossingFlag[],population?:[number,number],fresh?:boolean,sight?:number[],seen?:number[],gone:number[],add:Entity[],
 change:[number,Record<string,unknown>][],sites:Site[],depleted:number[],memory?:Sighting[],
 staff?:[Faction,Faction],towns?:Town[],traffic:Caravan[],embassy?:Embassy,exchange?:Exchange|null,
 notes?:Notice[],effects:Fx[],history?:number[][],resetHistory?:boolean,controller?:Manual,other?:number,result?:Result
}
export type Request=
 |{type:'host',name:string,setting:Setting}
 |{type:'join',name:string,code:string,observer:boolean}
 |{type:'resume',code:string,token:string}
 |{type:'ready',value:boolean,revision:number}
 |{type:'company',band:Region|null,revision:number}
 |{type:'settings',setting:Setting,revision:number}
 |{type:'start',revision:number}
 |{type:'leave'|'pause'|'rematch'|'reverse'|'download'|'refresh'}
 |{type:'rate',value:number}
 |{type:'command',cmd:Command,serial:number}
 |{type:'beacon',p:Point}
 |{type:'ping',clock:number}
export type Message=
 |{type:'welcome',protocol:string}
 |{type:'enter',seat:Seat,token:string,lobby:Lobby}
 |{type:'lobby',lobby:Lobby}
 |{type:'field',frame:Field}
 |{type:'answer',serial:number,n:number,notice?:string}
 |{type:'error',reason:string,expired?:boolean}
 |{type:'closed',reason:string}
 |{type:'pong',clock:number}
 |{type:'beacon',p:Point,from:string}
 |{type:'film',tape:Tape}
