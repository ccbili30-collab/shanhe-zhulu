import {readFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import type {Plugin} from 'vite'

/** Keep the source maps readable by Node and audit tools. Adjacent integer
 * relief samples are often only a few metres apart. Store signed differences
 * as zig-zag variable-length integers in the browser package. */
export function pack(samples:number[]){
 const bytes:number[]=[]
 let prev=0
 for(const height of samples){
  if(!Number.isInteger(height)||height< -32768||height>32767)throw Error('Height outside signed 16-bit range')
  const delta=height-prev
  let n=delta>=0?2*delta:-2*delta-1
  while(n>=128){bytes.push((n&127)|128);n>>>=7}
  bytes.push(n);prev=height
 }
 return Buffer.from(bytes).toString('base64')
}
export function unpack(base64:string){
 const bytes=atob(base64),out:number[]=[]
 let prev=0,delta=0,bits=0
 for(let i=0;i<bytes.length;i++){
  const n=bytes.charCodeAt(i)
  delta|=(n&127)<<bits
  if(n&128){bits+=7;continue}
  prev+=delta&1?-(1+(delta>>1)):delta>>1
  out.push(prev);delta=0;bits=0
 }
 return out
}

const prefix='\0relief/'
export const relief:Plugin={
 name:'local-relief',enforce:'pre',apply:'build',
 resolveId(id,parent){
  if(parent?.endsWith('/game/land.ts')||parent?.endsWith('/game/geography.ts')){
   if(id==='./atlas.json'||id==='./regions.json')return prefix+resolve(dirname(parent),id)+'.js'
  }
 },
 load(id){
  if(!id.startsWith(prefix))return
  const path=id.slice(prefix.length,-3)
  this.addWatchFile(path)
  const map=JSON.parse(readFileSync(path,'utf8'))
  const entries:{dem:number[]|string}[]=map.regions?Object.values(map.regions):[map]
  for(const entry of entries){
   if(!Array.isArray(entry.dem)||entry.dem.length!==map.size**2)throw Error('Invalid height grid')
   const raw=entry.dem,packed=pack(raw)
   const decoded=unpack(packed)
   if(decoded.length!==raw.length||decoded.some((n,i)=>n!==raw[i]))throw Error('Lossy relief encoding')
   entry.dem=packed
  }
  return 'const board='+JSON.stringify(map)+';const read='+unpack.toString()+
   ';for(const row of '+(map.regions?'Object.values(board.regions)':'[board]')+')row.dem=read(row.dem);export default board'
 }
}
