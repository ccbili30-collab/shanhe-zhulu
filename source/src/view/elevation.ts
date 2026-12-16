import {cells,index,N} from '../game/land'
import type {Board} from '../game/geography'

type Elevation = (x:number,z:number)=>number
const tables=new WeakMap<Board,Elevation>()

/** Away from banks and bridge abutments the board elevation is exactly the
 * bilinear DEM. Reserve a conservative four-cell apron around the channels,
 * as well as a separate rectangle expanded around every bridge. This is a
 * rendering cache only. Never use a visual shortcut for pathfinding. */
export function modelElevation(board:Board){
 const cached=tables.get(board)
 if(cached)return cached
 const coast=new Uint8Array(cells)
 const {ground,height}=board
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){
  if(board.bank(x,z)<4)coast[z*N+x]=1
 }
 for(const b of board.bridges){
  const dx=b.alongZ?2.1:b.r+1,dz=b.alongZ?b.r+1:2.1
  for(let z=Math.max(0,Math.floor(b.z-dz));z<=Math.min(N-1,b.z+dz+1);z++)
   for(let x=Math.max(0,Math.floor(b.x-dx));x<=Math.min(N-1,b.x+dx+1);x++)coast[z*N+x]=1
 }
 const sample:Elevation=(x,z)=>coast[index(x,z)]===0?ground(x,z):height(x,z)
 tables.set(board,sample)
 return sample
}
