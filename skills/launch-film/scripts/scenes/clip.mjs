// A prompt is typed, and the picture it made fills the screen. `frames` is a folder of numbered images.
import {readdirSync} from 'node:fs'
import {join} from 'node:path'
import {clamp,easeInOut,lerp,span,spring} from '../motion.mjs'
import {caret,ink,pill,sheet} from '../parts.mjs'
import {fit,measure} from '../stage.mjs'

export default {
  beats:10,
  async setup({prompt,frames,rate=30,credit,label='Prompt',text},kit) {
    const folder=kit.file(frames),files=readdirSync(folder).filter(f=>/\.(?:jpe?g|png|webp)$/i.test(f)).sort().map(f=>join(folder,f))
    const words=prompt.split(' '),lines=['']
    for(const w of words) if(measure('mono',`${lines.at(-1)} ${w}`,54)>1180) lines.push(w);else lines[lines.length-1]=`${lines.at(-1)} ${w}`.trim()
    return {files,rate,credit,label,text,lines,length:prompt.length,done:3.5*kit.beat,open:4*kit.beat}
  },
  // Only the picture of this frame is in memory.
  async prepare(st,t,kit) {
    const age=t-st.open
    st.now=age<0 ? undefined : await kit.art(st.files[Math.floor(age*st.rate)%st.files.length],true)
  },
  rush:({open},t)=>t>open && t<open+.2 ? 4 : 1,
  draw(stage,st,t,kit) {
    const {theme}=kit,{lines,label,credit,text,open,done}=st,p=spring(t+.05,1.8,.68)
    kit.sky(stage,t,{lively:.22})
    const lead=84,h=176+lines.length*lead,y=540-h/2
    stage.at(960,540,.92+.08*p,()=>stage.at(-960,-540,1,()=>{
      sheet(stage,theme,310,y,1300,h,40)
      stage.text(label,370,y+62,{font:'text',size:38,color:theme.muted,align:'left'})
      let left=Math.floor(clamp((t-.15)/(done-.15))*st.length)
      lines.forEach((line,i)=>{
        const str=line.slice(0,Math.max(0,left)),ly=y+142+i*lead
        left-=line.length+1
        if(!str && i) return
        const wide=stage.text(str,370,ly,{font:'mono',size:54,color:theme.ink,align:'left'})
        if(left<=0 && left>-line.length-2) caret(stage,theme,376+wide,ly,54,t,t<done)
      })
    }))
    if(!st.now) return
    const q=spring(t-open,1.35,.74),full=easeInOut(span(t,open+.2,open+1.1))
    const w=lerp(1300,1920,q)+full*70,ph=lerp(h,1080,q)+full*40
    stage.picture(st.now.image,960-w/2,540-ph/2,w,ph,Math.max(0,34*(1-q)))
    if(text) {
      const g=stage.ctx.createLinearGradient(0,620,0,1080)
      g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.62)')
      stage.faded(span(t,open+.3,open+.7),()=>stage.box(0,620,1920,460,0,g))
      ink(stage,{...theme,ink:'#ffffff'},text,110,930,{size:fit('display',text,124,1300),t,at:open+kit.beat,align:'left',color:'#ffffff'})
    }
    if(credit) stage.faded(span(t,open+.6,open+.9),()=>pill(stage,theme,credit,1920-110-measure('text',credit,38)/2-28,930,{size:38,fill:'rgba(0,0,0,.55)',color:'#ffffff',shadow:0}))
  },
  cues:({open,done,length,text},kit)=>[...Array.from({length:Math.min(34,Math.round(length/3))},(_,i,)=>['key',.15+(done-.15)*i/Math.min(34,Math.round(length/3)),-28]),
    ['click',open-.03],['sweep',open+.05,-16],['bup',open],...(text ? [['tap',open+kit.beat,-14]] : [])]
}
