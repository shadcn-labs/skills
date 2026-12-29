// One line. Its words come in on the beat; {swap} runs through alternatives while a selection follows.
import {easeOut,lerp,span,spring} from '../motion.mjs'
import {corners,ink,pointer,sentence,tokens} from '../parts.mjs'
import {fit,measure} from '../stage.mjs'

export default {
  beats:({text,swap=[]})=>Math.ceil(tokens(text).length/2+swap.length/2+1.5),
  async setup({text,swap=[],note,size:most=168,cursor=swap.length>0,start=0},kit) {
    const pieces=tokens(text),longest=pieces.map(p=>p.name==='swap' ? swap.toSorted((a,b)=>b.length-a.length)[0] : p.word ?? 'MM').join(' ')
    const size=fit('display',longest,most,1560),half=kit.beat/2
    let at=start*kit.beat
    const timed=pieces.map(p=>{
      const made={...p,at}
      at+=p.name==='swap' ? half*swap.length : half
      return made
    })
    return {pieces:timed,swap,note,size,half,cursor,end:at}
  },
  draw(stage,{pieces,swap,note,size,half,cursor,end},t,kit) {
    const {theme}=kit,y=note ? 500 : 540
    kit.sky(stage,t,{lively:.2})
    kit.veil(stage,960,y,1050,330,.75)
    const turn=pieces.find(p=>p.name==='swap'),k=turn ? Math.min(swap.length-1,Math.max(0,Math.floor((t-turn.at)/half))) : 0
    const widths=swap.map(w=>measure('display',w,size))
    const line=sentence(stage,theme,pieces.map(p=>{
      if(p.name!=='swap') return p.name ? {at:p.at,width:kit.markWidth(size*.9),draw:(x,cy,age)=>kit.mark(stage,x,cy,size*.9*spring(age,2.6,.5))} : p
      const since=t-turn.at-k*half,width=k ? lerp(widths[k-1],widths[k],easeOut(span(since,0,.14))) : widths[0]
      return {at:p.at,width,draw:(x,cy)=>{
        const face=k===swap.length-1 ? 'display' : ['serif','mono','text'][k%3]
        ink(stage,theme,swap[k],x-width/2,cy,{size:Math.min(size,size*widths[k]/measure(face,swap[k],size)),font:face,t,at:turn.at+k*half,align:'left',lasts:k===swap.length-1 ? .5 : .9})
      }}
    }),960,y,{size,t})
    const padX=34,padY=size*.72
    corners(stage,theme,line.x-padX,y-padY,line.width+2*padX,2*padY,{alpha:span(t,.05,.2)})
    if(cursor && turn) {
      const p=easeOut(span(t,turn.at-.1,turn.at+.55)),click=Math.exp(-(((t-turn.at)%half)*16))
      pointer(stage,theme,lerp(1720,line.x+line.width-measure('display',swap[k],size)*.35,p)+Math.sin(t*2)*5,lerp(1130,y+size*.62,p)+Math.cos(t*1.7)*5,{press:t>turn.at+.3 ? click : 0,color:theme.accent})
    }
    if(note) ink(stage,theme,note,960,y+size*1.12,{size:fit('text',note,60,1500),font:'text',t,at:end+half*.2,color:theme.muted,step:.006})
  },
  cues({pieces,swap,half,note,end}) {
    return pieces.flatMap((p,i)=>p.name==='swap' ? swap.map((_,k)=>[k===swap.length-1 ? 'pok' : 'click',p.at+k*half+.01]) : [[i%2 ? 'tap' : 'pok',p.at+.01,i ? -15 : -7]])
      .concat(note ? [['tap',end+half*.2,-20]] : [])
  }
}
