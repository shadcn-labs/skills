// Easing, springs, seeded chance and colour. Every value is a pure function of its inputs.
export const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))
export const lerp=(a,b,p)=>a+(b-a)*p
/** Progress of `t` through [from, to], held at both ends. */
export const span=(t,from,to)=>clamp((t-from)/(to-from))
export const easeOut=p=>1-(1-p)**3
export const easeIn=p=>p**3
export const easeInOut=p=>p<.5 ? 4*p**3 : 1-(2-2*p)**3/2

/** From 0 to 1, past it and back. `hz` is how quick it is, `damp` below 1 lets it overshoot. */
export function spring(t,hz=2.2,damp=.62) {
  if(t<=0) return 0
  const w=2*Math.PI*hz,wd=w*Math.sqrt(1-damp*damp)
  return 1-Math.exp(-damp*w*t)*(Math.cos(wd*t)+damp*w/wd*Math.sin(wd*t))
}

/** The same numbers always give the same chance, 0 to 1. */
export function chance(...seeds) {
  let h=0x9e3779b9
  for(const s of seeds) h=Math.imul(h^Math.floor(s*1000+.5),0x85ebca6b)^(h>>>13)
  h=Math.imul(h^(h>>>16),0xc2b2ae35)
  return ((h^(h>>>16))>>>0)/4294967296
}

export const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
export function mix(a,b,p) {
  const from=rgb(a),to=rgb(b),k=clamp(p)
  return '#'+from.map((v,i)=>Math.round(v+(to[i]-v)*k).toString(16).padStart(2,'0')).join('')
}
export const alpha=(hex,a)=>`rgba(${rgb(hex).join(',')},${a})`
export function luminance(hex) {
  const [r,g,b]=rgb(hex).map(v=>(v/=255)<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b
}
