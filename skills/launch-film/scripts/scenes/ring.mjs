// A line in brackets, and a ring of signs that turns round it.
import {chance,clamp,mix,spring} from '../motion.mjs'
import {ink} from '../parts.mjs'
import {fit,measure} from '../stage.mjs'

const BRACKETS=[['{','['],['}',']']]
export default {
  beats:4,
  async setup({text,signs=['(',')','[',']','{','}','<','>','/','?']},kit) {
    return {text,signs,size:fit('display',text,118,1080),beat:kit.beat}
  },
  rush:(_,t)=>t<.2 ? 4 : 1,
  draw(stage,{text,signs,size,beat},t,kit) {
    const {theme}=kit,p=spring(t+.05,2.1,.62),count=24
    kit.sky(stage,t,{pattern:false})
    for(let i=0;i<count;i++) {
      const a=i/count*Math.PI*2+t*.34,near=1+.35*Math.sin(a),x=960+Math.cos(a)*850*(1.35-.35*p),y=540+Math.sin(a)*425*(1.35-.35*p)
      // Every sign changes a few times, each on its own.
      const sign=signs[Math.floor(chance(i,Math.floor(t/(beat*.75)+chance(i,2)))*signs.length)],color=chance(i,7)<.4 ? theme.accent : theme.ink
      const s=74*near
      stage.text(sign,x+22*near,y+26*near,{font:'display',size:s,color:theme.shade,alpha:.16})
      stage.text(sign,x,y,{font:'display',size:s,color})
    }
    const w=measure('display',text,size),open=(w/2+size*.42)*clamp(p,0,1.2)
    BRACKETS.forEach((pair,side)=>pair.forEach((b,k)=>
      stage.text(b,960+(side ? 1 : -1)*(open+(1-k)*size*.36*p),540,{size:size*1.12,color:k ? mix(theme.accent,theme.ink,.1) : theme.ink})))
    ink(stage,theme,text,960,540,{size,t,at:beat*.4,step:.02})
  },
  cues:({beat})=>[['swoop',.08,-17],['pok',beat*.4,-8],...Array.from({length:8},(_,i)=>['tick',.2+i*beat*.36,-25-i*.4])]
}
