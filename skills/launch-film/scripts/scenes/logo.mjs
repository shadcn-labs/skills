// The mark makes itself, moves over, and the name comes out from behind it. Then nothing moves.
import {chance,clamp,easeOut,lerp,mix,span,spring} from '../motion.mjs'
import {ink} from '../parts.mjs'
import {fit,measure,onSheet,Stage} from '../stage.mjs'

const BLOCKS=22
export default {
  beats:9,
  async setup({reveal='rise',tagline,url},kit) {
    const name=kit.brand.name,size=fit('display',name,156,1560-kit.markWidth(156)*1.35)
    return {reveal,name,tagline,url:url ?? kit.brand.url,size,made:reveal==='draw' ? 2*kit.beat : 1.5*kit.beat,move:2.5*kit.beat}
  },
  rush:({move},t)=>t>move && t<move+.2 ? 4 : 1,
  draw(stage,{reveal,name,tagline,url,size,made,move},t,kit) {
    const {theme}=kit,p=spring(t-move,1.25,.8),y=url||tagline ? 505 : 540
    kit.sky(stage,t,{pattern:false})
    const {ctx}=stage,glow=ctx.createRadialGradient(960,500,0,960,500,900)
    glow.addColorStop(0,mix(theme.paper,theme.accent,theme.dark ? .1 : .03));glow.addColorStop(1,theme.paper+'00')
    ctx.fillStyle=glow
    ctx.fillRect(0,0,1920,1080)
    const small=size*1.02,big=330,m=kit.markWidth(small),w=measure('display',name,size),g=size*.3,total=m+g+w
    const x=lerp(960,960-total/2+m/2,p),h=lerp(big,small,clamp(p,0,1.02)),cy=lerp(540,y,p)
    if(reveal==='draw' && t<made+.3) {
      const filled=span(t,made-.08,made+.22)
      kit.mark(stage,x,cy,h,{traced:1-(1-span(t,-.12,made))**1.7})
      stage.faded(filled,()=>kit.mark(stage,x,cy,h))
    } else if(reveal==='pixels' && t<made+.1) {
      const box=big*1.3
      onSheet(ctx.canvas.width,ctx.canvas.height,above=>{
        above.setTransform(ctx.getTransform())
        kit.mark(new Stage(above),x,cy,h)
        const s=box/BLOCKS,k=stage.scale
        for(let r=0;r<BLOCKS;r++) for(let c=0;c<BLOCKS;c++) {
          const at=made*(.72*(Math.hypot(c-BLOCKS/2,r-BLOCKS/2)/BLOCKS*.8+.45*chance(c,r))),q=span(t,at-.09,at)
          if(!q) continue
          const bx=x-box/2+c*s,by=cy-box/2+r*s,sx=Math.round(bx*k),sy=Math.round(by*k),sw=Math.round((bx+s)*k)-sx,sh=Math.round((by+s)*k)-sy
          ctx.save()
          ctx.setTransform(1,0,0,1,0,0)
          ctx.globalAlpha=q
          ctx.drawImage(above.canvas,sx,sy,sw,sh,sx,sy,sw,sh)
          ctx.restore()
        }
      })
    } else {
      const q=reveal==='rise' ? spring(t+.06,1.7,.52) : 1
      kit.mark(stage,x,cy+(1-q)*260,h*Math.max(0,q),{turn:(1-q)*-24})
    }
    const from=x+m/2+g
    if(p>0) stage.text(name,from,cy,{size,color:theme.ink,align:'left',each:i=>{
      const age=t-move-.05-i*.022,q=easeOut(span(age,0,.34))
      return {alpha:q,dx:(1-q)*-size*.5,blur:(1-q)*6,color:mix(theme.accent,theme.ink,span(age,.1,.55))}
    }})
    const under=move+1.5*kit.beat,line=tagline ?? url
    if(line) ink(stage,theme,line,960,y+size*.98,{font:tagline ? 'display' : 'text',size:fit(tagline ? 'display' : 'text',line,tagline ? 64 : 56,1560),color:tagline ? theme.ink : theme.muted,t,at:under,step:.008})
    if(tagline && url) ink(stage,theme,url,960,y+size*.98+98,{font:'text',size:46,color:theme.muted,t,at:under+kit.beat*.5,step:.006})
  },
  cues:({reveal,made,move},kit)=>[['swoop',.06,-20],...(reveal==='rise' ? [['bup',.05,-7]] : Array.from({length:12},(_,i)=>['tick',.06+made*i/12,-26+i*.5])),['snap',made,-16],['sweep',move+.07,-22],['pok',move+.02,-10],['tap',move+1.5*kit.beat,-18]]
}
