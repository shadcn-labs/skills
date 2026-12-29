// Something is typed and sent; the answer comes in rows. With `terminal`, a command and its output.
import {clamp,easeOut,lerp,luminance,mix,span,spring} from '../motion.mjs'
import {caret,ink,sheet} from '../parts.mjs'
import {fit,measure} from '../stage.mjs'

const BLACK='#0e0e12'
export default {
  beats:8,
  async setup({text,rows=[],button='Send',terminal=false,sign='$',title,typed=.42},kit) {
    const made=await Promise.all(rows.map(async r=>typeof r==='string' ? {name:r} : {...r,art:r.art && await kit.art(r.art)}))
    const start=.25*kit.beat,done=Math.max(start+.4,Math.round(kit.beats*typed*2)/2*kit.beat)
    return {text,rows:made,button,terminal,sign,title,start,done,sent:done+kit.beat/2,step:Math.min(kit.beat/2,(kit.beats*kit.beat-done-kit.beat*2)/Math.max(1,rows.length))}
  },
  shown:({text,start,done},t)=>text.slice(0,Math.floor(clamp((t-start)/(done-start))*text.length)),
  draw(stage,st,t,kit) {
    kit.sky(stage,t,{lively:.24})
    if(st.terminal) return this.shell(stage,st,t,kit)
    const {theme}=kit,{rows,button,sent,step,title}=st,p=spring(t+.05,1.8,.66),up=rows.length ? spring(t-sent-.05,1.6,.72) : 0
    const count=Math.min(4,rows.length),w=1500,h=164,x=210,y=lerp(title ? 600 : 540,540+(title ? 70 : 0)-(count*142+30)/2,up)-h/2
    if(title) ink(stage,theme,title,960,y-124,{size:fit('display',title,130,1600),t,at:.02})
    const size=fit('text',st.text,62,w-390),str=this.shown(st,t),press=Math.exp(-Math.max(0,t-sent)*9)*(t>sent ? 1 : 0)
    stage.at(960,y+h/2,.9+.1*p,()=>stage.at(-960,-y-h/2,1,()=>{
      sheet(stage,theme,x,y,w,h,48)
      stage.text(str,x+56,y+h/2,{font:'text',size,color:theme.ink,align:'left'})
      if(t<sent) caret(stage,theme,x+61+measure('text',str,size),y+h/2,size,t,t<st.done)
      const bw=measure('text',button,46)+92,ready=span(t,st.done-.05,st.done+.12)
      stage.at(x+w-30-bw/2,y+h/2,1-.09*press,()=>{
        stage.box(-bw/2,-52,bw,104,34,mix(theme.faint,theme.accent,ready))
        stage.text(button,0,0,{font:'text',size:46,color:mix(theme.muted,theme.onAccent,ready)})
      })
    }))
    rows.slice(0,4).forEach((row,i)=>{
      const age=t-sent-.12-i*step,q=spring(age,2,.66)
      if(age<=0) return
      const ry=y+h+30+i*142+(1-q)*60
      stage.faded(easeOut(span(age,0,.18)),()=>{
        sheet(stage,theme,x,ry,w,122,34,{lift:.5})
        const left=row.art ? 112 : 50
        row.art?.draw(stage,x+62,ry+61,54,{color:theme.ink})
        ink(stage,theme,row.name,x+left,ry+61,{size:50,font:'text',t:age,align:'left'})
        if(row.value) {
          const rs=fit('mono',row.value,40,600)
          stage.text(row.value,x+w-50,ry+61,{font:'mono',size:rs,color:i===0 ? theme.accent : theme.muted,align:'right',alpha:span(age,.1,.3)})
        }
      })
    })
  },
  shell(stage,st,t,kit) {
    const {theme}=kit,{rows,sent,step,title,sign}=st,bright=luminance(theme.accent)<.25 ? mix(theme.accent,'#ffffff',.5) : theme.accent,w=1560,all=`${sign} ${st.text}`,whole=fit('mono',all,54,w-130),size=whole<44 ? 48 : whole
    // A long command breaks after a space or a slash, as a person would break it.
    const per=Math.floor((w-130)/measure('mono','M',size)),wrapped=[]
    for(let rest=all;rest;) {
      let cut=rest.length<=per ? rest.length : Math.max(rest.lastIndexOf(' ',per-1),rest.lastIndexOf('/',per-1))+1
      if(cut<1) cut=per
      wrapped.push(rest.slice(0,cut))
      rest=rest.slice(cut)
    }
    const lead=size*1.6,h=Math.max(430,150+(wrapped.length+rows.length)*lead+44),y=540-h/2+(title ? 76 : 0),x=960-w/2,p=spring(t+.05,1.7,.68)
    if(title) ink(stage,theme,title,960,y-104,{size:fit('display',title,116,1500),t,at:.02})
    stage.at(960,y+h/2,.92+.08*p,()=>stage.at(-960,-y-h/2,1,()=>{
      sheet(stage,theme,x,y,w,h,36,{fill:BLACK})
      for(let i=0;i<3;i++) stage.disc(x+48+i*34,y+46,9.5,'#34343c')
      let left=sign.length+1+this.shown(st,t).length
      wrapped.forEach((line,i)=>{
        const str=line.slice(0,Math.max(0,left)),ly=y+124+i*lead,ends=left<=line.length && left>0
        left-=line.length
        if(!str) return
        const wide=stage.text(str,x+64,ly,{font:'mono',size,color:'#f3f3f6',align:'left',each:i ? undefined : k=>k<sign.length ? {color:bright} : undefined})
        if(t<sent && ends) caret(stage,{accent:bright},x+70+wide,ly,size,t,t<st.done)
      })
      rows.forEach((row,i)=>{
        const age=t-sent-i*step,ly=y+124+(wrapped.length+i)*lead+18
        if(age<=0) return
        stage.faded(span(age,0,.1),()=>{
          stage.at(x+82,ly,spring(age,2.6,.5),()=>stage.stroke([[-13,0],[-4,9],[14,-10]],6,'#4ade80'))
          const room=w-190-(row.value ? 430 : 0)
          stage.text(row.name,x+122,ly,{font:'mono',size:fit('mono',row.name,size*.92,room),color:'#f3f3f6',align:'left'})
          if(row.value) stage.text(row.value,x+w-64,ly,{font:'mono',size:fit('mono',row.value,size*.8,410),color:'#8d8d98',align:'right'})
        })
      })
    }))
    // What the command brought in jumps out of the window.
    rows.forEach((row,i)=>{
      const age=t-sent-i*step-.12,q=spring(age,1.7,.5)
      if(!row.art || q<=0) return
      stage.at(x+w-190,y+h-70,q,()=>{
        sheet(stage,theme,-150,-150,300,300,62,{lift:1.1})
        row.art.draw(stage,0,0,170,{color:theme.accent,play:age%.9})
      },8*(1-q)-4)
    })
  },
  cues({text,rows,start,done,sent,step}) {
    const strokes=Math.min(Math.round((done-start)*13),text.length)
    return [...Array.from({length:strokes},(_,i)=>['key',start+(done-start)*i/strokes,-27+(i%3)*2]),['click',sent],['flick',sent+.03],
      ...rows.map((_,i)=>['drip',sent+.13+i*step])]
  }
}
