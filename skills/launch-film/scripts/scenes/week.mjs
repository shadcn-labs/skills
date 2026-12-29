// Seven days. The light runs along them and stays on one, which opens.
import {drawCard} from '../cards.mjs'
import {clamp,easeOut,lerp,mix,spring} from '../motion.mjs'
import {ink,sheet} from '../parts.mjs'
import {fit} from '../stage.mjs'

const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
export default {
  beats:8,
  async setup({text,day=0,card},kit) { return {text,day,card:await kit.card(card),land:3*kit.beat} },
  rush:({land},t)=>t>land && t<land+.16 ? 4 : 1,
  draw(stage,{text,day,card,land},t,kit) {
    const {theme}=kit,w=212,gap=20,left=960-(7*w+6*gap)/2,q=spring(t-land-kit.beat*.5,1.3,.72)
    kit.sky(stage,t,{lively:.24})
    // Once round the week, slower towards the end.
    const run=t<land ? Math.min(6.999+day,(7+day)*easeOut(clamp(t/land))) : 7+day,lit=Math.floor(run)%7
    DAYS.forEach((name,i)=>{
      const p=spring(t+.06-i*.035,2,.66),x=left+i*(w+gap),on=lit===i,chosen=on && t>=land
      const away=chosen ? 0 : clamp(q)
      stage.faded(clamp(p)*(1-away),()=>{
        const y=lerp(434,276,clamp(q))+(1-p)*120
        const punch=chosen ? 1+.12*Math.exp(-(t-land)*7) : 1
        stage.at(lerp(x+w/2,960,chosen ? q : 0),y+w/2,punch*(chosen ? lerp(1,.62,q) : 1),()=>{
          sheet(stage,theme,-w/2,-w/2,w,w,44,{lift:.7,fill:on ? theme.accent : theme.card})
          stage.text(name,0,0,{size:68,color:on ? theme.onAccent : mix(theme.ink,theme.paper,.25)})
        })
      })
    })
    if(q>0) {
      const width=800*clamp(q,0,1.04)
      drawCard(stage,theme,card,960,lerp(540,765,clamp(q,0,1.03)),width,t-land-kit.beat*.7,{lift:1.3})
    }
    if(text) {
      kit.veil(stage,960,160,1000,190,.8)
      ink(stage,theme,text,960,166,{size:fit('display',text,150,1500),t,at:land,step:.022})
    }
  },
  cues:({land,day},kit)=>[...Array.from({length:7+day},(_,i)=>['tick',land*(1-(1-(i+.02)/(7+day))**(1/3)),-20]),['pok',land,-6],['sweep',land+kit.beat*.5+.08,-19],['card',land+kit.beat*.5+.2]]
}
