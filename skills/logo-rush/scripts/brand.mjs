import {createCanvas,loadImage} from '@napi-rs/canvas'
import {join,resolve} from 'node:path'
import {writeFileSync} from 'node:fs'

function headline(copy) {
  const first=copy.split(/ [—–] |[.!?] /)[0].replace(/[.!?]$/,'')
  // Keep a short clause intact. Drop long lists of supported tools, not the last noun.
  const title=first.length<=68 ? first : first.split(/,|;|: | for | with | including /i)[0]
  if(title.length<26) return [title]
  const breaks=[...title.matchAll(/ /g)].map(m=>m.index)
  const half=title.length/2
  const k=breaks.sort((a,b)=>Math.abs(a-half)-Math.abs(b-half))[0]
  return k ? [title.slice(0,k),title.slice(k+1)] : [title]
}

export function normalize({brand,website}) {
  if(!brand?.name?.trim() || !brand.logo) throw Error('Provide brand.name and a local brand.logo')
  const name=brand.name.trim(),color=brand.color ?? '#1051c9'
  if(!/^#[0-9a-f]{6}$/i.test(color)) throw Error('brand.color must be #RRGGBB')
  const domain=brand.domain || (website && new URL(website).hostname.replace(/^www\./,'')) || name
  const handle=brand.handle?.replace(/^@/,'') || name.toLowerCase().replace(/[^\p{L}\p{N}_]/gu,'').slice(0,22) || 'studio'
  const list=brand.features ?? []
  if(!Array.isArray(list) || list.some(v=>typeof v!=='string' || !v.trim())) throw Error('Use an array of feature names')
  const features=[...new Set([...list,'Explore','Discover','Choose','Create','Review','Organize','Share','Publish'])].slice(0,8)
  const copy=brand.description?.trim() || `${name} · ${features.slice(0,4).join(' / ')}`
  const lines=brand.lines ?? headline(copy)
  if(!Array.isArray(lines) || ![1,2].includes(lines.length) || lines.some(v=>typeof v!=='string' || !v.trim())) throw Error('Use one or two short brand.lines')
  const description=copy.length<=172 ? copy : lines.join(' ')
  return {name,color,domain,handle,description,features,lines}
}

// Generate contrast variants once, outside the per-frame render and Studio tabs.
export async function prepareArt(root,media,brand,color) {
  const rgb=color.slice(1).match(/../g).map(v=>parseInt(v,16))
  const image=await loadImage(resolve(root,brand.logo))
  const scale=512/Math.max(image.width,image.height)
  const mark=createCanvas(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)))
  const ctx=mark.getContext('2d')
  ctx.drawImage(image,0,0,mark.width,mark.height)
  const pixels=ctx.getImageData(0,0,mark.width,mark.height),p=pixels.data
  let weight=0,lum=0
  for(let i=0;i<p.length;i+=4) {
    weight+=p[i+3];lum+=p[i+3]*(.2126*p[i]+.7152*p[i+1]+.0722*p[i+2])
  }
  if(!weight) throw Error('Transparent brand logo')
  const dark=lum/weight<135
  const save=(canvas,key)=>writeFileSync(join(media,key+'.png'),canvas.toBuffer('image/png'))
  save(mark,dark?'dark':'light')
  if(brand.inverse) {
    const alternate=await loadImage(resolve(root,brand.inverse))
    ctx.clearRect(0,0,mark.width,mark.height)
    const k=Math.min(mark.width/alternate.width,mark.height/alternate.height)
    ctx.drawImage(alternate,(mark.width-alternate.width*k)/2,(mark.height-alternate.height*k)/2,alternate.width*k,alternate.height*k)
  } else {
    for(let i=0;i<p.length;i+=4) {
      // Map the dominant fill to white or black, retaining contrasting details.
      const value=255-Math.min(255,Math.max(0,Math.round((.2126*p[i]+.7152*p[i+1]+.0722*p[i+2]-lum/weight)*2+(dark?0:255))))
      p[i]=p[i+1]=p[i+2]=value
    }
    ctx.putImageData(pixels,0,0)
  }
  save(mark,dark?'light':'dark')
  for(const key of ['winter','cloud']) {
    const src=await loadImage(brand[key] ? resolve(root,brand[key]) : join(import.meta.dirname,key+'.jpg'))
    const plate=createCanvas(1920,1080),c=plate.getContext('2d')
    const k=Math.max(1920/src.width,1080/src.height)
    c.drawImage(src,(1920-src.width*k)/2,(1080-src.height*k)/2,src.width*k,src.height*k)
    if(!brand[key]) {
      const data=c.getImageData(0,0,1920,1080),v=data.data
      const table=Array.from({length:256},(_,i)=>rgb.map(ch=>key==='cloud' ? ch+(245-ch)*i/255 : Math.min(255,i*(.62+ch/310)+ch*.034)))
      for(let i=0;i<v.length;i+=4) {
        const tone=table[v[i]]
        v[i]=tone[0];v[i+1]=tone[1];v[i+2]=tone[2]
      }
      c.putImageData(data,0,0)
    }
    writeFileSync(join(media,key+'.jpg'),plate.toBuffer('image/jpeg',94))
  }
}
