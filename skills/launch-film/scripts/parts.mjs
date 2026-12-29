// What the scenes share: words that dry like ink, pointers, tiles and selection marks.
import {clamp,easeOut,luminance,mix,span,spring} from './motion.mjs'
import {measure} from './stage.mjs'

/** A line that arrives in the accent colour, a little soft, and dries to ink letter by letter. */
export function ink(stage,theme,str,x,y,{t,at=0,step=.016,lasts=.42,color=theme.ink,wet=theme.accent,alpha=1,size,again=false,...style}) {
  if(t<at) return
  // A word that is already on screen gets wet `again` without coming in a second time.
  const age=t-at,solid=again ? 1 : .45+.55*span(age,0,.16),rise=again ? 0 : (1-easeOut(span(age,0,.28)))*size*.16
  stage.text(str,x,y+rise,{size,...style,color,alpha:alpha*solid,
    each:age>.12+str.length*step+lasts ? undefined : i=>{
      const damp=clamp(1-(age-.12-i*step)/lasts)
      return {color:mix(color,wet,damp),blur:1.5*damp}
    }})
}

/** Splits "Icons that {mark} move" into words and tokens. */
export const tokens=str=>str.split(/\s+/).filter(Boolean).map(word=>{
  const name=word.match(/^\{([\w-]+)\}$/)?.[1]
  return name ? {name} : {word}
})

/**
 * A centred line that grows as its words arrive. Each piece is {word, at} or {width, at, draw}. Returns where it stands.
 */
export function sentence(stage,theme,pieces,x,y,{size,t,font='display',gap=.27,...style}) {
  const sized=pieces.map(p=>({...p,w:p.word===undefined ? p.width : measure(font,p.word,size),room:easeOut(span(t,p.at-.03,p.at+.16))}))
  const total=sized.reduce((sum,p,i)=>sum+(p.w+(i ? gap*size : 0))*p.room,0)
  let pen=x-total/2
  sized.forEach((p,i)=>{
    if(i) pen+=gap*size*p.room
    if(p.word===undefined) { if(t>=p.at) p.draw(pen+p.w/2,y,t-p.at) }
    else ink(stage,theme,p.word,pen,y,{size,t,at:p.at,font,align:'left',...style,...p.style})
    pen+=p.w*p.room
  })
  return {x:x-total/2,width:total}
}

/** Four small squares round something that is selected. */
export function corners(stage,theme,x,y,w,h,{size=9,color=theme.muted,alpha=1}={}) {
  for(const cx of [x,x+w]) for(const cy of [y,y+h]) stage.box(cx-size/2,cy-size/2,size,size,1,color,alpha)
}
/** The frame of a design tool, with handles. */
export function handles(stage,theme,x,y,w,h,{alpha=1,line=3}={}) {
  stage.faded(alpha,()=>{
    stage.outline(x,y,w,h,0,line,theme.accent)
    for(const cx of [x,x+w]) for(const cy of [y,y+h]) {
      stage.box(cx-9,cy-9,18,18,3,theme.accent)
      stage.box(cx-6,cy-6,12,12,1,theme.paper)
    }
  })
}

const ARROW=[[0,0],[0,29],[7.6,22.4],[12.6,33.6],[18.4,31],[13.5,20.2],[23,20.2]]
/** The tip is at (x, y). `press` runs from 0 to 1. */
export function pointer(stage,theme,x,y,{scale=1.7,color=theme.dark ? '#ffffff' : '#0b0b0f',label,press=0,alpha=1,labelSize=24}={}) {
  stage.faded(alpha,()=>stage.at(x,y,scale*(1-.14*press),()=>{
    const {ctx}=stage
    ctx.beginPath()
    ARROW.forEach(([px,py],i)=>i ? ctx.lineTo(px,py) : ctx.moveTo(px,py))
    ctx.closePath()
    ctx.shadowColor='rgba(0,0,0,.28)'
    ctx.shadowBlur=9*stage.scale
    ctx.shadowOffsetY=4*stage.scale
    ctx.lineJoin='round'
    ctx.lineWidth=4.5
    ctx.strokeStyle=luminance(color)>.8 ? '#0b0b0f' : '#ffffff'
    ctx.stroke()
    ctx.shadowColor='transparent'
    ctx.fillStyle=color
    ctx.fill()
    if(!label) return
    const size=labelSize/scale,w=measure('text',label,size)+size*1.3,h=size*1.85
    stage.shadow(22,30,w,h,h*.32,{dy:4,blur:8,alpha:.25,color:theme.shade})
    stage.box(22,30,w,h,h*.32,color)
    stage.text(label,22+w/2,30+h/2,{font:'text',size,color:luminance(color)>.4 ? '#0b0b0f' : '#ffffff'})
  }))
}

/** A round tile with art on it. */
export function disc(stage,theme,x,y,r,art,{tint,play,fill=theme.card,ratio=1.02}={}) {
  stage.shadow(x-r,y-r,2*r,2*r,r,{dy:r*.2,blur:r*.32,alpha:theme.dark ? .5 : .28,color:theme.shade})
  stage.disc(x,y,r,mix(theme.accent,theme.paper,.35))
  stage.disc(x,y,r-Math.max(1.2,r*.028),fill)
  art?.draw(stage,x,y,r*ratio,{color:theme.ink,tint,play})
}

export function pill(stage,theme,str,x,y,{size=30,fill=theme.accent,color=theme.onAccent,font='text',pad=.75,shadow=.22}={}) {
  const w=measure(font,str,size)+size*pad*2,h=size*1.95
  if(shadow) stage.shadow(x-w/2,y-h/2,w,h,h/2,{dy:8,blur:14,alpha:shadow,color:theme.shade})
  stage.box(x-w/2,y-h/2,w,h,h/2,fill)
  stage.text(str,x,y,{font,size,color})
  return w
}

export const caret=(stage,theme,x,y,size,t,busy=true)=>
  stage.box(x,y-size*.6,Math.max(3,size*.065),size*1.2,2,theme.accent,busy || t%1<.55 ? 1 : 0)

/** A raised sheet that everything product-like sits on. */
export function sheet(stage,theme,x,y,w,h,r=26,{fill=theme.card,lift=1}={}) {
  stage.shadow(x,y,w,h,r,{dy:26*lift,blur:44*lift,alpha:theme.dark ? .6 : .2,color:theme.shade})
  stage.shadow(x,y,w,h,r,{dy:3*lift,blur:5*lift,alpha:theme.dark ? .4 : .1,color:theme.shade})
  stage.box(x,y,w,h,r,fill)
  stage.outline(x,y,w,h,r,1.4,theme.line,theme.dark ? 1 : .8)
}

export const pop=(t,hz=2.6,damp=.55)=>Math.max(0,spring(t,hz,damp))
/** 22669 becomes "22,669". */
export const thousands=n=>Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g,',')
