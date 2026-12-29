// Words on a tinted panel, one piece of the product beside them.
import {drawCard} from '../cards.mjs'
import {spring} from '../motion.mjs'
import {ink,tokens} from '../parts.mjs'
import {fit,measure} from '../stage.mjs'

export default {
  beats:6,
  async setup({lines,card,flip=false},kit) {
    let at=.5*kit.beat
    const rows=lines.map(line=>tokens(line).map(p=>{ const w={...p,at};at+=kit.beat/2;return w }))
    return {rows,flip,card:await kit.card(card),size:Math.min(...lines.map(l=>fit('display',l,118,800)))}
  },
  rush:(_,t)=>t<.18 ? 4 : 1,
  draw(stage,{rows,size,card,flip},t,kit) {
    const {theme}=kit,open=spring(t+.02,1.5,.72),{ctx}=stage
    ctx.fillStyle=theme.sky[0]
    ctx.fillRect(0,0,1920,1080)
    const seam=960*open
    ctx.save()
    ctx.beginPath()
    ctx.rect(flip ? 1920-seam : 0,0,seam,1080)
    ctx.clip()
    ctx.fillStyle=theme.tint
    ctx.fillRect(0,0,1920,1080)
    stage.faded(.75,()=>kit.surface(stage,t,{lively:.36}))
    kit.veil(stage,flip ? 1440 : 480,540,620,300,.5,theme.tint)
    ctx.restore()
    const middle=(flip ? 1440 : 480),lead=size*1.02
    rows.forEach((row,i)=>{
      const y=540+(i-(rows.length-1)/2)*lead,gap=size*.27
      let x=middle-(row.reduce((sum,p)=>sum+measure('display',p.word,size),0)+gap*(row.length-1))/2
      for(const p of row) {
        ink(stage,theme,p.word,x,y,{size,t,at:p.at,align:'left'})
        x+=measure('display',p.word,size)+gap
      }
    })
    const p=spring(t-.12,1.5,.66)
    drawCard(stage,theme,card,(flip ? 480 : 1440)+(1-p)*(flip ? -500 : 500),540+Math.sin(t*1.1)*7,760,t-.3,{turn:(1-p)*8,lift:1.2})
  },
  cues:({rows})=>[['sweep',.06],['card',.2],...rows.flat().map((p,i)=>['tap',p.at+.01,i ? -15 : -12])]
}
