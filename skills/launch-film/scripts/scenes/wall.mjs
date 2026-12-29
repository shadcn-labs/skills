// A tilted wall of things that light up from the middle outwards, with a number or a line in front.
import {CARD,drawCard} from '../cards.mjs'
import {chance,easeIn,easeOut,lerp,span} from '../motion.mjs'
import {ink,sheet,thousands} from '../parts.mjs'
import {fit} from '../stage.mjs'

export default {
  beats:6,
  async setup({icons,pictures,cards,count,text,label,focus=false,tilt=-9,clear=1},kit) {
    const load=(list,make)=>Promise.all(list.map(make))
    const items=icons ? await load(kit.files(icons),f=>kit.art(f)) : pictures ? await load(kit.files(pictures),f=>kit.art(f)) : await load(cards,kit.card)
    const kind=icons ? 'icons' : pictures ? 'pictures' : 'cards'
    const [w,h]={icons:[168,168],pictures:[470,264],cards:[CARD.w*1.32,CARD.h*1.32]}[kind]
    return {items,kind,w,h,count,text,label,focus,tilt,clear,seconds:kit.beats*kit.beat}
  },
  rush:({focus,seconds},t)=>focus && t>seconds-.3 ? 4 : 1,
  draw(stage,st,t,kit) {
    const {theme}=kit,{items,kind,w,h,count,text,label,focus,seconds}=st,gap=kind==='icons' ? 26 : 34
    kit.sky(stage,t,{pattern:false})
    const enter=easeOut(span(t,-.25,1.1)),leave=focus ? easeIn(span(t,seconds-.55,seconds)) : 0
    const zoom=lerp(1.55,1,enter)*(1+leave*4.4),turn=st.tilt*(1-leave*.95),reach=Math.hypot(960,540)/lerp(1.55,1,enter)+Math.max(w,h)
    const columns=Math.ceil(reach/(w+gap)),rows=Math.ceil(reach/(h+gap))
    stage.at(960,540,zoom,()=>{
      for(let c=-columns;c<=columns;c++) {
        const drift=(c%2 ? 1 : -1)*(t*34+20)*(1-leave)
        for(let r=-rows-1;r<=rows+1;r++) {
          const x=c*(w+gap),y=r*(h+gap)+drift,far=Math.hypot(x,y)
          if(far>reach) continue
          const item=items[Math.floor(chance(c,r,items.length)*items.length)]
          // A ring of light leaves the middle every second beat.
          const wave=(t-far/1500+20*kit.beat)%(2*kit.beat),hot=t>far/1500 ? Math.exp(-wave*5) : 0
          if(kind==='cards') { drawCard(stage,theme,item,x,y,w*(1+.05*hot),t-far/1500,{lift:.7});continue }
          stage.at(x,y,1+.1*hot,()=>{
            if(kind==='pictures') {
              stage.shadow(-w/2,-h/2,w,h,20,{dy:14,blur:22,alpha:theme.dark ? .6 : .2,color:theme.shade})
              stage.picture(item.image,-w/2,-h/2,w,h,20)
              if(hot>.05) stage.outline(-w/2,-h/2,w,h,20,5,theme.accent,hot)
            } else {
              sheet(stage,theme,-w/2,-h/2,w,h,40,{lift:.45})
              if(hot>.05) stage.box(-w/2,-h/2,w,h,40,theme.accent,hot)
              item.draw(stage,0,0,w*.46,{color:hot>.35 ? theme.onAccent : theme.ink,play:t>far/1500 ? wave : 0})
            }
          })
        }
      }
    },turn)
    if(!count && !text) return
    const fade=1-span(t,seconds-.6,seconds-.35)*(focus ? 1 : 0),y=text && count ? 480 : 540
    kit.veil(stage,960,540,1080*st.clear,520*st.clear,fade)
    stage.faded(fade,()=>{
      if(count) {
        const p=easeOut(span(t,.1,kit.beat*2)),str=(count.prefix??'')+thousands(count.to*p)+(count.suffix??''),size=fit('display',thousands(count.to)+(count.suffix??''),330,1250)
        stage.text(str,960,y-30,{size:size*(1+.06*Math.exp(-Math.max(0,t-kit.beat*2)*7)*(t>kit.beat*2)),color:theme.ink,tracking:-.05})
        if(text) ink(stage,theme,text,960,y+size*.62,{size:fit('display',text,82,1200),t,at:kit.beat*2})
      } else ink(stage,theme,text,960,y,{size:fit('display',text,172,1400),t,at:kit.beat*.5})
      if(label) ink(stage,theme,label,960,y+(count ? 330 : 165),{size:fit('text',label,42,1200),font:'text',color:theme.muted,t,at:kit.beat*2.5,step:.005})
    })
    if(focus) stage.faded(span(t,seconds-.12,seconds)*.4,()=>stage.box(0,0,1920,1080,0,theme.accent,.5))
  },
  cues({count,focus,seconds,text},kit) {
    const list=[['sweep',.05,-20],['drip',.1],['drip',2*kit.beat+.05]]
    if(count) list.push(...Array.from({length:18},(_,i)=>['tick',.12+(kit.beat*2-.12)*(i/18)**1.5,-27+i*.3]),['pok',2*kit.beat])
    else if(text) list.push(['pok',.5*kit.beat])
    if(focus) list.push(['sweep',seconds-.1,-14])
    return list
  }
}
