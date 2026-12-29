// A thin layer over Canvas 2D. Coordinates are always 1920×1080, whatever the output size.
// The sheet pool, the lens and the shutter follow muse-film (MIT, see LICENSE-muse-film).
import {createCanvas,Path2D} from '@napi-rs/canvas'
import opentype from 'opentype.js'
import {readFileSync} from 'node:fs'
import {clamp} from './motion.mjs'

export const W=1920,H=1080

const faces=new Map(),glyphs=new Map(),lines=new Map()
const TRACKING={display:-.03,text:-.015,mono:0,serif:-.02}

export function useFonts(files) {
  for(const [role,file] of Object.entries(files)) {
    const bytes=readFileSync(file)
    faces.set(role,opentype.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)))
  }
}

function glyph(role,char) {
  const key=role+char
  let made=glyphs.get(key)
  if(made) return made
  let face=faces.get(role)
  // A brand face may lack arrows or accents. The bundled one steps in.
  if(face.charToGlyphIndex(char)===0) face=faces.get('fallback')
  const source=face.charToGlyph(char),path=new Path2D(source.getPath(0,0,1).toPathData(5))
  made={path,face,source,advance:(source.advanceWidth??0)/face.unitsPerEm}
  glyphs.set(key,made)
  return made
}

/** Glyph positions and the outline of a line, in em. */
export function layout(font,str,tracking=TRACKING[font]) {
  const key=`${font}|${tracking}|${str}`
  let line=lines.get(key)
  if(line) return line
  const face=faces.get(font),path=new Path2D(),set=[]
  let pen=0,previous
  for(const char of str) {
    const g=glyph(font,char)
    if(previous?.face===g.face) pen+=g.face.getKerningValue(previous.source,g.source)/g.face.unitsPerEm
    set.push({char,x:pen,advance:g.advance,path:g.path})
    path.addPath(g.path,{a:1,b:0,c:0,d:1,e:pen,f:0})
    pen+=g.advance+tracking
    previous=g
  }
  const cap=face.tables.os2?.sCapHeight || face.unitsPerEm*.7
  line={path,glyphs:set,width:set.length ? pen-tracking : 0,cap:cap/face.unitsPerEm}
  lines.set(key,line)
  return line
}
export const measure=(font,str,size,tracking)=>layout(font,str,tracking).width*size
/** The largest size up to `size` at which `str` is at most `max` wide. */
export const fit=(font,str,size,max,tracking)=>Math.min(size,max/Math.max(.01,layout(font,str,tracking).width))

const shelf=[]
/** Lends a transparent canvas to `use` and wipes it afterwards. */
export function onSheet(width,height,use) {
  const k=shelf.findIndex(c=>c.canvas.width===width && c.canvas.height===height)
  const ctx=k<0 ? createCanvas(width,height).getContext('2d') : shelf.splice(k,1)[0]
  ctx.save()
  try { return use(ctx) } finally {
    ctx.restore()
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,width,height)
    shelf.push(ctx)
  }
}

const shades=new Map()
/** A blurred rounded rectangle, painted once and stamped afterwards. */
function shade(w,h,r,blur,color) {
  const [qw,qh]=[w,h].map(v=>Math.max(8,Math.round(v/8)*8))
  const key=[qw,qh,Math.round(r),blur,color].join()
  let found=shades.get(key)
  if(found) return found
  if(shades.size>240) shades.clear()
  const pad=Math.ceil(blur*3),k=blur>8 ? .5 : 1
  const canvas=createCanvas(Math.ceil((qw+2*pad)*k),Math.ceil((qh+2*pad)*k)),ctx=canvas.getContext('2d')
  ctx.filter=`blur(${blur*k}px)`
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.roundRect(pad*k,pad*k,qw*k,qh*k,r*k)
  ctx.fill()
  found={canvas,padX:pad/qw,padY:pad/qh}
  shades.set(key,found)
  return found
}

const NONE={}
export class Stage {
  constructor(ctx) {
    this.ctx=ctx
    ctx.imageSmoothingQuality='medium'
  }
  get scale() {
    const {a,b}=this.ctx.getTransform()
    return Math.hypot(a,b)
  }
  /** Moves the origin to (x, y), then turns and scales the axes, for the length of `draw`. */
  at(x,y,scale,draw,degrees=0) {
    if(!scale) return
    const {ctx}=this
    ctx.save()
    ctx.translate(x,y)
    if(degrees) ctx.rotate(degrees*Math.PI/180)
    if(scale!==1) ctx.scale(scale,scale)
    draw()
    ctx.restore()
  }
  faded(a,draw) {
    if(a<=0) return
    const {ctx}=this,before=ctx.globalAlpha
    ctx.globalAlpha=before*clamp(a)
    draw()
    ctx.globalAlpha=before
  }
  within(x,y,w,h,r,draw) {
    const {ctx}=this
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.clip()
    draw()
    ctx.restore()
  }
  /** Paints on a sheet of its own, then lays that over the picture as one thing. */
  layer(draw,{blur=0,alpha:a=1}={}) {
    if(a<=0) return
    const {ctx}=this,{width,height}=ctx.canvas
    onSheet(width,height,above=>{
      above.setTransform(ctx.getTransform())
      draw(new Stage(above))
      ctx.save()
      ctx.globalAlpha*=clamp(a)
      if(blur*this.scale>.3) ctx.filter=`blur(${blur*this.scale}px)`
      ctx.setTransform(1,0,0,1,0,0)
      ctx.drawImage(above.canvas,0,0)
      ctx.restore()
    })
  }
  box(x,y,w,h,r,color,a=1) {
    const {ctx}=this
    ctx.beginPath()
    if(r>0) ctx.roundRect(x,y,w,h,Math.min(r,w/2,h/2))
    else ctx.rect(x,y,w,h)
    ctx.fillStyle=color
    this.faded(a,()=>ctx.fill())
  }
  outline(x,y,w,h,r,line,color,a=1) {
    const {ctx}=this,k=line/2
    ctx.beginPath()
    ctx.roundRect(x+k,y+k,w-line,h-line,Math.max(0,r-k))
    ctx.strokeStyle=color
    ctx.lineWidth=line
    this.faded(a,()=>ctx.stroke())
  }
  disc(x,y,r,color,a=1) {
    const {ctx}=this
    ctx.beginPath()
    ctx.arc(x,y,Math.max(0,r),0,Math.PI*2)
    ctx.fillStyle=color
    this.faded(a,()=>ctx.fill())
  }
  stroke(points,line,color,a=1) {
    const {ctx}=this
    ctx.beginPath()
    if(typeof points==='function') points(ctx)
    else points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y))
    ctx.lineWidth=line
    ctx.lineCap=ctx.lineJoin='round'
    ctx.strokeStyle=color
    this.faded(a,()=>ctx.stroke())
  }
  shadow(x,y,w,h,r,{dy=0,blur=20,alpha:a=.12,color='#000000'}={}) {
    const {canvas,padX,padY}=shade(w,h,r,blur,color)
    this.faded(a,()=>this.ctx.drawImage(canvas,x-w*padX,y+dy-h*padY,w*(1+2*padX),h*(1+2*padY)))
  }
  /** Covers a rounded rectangle with a picture, cropped to fill it. */
  picture(image,x,y,w,h,r=0) {
    const k=Math.max(w/image.width,h/image.height),sw=w/k,sh=h/k
    this.within(x,y,w,h,r,()=>this.ctx.drawImage(image,(image.width-sw)/2,(image.height-sh)/2,sw,sh,x,y,w,h))
  }
  /** Fills one letter out of focus. A filter works on the whole canvas, so the letter gets a small one of its own. */
  soft(g,blur,color) {
    const {ctx}=this,{a,b,c,d,e,f}=ctx.getTransform(),pad=Math.ceil(blur*3)+2
    const reach=Math.hypot(a,b),x=Math.floor(e-pad-reach*.3),y=Math.floor(f-pad-reach*1.15)
    const side=Math.ceil((2*pad+reach*(Math.max(g.advance,.5)+.6))/64)*64,tall=Math.ceil((2*pad+reach*1.6)/64)*64
    onSheet(side,tall,small=>{
      small.setTransform(a,b,c,d,e-x,f-y)
      small.filter=`blur(${blur}px)`
      small.fillStyle=color
      small.fill(g.path)
      ctx.save()
      ctx.setTransform(1,0,0,1,0,0)
      ctx.drawImage(small.canvas,x,y)
      ctx.restore()
    })
  }
  /**
   * One line of text. `y` is the middle of its capitals. `each(i, count)` may move, fade, colour or blur single
   * letters: {dx, dy, alpha, color, blur, scale}. Returns the width.
   */
  text(str,x,y,{size,font='display',color='#000000',align='center',tracking,alpha:a=1,each}={}) {
    const line=layout(font,str,tracking),{ctx}=this,width=line.width*size
    const left=x-(align==='center' ? width/2 : align==='right' ? width : 0),base=y+line.cap*size/2
    ctx.save()
    ctx.translate(left,base)
    ctx.scale(size,size)
    if(!each) {
      ctx.fillStyle=color
      this.faded(a,()=>ctx.fill(line.path))
    } else line.glyphs.forEach((g,i)=>{
      const p=each(i,line.glyphs.length) ?? NONE,opacity=a*(p.alpha??1)
      if(opacity<=0) return
      ctx.save()
      ctx.translate(g.x+(p.dx??0)/size,(p.dy??0)/size)
      if(p.scale!==undefined) {
        ctx.translate(g.advance/2,-line.cap/2)
        ctx.scale(p.scale,p.scale)
        ctx.translate(-g.advance/2,line.cap/2)
      }
      ctx.fillStyle=p.color??color
      this.faded(opacity,()=>p.blur>.25 ? this.soft(g,p.blur*this.scale/size,ctx.fillStyle) : ctx.fill(g.path))
      ctx.restore()
    })
    ctx.restore()
    return width
  }
}

const LIGHT=Float64Array.from({length:256},(_,v)=>(v/255)**2.2)
const STEPS=8192
const VALUE=Uint8ClampedArray.from({length:STEPS+1},(_,v)=>255*(v/STEPS)**(1/2.2))

/** Puts the picture out of focus as a lens does: every point opens into an even disc, added up as light. */
export function outOfFocus(stage,radius) {
  const {ctx}=stage,full=radius*stage.scale
  if(full<.8) return
  const shrink=full>=12 ? 4 : full>=5 ? 2 : 1,r=full/shrink
  const width=Math.ceil(ctx.canvas.width/shrink),height=Math.ceil(ctx.canvas.height/shrink)
  const small=createCanvas(width,height),c=small.getContext('2d')
  c.drawImage(ctx.canvas,0,0,width,height)
  const picture=c.getImageData(0,0,width,height),{data}=picture
  const reach=Math.ceil(r)+1,stride=width+2*reach+1
  const sums=Array.from({length:height},(_,y)=>{
    const row=new Float64Array(3*stride)
    for(let ch=0;ch<3;ch++) for(let i=0,sum=0;i<stride-1;i++) {
      const x=Math.min(width-1,Math.max(0,i-reach))
      row[ch*stride+i+1]=sum+=LIGHT[data[4*(y*width+x)+ch]]
    }
    return row
  })
  const slices=[]
  let area=0
  for(let dy=-reach;dy<=reach;dy++) {
    const half=Math.sqrt(Math.max(0,r*r-dy*dy))
    if(!half) continue
    const whole=Math.max(0,Math.floor(half-.5)),rest=clamp(half-.5-whole)
    slices.push([dy,whole,rest])
    area+=2*(whole+rest)+1
  }
  const line=new Float64Array(width)
  for(let y=0;y<height;y++) for(let ch=0;ch<3;ch++) {
    line.fill(0)
    for(const [dy,whole,rest] of slices) {
      const row=sums[Math.min(height-1,Math.max(0,y+dy))],inner=ch*stride+reach
      for(let x=0;x<width;x++) {
        const at=inner+x,right=row[at+whole+1],left=row[at-whole]
        line[x]+=right-left+rest*(row[at+whole+2]-right+left-row[at-whole-1])
      }
    }
    for(let x=0;x<width;x++) data[4*(y*width+x)+ch]=VALUE[Math.round(line[x]/area*STEPS)]
  }
  c.putImageData(picture,0,0)
  ctx.save()
  ctx.setTransform(1,0,0,1,0,0)
  ctx.drawImage(small,0,0,ctx.canvas.width,ctx.canvas.height)
  ctx.restore()
}
