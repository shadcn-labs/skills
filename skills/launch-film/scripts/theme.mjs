// The brand's colours, and the surface every scene stands on.
import {alpha,chance,clamp,luminance,mix,span} from './motion.mjs'
import {H,W} from './stage.mjs'

export function makeTheme(brand) {
  const accent=brand.accent ?? '#2f6bff',dark=!!brand.dark
  const paper=brand.paper ?? (dark ? '#0a0a0b' : '#ffffff'),ink=brand.ink ?? (dark ? '#ffffff' : '#0b0b0f')
  const white=dark ? '#ffffff' : ink
  return {
    accent,paper,ink,dark,
    second:brand.second ?? mix(accent,dark ? '#ffffff' : '#7fd4ff',.45),
    onAccent:brand.onAccent ?? (luminance(accent)>.4 ? '#0b0b0f' : '#ffffff'),
    sky:[mix(paper,accent,dark ? .02 : .015),mix(paper,accent,dark ? .11 : .15)],
    tint:mix(paper,accent,dark ? .2 : .14),
    muted:mix(ink,paper,.45),faint:mix(ink,paper,dark ? .8 : .87),line:mix(ink,paper,dark ? .82 : .9),
    card:dark ? mix(paper,white,.075) : mix(paper,'#ffffff',.85),
    shade:dark ? '#000000' : mix(ink,accent,.45),
    backdrop:brand.backdrop ?? 'dots'
  }
}

// Four rows of four dots each: a corner, a cross, a checkerboard, a ring, stairs, a slash, a block and a bar.
const SIGNS=['1111100010001000','0110111111110110','1010010110100101','1111100110011111','1000110011101111','0001001001001000','0110111111110000','0000111111110000']
/** How dark the dot in a cell is. Blocks of dots light up in small signs and dissolve again. */
function sign(column,row,t,lively) {
  const bx=Math.floor(column/4),by=Math.floor(row/4),period=.9+1.5*chance(bx,by,1)
  const clock=t/period+chance(bx,by,2)*7,turn=Math.floor(clock),p=clock-turn
  if(chance(bx,by,turn,3)>lively*(.55+.9*chance(Math.floor(bx/3),Math.floor(by/2),4))) return 0
  const mask=SIGNS[Math.floor(chance(bx,by,turn,5)*SIGNS.length)]
  const place=(row-by*4)*4+column-bx*4
  if(mask[place]==='0') return 0
  return clamp(p*14-place*.35)*clamp((1-p)*5)
}

function dots(stage,theme,t,{zoom=1,dx=0,dy=0,lively=.3,diamond=false}={}) {
  const {ctx}=stage,pitch=15*zoom,side=(diamond ? 4.6 : 3.4)*zoom
  const c0=Math.floor((-W/2-dx)/pitch)-1,c1=Math.ceil((W/2-dx)/pitch)+1,r0=Math.floor((-H/2-dy)/pitch)-1,r1=Math.ceil((H/2-dy)/pitch)+1
  const groups=new Map()
  for(let r=r0;r<=r1;r++) for(let c=c0;c<=c1;c++) {
    const level=Math.round(sign(c+400,r+400,t,lively)*4)
    if(!groups.has(level)) groups.set(level,[])
    groups.get(level).push(W/2+dx+c*pitch,H/2+dy+r*pitch)
  }
  for(const [level,at] of groups) {
    const s=level ? side : side*.72
    ctx.beginPath()
    for(let i=0;i<at.length;i+=2) {
      if(diamond && level) {
        ctx.moveTo(at[i],at[i+1]-s)
        ctx.lineTo(at[i]+s,at[i+1]);ctx.lineTo(at[i],at[i+1]+s);ctx.lineTo(at[i]-s,at[i+1])
        ctx.closePath()
      } else ctx.rect(at[i]-s/2,at[i+1]-s/2,s,s)
    }
    ctx.fillStyle=level ? (theme.dark ? theme.accent : theme.ink) : theme.ink
    stage.faded(level ? level/4*(theme.dark ? .5 : .78) : theme.dark ? .1 : .13,()=>ctx.fill())
  }
}

const LIFE={columns:64,rows:36,rate:9,length:420}
let generations
/** Conway's Life on a board without edges, played once in advance so that any frame can be asked for. */
function life() {
  if(generations) return generations
  const {columns,rows,length}=LIFE,size=columns*rows
  generations=[Uint8Array.from({length:size},(_,i)=>chance(i,77)<.22 ? 1 : 0)]
  while(generations.length<length) {
    const now=generations.at(-1),next=new Uint8Array(size)
    for(let r=0;r<rows;r++) for(let c=0;c<columns;c++) {
      let n=0
      for(let y=-1;y<=1;y++) for(let x=-1;x<=1;x++) if(x||y) n+=now[(r+y+rows)%rows*columns+(c+x+columns)%columns]
      next[r*columns+c]=n===3 || (n===2 && now[r*columns+c]) ? 1 : 0
    }
    // A few sparks keep the board from going still.
    for(let k=0;k<5;k++) next[Math.floor(chance(generations.length,k,9)*size)]=1
    generations.push(next)
  }
  return generations
}
function pixels(stage,theme,t,{zoom=1,dx=0,dy=0}={}) {
  const boards=life(),board=boards[Math.floor(t*LIFE.rate)%boards.length],{columns,rows}=LIFE,cell=30*zoom,{ctx}=stage
  for(const accent of [false,true]) {
    ctx.beginPath()
    board.forEach((on,i)=>{
      if(!on) return
      const c=i%columns,r=Math.floor(i/columns)
      if((chance(c,r,12)<.09)!==accent) return
      const x=W/2+dx+(c-columns/2)*cell,y=H/2+dy+(r-rows/2)*cell
      ctx.roundRect(x+2*zoom,y+2*zoom,cell-4*zoom,cell-4*zoom,5*zoom)
    })
    ctx.fillStyle=accent ? theme.accent : theme.ink
    stage.faded(accent ? .5 : .075,()=>ctx.fill())
  }
}

/** Two wide bands of light that drift behind the picture. */
function ribbons(stage,theme,t,{dx=0,dy=0}={}) {
  const {ctx}=stage,sway=Math.sin(t*.7)*70,lift=Math.cos(t*.55)*60
  stage.layer(on=>{
    const c=on.ctx
    c.translate(dx,dy)
    for(const [y,k,width,color,a] of [[250,1,250,theme.second,.42],[330,1,110,theme.accent,.28],[760,-1,210,theme.second,.4],[690,-1,90,theme.accent,.26]]) {
      c.beginPath()
      c.moveTo(-300,y+k*330+lift)
      c.bezierCurveTo(420,y+k*320-sway,700,y+sway,1040,y-k*40+lift)
      c.bezierCurveTo(1340,y-k*80+lift,1560,y-k*240,2300,y-k*330-sway)
      c.lineWidth=width
      c.strokeStyle=alpha(color,a)
      c.stroke()
    }
  },{blur:46})
  ctx.fillStyle=alpha(theme.paper,.28)
  ctx.fillRect(0,0,W,H)
}

/** A sheet of rows and columns, in which records are being checked. */
function cells(stage,theme,t,{dy=0,zoom=1}={}) {
  const {ctx}=stage,w=192*zoom,h=60*zoom,scroll=(t*26+dy)%h
  const first=Math.floor((t*26+dy)/h),c0=-Math.ceil(W/2/w),r1=Math.ceil(H/h)+1
  ctx.beginPath()
  for(let c=c0;c<=-c0;c++) { ctx.moveTo(W/2+c*w,0);ctx.lineTo(W/2+c*w,H) }
  for(let r=-1;r<=r1;r++) { ctx.moveTo(0,r*h-scroll+h);ctx.lineTo(W,r*h-scroll+h) }
  ctx.strokeStyle=theme.ink
  ctx.lineWidth=1.2
  stage.faded(.075,()=>ctx.stroke())
  for(let r=-1;r<=r1;r++) for(let c=c0;c<-c0;c++) {
    const row=r+first,x=W/2+c*w,y=r*h-scroll
    const beat=(t*.8+chance(c,row,1)*6)%6
    if(beat<.9 && chance(c,row,2)<.4) stage.box(x+1,y+1,w-2,h-2,0,theme.accent,.16*(1-span(beat,.3,.9)))
    const width=(.25+.5*chance(c,row,3))*w
    if(chance(c,row,4)<.72) stage.box(x+18*zoom,y+h/2-4*zoom,width,8*zoom,4*zoom,theme.ink,.055)
  }
}

const SURFACES={dots,pixels,ribbons,cells,diamonds:(s,th,t,v)=>dots(s,th,t,{...v,diamond:true}),plain:()=>{}}

/** `t` is film time, so the surface never jumps at a cut. */
export function drawSky(stage,theme,t,{pattern=true,...view}={}) {
  const {ctx}=stage,sky=ctx.createLinearGradient(0,0,0,H)
  sky.addColorStop(0,theme.sky[0])
  sky.addColorStop(.3,theme.sky[0])
  sky.addColorStop(1,theme.sky[1])
  ctx.fillStyle=sky
  ctx.fillRect(0,0,W,H)
  if(pattern) SURFACES[theme.backdrop](stage,theme,t,view)
}

/** Clears the surface behind words: paper in the middle, nothing at the edge. */
export function veil(stage,theme,x,y,rx,ry,strength=1) {
  const {ctx}=stage,color=mix(theme.sky[0],theme.sky[1],clamp(y/H-.3)/.7*.8)
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(1,ry/rx)
  const g=ctx.createRadialGradient(0,0,rx*.35,0,0,rx)
  g.addColorStop(0,alpha(color,.96*strength))
  g.addColorStop(.55,alpha(color,.8*strength))
  g.addColorStop(1,alpha(color,0))
  ctx.fillStyle=g
  ctx.fillRect(-rx,-rx,2*rx,2*rx)
  ctx.restore()
}
