// Everything it works with, turning round the mark like a wheel seen from above.
import {easeIn,lerp,mix,span,spring} from '../motion.mjs'
import {disc,ink,pill,pointer} from '../parts.mjs'
import {fit} from '../stage.mjs'

export default {
  beats:6,
  async setup({items,text,tag,speed=.42,wide=700},kit) {
    const made=await Promise.all(items.map(async i=>typeof i==='string' ? {label:i} : {...i,art:i.art && await kit.art(i.art)}))
    return {items:made,text,tag,speed,wide,seconds:kit.beats*kit.beat}
  },
  rush:({seconds},t)=>t>seconds-.22 ? 4 : t<.16 ? 4 : 1,
  draw(stage,{items,text,tag,speed,wide,seconds},t,kit) {
    const {theme}=kit,open=spring(t+.17,1.15,.72),shut=easeIn(span(t,seconds-.34,seconds)),out=open*(1-shut)
    const y0=text ? 470 : 540,zoom=lerp(1.35,1,open)
    kit.sky(stage,t,{zoom:lerp(1.3,1,open)-.2*shut,lively:.36})
    const placed=items.map((item,i)=>{
      const a=i/items.length*Math.PI*2+t*speed-1.1,depth=Math.sin(a)
      return {item,depth,x:960+Math.cos(a)*wide*zoom*out,y:y0+depth*300*zoom*out-24*depth*depth,k:(1+.27*depth)*Math.min(1,out*1.1)}
    })
    for(const p of placed) stage.stroke(c=>{
      const reach=(p.x-960)*.45
      c.moveTo(960,y0)
      c.bezierCurveTo(960+reach,y0,p.x-reach,p.y,p.x,p.y)
    },1.8,theme.muted,.42*out)
    const paint=p=>{
      if(p.item.art) disc(stage,theme,p.x,p.y,72*p.k,p.item.art,{tint:p.item.tint})
      else stage.at(p.x,p.y,p.k,()=>pill(stage,theme,p.item.label,0,0,{size:41,fill:theme.card,color:theme.ink}))
    }
    placed.sort((a,b)=>a.depth-b.depth)
    placed.filter(p=>p.depth<0).forEach(paint)
    const beat=.03*Math.exp(-(t%kit.beat)*8),r=148*(open+beat)*(1-.35*shut)
    const {ctx}=stage,halo=ctx.createRadialGradient(960,y0,r*.8,960,y0,r*2.1)
    halo.addColorStop(0,theme.accent+'66');halo.addColorStop(1,theme.accent+'00')
    ctx.fillStyle=halo
    ctx.fillRect(960-r*2.1,y0-r*2.1,r*4.2,r*4.2)
    stage.shadow(960-r,y0-r,2*r,2*r,r,{dy:26,blur:36,alpha:.3,color:theme.shade})
    stage.disc(960,y0,r,theme.dark ? mix(theme.paper,'#ffffff',.1) : '#ffffff')
    kit.mark(stage,960,y0,r*.92)
    placed.filter(p=>p.depth>=0).forEach(paint)
    if(tag) {
      const p=spring(t-kit.beat*1.5,1.3,.72)
      if(p>0) pointer(stage,theme,lerp(2050,1240,p)+Math.sin(t*1.6)*14,lerp(1200,y0+250,p)+Math.cos(t*1.3)*10,{label:tag,color:theme.accent,scale:2.1,labelSize:40,alpha:1-shut})
    }
    if(text) {
      kit.veil(stage,960,975,900,160,.9)
      ink(stage,theme,text,960,960,{size:fit('display',text,92,1500),t,at:kit.beat,alpha:1-shut})
    }
  },
  cues:({items,tag,text,seconds},kit)=>[['sweep',.06,-18],['bup',.03],...items.slice(0,8).map((_,i)=>['card',.08+i*.05,-24]),
    ...(tag ? [['pok',kit.beat*1.5+.12,-9]] : []),...(text ? [['tap',kit.beat]] : []),['swoop',seconds-.06,-14]]
}
