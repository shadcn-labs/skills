// Artwork from disk. Plain SVG stays vector: it can be recoloured, traced, and played if it carries its own keyframes.
// Anything with masks or filters, and every bitmap, becomes an image.
import {createCanvas,loadImage,Path2D} from '@napi-rs/canvas'
import {parseFragment} from 'parse5'
import {readFileSync} from 'node:fs'
import {easeInOut} from './motion.mjs'

const RASTER=/<(?:mask|filter|clipPath|image|text|use|pattern|foreignObject|radialGradient)\b/i
const numbers=s=>s.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi)?.map(Number) ?? []

const OUTLINES={
  path:a=>a.d,
  rect:({x=0,y=0,width,height,rx,ry})=>{
    const [l,t,w,h]=[x,y,width,height].map(Number),r=Math.min(+(rx??ry??0),w/2,h/2)
    return r ? `M${l+r} ${t}h${w-2*r}a${r} ${r} 0 0 1 ${r} ${r}v${h-2*r}a${r} ${r} 0 0 1 ${-r} ${r}h${2*r-w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2*r-h}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${l} ${t}h${w}v${h}h${-w}Z`
  },
  circle:({cx=0,cy=0,r})=>`M${cx-r} ${cy}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`,
  ellipse:({cx=0,cy=0,rx,ry})=>`M${cx-rx} ${cy}a${rx} ${ry} 0 1 0 ${2*rx} 0a${rx} ${ry} 0 1 0 ${-2*rx} 0Z`,
  line:({x1=0,y1=0,x2=0,y2=0})=>`M${x1} ${y1}L${x2} ${y2}`,
  polyline:({points})=>'M'+numbers(points).join(' '),
  polygon:({points})=>'M'+numbers(points).join(' ')+'Z'
}

function vector(xml) {
  const root=parseFragment(xml).childNodes.find(n=>n.tagName==='svg')
  const attrs=n=>Object.fromEntries((n.attrs??[]).map(({name,value})=>[name,value]))
  const top=attrs(root),shapes=[],gradients=new Map()
  const box=top.viewBox ? numbers(top.viewBox) : [0,0,parseFloat(top.width),parseFloat(top.height)]
  const collect=node=>{
    if(node.tagName==='linearGradient') {
      const a=attrs(node),stops=node.childNodes.filter(n=>n.tagName==='stop').map(attrs)
      gradients.set(a.id,{units:a.gradientUnits,line:[a.x1??0,a.y1??0,a.x2??1,a.y2??0].map(parseFloat),
        stops:stops.map((s,i)=>[s.offset ? parseFloat(s.offset)/(s.offset.includes('%')?100:1) : i/(stops.length-1||1),s['stop-color']??'#000'])})
    }
    node.childNodes?.forEach(collect)
  }
  collect(root)
  const walk=(node,inherited)=>{
    if(['defs','style','title','desc'].includes(node.tagName)) return
    const a=attrs(node),state={...inherited}
    for(const key of ['fill','stroke','stroke-width','fill-rule','stroke-linecap','stroke-linejoin']) if(a[key]) state[key]=a[key]
    if(a.opacity) state.opacity=(state.opacity??1)*a.opacity
    if(a.transform) state.transforms=[...state.transforms,a.transform]
    const d=OUTLINES[node.tagName]?.(a)
    if(d) shapes.push({path:new Path2D(d),state})
    node.childNodes?.forEach(child=>walk(child,state))
  }
  walk(root,{fill:'#000000',transforms:[]})
  return {box,shapes,gradients}
}

function transform(ctx,list) {
  for(const [,name,args] of list.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a=0,b,c,d,e,f]=numbers(args)
    if(name==='translate') ctx.translate(a,b??0)
    else if(name==='scale') ctx.scale(a,b??a)
    else if(name==='rotate') { ctx.translate(b??0,c??0);ctx.rotate(a*Math.PI/180);ctx.translate(-(b??0),-(c??0)) }
    else if(name==='matrix') ctx.transform(a,b,c,d,e,f)
  }
}

/** Reads one CSS animation of the whole icon: translate, rotate, scale and opacity. */
function keyframes(xml) {
  const use=xml.match(/animation:\s*([\w-]+)\s+([\d.]+)(m?s)/)
  const block=use && xml.match(new RegExp(`@keyframes ${use[1]}\\s*{((?:[^{}]*{[^{}]*})*)`))?.[1]
  if(!block) return
  const keys=[...block.matchAll(/([\d.]+)%\s*{([^}]*)}/g)].map(([,at,css])=>{
    const get=name=>[...css.matchAll(new RegExp(`${name}\\(([^)]*)\\)`,'g'))].map(m=>numbers(m[1]))
    const move=get('translate')[0] ?? [],scale=get('scale')[0] ?? [1]
    return {at:at/100,x:(move[0]??0)+(get('translateX')[0]?.[0]??0),y:(move[1]??0)+(get('translateY')[0]?.[0]??0),
      turn:get('rotate')[0]?.[0]??0,scale:scale[0]*(get('scaleX')[0]?.[0]??1),
      stretch:(scale[1]??scale[0])*(get('scaleY')[0]?.[0]??1),alpha:+(css.match(/opacity:\s*([\d.]+)/)?.[1]??1)}
  })
  const seconds=use[2]/(use[3]==='ms'?1000:1)
  return {seconds,pose(t) {
    const p=t/seconds,next=keys.findIndex(k=>k.at>p)
    if(p<=0 || next<=0) return
    const a=keys[next-1],b=keys[next],u=easeInOut((p-a.at)/(b.at-a.at))
    return Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+(b[k]-a[k])*u]))
  }}
}

class Vector {
  constructor(xml) {
    Object.assign(this,vector(xml))
    this.motion=keyframes(xml)
    this.ratio=this.box[2]/this.box[3]
  }
  paint(ctx,value,color) {
    if(value==='currentColor') return color
    const id=value.match(/url\(["']?#([^"')]+)/)?.[1]
    if(!id) return value
    const {units,line,stops}=this.gradients.get(id),[x,y,w,h]=this.box
    const at=units==='userSpaceOnUse' ? line : [x+line[0]*w,y+line[1]*h,x+line[2]*w,y+line[3]*h]
    const g=ctx.createLinearGradient(...at)
    for(const [o,c] of stops) g.addColorStop(o,c)
    return g
  }
  /** Fits the art into a square of `size` round (x, y). `tint` overrides every colour, `traced` 0..1 draws its lines. */
  draw(stage,x,y,size,{color='#000000',tint,traced,play}={}) {
    const {ctx}=stage,[left,top,w,h]=this.box,k=size/Math.max(w,h),pose=this.motion?.pose(play??0)
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(k,k)
    if(pose) {
      ctx.translate(pose.x,pose.y)
      ctx.rotate(pose.turn*Math.PI/180)
      ctx.scale(pose.scale,pose.stretch)
    }
    ctx.translate(-left-w/2,-top-h/2)
    for(const {path,state} of this.shapes) {
      ctx.save()
      for(const t of state.transforms) transform(ctx,t)
      stage.faded((state.opacity??1)*(pose?.alpha??1),()=>{
        if(traced!==undefined) {
          const outline=new Path2D(path).trim(0,Math.max(.0001,traced))
          ctx.lineWidth=state.stroke && state.stroke!=='none' ? +(state['stroke-width']??1) : 7/k
          ctx.lineCap=ctx.lineJoin='round'
          ctx.strokeStyle=tint??this.paint(ctx,state.stroke && state.stroke!=='none' ? state.stroke : state.fill,color)
          if(traced>0) ctx.stroke(outline)
          return
        }
        if(state.fill!=='none') {
          ctx.fillStyle=tint??this.paint(ctx,state.fill,color)
          ctx.fill(path,state['fill-rule']??'nonzero')
        }
        if(state.stroke && state.stroke!=='none') {
          ctx.lineWidth=+(state['stroke-width']??1)
          ctx.lineCap=state['stroke-linecap']??'butt'
          ctx.lineJoin=state['stroke-linejoin']??'miter'
          ctx.strokeStyle=tint??this.paint(ctx,state.stroke,color)
          ctx.stroke(path)
        }
      })
      ctx.restore()
    }
    ctx.restore()
  }
}

class Bitmap {
  constructor(image) {
    this.image=image
    this.ratio=image.width/image.height
    this.tints=new Map()
  }
  tinted(color) {
    let made=this.tints.get(color)
    if(!made) {
      made=createCanvas(this.image.width,this.image.height)
      const c=made.getContext('2d')
      c.drawImage(this.image,0,0)
      c.globalCompositeOperation='source-in'
      c.fillStyle=color
      c.fillRect(0,0,made.width,made.height)
      this.tints.set(color,made)
    }
    return made
  }
  draw(stage,x,y,size,{tint}={}) {
    const w=this.ratio>=1 ? size : size*this.ratio,h=w/this.ratio
    stage.ctx.drawImage(tint ? this.tinted(tint) : this.image,x-w/2,y-h/2,w,h)
  }
}

/** `color` is what currentColor means in art that has to become an image. */
export async function loadArt(file,color='#000000') {
  const bytes=readFileSync(file)
  if(!/\.svg$/i.test(file)) return new Bitmap(await loadImage(bytes))
  const xml=bytes.toString()
  if(!RASTER.test(xml)) return new Vector(xml)
  const [, , w,h]=numbers(xml.match(/viewBox\s*=\s*["']([^"']+)/)?.[1] ?? '0 0 1 1'),k=768/Math.max(w,h)
  const sized=xml.replaceAll('currentColor',color).replace(/<svg\b([^>]*)>/i,(_,rest)=>
    `<svg width="${w*k}" height="${h*k}"${rest.replace(/\s(?:width|height)\s*=\s*(["']).*?\1/gi,'')}>`)
  return new Bitmap(await loadImage(Buffer.from(sized)))
}
