// Turns a brief into a film: when each scene plays, what it paints on a frame, and which sounds it asks for.
import {createCanvas} from '@napi-rs/canvas'
import {existsSync,readdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {loadArt} from './art.mjs'
import {KINDS} from './cards.mjs'
import {chance,mix} from './motion.mjs'
import {outOfFocus,useFonts} from './stage.mjs'
import {drawSky,makeTheme,veil} from './theme.mjs'

const HERE=import.meta.dirname
const FOCUS={into:.13,out:.17,radius:17}
/** The share of a frame for which the shutter is open. */
const SHUTTER=.5

async function sceneOf(type,root) {
  const own=/\.mjs$/.test(type),file=own ? resolve(root,type) : join(HERE,'scenes',type+'.mjs')
  if(!existsSync(file)) throw Error(`Unknown scene "${type}". Library: ${readdirSync(join(HERE,'scenes')).map(f=>f.replace('.mjs','')).join(', ')}`)
  return (await import(pathToFileURL(file))).default
}

export async function openFilm(brief,root) {
  const {brand,scenes:specs,music={},fps=60}=brief
  if(!brand?.name || !brand.mark) throw Error('The brief needs brand.name and brand.mark')
  if(!specs?.length) throw Error('The brief has no scenes')
  const bpm=music.bpm ?? 120,beat=60/bpm,file=path=>resolve(root,path)
  const own=Object.fromEntries(Object.entries(brand.fonts??{}).map(([role,path])=>[role,file(path)]))
  const plain=join(HERE,'fonts','Geist-Medium.ttf'),display=own.display ?? plain
  useFonts({fallback:plain,display,text:own.text ?? own.display ?? plain,mono:own.mono ?? join(HERE,'fonts','GeistMono-Medium.ttf'),serif:own.serif ?? display})

  const shelf=new Map()
  const themes={normal:makeTheme(brand)}
  const a=themes.normal
  themes.accent=makeTheme({...brand,paper:a.accent,ink:a.onAccent,accent:mix(a.onAccent,a.accent,.12),second:mix(a.accent,a.onAccent,.4),dark:a.onAccent==='#ffffff',onAccent:a.accent})
  const mark=await loadArt(file(brand.mark),a.ink)
  const inverse=brand.inverse ? await loadArt(file(brand.inverse),a.onAccent) : undefined
  // A wide mark gets more room than a tall one, so that all of them weigh the same.
  const markSize=h=>mark.ratio>=1 ? h*mark.ratio**.6 : h

  let at=0
  const scenes=[]
  for(const [index,spec] of specs.entries()) {
    const scene=await sceneOf(spec.type,root),wanted=spec.beats ?? scene.beats ?? 4
    const beats=typeof wanted==='function' ? wanted(spec) : wanted,theme=themes[spec.fill ?? 'normal'],start=at*beat
    if(!theme) throw Error(`Scene ${index+1}: fill can only be "accent"`)
    const kit={brand,theme,beat,beats,file,
      art:async (path,once=false)=>{
        const full=file(path)
        if(once) return loadArt(full)
        const key=`${full}|${theme.ink}`
        if(!shelf.has(key)) shelf.set(key,loadArt(full,theme.ink))
        return shelf.get(key)
      },
      /** Pictures from a folder, or from a list of paths. */
      files:list=>{
        if(Array.isArray(list)) return list
        const found=readdirSync(file(list)).filter(f=>/\.(?:svg|png|jpe?g|webp)$/i.test(f)).sort().map(f=>join(list,f))
        if(!found.length) throw Error(`No pictures in ${list}`)
        return found
      },
      card:async card=>{
        if(!KINDS[card?.kind]) throw Error(`Unknown card "${card?.kind}". Kinds: ${Object.keys(KINDS).join(', ')}`)
        return card.art ? {...card,art:await kit.art(card.art)} : card
      },
      sky:(stage,t,view)=>drawSky(stage,theme,start+t,view),
      surface:(stage,t,view)=>drawSky(stage,{...theme,sky:[theme.tint,theme.tint]},start+t,view),
      veil:(stage,x,y,rx,ry,strength,color)=>veil(stage,color ? {...theme,sky:[color,color]} : theme,x,y,rx,ry,strength),
      markWidth:h=>{ const s=markSize(h);return mark.ratio>=1 ? s : s*mark.ratio },
      mark:(stage,x,y,h,{turn=0,...look}={})=>stage.at(x,y,1,()=>(spec.fill==='accent' && inverse || mark).draw(stage,0,0,markSize(h),{color:theme.ink,tint:spec.fill==='accent' && !inverse ? theme.ink : undefined,...look}),turn)
    }
    const state=await Promise.resolve(scene.setup(spec,kit)).catch(cause=>{ throw new Error(`Scene ${index+1} (${spec.type}): ${cause.message}`,{cause}) })
    scenes.push({index,spec,scene,state,kit,start,seconds:beats*beat,from:Math.round(start*fps),to:Math.round((at+beats)*beat*fps)})
    at+=beats
  }
  const frames=scenes.at(-1).to
  const sceneAt=frame=>scenes.find(s=>frame<s.to) ?? scenes.at(-1)

  let sum
  /** Paints one frame. The number is the only input, so frames can be painted in any order. */
  async function paint(stage,frame) {
    const now=sceneAt(frame),{scene,state,kit,spec,seconds}=now,{ctx}=stage,{width,height}=ctx.canvas
    const local=(frame-now.from)/fps,open=shift=>Math.min(seconds-1e-6,Math.max(0,local+shift*SHUTTER/fps))
    const next=scenes[now.index+1],soft=(spec.focus ?? '')
    const blur=Math.max(/in|both/.test(soft) ? 1-local/FOCUS.into : 0,next && /out|both/.test(soft) ? 1-(seconds-local)/FOCUS.out : 0)
    const once=t=>{
      ctx.save()
      ctx.globalAlpha=1
      scene.draw(stage,state,t,kit)
      ctx.restore()
    }
    await scene.prepare?.(state,local,kit)
    const count=scene.rush?.(state,local) ?? 1
    if(count===1) once(open(0))
    else {
      // Averaging in 16 bits keeps the gradients as smooth as in a still frame.
      sum=sum?.length===width*height*4 ? sum.fill(0) : new Uint16Array(width*height*4)
      for(let i=0;i<count;i++) {
        once(open((i+.5)/count))
        const {data}=ctx.getImageData(0,0,width,height)
        for(let k=0;k<sum.length;k++) sum[k]+=data[k]
      }
      const picture=ctx.createImageData(width,height),{data}=picture
      for(let k=0;k<sum.length;k++) data[k]=(sum[k]+count/2)/count
      ctx.putImageData(picture,0,0)
    }
    if(blur>0) outOfFocus(stage,blur*FOCUS.radius)
    grain(stage,frame)
  }
  const cues=scenes.flatMap(({scene,state,kit,start,seconds})=>(scene.cues?.(state,kit) ?? [])
    .map(([sound,t,level])=>({sound,at:start+t,level})).filter(c=>c.at<start+seconds))
  // The band comes in where the first line springs apart, or at the first cut.
  const opening=scenes.find(s=>s.scene.drop),last=scenes.at(-1)
  return {fps,frames,beat,bpm,music,scenes,cues,paint,sceneAt,seconds:frames/fps,
    drop:music.drop!==undefined ? music.drop*beat : opening ? opening.start+opening.scene.drop(opening.state) : scenes[0].seconds,
    ending:last.start,hushed:scenes.filter(s=>s.spec.hush).map(s=>[s.start,s.start+s.seconds])}
}

const GRAIN=256
let noise
/** A trace of film grain, which also keeps the soft gradients from banding. */
function grain({ctx},frame) {
  if(!noise) {
    noise=createCanvas(GRAIN,GRAIN)
    const c=noise.getContext('2d'),picture=c.createImageData(GRAIN,GRAIN)
    for(let i=0;i<GRAIN*GRAIN;i++) {
      const v=chance(i,31)-.5
      picture.data.set(v<0 ? [0,0,0,-v*13] : [255,255,255,v*13],i*4)
    }
    c.putImageData(picture,0,0)
  }
  const {width,height}=ctx.canvas,x=Math.floor(chance(frame,1)*GRAIN),y=Math.floor(chance(frame,2)*GRAIN)
  ctx.save()
  ctx.setTransform(1,0,0,1,0,0)
  for(let gy=-y;gy<height;gy+=GRAIN) for(let gx=-x;gx<width;gx+=GRAIN) ctx.drawImage(noise,gx,gy)
  ctx.restore()
}
