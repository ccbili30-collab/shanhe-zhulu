/** Shared by the simulation, AI and command palette. Times in game seconds. */
export const resources = ['food','wood','stone','gold'] as const
export type Res = typeof resources[number]
export type Stock = Record<Res,number>
export type Cost = Partial<Stock>
export const blank = ():Stock=>({food:0,wood:0,stone:0,gold:0})
export const label:StockNames = {food:'粮食',wood:'木材',stone:'石料',gold:'金铢'}
type StockNames = Record<Res,string>
export const ages = ['乡邑','郡城','州府','王都']
export const ageCosts:Cost[]=[{food:420,wood:150},{food:700,gold:280},{food:1050,stone:420,gold:480}]
export const columns=['liubei','zhao','liang','zhang'] as const
export const crimson=['shen','huan','shao','wen'] as const
export const officers=[...columns,...crimson] as const
export const special=['escort','farmer','ranger','sapper','horsebow','clipper'] as const
export type Special=typeof special[number]
export const isSpecial=(k:Kind):k is Special=>special.includes(k as Special)
export const troops=['worker','guard','pike','archer','rider','healer','engine','scout','trader','ferry','fisher','barge',...officers,...special] as const
export const buildings=['hall','house','field','depot','camp','range','stable','smith','market','school','tower','wall','gate','keep','wonder','dock'] as const
export type Hero=typeof columns[number]
export type Rival=typeof crimson[number]
export type Officer=typeof officers[number]
export type Unit=typeof troops[number]
export type Building=typeof buildings[number]
export type Kind=Building|Unit
export type NodeKind='tree'|'ore'|'rock'|'fruit'|'fish'|'relic'|'deer'
export const nodeNames:Record<NodeKind,string>={tree:'林木',ore:'金矿',rock:'石山',fruit:'野果',fish:'鱼群',relic:'汉印',deer:'鹿群'}
export const goods: Record<NodeKind,Res>={tree:'wood',ore:'gold',rock:'stone',fruit:'food',fish:'food',deer:'food',relic:'gold'}
export const isHero=(s:Kind):s is Officer=>officers.includes(s as Officer)
export const isRival=(s:Kind):s is Rival=>crimson.includes(s as Rival)
export const isBoat=(s:Kind)=>s==='ferry'||s==='barge'||s==='fisher'||s==='clipper'
export const archer=(s:Kind)=>s==='archer'||s==='horsebow'||s==='ranger'
export const warship=(s:Kind)=>s==='barge'||s==='clipper'
export const mounted=(s:Kind)=>s==='horsebow'||s==='rider'||s==='scout'||s==='liubei'||s==='zhao'||s==='zhang'||s==='shen'||s==='huan'
export const isStructure=(s:Kind):s is Building=>buildings.includes(s as any)
export const mobile=(s:Kind):s is Unit=>!isStructure(s)
export type Spec={name:string,desc:string,age:number,cost:Cost,time:number,hp:number,size:number,height:number,speed:number,range:number,power:number,def:number,vision:number,interval:number,pop:number,seats:number,train:Unit[]}
function unit(name:string,desc:string,age:number,cost:Cost,time:number,hp:number,speed:number,power:number,def:number,range=1.06,vision=8,interval=1.25):Spec{
 return {name,desc,age,cost,time,hp,speed,power,def,vision,range,interval,size:0,height:1,pop:0,seats:0,train:[]}
}
function building(name:string,desc:string,age:number,cost:Cost,time:number,hp:number,size:number,height:number,opts:Partial<Spec>={}):Spec{
 return {name,desc,age,cost,time,hp,size,height,speed:0,power:0,def:2,vision:8,range:0,interval:1.5,pop:0,seats:0,train:[],...opts}
}
export const spec:Record<Kind,Spec>={
 hall:building('府衙','招募百姓，收存四类资源，发展城邑。可驻守。',0,{wood:260,stone:120},72,2100,5,4.8,{pop:15,seats:15,vision:17,range:7.2,power:14,train:['worker']}),
 house:building('民舍','可多容纳 8 人。百姓可以在此避难。',0,{wood:35},13,280,2,1.75,{pop:8,seats:4}),
 field:building('稻田','提供 450 粮，一人耕种。枯竭后可自动补种。',0,{wood:55},11,190,3,.44),
 depot:building('仓廪','百姓可就近交存所有物资。',0,{wood:85},16,430,2,1.9),
 camp:building('军营','训练步卒、长戟卫。',0,{wood:140},25,780,3,2.36,{train:['guard','pike']}),
 range:building('校场','训练远程部队。',1,{wood:150},26,740,3,2.25,{train:['archer']}),
 stable:building('马厩','训练斥候和骑军。',1,{wood:175},30,760,3,2.3,{train:['scout','rider']}),
 smith:building('工坊','改进装备，制造攻城车。',1,{wood:160,gold:35},30,800,3,2.6,{train:['engine']}),
 market:building('市集','买卖物资，招募商队。商队往返不同市集获得金铢。',1,{wood:160},24,720,3,2.35,{train:['trader']}),
 school:building('学宫','研习技艺，招募方士。在此供奉汉印可持续获得金铢。',1,{wood:145,gold:75},28,760,3,2.65,{train:['healer']}),
 tower:building('望楼','扩大视野，自动迎战。驻军提高威力。',1,{wood:60,stone:90},24,680,2,4.2,{power:17,range:8,vision:13,seats:5}),
 wall:building('城垣','阻挡通行。点击起点后再点击终点可连续修筑。',0,{stone:6},4,470,1,1.35,{vision:3}),
 gate:building('城门','只允许己方通行。',1,{wood:40,stone:40},16,810,3,3.35),
 keep:building('城塞','要地驻守，训练多种部队。',2,{stone:480,wood:180},74,3100,4,4.35,{power:32,range:9,vision:15,seats:20,train:['guard','archer','rider','engine']}),
 wonder:building('九重台','建成后守护 5 分钟，即可赢得盛世胜利。',3,{wood:880,stone:800,gold:740},140,4000,5,8,{vision:20}),
 dock:building('舟埠','紧靠水岸建造，收鱼获、造船。',0,{wood:125},25,750,2,1.9,{train:['fisher','ferry','barge']}),
 worker:unit('百姓','采集、修筑和修复。右键资源点后会自动往返仓廪。',0,{food:50},12,42,1.92,4,0),
 guard:unit('步卒','坚实的近战步军，擅长攻打长戟卫和建筑。',0,{food:52,gold:12},13,90,2.16,12,3),
 pike:unit('长戟卫','对骑乘单位额外造成伤害。',0,{food:35,wood:25},12,72,2.08,9,1),
 archer:unit('弓手','远程支援，擅长对付步军。',1,{wood:32,gold:36},16,51,2.13,9,0,5.7,9,1.48),
 rider:unit('骑军','快速机动，克制远程部队。',1,{food:78,gold:58},20,136,3.45,15,3,1.2,10),
 healer:unit('方士','自动救治邻近友军，可将汉印带回学宫。',1,{gold:85},22,55,1.95,0,0,5.3,10),
 engine:unit('攻城车','缓慢而坚固，专长是破坏建筑。',2,{wood:145,gold:85},28,210,1.42,6,6,1.56,7,2),
 scout:unit('斥候','快速探索远方，视野开阔。',1,{food:70},15,69,4.08,7,1,1.2,15),
 trader:unit('商队','右键另一座市集设定商路，距离越远收益越高。',1,{wood:45,gold:35},18,64,2.4,0,0),
 fisher:unit('渔舟','在水面采鱼，运回舟埠。',0,{wood:65},15,77,2.2,0,1),
 ferry:unit('渡船','装载陆上单位，运至另一处河岸。',1,{wood:115},20,174,2.88,0,3),
 barge:unit('楼船','水面远程作战。',2,{wood:145,gold:55},24,190,2.52,17,3,6.5,11,1.8),
 escort:unit('锦行卫','商行护卫。身旁 5 格内有己方商队或完工市集时，攻击提高 4、防御提高 3。',1,{food:59,gold:39},17,104,2.57,12,3),
 farmer:unit('田卫','只需粮食招募。距己方完工稻田 5 格内，每秒恢复 4 点体力。',1,{food:60},13,96,2.31,12,2),
 ranger:unit('山弩手','山道远程步军。地势比目标高出 0.35 格及以上时攻击提高 5。',1,{wood:50,gold:44},20,64,2.44,11,1,5.92,11,1.61),
 sapper:unit('营垒卫','重装守军。右键修复己方受损的已完工建筑，按常规消耗物资。',1,{food:60,gold:25},16,135,2.18,13,5),
 horsebow:unit('白鬃骑射','可远程交战的轻骑，移动迅捷，宜避开长戟卫。',2,{food:74,gold:54},21,86,3.39,12,1,4.61,10,1.52),
 clipper:unit('走舸','轻快的巡江舟。对其他船只额外造成 7 点伤害，可抢占渡口。',1,{wood:92,gold:36},19,104,3.54,11,1,4.66,12,1.44),
 shen:unit('沈谟','赤旗太守 · 距己方府衙 8 格内，身边 12 格的百姓采粮加快 25%。',0,{food:100,gold:80},34,370,3.17,24,6,1.45,13),
 huan:unit('桓照','赤旗骑督 · 集结队伍赶往前线，施令时看得更远。',0,{food:105,gold:70},32,330,3.92,28,5,1.5,13,1.07),
 shao:unit('邵槿','赤旗医正 · 救治身边伤员，伤势严重时会集中施救。',0,{food:80,gold:95},32,202,2.37,0,3,7,12,1.16),
 wen:unit('闻石','赤旗校尉 · 步行出阵，靠近残破的城防时可以加固。',0,{food:120,gold:60},34,420,2.67,32,6,1.38,11,1.38),
 liubei:unit('刘备','仁德 · 周围友军缓慢恢复体力。可切换到亲临视角。',0,{food:100,gold:80},34,375,3.24,23,5,1.45,13),
 zhao:unit('赵云','龙胆 · 移动迅速，作战时可迅速追击。',0,{food:105,gold:70},32,335,3.88,27,5,1.5,12,1.06),
 liang:unit('诸葛亮','治政 · 驻守府衙时，百姓交存物资额外获得两成。',0,{food:80,gold:95},32,186,2.12,0,2,6.5,12),
 zhang:unit('张飞','燕人 · 近身交战时震慑周围敌军。',0,{food:120,gold:60},34,395,3.1,33,4,1.5,10,1.54)
}
spec.ferry.seats=10
export const techs={
 till:{name:'精耕',at:'depot',age:0,cost:{food:65,wood:60},time:24,desc:'采粮速度提高 35%，新田增加 200 粮。'},
 saw:{name:'木作',at:'depot',age:0,cost:{food:80,wood:25},time:20,desc:'伐木速度提高 35%。'},
 mine:{name:'冶金',at:'depot',age:1,cost:{food:110,wood:60},time:25,desc:'开采石料和金矿的速度提高 35%。'},
 carry:{name:'独轮车',at:'hall',age:1,cost:{food:125,wood:75},time:36,desc:'百姓运量提高 50%，步速提高 15%。'},
 drill:{name:'操练',at:'camp',age:1,cost:{food:150,gold:55},time:32,desc:'步卒、长戟卫与田卫的体力上限增加 30。'},
 craft:{name:'百炼',at:'smith',age:1,cost:{food:135,gold:70},time:30,desc:'军队攻击提高 3。'},
 armor:{name:'坚甲',at:'smith',age:1,cost:{food:140,gold:90},time:30,desc:'所有陆军防护提高 2。'},
 sight:{name:'远望',at:'range',age:2,cost:{wood:170,gold:95},time:36,desc:'弓手、望楼和城塞射程及视野增加 2。'},
 horse:{name:'良驹',at:'stable',age:2,cost:{food:210,gold:85},time:30,desc:'所有骑乘单位移速提高 20%。'},
 masonry:{name:'营造',at:'school',age:2,cost:{wood:220,stone:100},time:38,desc:'建筑体力上限提高 30%，建造速度提高 25%。'},
 medicine:{name:'医术',at:'school',age:2,cost:{food:150,gold:175},time:38,desc:'每 3 秒为所有己方人员恢复 1 点体力。'},
 levy:{name:'屯田',at:'school',age:3,cost:{food:350,gold:250},time:45,desc:'每座府衙每秒增加 3 粮和 1 金。'},
 nets:{name:'渔事',at:'dock',age:0,cost:{wood:75,food:40},time:22,desc:'渔舟采鱼加快 35%，每航次最多载 36 粮。'},
 canals:{name:'水利',at:'depot',age:1,cost:{wood:120,stone:60},time:28,desc:'稻田补种由 35 木减至 20 木。'},
 silk:{name:'锦市',at:'market',age:1,cost:{food:115,gold:75},time:27,desc:'提高商队收益，往返市集增加 25%，往返县邑增加 35%。'},
 sails:{name:'顺流',at:'dock',age:1,cost:{food:120,wood:80},time:25,desc:'己方船只行进速度提高 20%。'},
 hospice:{name:'医舍',at:'school',age:1,cost:{food:100,wood:75},time:25,desc:'驻守在己方建筑中的人员每秒恢复 5 点体力。'},
 census:{name:'编户',at:'hall',age:2,cost:{food:170,wood:160},time:34,desc:'新旧民舍的容纳人数均由 8 提升至 10。'},
 beacon:{name:'烽燧',at:'tower',age:2,cost:{stone:145,wood:140},time:30,desc:'城门、城塞和望楼视野增加 4，城垣、城门体力增加 180。'},
 script:{name:'校书',at:'school',age:2,cost:{wood:140,gold:145},time:32,desc:'所有建筑的技艺研习速度提高 25%。'},
 veterans:{name:'宿卫',at:'camp',age:2,cost:{food:240,gold:120},time:38,desc:'步卒升为宿卫军，体力增加 24，攻击提高 3。'},
 phalanx:{name:'列阵',at:'camp',age:2,cost:{food:210,wood:135},time:36,desc:'长戟卫升为列阵卫，体力增加 22，防御提高 2。'},
 court:{name:'礼制',at:'school',age:3,cost:{food:180,gold:215},time:45,desc:'每枚入藏的汉印每秒多得 1 金，方士和诸葛亮每次医治多恢复 8 点体力。'},
 levyTraining:{name:'募兵',at:'keep',age:3,cost:{food:380,wood:225},time:45,desc:'所有战斗单位的招募速度提高 25%，不影响将领迎还。'},
 archers:{name:'羽林',at:'range',age:3,cost:{food:245,gold:200},time:41,desc:'弓手升为羽林军，体力增加 18，攻击提高 3。'},
 cavaliers:{name:'飞骑',at:'stable',age:3,cost:{food:320,gold:230},time:47,desc:'骑军升为飞骑，体力增加 45，攻击提高 4。'},
 siege:{name:'重舆',at:'smith',age:3,cost:{wood:300,gold:145},time:44,desc:'攻城车升为重舆，体力增加 80，移动速度提高 20%。'},
 fleet:{name:'水营',at:'dock',age:3,cost:{wood:250,gold:180},time:40,desc:'楼船升为水营楼船，体力增加 60，攻击提高 5。'},
 contracts:{name:'合券',at:'market',age:2,cost:{wood:130,gold:120},time:32,desc:'每批县邑货车或商队到站，额外收取货值 20% 的金铢，计入商贸收入。'},
 polders:{name:'圩田',at:'depot',age:2,cost:{wood:170,stone:85},time:36,desc:'新建与补种的稻田多收 220 粮。百姓一次可多携带 4 份物资。'},
 uplands:{name:'樵径',at:'range',age:2,cost:{food:140,wood:125},time:34,desc:'步行弓手、山弩手移速提高 18%，视野再增加 2 格。'},
 redoubt:{name:'连坞',at:'tower',age:2,cost:{stone:145,wood:100},time:36,desc:'城垣、城门、望楼、城塞体力上限增加基础值的 20%，现有建筑一并受益。'},
 grazing:{name:'轮牧',at:'stable',age:2,cost:{food:196,gold:118},time:39,desc:'骑乘单位 8 秒未受伤且未交战时，每秒恢复 2 点体力。'},
 slipway:{name:'泊修',at:'dock',age:2,cost:{wood:180,gold:112},time:35,desc:'己方已完工舟埠周围 8 格的船只每秒恢复 6 点体力。多座舟埠效果不叠加。'},
} satisfies Record<string,{name:string,at:Building,age:number,cost:Cost,time:number,desc:string}>
export type Tech=keyof typeof techs
export const requirements:Partial<Record<Tech,Tech[]>>={
 canals:['saw','till'],census:['carry'],beacon:['masonry'],veterans:['drill','craft'],phalanx:['drill','armor'],
 court:['medicine'],levyTraining:['census'],archers:['sight','craft'],cavaliers:['horse','armor'],siege:['craft','masonry'],fleet:['sails','craft'],
 contracts:['silk'],polders:['till'],uplands:['sight'],redoubt:['masonry'],grazing:['horse'],slipway:['sails']
}
export const elite:Partial<Record<Kind,{tech:Tech,name:string,hp:number,power?:number,armor?:number}>>={
 guard:{tech:'veterans',name:'宿卫军',hp:24,power:3},pike:{tech:'phalanx',name:'列阵卫',hp:22,armor:2},
 archer:{tech:'archers',name:'羽林军',hp:18,power:3},rider:{tech:'cavaliers',name:'飞骑',hp:45,power:4},
 engine:{tech:'siege',name:'重舆',hp:80},barge:{tech:'fleet',name:'水营楼船',hp:60,power:5}
}
export type Job=Unit|Tech|'advance'
export function describe(job:Job,age:number):{name:string,time:number,cost:Cost,desc:string,age:number}{
 if(job==='advance')return {name:'晋升'+(ages[age+1]??''),time:36+age*12,cost:ageCosts[age]??{},desc:'进入下一阶段，解锁新建筑、技艺和兵种。',age}
 return job in techs?techs[job as Tech]:spec[job as Unit]
}

// The low two bits select a column in the four contact tables. Width
// reflects the original mount. Dismounting is resolved at contact time.
export const WIDE=1, FIGHTER=2, WATER=4, FIELD=8, STRUCTURE=16
export const shapes=Object.fromEntries(Object.entries(spec).map(([key,s])=>{
 const k=key as Kind
 const size=isBoat(k)?WATER|WIDE:mounted(k)?WIDE:0
 const role=s.size?STRUCTURE: s.power?FIGHTER:0
 return [k,size|role|(k==='field'?FIELD:0)]
})) as Record<Kind,number>
