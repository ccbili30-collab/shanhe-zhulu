import {asset} from '../assets'
import {UsersRound,Aperture,CloudRain,CloudFog,Snowflake,BookOpen,ChevronDown,ChevronRight,ChevronLeft,ChevronUp,Flag,Crown,ScrollText,House,Coins,Pickaxe,Wheat,Trees,Swords,Shield,Footprints,Target,Hand,Anvil,Hammer,UserRoundPlus,Hourglass,MapPin,CirclePause,Play,Pause,FastForward,Volume2,VolumeX,Settings,Menu,X,Maximize,Minimize,Save,Undo2,RotateCcw,Square,ShieldCheck,ShieldHalf,HeartPulse,Castle,Focus,Expand,Route,Group,Plus,Minus,Building2,Columns3,HeartHandshake,Trash2,ArrowUp,ArrowUpFromLine,ArrowDownToLine,MousePointer2,MousePointerClick,Navigation,Map,Compass,ScanEye,BowArrow,ArrowRight,ChevronsUp,HandCoins,Bell,Flame,Eye,BookMarked,Milestone,Shuffle,AlignJustify,Grid2X2,Rows3,Triangle,Move,Undo,UserRoundSearch,Sun,Moon,Download,Upload,ArrowLeft,Check,Music2,Search,BadgeInfo,NotebookText,Scroll,CloudSun,Keyboard,Timer,Feather,Package,LogOut,LocateFixed,MoveRight,Landmark,Ship,History,RefreshCw,Languages,PanelTopClose,PanelTopOpen,SquareArrowOutUpRight,Filter,ArrowUpDown,PersonStanding,Construction,Mountain,SlidersHorizontal,ShieldOff,MapPinned,Flower2,CircleHelp,ZoomIn,ZoomOut,Crosshair,Star,AlarmClock,RotateCw,Mouse,Repeat2,PencilRuler,Boxes,Fence,Paintbrush,	type IconNode} from 'lucide'
import {buildings,columns,crimson,isSpecial,special as specials,isRival,isHero,isStructure,resources,troops,type Kind,type Res} from '../game/catalog'
const nodes={UsersRound,Aperture,CloudRain,CloudFog,Snowflake,BookOpen,ChevronDown,ChevronRight,ChevronLeft,ChevronUp,Flag,Crown,ScrollText,House,Coins,Pickaxe,Wheat,Trees,Swords,Shield,Footprints,Target,Hand,Anvil,Hammer,UserRoundPlus,Hourglass,MapPin,CirclePause,Play,Pause,FastForward,Volume2,VolumeX,Settings,Menu,X,Maximize,Minimize,Save,Undo2,RotateCcw,Square,ShieldCheck,ShieldHalf,HeartPulse,Castle,Focus,Expand,Route,Group,Plus,Minus,Building2,Columns3,HeartHandshake,Trash2,ArrowUp,ArrowUpFromLine,ArrowDownToLine,MousePointer2,MousePointerClick,Navigation,Map,Compass,ScanEye,BowArrow,ArrowRight,ChevronsUp,HandCoins,Bell,Flame,Eye,BookMarked,Milestone,Shuffle,AlignJustify,Grid2X2,Rows3,Triangle,Move,Undo,UserRoundSearch,Sun,Moon,Download,Upload,ArrowLeft,Check,Music2,Search,BadgeInfo,NotebookText,Scroll,CloudSun,Keyboard,Timer,Feather,Package,LogOut,LocateFixed,MoveRight,Landmark,Ship,History,RefreshCw,Languages,PanelTopClose,PanelTopOpen,SquareArrowOutUpRight,Filter,ArrowUpDown,PersonStanding,Construction,Mountain,SlidersHorizontal,ShieldOff,MapPinned,Flower2,CircleHelp,ZoomIn,ZoomOut,Crosshair,Star,AlarmClock,RotateCw,Mouse,Repeat2,PencilRuler,Boxes,Fence,Paintbrush}
export type Icon=keyof typeof nodes|'Horse'|'Seal'|'Formation'|'Tile'
const special:Record<string,string>={
 Horse:'<path d="M4 21q3-3 3-7l4-3-1 3-5 1-2-2 4-6 4-2 1-3 2 3 3-2-1 3q5 3 5 10l-2-1 1 5H8m6-13q4 3 4 6m-9-4h.2"/>',
 Seal:'<path d="M2 2h20v20H2zM6 6h5v5H6zm8 0h4v5h-4zM6 14h3v4H6zm6 0h6v4h-6z"/>',
 Formation:'<path d="m12 2 3 4-3 4-3-4zM5 12l3 4-3 4-3-4zm14 0 3 4-3 4-3-4zm-7 0 3 4-3 4-3-4z"/>',
 Tile:'<path d="M2 7q5 2 10-4 5 6 10 4l-3 4H5zM6 11v8m4-8v8m4-8v8m4-8v8M3 19h18M1 22h22"/>'
}
export function icon(k:Icon,n=20){
 const data=special[k]??(nodes[k as keyof typeof nodes] as IconNode).map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([name,val])=>name+'="'+val+'"').join(' ')+'/>').join('')
 return '<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+data+'</svg>'
}
export function art(k:Kind|Res,cls=''){
 const res=resources.indexOf(k as Res),kind=k as Kind
 if(isSpecial(kind)){
  const n=specials.indexOf(kind)
  return '<i class="art '+cls+'" style="background-image:url('+asset('/art/bands.webp')+');background-size:309% 206%;background-position:'+(n%3+.045)/2.09*100+'% '+(Math.floor(n/3)+.03)/1.06*100+'%"></i>'
 }
 const hero=isHero(kind),b=isStructure(kind)
 const i=res>=0?12+res:isRival(kind)?crimson.indexOf(kind):hero?columns.indexOf(k as any):b?buildings.indexOf(kind):troops.indexOf(k as any)
 const n=hero?2:4
 return '<i class="art '+cls+'" style="background-image:url('+asset('/art/'+(isRival(kind)?'rivals':hero?'portraits':b?'towns':'units')+'.webp')+');background-size:'+n*103+'% '+n*103+'%;background-position:'+(i%n+.018)/(n-1+.036)*100+'% '+(Math.floor(i/n)+.018)/(n-1+.036)*100+'%"></i>'
}
export const corner='<i class="corners" aria-hidden="true"></i>'
export const keycap=(s:string)=>'<kbd>'+s+'</kbd>'
export function tip(title:string,body='',key=''){return 'aria-label="'+title+'" data-tip="'+title+'|'+body+'|'+key+'"'}
export const button=(cmd:string,label:string,ic:Icon,desc='',key='',cls='')=>'<button class="'+cls+'" data-cmd="'+cmd+'" '+tip(label,desc,key)+'>'+icon(ic)+'</button>'
