import type {WorkBeat} from '../view/workBeats'
import {detailedFalls} from '../view/grounding'
import type {Footfall} from '../view/footfall'
import type {Lens} from '../view/camera'
import {clamp,dist2,hash} from '../game/land'
import type {Entity,World,Fx} from '../game/world'
/** Procedural wooden clicks, bronze bells, river breeze and a quiet pentatonic score.
 * Audio is created only from a player gesture. */
export class Sound {
 ctx?:AudioContext
 master?:GainNode
 private pan?:StereoPannerNode
 noise?:AudioBuffer
 enabled=true
 music=true
 next=0
 beat=0
 unlock(){
  if(!this.enabled)return
  if(!this.ctx){
   const ac=this.ctx=new AudioContext()
   const gain=this.master=ac.createGain();gain.gain.value=.28;gain.connect(ac.destination)
   this.noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
   const data=this.noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  if(this.ctx.state==='suspended')void this.ctx.resume()
 }
 toggle(){this.enabled=!this.enabled;if(this.master)this.master.gain.value=this.enabled?.28:0}
 note(hz:number,d=.36,vol=.165,delay=0,type:OscillatorType='sine',end?:number){
  const a=this.ctx
  if(!this.enabled||!a||!this.master)return
  const t=a.currentTime+delay,o=a.createOscillator(),g=a.createGain()
  o.type=type;o.frequency.setValueAtTime(hz,t)
  if(end)o.frequency.exponentialRampToValueAtTime(end,t+d*.79)
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+d)
  o.connect(g);g.connect(this.pan??this.master);o.start(t);o.stop(t+d+.01)
 }
 wind(center:number,d:number,vol:number,delay=0){
  const ac=this.ctx
  if(!this.enabled||!ac||!this.master||!this.noise)return
  const t=ac.currentTime+delay,b=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain()
  b.buffer=this.noise;b.loop=true;f.type='bandpass';f.frequency.value=center;f.Q.value=.9
  g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(vol,t+Math.min(.35,d*.1));g.gain.exponentialRampToValueAtTime(.0001,t+d)
  b.connect(f);f.connect(g);g.connect(this.pan??this.master);b.start(t);b.stop(t+d)
 }
 pick(){this.note(707,.104,.105,0,'triangle',443);this.wind(1600,.074,.082)}
 command(){this.wind(690,.162,.17);this.note(240,.17,.18,0,'triangle',138);this.note(620,.13,.068,.064)}
 alert(){this.note(138,.6,.45,0,'sine',73);this.note(157,.44,.39,.32,'triangle',82)}
 success(){for(const [i,hz] of [392,523,587,784].entries())this.note(hz,.89,.115,i*.086)}
 horn(){
  for(const [i,hz] of [196,294,392].entries()){
   this.note(hz,.47,.19,i*.14,'triangle',hz*1.012)
   this.note(hz*2,.29,.085,i*.14)
  }
 }
 saddle(){
  this.wind(665,.22,.2);this.note(147,.168,.19,0,'triangle',67)
  this.note(842,.21,.082,.063);this.note(1270,.163,.057,.091)
 }
 private craftTime=-1
 work(points:WorkBeat[],l:Lens){
  const ctx=this.ctx
  if(!points.length||!ctx||!this.enabled||!this.master||ctx.state!=='running'||ctx.currentTime<this.craftTime)return
  const p=points.reduce((a,b)=>dist2(l,a)<dist2(l,b)?a:b)
  const distance=Math.sqrt(dist2(l,p))
  if(distance>(l.third?8:14))return
  const q=l.project(p,.41)
  if(q.d>1||q.x<0||q.y<0||q.x>l.width||q.y>l.height)return
  this.craftTime=ctx.currentTime+.081
  this.pan=ctx.createStereoPanner()
  this.pan.pan.value=clamp((2*q.x/l.width-1)*.92,-.87,.87)
  this.pan.connect(this.master)
  const vol=.63/(1+.24*distance),v=.94+.12*hash(p.seed,55)
  if(p.job==='quarry'){
   this.wind(2310,.16,.4*vol)
   this.note(1311*v,.193,.143*vol)
   this.note(2376*v,.146,.04*vol,.015)
  }else if(p.job==='timber'||p.job==='repair'){
   const chop=p.job==='timber'
   const hz=(chop?218:323)*v
   this.note(hz,.176,.28*vol,0,'triangle',hz*.63)
   this.note(hz*1.88,.056,.12*vol,.009)
   this.wind(chop?880:587,.13,.29*vol)
  }else{
   this.wind(p.job==='pick'?2430:742,.17,.23*vol)
   this.wind(429,.26,.15*vol,.069)
  }
  this.pan=undefined
 }
 private landTime=-1
 footfalls(steps:Footfall[],l:Lens,player?:Entity){
  const ctx=this.ctx
  if(!steps.length||!ctx||!this.master||!this.enabled||ctx.state!=='running')return
  const near=steps.filter(f=>f.owner===player?.id||dist2(f,l)<(l.third?78:209))
  if(!near.length)return
  near.sort((a,b)=>Number(b.owner===player?.id)-Number(a.owner===player?.id)||Number(!!b.fall)-Number(!!a.fall)||dist2(l,a)-dist2(l,b))
  if(ctx.currentTime<this.landTime&&near[0].owner!==player?.id&&!near[0].fall)return
  const count=Math.min(2,near.length)
  this.landTime=ctx.currentTime+.042
  for(let i=0;i<count;i++){
   const f=near[i],own=player?.id===f.owner
   const distance=Math.sqrt(dist2(f,l))
   const screen=l.project(f,.12)
   const vol=f.strength*(own?.89:.64/(1+.114*distance+.0032*distance*distance))/Math.sqrt(count)
   this.pan=ctx.createStereoPanner()
   this.pan.pan.value=clamp((screen.x*2/l.width-1)*(own?.5:.86),-.88,.88)
   this.pan.connect(this.master)
   const r=hash(f.seed,f.side),delay=.013*i
   if(f.fall){
    this.note(132+12*r,.224,.37*vol,delay,'sine',47)
    this.wind(f.bridge?1225:290+r*145,.284,.49*vol,delay)
    this.wind(1160+r*460,.19,.27*vol,delay+.036)
    if(f.bridge)this.note(397+r*76,.187,.16*vol,delay+.016,'triangle',260)
    this.pan=undefined
    continue
   }
   if(f.boot){
    if(f.leap)this.note(116+r*28,.153,.156*vol,delay,'sine',58)
    const tone=(f.bridge?231:118)*(f.side?.939:1.025)*(.94+.15*r)
    this.note(tone,.084,.179*vol,delay,'sine',tone*.67)
    this.wind(f.bridge?1235:450+r*374,.101,.194*vol,delay+.004)
    if(f.bridge)this.note(533+r*99,.109,.071*vol,delay+.009,'triangle',334)
    this.pan=undefined
    continue
   }
   const base=(f.side<2?194:158)*(f.bridge?1.48:1)*(.87+.23*r)
   this.note(base,.102,.194*vol,delay,'triangle',base*.42)
   this.note(96+r*26,.119,.229*vol,delay+.009,'sine',56)
   this.wind(f.bridge?1591:589+403*r,.108,.246*vol,delay+.002)
   if(f.bridge)this.note(678+r*136,.152,.089*vol,delay+.008,'triangle',462)
   this.pan=undefined
  }
 }
 private ride?:Entity
 private guard=0
 private reply=0
 private burst=0
 private hit=-1
 private swing=0
 private breeze=0
 playerCues(e?:Entity){
  if(e!==this.ride){
   this.guard=e?.rhythm?.guardReady??0;this.reply=e?.rhythm?.reply??0;this.burst=e?.rhythm?.moveReady??0
   this.ride=e;this.hit=e?.hit??-1;this.swing=e?.cool??0
   return
  }
  if(!e||!this.ctx||!this.enabled)return
  if(e.rhythm){
   const a=e.rhythm
   if(a.guardReady&&this.guard!==a.guardReady){
    this.guard=a.guardReady
    this.note(216,.19,.16,0,'triangle',136);this.wind(1407,.18,.13)
   }
   if(a.reply&&this.reply!==a.reply){
    this.reply=a.reply
    this.note(1175,.47,.19);this.note(1760,.39,.071,.023);this.wind(3300,.087,.24)
   }
   if(a.moveReady&&this.burst!==a.moveReady){
    this.burst=a.moveReady
    if(e.kind==='liang')for(const [i,f] of [587,784,988].entries())this.note(f,.67,.097,i*.075)
    else{this.wind(488,.51,.34);this.note(89,.41,.19,0,'triangle',46)}
   }
  }
  if(e.walking&&this.ctx.currentTime>this.breeze){this.wind(360,1.46,.086);this.breeze=this.ctx.currentTime+1.2}
  if(e.hit!==this.hit){this.hit=e.hit;this.wind(172,.145,.29);this.note(159,.242,.31,0,'sine',76)}
  if(e.cool>this.swing){
   if(e.kind==='liang')this.note(774,.46,.1)
   else{this.wind(630,.224,.27);this.wind(1457,.157,.17,.054)}
  }
  this.swing=e.cool
 }
 private heard?:World
 private heardTick=-1
 private echo=0
 // Attack starts, impacts, and misses have separate cues. Use the projected
 // horizontal position for stereo placement, with a hard cap on voices when
 // dozens of overlapping squads all strike on the same tick.
 combat(w:World,l:Lens,held:boolean){
  if(this.heard===w&&this.heardTick===w.tick)return
  this.heard=w;this.heardTick=w.tick
  const ac=this.ctx
  if(held||!this.enabled||!ac||ac.state!=='running'||!this.master)return
  const reach=Math.min(36,l.third?11:4+l.size*.7)
  const audible:{f:Fx,p:number,r:number}[]=[]
  for(const f of w.effects){
   if(f.fallen&&detailedFalls(l))continue
   if(f.start!==w.tick||ac.currentTime<this.echo&&!f.bonus&&!f.parry||!['blow','collapse','flight','cast'].includes(f.type))continue
   const source=f.type==='flight'||f.type==='cast'?f:f.to
   const d=dist2(source,l)
   if(d>reach*reach||!w.visible(source))continue
   const screen=l.project(source,.75)
   if(screen.d>1||Math.abs(screen.x-l.width*.5)>l.width*.76)continue
   audible.push({f,p:clamp((screen.x*2/l.width-1)*.95,-.91,.91),r:Math.sqrt(d)/reach})
  }
  if(!audible.length)return
  const priority=(f:Fx)=>f.parry?2:f.bonus?1:0
  audible.sort((a,b)=>priority(b.f)-priority(a.f)||a.r-b.r)
  const n=Math.min(3,audible.length)
  this.echo=ac.currentTime+.054
  for(let i=0;i<n;i++){
   const {f,p,r}=audible[i]
   this.pan=ac.createStereoPanner()
   this.pan.pan.value=p;this.pan.connect(this.master)
   const vol=(1-r*.76)*(l.third?1:.77)/Math.sqrt(n)
   const variant=hash(w.tick+Math.floor(f.x),Math.floor(f.z)*13)
   const delay=(.012+variant*.017)*i
   if(f.type==='collapse'){
    this.wind(184,.35,vol*.59,delay)
    this.wind(850,.344,vol*.31,delay+.05)
    this.note(105,.39,vol*.26,delay,'sine',52)
   }else if(f.arrow&&f.type==='flight'){
    this.note(372+variant*80,.093,.134*vol,delay,'triangle',238)
    this.wind(2623,.111,.26*vol,delay+.005)
    this.wind(1027,.193,.19*vol,delay+.031)
   }else if(f.arrow){
    this.note(165+.52*variant,.091,.211*vol,delay,'triangle',74)
    this.wind(691,.134,.45*vol,delay)
    this.wind(2921,.083,.226*vol,delay+.012)
   }else if(f.type!=='blow'){
    this.wind(1937,.229,vol*.22,delay)
    this.note(529+variant*86,.101,vol*.102,delay,'triangle',137)
   }else{
    this.wind(3476,.09,.47*vol,delay)
    this.wind(510,.155,.64*vol,delay+.012)
    this.note(177+variant*72,.162,vol*.33,delay,'triangle',71)
    const ring=f.parry?1783:f.bonus?1318:726+variant*433
    this.note(ring,f.parry?.54:.226,vol*(f.parry?.19:.077),delay+.005)
    this.note(ring*1.46,.173,vol*.043,delay+.014)
    if(f.bonus){
     const charge=f.bonus!=='reply'
     if(charge)this.note(126,.302,vol*.34,delay+.019,'sine',46)
     if(f.bonus!=='surge')this.note(1976,.33,vol*.088,delay+.031,'sine',2217)
     this.wind(charge?344:1578,.247,.31*vol,delay+.027)
    }
   }
   this.pan=undefined
  }
 }
 private storm=0
 rainfall(rain:number){
  if(!this.ctx||!this.enabled||this.ctx.state!=='running'||this.ctx.currentTime<this.storm||rain<.05)return
  this.wind(1480,3.7,.046*rain);this.wind(5340,2.44,.022*rain,.11)
  this.storm=this.ctx.currentTime+.78
 }
 update(){
  const a=this.ctx
  if(!a||!this.enabled||!this.music||a.state!=='running'||a.currentTime<this.next)return
  const phrase=[0,7,12,14,16,14,12,7,9,12,14,19,16,14,12,9,7,2,4,7,9,7,4,2]
  const n=this.beat++,hz=196*2**(phrase[n%phrase.length]/12)
  if(n%8===0){this.wind(477,6,.026);this.note(hz*.5,4,.072);this.note(hz*.75,3,.032,.06)}
  if(n%5!==2){
   this.note(hz,2,.073);this.note(hz*2.008,.67,.022);this.note(hz*3,.31,.01,.015)
  }
  if(n%13===6){this.note(1550,.23,.018,0,'sine',2340);this.note(2120,.168,.019,.131,'sine',1780)}
  this.next=a.currentTime+(n%7===6?1.97:n%3===1?.52:1.04)
 }
}
