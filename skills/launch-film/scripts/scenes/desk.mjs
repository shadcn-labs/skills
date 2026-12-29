// Named pointers carry windows onto one desk and work in them at the same time.
import {CARD,drawCard} from '../cards.mjs'
import {easeOut,lerp,mix,span,spring} from '../motion.mjs'
import {handles,ink,pointer} from '../parts.mjs'
import {fit} from '../stage.mjs'

const SPOTS=[{x:390,y:410,width:640,from:[-420,900],grip:[.84,.8]},{x:985,y:680,width:760,from:[960,1500],grip:[.62,.9]},{x:1590,y:350,width:560,from:[2350,200],grip:[.5,.94]}]
export default {
  beats:6,
  async setup({windows,text},kit) {
    return {text,windows:await Promise.all(windows.slice(0,3).map(async w=>({name:w.name,card:await kit.card(w.card)})))}
  },
  rush:(_,t)=>t<.7 ? 4 : 1,
  draw(stage,{windows,text},t,kit) {
    const {theme}=kit,colors=[theme.accent,theme.ink,mix(theme.accent,theme.second,.75)]
    kit.sky(stage,t,{lively:.22})
    const placed=windows.map((w,i)=>{
      const spot=SPOTS[i],at=i*kit.beat*.5-.2,p=spring(t-at,1.15,.74),h=spot.width*CARD.h/CARD.w
      return {...w,i,spot,at,h,x:lerp(spot.from[0],spot.x,p),y:lerp(spot.from[1],spot.y+(text ? 96 : 0),p)}
    })
    for(const p of placed) {
      const held=1-span(t,p.at+.75,p.at+.95)
      drawCard(stage,theme,p.card,p.x,p.y,p.spot.width,t-p.at-.35,{turn:held*3*(p.i-1),lift:1+held})
      if(held>0 && t>p.at) handles(stage,theme,p.x-p.spot.width/2-8,p.y-p.h/2-8,p.spot.width+16,p.h+16,{alpha:held})
    }
    for(const p of placed) {
      const free=easeOut(span(t,p.at+.95,p.at+2.2)),[gx,gy]=p.spot.grip
      const x=p.x+(gx-.5)*p.spot.width+free*Math.cos(p.i*2+t*.9)*46,y=p.y+(gy-.5)*p.h+free*Math.sin(p.i+t*1.1)*34
      pointer(stage,theme,x,y,{label:p.name,color:colors[p.i],scale:1.9,labelSize:31,press:Math.exp(-Math.max(0,t-p.at-.8)*10)*(t>p.at+.8)})
    }
    if(text) {
      kit.veil(stage,960,120,1000,170,.9)
      ink(stage,theme,text,960,120,{size:fit('display',text,104,1560),t,at:kit.beat*1.5})
    }
  },
  cues:({windows,text},kit)=>[...windows.flatMap((_,i)=>[['flick',.03+i*kit.beat*.5,-20],['drip',.16+i*kit.beat*.5],['click',.6+i*kit.beat*.5,-23]]),...(text ? [['pok',kit.beat*1.5,-8]] : [])]
}
