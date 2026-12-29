// "Introducing {mark} Name": the line springs apart and cards fly out of the gap.
import {drawCard} from '../cards.mjs'
import {easeOut,lerp,span,spring} from '../motion.mjs'
import {ink,pop} from '../parts.mjs'
import {measure} from '../stage.mjs'

const GAP=400,CARD_WIDTH=376
export default {
  beats:8,
  async setup({left='Introducing',right,cards=[]},kit) {
    const name=right ?? kit.brand.name,em=Math.max(measure('display',left,1),measure('display',name,1))
    const size=Math.min(96,(960-64-GAP/2)/em)
    return {left,name,size,cards:await Promise.all(cards.map(kit.card)),b:kit.beat}
  },
  // The second word, the mark, the spring and the last pose.
  times:({b})=>[b,2*b,3*b,5.5*b],
  rush(st,t) {
    const [, ,open,pose]=this.times(st)
    return t>open && t<open+.24 ? 8 : t>pose && t<pose+.16 ? 4 : 1
  },
  draw(stage,st,t,kit) {
    const {theme}=kit,{left,name,size,cards}=st,[second,mark,open,pose]=this.times(st)
    const p=spring(t-open,1.7,.56),q=spring(t-pose,1.5,.62)
    kit.sky(stage,t,{zoom:1+.12*p,dy:q*60})
    cards.forEach((card,k)=>{
      const side=k%2 ? -1 : 1,rank=Math.floor(k/2)+1,out=pop(t-open-rank*.035,1.75,.6)
      if(!out) return
      const u=side*rank+.13*(t-open),bend=Math.sin(u*1.15+.5)*150
      const x=960+(bend+u*-265*q)*out,y=540+u*(292+14*q)*out
      drawCard(stage,theme,card,x,y,CARD_WIDTH*Math.min(out,1.08),t-open,{turn:(1-out)*side*30+Math.sin(u+t*.8)*2.2})
    })
    const wl=measure('display',left,size),wr=measure('display',name,size),m=kit.markWidth(size*1.25),g=size*.3
    const more=easeOut(span(t,second-.03,second+.16)),room=easeOut(span(t,mark-.03,mark+.16))
    const total=wl+(g+wr)*more+(g+m)*room,start=960-total/2
    const lx=lerp(start,960-GAP/2-wl,p),mx=lerp(start+wl+g+m/2,960,p),rx=lerp(start+wl+g+(g+m)*room,960+GAP/2,p)
    const word=(str,x,y,at)=>t<pose ? ink(stage,theme,str,x,y,{size,t,at,align:'left'}) :
      ink(stage,theme,str,x,y,{size,t,at:pose,again:true,align:'left'})
    word(left,lx+q*70,540-q*96,0)
    word(name,rx-q*70,540+q*96,second)
    const grown=pop(t-mark,2.6,.5)*(1+.62*p)
    if(t>mark) kit.mark(stage,mx,540,size*1.25*grown,{turn:-8*Math.exp(-(t-mark)*5)*Math.cos((t-mark)*22)})
  },
  cues(st) {
    const [second,mark,open,pose]=this.times(st)
    return [['pok',.02],['bup',second],['pok',mark],['spring',open],['cards',open+.03],['sweep',pose,-24],['tap',pose+.05]]
  },
  drop(st) { return this.times(st)[2] }
}
