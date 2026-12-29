// A long list turns past one line of focus, a name on every half beat.
import {clamp,mix,spring} from '../motion.mjs'
import {ink} from '../parts.mjs'
import {fit,measure} from '../stage.mjs'

export default {
  beats:({rows})=>Math.ceil(rows.length/2+1.5),
  async setup({rows,title,every=.5},kit) {
    const list=rows.map(r=>typeof r==='string' ? {name:r} : r)
    return {rows:list,title,step:every*kit.beat,size:Math.min(...list.map(r=>fit('display',r.name,132,rows.some(o=>o.note) ? 740 : 1040)))}
  },
  draw(stage,{rows,title,step,size},t,kit) {
    const {theme}=kit,lead=size*1.42,x=title ? 740 : 360
    kit.sky(stage,t,{lively:.2})
    if(!title) kit.veil(stage,960,540,1200,560,.6)
    // Each turn of the wheel is a small spring of its own.
    let place=0
    for(let i=1;i<rows.length;i++) place+=spring(t-.35-i*step,3,.62)
    stage.box(x-44,540-size*.62,9,size*1.24,4.5,theme.accent)
    rows.forEach((row,i)=>{
      const off=i-place,far=Math.abs(off)
      if(far>4.2) return
      const near=clamp(1-far),y=540+off*lead*(1-.035*far)
      stage.text(row.name,x+near*14,y,{size:size*(1-.07*Math.min(far,3)),color:mix(mix(theme.ink,theme.paper,.6),theme.accent,near),align:'left',alpha:clamp(1.12-far*.26)})
      if(row.note && near>.02) stage.text(row.note,1830,540+off*lead,{font:'text',size:fit('text',row.note,48,1830-60-x-measure('display',row.name,size)),color:theme.muted,align:'right',alpha:near**2})
    })
    if(title) {
      const lines=title.split('\n'),ts=Math.min(...lines.map(l=>fit('display',l,104,540)))
      lines.forEach((l,i)=>ink(stage,theme,l,120,540+(i-(lines.length-1)/2)*ts*1.05,{size:ts,t,at:.02+i*.12,align:'left'}))
    }
  },
  cues:({rows,step})=>[['pok',.02,-8],...rows.slice(1).map((_,i)=>[i%4===3 ? 'cog' : 'tick',.38+(i+1)*step,i%4===3 ? -17 : -21])]
}
