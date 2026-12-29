// Small pictures of a product, all drawn in a frame of 320×220 so that a scene can use them at any size.
import {alpha,chance,easeOut,mix,span,spring} from './motion.mjs'
import {fit,measure} from './stage.mjs'
import {caret,sheet} from './parts.mjs'

export const CARD={w:320,h:220,r:18}
const BLACK='#101014'

const bar=(s,x,y,w,h,color,a=1)=>s.box(x,y,w,h,h/2,color,a)
const title=(s,th,str,x=22,y=30,size=15,color=th.ink)=>s.text(str,x,y,{font:'text',size:fit('text',str,size,276),color,align:'left'})
const window_=(s,th,color=th.faint)=>[0,1,2].forEach(i=>s.disc(20+i*13,18,3.8,color))

/** Lines of a terminal or an editor. A leading "$" is a prompt, "✓" a result, "#" a comment. */
function mono(s,th,lines,t,{x=20,y=48,size=11.5,lead=20,width=284,color='#e9e9ee',rate=60}={}) {
  let left=t*rate
  lines.forEach((line,i)=>{
    if(left<=0) return
    const shown=line.slice(0,Math.ceil(left)),mark=line[0],scaled=fit('mono',line,size,width)
    left-=mark==='$' ? line.length : 9
    const tone=mark==='#' ? alpha(color,.5) : mark==='✓' ? '#4ade80' : mark==='›' ? th.accent : color
    if(mark==='✓') {
      s.stroke([[x+1,y+i*lead],[x+4,y+3+i*lead],[x+9,y-4+i*lead]],1.7,tone)
      s.text(shown.slice(1).trim(),x+18,y+i*lead,{font:'mono',size:scaled,color,align:'left'})
    } else s.text(shown,x,y+i*lead,{font:'mono',size:scaled,color:tone,align:'left'})
  })
}

export const KINDS={
  icon(s,th,{art,label},t) {
    art.draw(s,160,label ? 90 : 110,112,{color:th.accent,play:t})
    if(label) s.text(label,160,184,{font:'text',size:fit('text',label,25,280),color:th.muted})
  },
  image(s,th,{art}) {
    s.picture(art.image,0,0,320,220)
  },
  text(s,th,{text,color}) {
    s.text(text,160,110,{size:fit('display',text,64,264),color:color??th.ink})
  },
  stat(s,th,{value,label}) {
    s.text(value,160,94,{size:fit('display',value,72,270),color:th.accent})
    s.text(label,160,160,{font:'text',size:fit('text',label,19,270),color:th.muted})
  },
  list(s,th,{title:name,rows},t) {
    title(s,th,name)
    rows.slice(0,5).forEach((row,i)=>{
      const p=easeOut(span(t,i*.07,i*.07+.3)),y=62+i*31
      s.faded(p,()=>{
        s.box(20,y-12,280,25,8,th.faint,.55)
        s.disc(34,y+.5,3.6,th.accent)
        s.text(row,48,y+.5,{font:'text',size:fit('text',row,12.5,240),color:th.ink,align:'left'})
      })
    })
  },
  link(s,th,{title:name,host,art}) {
    s.box(20,20,34,34,10,th.tint)
    if(art) art.draw(s,37,37,20,{color:th.accent})
    else s.text(name.replace(/^@/,'')[0].toUpperCase(),37,37,{font:'text',size:17,color:th.accent})
    s.text(host,64,37,{font:'text',size:fit('text',host,13,230),color:th.muted,align:'left'})
    const words=name.split(' '),lines=['']
    for(const w of words) if(measure('display',`${lines.at(-1)} ${w}`,25)>280) lines.push(w);else lines[lines.length-1]=`${lines.at(-1)} ${w}`.trim()
    lines.slice(0,3).forEach((l,i)=>s.text(l,20,90+i*32,{size:fit('display',l,25,280),color:th.ink,align:'left'}))
  },
  terminal(s,th,{lines},t) {
    s.box(0,0,320,220,0,BLACK)
    window_(s,th,'#3a3a42')
    mono(s,th,lines,t)
  },
  code(s,th,{title:name,lines},t) {
    if(name) s.text(name,22,24,{font:'mono',size:11,color:th.muted,align:'left'})
    mono(s,th,lines,t,{y:name ? 56 : 34,color:th.ink,rate:90})
  },
  email(s,th,{subject,from='',action='Open'},t) {
    s.box(0,0,320,58,0,th.tint)
    s.disc(34,29,14,th.accent)
    s.stroke([[27,25],[34,31],[41,25]],2,th.onAccent)
    title(s,th,subject,60,22,14)
    s.text(from,60,40,{font:'text',size:fit('text',from,11,244),color:th.muted,align:'left'})
    ;[250,276,196].forEach((w,i)=>bar(s,22,82+i*18,w*easeOut(span(t,i*.06,.35+i*.06)),8,th.faint))
    s.box(22,150,easeOut(span(t,.15,.45))*(measure('text',action,14)+40),38,10,th.accent)
    s.faded(span(t,.3,.45),()=>s.text(action,42,169,{font:'text',size:14,color:th.onAccent,align:'left'}))
  },
  pdf(s,th,{title:name='Invoice'},t) {
    s.box(0,0,320,220,0,th.tint)
    s.shadow(92,18,136,196,4,{dy:6,blur:10,alpha:.22,color:th.shade})
    s.box(92,18,136,220,4,'#ffffff')
    s.text(name,106,42,{size:15,color:BLACK,align:'left'})
    s.disc(212,41,6,th.accent)
    ;[70,54].forEach((w,i)=>bar(s,106,62+i*10,w,5,'#d9d9df'))
    for(let i=0;i<5;i++) {
      const p=easeOut(span(t,i*.06,i*.06+.3))
      s.box(106,92+i*20,108*p,14,2,i ? '#f3f3f6' : mix('#ffffff',th.accent,.22))
      bar(s,111,97+i*20,(28+22*chance(i,3))*p,4,i ? '#c4c4cc' : th.accent)
      bar(s,190,97+i*20,18*p,4,i ? '#c4c4cc' : th.accent)
    }
  },
  chart(s,th,{title:name,values=[.35,.5,.42,.66,.58,.8,1]},t) {
    if(name) title(s,th,name)
    const w=276/values.length
    values.forEach((v,i)=>{
      const h=(name ? 128 : 160)*v*Math.max(0,spring(t-i*.035,2.4,.6))
      s.box(22+i*w+3,196-h,w-6,h,6,i===values.length-1 ? th.accent : mix(th.accent,th.card,.62))
    })
  },
  chat(s,th,{lines=[]},t) {
    lines.slice(0,3).forEach((line,i)=>{
      const p=spring(t-i*.16,2.8,.62),mine=i%2===0,size=fit('text',line,14,220),w=measure('text',line,size)+30
      if(p>0) s.at(mine ? 298 : 22,44+i*58,p,()=>{
        s.box(mine ? -w : 0,-19,w,38,15,mine ? th.accent : th.faint)
        s.text(line,mine ? -w/2 : w/2,0,{font:'text',size,color:mine ? th.onAccent : th.ink})
      })
    })
  },
  shader(s,th,spec,t) {
    s.box(0,0,320,220,0,mix(th.accent,'#000000',.35))
    s.layer(on=>{
      for(let i=0;i<6;i++) {
        const a=t*(1.1+.3*i)+i*1.9
        on.disc(160+Math.cos(a)*(70+i*16),110+Math.sin(a*1.3)*(40+i*10),58-i*4,[th.accent,th.second,'#ffffff'][i%3],.75)
      }
    },{blur:18})
  },
  form(s,th,{fields=['Name','Email'],action='Submit'},t) {
    fields.slice(0,2).forEach((name,i)=>{
      const y=26+i*58
      s.text(name,22,y,{font:'text',size:12,color:th.muted,align:'left'})
      s.outline(22,y+12,276,32,9,i===0 ? 2 : 1.4,i===0 ? th.accent : th.line)
      bar(s,34,y+25,(90+50*i)*easeOut(span(t,i*.12,.4+i*.12)),7,th.ink,.55)
    })
    s.box(22,156,276,38,10,th.accent)
    s.text(action,160,175,{font:'text',size:15,color:th.onAccent})
  },
  editor(s,th,{title:name='Release notes'},t) {
    s.box(18,16,284,30,9,th.faint,.6)
    ;['B','I','U','S'].forEach((c,i)=>s.text(c,38+i*26,31,{font:'text',size:14,color:i===0 ? th.accent : th.muted}))
    title(s,th,name,22,74,22)
    s.box(20,97,170*easeOut(span(t,.1,.4)),18,3,th.accent,.24)
    ;[262,280,214].forEach((w,i)=>bar(s,22,102+i*24,w*easeOut(span(t,i*.07,.35+i*.07)),8,th.ink,.2))
    caret(s,th,240,154,18,t,false)
  },
  video(s,th,spec,t) {
    s.box(0,0,320,220,0,BLACK)
    const p=t*.45%1,x=60+200*p,y=96-Math.abs(Math.sin(p*Math.PI*3))*52*(1-p*.6)
    for(let i=1;i<6;i++) {
      const q=Math.max(0,p-i*.016)
      s.disc(60+200*q,96-Math.abs(Math.sin(q*Math.PI*3))*52*(1-q*.6),13,th.accent,.16-.025*i)
    }
    s.disc(x,y,13,th.accent)
    bar(s,40,110,240,2,'#33333b')
    for(let row=0;row<2;row++) {
      s.box(20,144+row*28,280,20,6,'#1f1f26')
      s.box(20+(row ? 90 : 0),144+row*28,row ? 150 : 176,20,6,row ? th.second : th.accent,.85)
    }
    s.box(20+280*p,136,2,64,1,'#ffffff')
  },
  diagram(s,th,{nodes=['MDX','Motion','Docs']},t) {
    const at=[[70,60],[250,60],[160,162]]
    ;[[0,1],[1,2],[2,0]].forEach(([a,b],i)=>{
      const p=easeOut(span(t,.12+i*.12,.42+i*.12)),[x1,y1]=at[a],[x2,y2]=at[b]
      if(p>0) s.stroke([[x1,y1],[x1+(x2-x1)*p,y1+(y2-y1)*p]],2,th.muted)
    })
    nodes.slice(0,3).forEach((name,i)=>{
      const [x,y]=at[i],w=Math.max(84,measure('mono',name,13)+28)
      s.box(x-w/2,y-19,w,38,4,th.card)
      s.outline(x-w/2,y-19,w,38,4,2,i===1 ? th.accent : th.ink)
      s.text(name,x,y,{font:'mono',size:13,color:th.ink})
    })
  },
  folder(s,th,{name,count,art}) {
    s.box(0,0,320,220,0,th.tint)
    s.box(26,44,120,40,12,mix(th.accent,'#000000',.12))
    s.box(26,62,268,136,14,mix(th.accent,'#000000',.12))
    s.box(38,54,244,100,8,'#ffffff')
    ;[180,150].forEach((w,i)=>bar(s,52,68+i*14,w,6,'#d9d9df'))
    s.box(20,86,280,116,16,th.accent)
    s.text(name,160,count ? 130 : 144,{font:'text',size:fit('text',name,24,246),color:th.onAccent})
    if(count) s.text(count,160,166,{font:'mono',size:fit('mono',count,15,240),color:alpha(th.onAccent,.75)})
    if(art) art.draw(s,270,112,20,{color:th.onAccent})
  },
  sound(s,th,{art,label},t) {
    if(art) art.draw(s,160,74,74,{color:th.accent,play:t})
    for(let i=0;i<25;i++) {
      const d=Math.abs(i-12)/12,h=8+50*(1-d)*Math.abs(Math.sin(t*9+i*.9))*Math.exp(-t*.8)+4*chance(i)
      s.box(36+i*10,152-h/2,5,h,2.5,th.accent,.35+.65*(1-d))
    }
    if(label) s.text(label,160,200,{font:'text',size:14,color:th.muted})
  }
}

/** Paints a card with its middle at (x, y), `width` wide. */
export function drawCard(stage,theme,card,x,y,width,t,{turn=0,lift=1,alpha:a=1}={}) {
  if(width<2 || a<=0) return
  stage.faded(a,()=>stage.at(x,y,width/CARD.w,()=>{
    sheet(stage,theme,-CARD.w/2,-CARD.h/2,CARD.w,CARD.h,CARD.r,{lift:lift*.55})
    stage.within(-CARD.w/2,-CARD.h/2,CARD.w,CARD.h,CARD.r,()=>stage.at(-CARD.w/2,-CARD.h/2,1,()=>KINDS[card.kind](stage,theme,card,Math.max(0,t))))
    stage.outline(-CARD.w/2,-CARD.h/2,CARD.w,CARD.h,CARD.r,1.2,theme.line,.8)
  },turn))
}
export const cardHeight=width=>width*CARD.h/CARD.w
