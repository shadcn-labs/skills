// Numbers from the product, as bars that race to their length.
import {clamp,easeOut,mix,span,spring} from '../motion.mjs'
import {ink,thousands} from '../parts.mjs'
import {fit,measure} from '../stage.mjs'

export default {
  beats:7,
  async setup({text,rows,suffix='',source},kit) {
    const list=await Promise.all(rows.slice(0,5).map(async r=>({...r,art:r.art && await kit.art(r.art)})))
    return {text,rows:list,suffix,source,most:Math.max(...rows.map(r=>r.value))}
  },
  draw(stage,{text,rows,suffix,source,most},t,kit) {
    const {theme}=kit,h=108,gap=26,top=360,x=130,wide=1660
    kit.sky(stage,t,{lively:.18})
    kit.veil(stage,960,560,1500,640,.75)
    ink(stage,theme,text,x,200,{size:fit('display',text,106,1660),t,at:.02,align:'left'})
    rows.forEach((row,i)=>{
      const age=t-kit.beat*(1+i*.5),p=clamp(spring(age,.95,.78),0,1.04),y=top+i*(h+gap)
      if(age<=0) return
      const w=Math.max(h,wide*row.value/most*p),fill=i ? mix(theme.accent,theme.paper,.72+.05*i) : theme.accent
      stage.shadow(x,y,w,h,24,{dy:10,blur:16,alpha:i ? .1 : .3,color:theme.shade})
      stage.box(x,y,w,h,24,fill)
      const color=i ? theme.ink : theme.onAccent
      row.art?.draw(stage,x+56,y+h/2,48,{color})
      stage.faded(span(age,.05,.25),()=>stage.text(row.name,x+(row.art ? 100 : 40),y+h/2,{font:'text',size:44,color,align:'left'}))
      const value=thousands(row.value*easeOut(span(age,0,.85)))+suffix,vs=54,vw=measure('display',value,vs)
      const inside=w>measure('text',row.name,44)+vw+140
      stage.text(value,inside ? x+w-40 : x+w+30,y+h/2,{size:vs,color:inside ? color : theme.ink,align:inside ? 'right' : 'left'})
    })
    if(source) ink(stage,theme,source,x,top+rows.length*(h+gap)+36,{font:'mono',size:27,color:theme.muted,t,at:kit.beat*(1.5+rows.length*.5),align:'left',step:.004})
  },
  cues:({rows},kit)=>[['pok',.02,-9],...rows.flatMap((_,i)=>[['flick',kit.beat*(1+i*.5)+.04,-23],['drip',kit.beat*(1+i*.5)+.3]])]
}
