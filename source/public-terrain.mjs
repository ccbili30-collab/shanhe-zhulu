import {writeFileSync, readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const settings={
 chengdu:[498,204,'成都 郫县 江原县 新都县 雒县 繁县',[[58,109],[21,68],[59,140],[104,94],[125,65],[91,19]]],
 fu:[475,548,'绵竹县 什邡县 雒县 涪县 梓潼县 郪县',[[33,117],[27,73],[72,139],[95,42],[130,34],[136,117]]],
 jian:[560,909,'涪县 绵竹县 江油戍 梓潼县 剑阁 阆中县',[[30,112],[58,139],[35,44],[72,48],[126,31],[131,110]]],
 han:[580,1340,'南郑 沔阳县 沮县 褒中 阳平关 留坝',[[126,119],[93,134],[26,120],[103,56],[32,52],[130,28]]],
 wei:[453,949,'武功 周至 槐里县 池阳 长安 云阳县',[[29,110],[44,144],[72,119],[65,30],[128,104],[137,24]]],
 xia:[180,1650,'朐忍县 羊渠县 汉丰县 北井县 鱼复县 巫县',[[31,96],[26,134],[42,24],[130,48],[121,134],[146,119]]]
}
const marks={'chengdu0':[146,544],fu3:[274,454],jian4:[338,335],han0:[464,232],wei4:[630,107],jian5:[543,399],han5:[377,117],han4:[287,225]}
const revision='public-layout-1',size=160,regions={}
const write=(path,v)=>writeFileSync(path,JSON.stringify(v))
for(const [key,[datum,peak,labels,coords]] of Object.entries(settings)){
 const sites=labels.split(' ').map((name,i)=>{
  const [x,z]=coords[i],[u,v]=marks[key+i]||[x*4+80,z*3+80]
  return {id:'game-'+key+'-'+i,name,ref:0,x,z,lon:u,lat:664-v}
 })
 regions[key]={sites,dem:Array(size*size).fill(datum+26),tiles:{}}
}
function save(){
 const {chengdu,...others}=regions
 write('src/game/atlas.json',{revision,size,...chengdu})
 write('src/game/regions.json',{revision,size,regions:others})
}
save()
const {boardFor}=await import('./src/game/geography.ts')
const {noise}=await import('./src/game/land.ts')
const {sqrt,cos,sin,abs,hypot,max,min,round,exp}=Math
const ease=a=>a<=0?0:a>=1?1:a*a*(3-2*a)
let n=0
for(const [key,[datum,peak]] of Object.entries(settings)){
 const b=boardFor(key),{sites,dem}=regions[key]
 ++n
 for(const [j,s] of sites.entries()){
   const gap=j===0||j===4?18:6
   if(b.bank(s.x,s.z)<gap)throw Error(key+' '+s.name+' too close to water '+b.bank(s.x,s.z))
 }
 for(let i=0;i<dem.length;i++){
  const x=i%size,z=Math.floor(i/size),u=x+n*219,v=z+75*n
  const edge=ease((max(abs(x-80),abs(z-80))-48)/36)
  const fold=abs(sin(.041*u+.057*v+2*noise(u*.03,v*.03)))
  const wall=(.7+.48*noise(u*.08,v*.06))*(.48+.61*fold)
  const ridge=key==='chengdu'?0:key==='wei'?.35*ease((abs(z-80)-34)/36):key==='han'?ease((abs(z-88)-16)/51):key==='fu'?.59*ease((145-x-z)/81):.89*ease((fold-.38)/.67)*(.39+.86*noise(u*.021,v*.024))
  const plateau=min(...sites.map((p,j)=>ease((hypot(x-p.x,z-p.z)-(j===0||j===4?15:6))/13)))
  const bank=ease((b.bank(x,z)-1)/10)
  const hills=10*(noise(u*.062,v*.054)-.5)+7*sin(x*.13)*cos(z*.117)+peak*wall*max(edge,ridge)
  dem[i]=round(datum+26+bank*plateau*hills)
 }
 console.log(key,sites.map(p=>round(b.bank(p.x,p.z))).join(' '),min(...dem),max(...dem))
}
save()
const width=800,height=664,relief=Buffer.alloc(width*height*2)
for(let z=0;z<height;z++)for(let x=0;x<width;x++){
 const u=x+56*noise(x/133,z/122),v=z+67*noise(x/103,z/118)
 let f=0
 for(let s=154,a=.54;s>2;s*=.5,a*=.56)f+=a*(1-abs(2*noise(u/s,v/s)-1))
 const belt=.74+.28*cos(u*.009+v*.019)
 const valley=min(...Object.values(marks).map(([a,b])=>.29+.71*ease(hypot((x-a)*.8,z-b)/95)))
 const h=235+3400*valley*belt*max(0,f-.19)**1.3
 relief.writeInt16LE(round(h),2*(x+width*z))
}
const file='atlas/campaign.bin'
writeFileSync('public/'+file,relief)
write('src/hud/mapSource.json',{width,height,center:[400,332],sx:1,sy:1,revision,file,sha256:createHash('sha256').update(relief).digest('hex')})
