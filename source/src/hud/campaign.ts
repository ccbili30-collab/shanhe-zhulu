import {chapters,goals,merits,pathBenefits,setup,span,type Chapter} from '../game/campaign'
import {pTime} from '../game/world'
import {button,icon,tip} from './icons'
import type {Client} from './state'

export type Honor={stars:number,best:number,paths:number[]}
export class Campaign{
 chapter:Chapter=0
 path:0|1=0
 honors:Record<number,Honor>={}
 private key='zhulu-public-v1/chronicle-honors'
 constructor(){
  try{
   const data=JSON.parse(localStorage.getItem(this.key)??'{}')
   for(const [i] of chapters.entries()){
    const h=data[i]
    if(h&&Number.isInteger(h.stars)&&h.stars>=1&&h.stars<=3&&Number.isSafeInteger(h.best)&&Array.isArray(h.paths)){
     this.honors[i]={stars:h.stars,best:h.best,paths:h.paths.filter((a:unknown)=>a===0||a===1)}
    }
   }
  }catch{}
 }
 complete(u:Client){
  const w=u.game,s=w.story
  if(!s||u.session||u.workshop||w.result?.side!==1)return
  const medal=merits(w),prior=this.honors[s.chapter]
  this.honors[s.chapter]={
   stars:Math.max(medal.stars,prior?.stars??0),best:Math.min(w.tick,prior?.best??Infinity),
   paths:Array.from(new Set([...(prior?.paths??[]),s.path]))
  }
  try{localStorage.setItem(this.key,JSON.stringify(this.honors))}catch{u.toast('本机无法写入战绩')}
 }
}
const art=(i:number,title:string,tag:string)=>'<div class="storyArt" style="--chapter-position:'+(i%2?'100%':'0')+' '+(i>1?'100%':'0')+'"><div><small>'+tag+'</small><strong>'+title+'</strong></div></div>'
const stars=(n:number)=>'<span class="honor">'+[1,2,3].map(i=>'<i class="'+(n>=i?'earned':'')+'">'+icon('Star',15)+'</i>').join('')+'</span>'
const line=(id:string,text:string,bright=false)=>'<button data-cmd="'+id+'" class="line '+(bright?'bright':'')+'">'+text+'</button>'
export function book(u:Client){
 const c=u.campaign,i=c.chapter,record=c.honors[i],chapter=chapters[i]
 const list=chapters.map((v,j)=>'<button data-cmd="book:volume-'+j+'" class="'+(i===j?'active':'')+'"><b>'+v.number+'</b><span>'+v.title+stars(c.honors[j]?.stars??0)+'</span></button>').join('')
 const front=art(i,chapter.title,'益州战记　·　卷'+chapter.number+'　/　'+chapter.theme)
 const medals='<div class="storyMedals">'+stars(record?.stars??0)+(record?'最佳 '+pTime(record.best/10):'未通关')+'<span>另获星章　'+pTime(chapter.par)+' 内完成　·　'+chapter.bonus+'</span></div>'
 const paths=chapter.path.map((name,j)=>'<button class="'+(j===c.path?'chosen':'')+'" data-cmd="book:path-'+j+'">'+icon(j?'Flag':'Wheat',20)+'<div><b>'+name+(record?.paths.includes(j)?' ✓':'')+'</b><small>'+pathBenefits[i][j]+'</small></div></button>').join('')
 return '<div class="storyBook">'+front+'<div class="chapters">'+list+'</div><p>'+chapter.text+'</p><div class="missionText">'+icon('ScrollText',16)+chapter.mission+'</div>'+medals+'<div class="paths">'+paths+'</div><nav>'+line('d:save','先存当前对局')+line('book:go','以刘备开局　'+icon('ChevronRight',16),true)+'</nav><div class="preface">建安十九年入蜀后的架空分支　·　开局将替换当前对局</div></div>'
}
export function brief(u:Client){
 const w=u.game,s=w.story!
 const c=chapters[s.chapter],time=c.limit?'　·　剩余 '+pTime(span(w)/10):''
 const tasks=goals(w).map((o,i)=>'<button class="quest '+(o.done?'complete':'')+'" data-cmd="book:locate-'+i+'">'+icon(o.done?'Check':'MapPin',18)+'<span><b>'+o.title+'　'+o.value+'</b><small>'+o.detail+'</small></span>'+icon('ChevronRight',16)+'</button>').join('')
 return '<div class="storyBook">'+art(s.chapter,c.title,'卷'+c.number+'　·　'+c.path[s.path]+time)+'<p>'+c.mission+'</p>'+tasks+
  '<p>额外星章　'+pTime(c.par)+' 内完成　·　'+c.bonus+'</p><nav>'+line('d:counties','郡县与商路')+line('close','返回战场',true)+'</nav><div class="preface">剧情为架空创作。点击各项目可查看地图位置。</div></div>'
}
export function conclusion(u:Client){
 const w=u.game,s=w.story!
 const c=chapters[s.chapter],award=merits(w),win=w.result?.side===1
 const next=s.chapter<3&&win
 const header=art(s.chapter,c.title,win?'卷'+c.number+'　·　功成':'卷'+c.number+'　·　惜败')
 const text=win?c.ending:c.mission
 return '<div class="storyBook">'+header+'<p>'+text+'</p><div class="storyMedals">'+stars(award.stars)+'<span>'+(award.quick?'✓ ':'')+pTime(c.par)+' 内完成　·　'+(award.bonus?'✓ ':'')+c.bonus+'</span></div>'+
  '<nav>'+line('book:retry','重试本章')+line(next?'book:next':'d:campaign',next?'前往下一章':'查看战役',true)+'</nav></div>'
}
export function agenda(u:Client){
 const w=u.game,s=w.story!
 const c=chapters[s.chapter],list=goals(w)
 const task=list.find(e=>!e.done)??list[0]
 const value=s.chapter===3?'':task.value
 return '<div class="agenda"><button data-cmd="goal" '+tip(c.title,c.mission)+'>'+icon('ScrollText',20)+'<b>'+c.title+'</b>'+icon('ChevronRight',14)+'</button><button data-cmd="goal" '+tip(task.title,task.detail)+'><i></i>'+task.title+' '+value+(c.limit?'　'+pTime(span(w)/10):'')+'</button>'+button('mission','收起','ChevronUp')+'</div>'
}
export function bookAction(u:Client,x:string,repaint:()=>void){
 const c=u.campaign,s=u.game.story
 if(x.startsWith('locate-')&&s){
  const o=goals(u.game)[+x.slice(7)]
  if(o){if(u.session)u.session.tracking=false;u.lens.jump(o.at);u.lens.goal=20;u.open('none')}
  return
 }
 if(x.startsWith('volume-'))c.chapter=Number(x.slice(7)) as Chapter
 if(x.startsWith('path-'))c.path=Number(x.slice(5)) as 0|1
 if(x==='retry'&&s){c.path=s.path;c.chapter=s.chapter}
 if(x==='go'||x==='retry'){
  u.reset(setup(c.chapter,c.path));u.mission=true;u.toast(chapters[c.chapter].title+'　·　点击左上角查看战役目标',4200);return
 }
 if(x==='next'&&s){
  c.chapter=Math.min(3,s.chapter+1) as Chapter;c.path=0;u.open('campaign');return
 }
 repaint()
}
