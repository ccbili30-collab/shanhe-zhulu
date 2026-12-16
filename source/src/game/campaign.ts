import {spec,type Building,type Unit} from './catalog'
import {HOME,RIVAL,align,cell,dist2,pos,spiral,type Point} from './land'
import type {World,Options} from './world'

/** After the 214 CE opening the entire narrative is intentionally fictional. */
export const chapters=[
 {
  title:'开府成都',theme:'建设',number:'壹',seed:214,difficulty:'learn',limit:0,par:300,
  text:'成都新定，仓里有谷，市上却少有行人。城南百姓带来稻种，愿与新来的主公一道，重开一座能让商旅停脚的城。',
  mission:'在成都增户、收粮，晋升郡城并建成市集。赤旗军留守雒县。',
  bonus:'掌握精耕与木作',ending:'第一次开市，竹筐里的新米换回了盐和布。郫县送来的信中，还夹着一张河桥通行的木券。',
  path:['以民为本','整顿军营']
 },
 {
  title:'驿路通川',theme:'行商',number:'贰',seed:765,difficulty:'calm',limit:720,par:275,
  text:'桥上只剩南来的车辙。四县担心商路中断，迟迟不肯奉上货物。刘备决定亲走一程，先让乡使把粮食送出去。',
  mission:'十二分钟内收到三个不同县邑的货车，扩建一处街市，并让刘备亲访一座归附的县邑。',
  bonus:'同时获得四县支持',ending:'城门外响起车铃，头一批货物顺利入库。商人交来一个包裹，所附书简称，四枚汉印流落乡间。',
  path:['赈济沿途','结队护送']
 },
 {
  title:'汉印归藏',theme:'寻印',number:'叁',seed:1214,difficulty:'normal',limit:900,par:390,
  text:'学宫的灯彻夜未熄。诸葛亮说，印信还在，散落的文册便有了归处。赤旗军也已得讯，正从北面渡河。',
  mission:'十五分钟内，将至少两枚汉印送到学宫，连续守护两分钟。诸葛亮与方士都可以携印。',
  bonus:'归藏至少三枚汉印',ending:'残简与旧印终于相合。夜里传来急报，赤旗军在雒县重新集结。益州将往何处去，须由你定夺。',
  path:['延请方士','固守学宫']
 },
 {
  title:'北望雒县',theme:'决战',number:'肆',seed:214,difficulty:'normal',limit:0,par:660,
  text:'北风卷起军旗，雒县城门依旧紧闭。诸将待命于府前。你可以亲率大军北上，也可以以成都为都城，广集民心，另开一条前路。',
  mission:'摧毁赤旗军所有府衙，或建成九重台并守护五分钟。失去全部府衙或敌方率先守成即落败。',
  bonus:'四位人物全部在场或驻守',ending:'蜀地诸县连成一片，春耕再也不用等候战报。你走过的这条路，已经成了另一段益州往事。',
  path:['广积粮草','轻骑先行']
 }
] as const
export type Chapter=0|1|2|3
export type Story={chapter:Chapter,path:0|1,visit?:number,last:number,received?:number[],improved?:boolean,sealFrom?:number}
export const setup=(chapter:Chapter,path:0|1):Partial<Options>=>({chapter,path,seed:chapters[chapter].seed,difficulty:chapters[chapter].difficulty,mode:'rule',cap:240,reveal:false})
function building(w:World,k:Building){
 const size=spec[k].size
 const a=spiral(HOME,18,j=>{
  const p=align(cell(j),size)
  return !w.canPlace(k,p,1,false)&&w.units.every(u=>Math.max(Math.abs(u.x-p.x),Math.abs(u.z-p.z))>size*.5+.15)
 })
 if(a<0)throw Error('没有可用的战役起点')
 return w.spawn(1,k,cell(a))
}
export function startStory(w:World){
 const id=w.options.chapter
 if(id===undefined)return
 const path=w.options.path??0
 w.story={chapter:id,path,last:0}
 const faction=w.teams[1],stock=faction.stock
 const add=(kind:Unit,n:number,center:Point={x:HOME.x-3,z:HOME.z+5})=>{
  for(let i=0;i<n;i++){
   const k=spiral(center,10,j=>w.nav.pass(j,1)&&!w.nav.occupied[j]&&w.units.every(e=>dist2(e,cell(j))>.52))
   if(k>=0)w.spawn(1,kind,cell(k))
  }
 }
 switch(id){
  case 0:
   if(path===0){add('worker',2);stock.wood+=100}
   else{add('guard',3);stock.food+=160}
   break
  case 1:
   w.story.received=[];w.story.improved=false
   faction.age=1
   building(w,'market')
   if(path===0){add('trader',2);stock.food+=200}
   else {add('rider',4);stock.wood+=125}
   break
  case 2:{
   faction.age=1
   const school=building(w,'school')
   add('healer',path===0?3:1,school)
   if(path===0){stock.gold+=165}
   else {add('archer',5);stock.stone+=140}
   w.teams[2].nextWave=1900
   break
  }
  case 3:
   if(path===0){faction.tech.push('till');stock.food+=220;add('worker',2)}
   else{add('rider',3);add('scout',1);stock.gold+=100}
 }
 w.reindex();w.recount();w.reveal()
}
export const pathBenefits=[
 ['百姓 +2　木材 +100','步卒 +3　粮食 +160'],
 ['商队 +2　粮食 +200','骑军 +4　木材 +125'],
 ['方士共 3 名　金铢 +165','方士共 1 名　弓手 +5　石料 +140'],
 ['精耕　百姓 +2　粮食 +220','骑军 +3　斥候 +1　金铢 +100']
]
export type Objective={title:string,value:string,detail:string,done:boolean,at:Point}
function task(title:string,n:number,goal:number,detail:string,at:Point=HOME):Objective{
 return {title,value:Math.min(goal,Math.floor(n))+' / '+goal,detail,done:n>=goal,at:pos(at)}
}
export function goals(w:World):Objective[]{
 const s=w.story
 if(!s)return []
 const f=w.teams[1]
 const buildings=(k:Building)=>w.structures.filter(e=>e.side===1&&e.kind===k&&e.build>=1)
 switch(s.chapter){
  case 0:return [
   task('招募百姓',w.units.filter(e=>e.side===1&&e.kind==='worker').length,13,'按 H 选府衙，点百姓。右键图标可连续招募。'),
   task('增建民舍',buildings('house').length,4,'选百姓，按 B 后选民舍。开局已有三座。'),
   task('累计收粮',f.stats.earned.food,480,'选百姓右键稻田或野果，送回仓廪后计入。使用粮食不影响累计数。'),
   task('晋升郡城',f.age,1,'按 H 选府衙，备好 420 粮和 150 木，选择晋升。'),
   task('建成市集',buildings('market').length,1,'郡城阶段，选百姓按 B，建造市集。')
  ]
  case 1:{
   const town=w.towns.find(t=>t.side===1)??w.towns[0]
   return [
    task('三县来货',s.received?.length??0,3,'按 F6 派乡使或在县旗附近驻军。来自三个不同县邑的货车须抵达市集或府衙。',w.towns.find((_,i)=>!s.received?.includes(i))??town),
    task('扩建街市',Number(!!s.improved),1,'按 F6 选择归附的县邑，扩建街市。',town),
    task('刘备亲访',s.visit===undefined?0:1,1,'亲临行进或指挥刘备进入一座归附的县邑，靠近县旗 5 格。到访前须保全刘备。',town)
   ]
  }
  case 2:{
   const n=[...w.nodes.values()].find(n=>n.kind==='relic')
   const school=buildings('school')[0]
   return [
    task('汉印入藏',f.relics,2,'每座县邑的东南角都有一枚汉印。派诸葛亮或方士探明，右键汉印运回学宫。',n??school??HOME),
    task('守护汉印',s.sealFrom===undefined?0:(w.tick-s.sealFrom)/10,120,'至少两枚汉印同时入藏，守护 120 秒。若失印，重新入藏后再计时。',school??HOME)
   ]
  }
  case 3:{
   const tower=buildings('wonder').find(e=>e.until>0)
   return [
    task('夺取雒县',+!w.structures.some(b=>b.side===2&&b.kind==='hall'),1,'摧毁所有敌方府衙。也可以改走下方的守成路线。',RIVAL),
    task('或守成九重台',tower?300-(tower.until-w.tick)/10:0,300,'晋升王都，修筑九重台并守成五分钟。',tower??HOME)
   ]
  }
 }
}
export function merits(w:World){
 const s=w.story
 if(!s)return {stars:0,bonus:false,quick:false}
 const bonus=[
  w.tech(1,'saw')&&w.tech(1,'till'),
  w.towns.every(t=>t.side===1),
  w.teams[1].relics>=3,
  ['liubei','liang','zhao','zhang'].every(k=>w.units.some(e=>e.kind===k&&e.side===1))
 ][s.chapter]
 const quick=w.tick<=chapters[s.chapter].par*10
 return {stars:w.result?.side===1?1+Number(quick)+Number(bonus):0,bonus,quick}
}
export const span=(w:World)=>w.story?Math.max(0,chapters[w.story.chapter].limit*10-w.tick):0
export function progressStory(w:World){
 const s=w.story
 if(!s||w.result||s.chapter===3)return
 if(s.chapter===1&&s.visit===undefined){
  const hero=w.units.find(a=>a.kind==='liubei'&&a.side===1)
  if(!hero){w.result={side:2,reason:'刘备未能亲访县邑',tick:w.tick};return}
  const i=w.towns.findIndex(t=>t.side===1&&!hero.host&&dist2(t,hero)<=25)
  if(i>=0){s.visit=i;w.note('刘备亲访'+w.towns[i].name,w.towns[i],'done')}
 }
 if(s.chapter===2){
  if(w.teams[1].relics<2)s.sealFrom=undefined
  else if(s.sealFrom===undefined){s.sealFrom=w.tick;w.note('汉印入藏 · 守护两分钟',HOME,'done')}
 }
 const list=goals(w),done=list.filter(e=>e.done).length
 if(done===list.length){
  w.result={side:1,tick:w.tick,reason:['仓廪充实，开市迎商','三县通商，驿路重开','汉印归藏，学宫无恙'][s.chapter]}
 }else if(chapters[s.chapter].limit&&!span(w)){
  w.result={side:2,tick:w.tick,reason:'期限已至，尚有约定未成'}
 }else if(done>s.last){
  s.last=done
  w.note('战役进展 · '+done+' / '+list.length,HOME,'done')
 }
}
