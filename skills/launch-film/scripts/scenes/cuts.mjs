// The line stands still and its last word changes, with the thing it names beside it.
import {drawCard} from '../cards.mjs'
import {mix,spring} from '../motion.mjs'
import {ink,tokens} from '../parts.mjs'
import {fit,measure} from '../stage.mjs'

export default {
  beats:({items,every=1})=>Math.ceil(items.length*every+1),
  async setup({text,items,every=1},kit) {
    const size=Math.min(fit('display',text,124,760),...items.map(i=>fit('display',i.word,124,760)))
    return {text,size,step:every*kit.beat,items:await Promise.all(items.map(async i=>({word:i.word,card:await kit.card(i.card)})))}
  },
  rush:({step},t)=>t%step<.07 ? 4 : 1,
  draw(stage,{text,size,step,items},t,kit) {
    const {theme}=kit,k=Math.min(items.length-1,Math.floor(t/step)),since=t-k*step,item=items[k]
    kit.sky(stage,t,{lively:.24})
    kit.veil(stage,520,540,700,330,.7)
    let x=130
    tokens(text).forEach(({word},i)=>{
      ink(stage,theme,word,x,540-size*.56,{size,t,at:i*.09,align:'left'})
      x+=measure('display',word,size)+size*.27
    })
    ink(stage,theme,item.word,130,540+size*.56,{size,t:since,align:'left',color:theme.ink,lasts:.5})
    // The card behind is the one that comes next.
    const settle=spring(since+.05,2.3,.58),next=items[(k+1)%items.length]
    if(k<items.length-1) drawCard(stage,theme,next.card,1410+34*settle,540-46*settle,780,0,{turn:5*settle,alpha:.55,lift:.6})
    drawCard(stage,theme,item.card,1390,560+(1-settle)*120,860*(.9+.1*settle),since,{turn:(1-settle)*-7,lift:1.3})
    items.forEach((_,i)=>stage.box(130+i*34,540+size*1.7,26,7,3.5,i<=k ? theme.accent : mix(theme.ink,theme.paper,.82)))
  },
  cues:({items,step})=>items.flatMap((_,i)=>[[i%2 ? 'bup' : 'pok',i*step+.01,-9],['card',i*step+.05,-20]])
}
