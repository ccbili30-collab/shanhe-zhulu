/**
 * Game-space vectors are short and bounded. The built-in Math.hypot and
 * trigonometric functions may return different last bits across engines,
 * which can change a much later collision or tie-break. Use elementary
 * operations and square roots in the simulator. Rendering is unrestricted.
 */
export const length2=(x:number,z:number)=>Math.sqrt(x*x+z*z)
const half=Math.PI*.5,quarter=Math.PI*.25,turn=Math.PI*2

// Taylor polynomials with arguments reduced to [-π/4, π/4]. The integer
// quarter-turn is removed first, even when the input is a unit id.
function smallSin(t:number){
 const q=t*t
 return t*(1-q*(1/6-q*(1/120-q*(1/5040-q*(1/362880-q*(1/39916800-q*(1/6227020800-q/1307674368000)))))))
}
function smallCos(t:number){
 const q=t*t
 return 1-q*(1/2-q*(1/24-q*(1/720-q*(1/40320-q*(1/3628800-q*(1/479001600-q*(1/87178291200-q/20922789888000)))))))
}
function wave(a:number,offset:number){
 if(a>turn||a< -turn)a%=turn
 const step=Math.round(a/half)
 const t=a-step*half
 switch((step+offset)&3){
  case 0:return smallSin(t)
  case 1:return smallCos(t)
  case 2:return -smallSin(t)
  default:return -smallCos(t)
 }
}
export const sin=(a:number)=>wave(a,0)
export const cos=(a:number)=>wave(a,1)

// atan(t) reduces to |t| <= tan(π/8). For this interval the first omitted
// term bounds the angular error at less than 3e-13 radians.
function smallAtan(t:number){
 const q=t*t
 let v=1/27
 v=1/25-q*v;v=1/23-q*v;v=1/21-q*v;v=1/19-q*v
 v=1/17-q*v;v=1/15-q*v;v=1/13-q*v;v=1/11-q*v
 v=1/9-q*v;v=1/7-q*v;v=1/5-q*v;v=1/3-q*v
 return t*(1-q*v)
}
export function direction(x:number,z:number){
 const a=Math.abs(x),b=Math.abs(z)
 if(!a)return z<0?Math.PI:0
 if(!b)return x<0?-half:half
 const t=a>b?b/a:a/b
 let angle=t>.4142135623730951?quarter+smallAtan((t-1)/(t+1)):smallAtan(t)
 if(a>b)angle=half-angle
 if(z<0)angle=Math.PI-angle
 return x<0?-angle:angle
}
