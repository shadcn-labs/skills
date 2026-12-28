import {createCanvas, loadImage} from '@napi-rs/canvas'
import {parse, serializeOuter} from 'parse5'
import {existsSync, mkdirSync, writeFileSync} from 'node:fs'

// Only read the requested site and its own icons. Never execute page scripts.
async function get(url, home, limit) {
  for(let i=0;i<5;i++) {
    if(!['https:','http:'].includes(url.protocol) || url.username || url.password ||
       url.hostname.replace(/^www\./,'')!==home.hostname.replace(/^www\./,'') ||
       url.port!==home.port || (home.protocol==='https:' && url.protocol!=='https:')) {
      throw Error(`Inspect external destination manually: ${url.origin}`)
    }
    const res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(12000)})
    if(res.status>=300 && res.status<400 && res.headers.has('location')) {
      await res.body?.cancel()
      url=new URL(res.headers.get('location'),url)
      continue
    }
    if(!res.ok || !res.body) throw Error(`HTTP ${res.status} from ${url.pathname}`)
    const chunks=[]
    let size=0
    for await(const part of res.body) {
      size+=part.length
      if(size>limit) throw Error(`Too large: ${url.pathname}`)
      chunks.push(part)
    }
    return {bytes:Buffer.concat(chunks,size),url}
  }
  throw Error('Too many website redirects')
}

function inspect(html,url) {
  const meta=new Map(), marks=[], items=[], links=[]
  const text=node=>node.nodeName==='#text' ? node.value :
    (node.childNodes||[]).filter(child=>!['svg','style','script'].includes(child.tagName)).map(text).join(' ').replace(/\s+/g,' ').trim()
  let title,base=url
  const stack=[parse(html)]
  while(stack.length) {
    const node=stack.pop()
    const tag=node.tagName
    if(tag==='script' || tag==='style') continue
    if(node.childNodes) for(let i=node.childNodes.length-1;i>=0;i--) stack.push(node.childNodes[i])
    if(!tag) continue
    const a=Object.fromEntries(node.attrs.map(({name,value})=>[name,value]))
    if(a['data-slot']==='item-title' || ['a','h2','h3'].includes(tag)) {
      const value=text(node)
      if(value.length>=2 && value.length<=20 && !/^(log in|sign in|sign up|home|menu|privacy|terms|contact|skip.*)$/i.test(value)) {
        (a['data-slot']==='item-title'?items:links).push(value)
      }
    }
    if(!['title','base','meta','img','link','svg'].includes(tag)) continue
    if(tag==='title') title ??= node.childNodes[0]?.value
    if(tag==='base' && a.href && URL.canParse(a.href,url)) base=new URL(a.href,url)
    if(tag==='meta' && a.content) meta.set((a.property||a.name||'').toLowerCase(),a.content.trim())
    if(tag==='link' && a.href && /(?:^|\s)(?:apple-touch-icon(?:-precomposed)?|icon)(?:\s|$)/i.test(a.rel)) {
      const svg=/svg/i.test(a.type||a.href)
      marks.push({src:a.href,weight:svg?100:/apple/i.test(a.rel)?85:70})
    }
    const label=[a.alt,a['aria-label'],a.id,a.class,a.src].join(' ')
    if(/logo|logomark|brand-mark/i.test(label)) {
      if(tag==='img' && a.src) marks.push({src:a.src,weight:90})
      if(tag==='svg') marks.push({inline:serializeOuter(node),weight:90})
    }
  }
  const name=meta.get('og:site_name') || meta.get('application-name') ||
    (title||meta.get('og:title')||'').split(/\s+[|–—-]\s+/)[0].trim() || url.hostname.replace(/^www\./,'')
  const theme=meta.get('theme-color')
  const description=meta.get('description') || meta.get('og:description')
  const features=[...new Set([...items,...links])].filter(v=>v!==name).slice(0,8)
  return {name,theme,description,features,base,marks:marks.sort((a,b)=>b.weight-a.weight)}
}

function prepareSvg(xml) {
  // Standalone icons only; a linked sprite needs an agent to extract the symbol.
  if(/<(?:script|foreignObject|image)\b|<!ENTITY|@import|(?:href\s*=\s*['"]|url\(\s*['"]?)(?!#)/i.test(xml)) {
    throw Error('SVG is not self-contained')
  }
  const box=xml.match(/\bviewBox\s*=\s*['"]([^'"]+)['"]/i)?.[1].trim().split(/[\s,]+/).map(Number)
  if(!box || !(box[2]>0 && box[3]>0)) return Buffer.from(xml)
  const k=512/Math.max(box[2],box[3])
  return Buffer.from(xml.replace(/<svg\b([^>]*)>/i,(_,attrs)=>{
    const rest=attrs.replace(/\s(?:width|height)\s*=\s*(['"]).*?\1/gi,'')
    return `<svg width="${Math.round(box[2]*k)}" height="${Math.round(box[3]*k)}"${rest}>`
  }))
}

async function artwork(bytes) {
  if(/<svg\b/i.test(bytes.toString('utf8',0,1024))) bytes=prepareSvg(bytes.toString())
  const image=await loadImage(bytes)
  const scale=512/Math.max(image.width,image.height)
  const canvas=createCanvas(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)))
  const c=canvas.getContext('2d')
  c.drawImage(image,0,0,canvas.width,canvas.height)
  const pixels=canvas.data(), colors=new Map()
  let total=0, luminance=0, best=0, accent
  for(let i=0;i<pixels.length;i+=16) {
    if(pixels[i+3]<230) continue
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
    total++; luminance+=.213*r+.715*g+.072*b
    if(Math.max(r,g,b)-Math.min(r,g,b)<35) continue
    const key=(r>>4)*256+(g>>4)*16+(b>>4)
    const n=(colors.get(key)||0)+1
    colors.set(key,n)
    if(n>best) { best=n; accent='#'+pixels.toString('hex',i,i+3) }
  }
  if(!total) throw Error('Empty artwork')
  return {png:canvas.toBuffer('image/png'),paper:luminance/total>178?'#141419':'#ffffff',accent}
}

export async function fromWebsite(input) {
  if(existsSync('brief.json')) throw Error('Existing project: edit brief.json or start in a fresh folder')
  const home=new URL(input)
  const {bytes,url}=await get(home,home,8_000_000).catch(cause=>{
    throw new Error('Cannot read this homepage. Use the visible brand mark from a browser or the codebase and render brief.json.',{cause})
  })
  const {name,theme,description,features,base,marks}=inspect(bytes.toString(),url)
  const visited=new Set()
  let mark,source
  for(const {src,inline} of marks) {
    if(visited.has(src||inline)) continue
    if(visited.size>=6) break
    visited.add(src||inline)
    try {
      const file=inline ? Buffer.from(inline) : (await get(new URL(src,base),url,3_000_000)).bytes
      mark=await artwork(file)
      source=inline?'inline SVG':new URL(src,base).pathname
      break
    } catch(error) {
      console.warn(`Skipped icon: ${error.message}`)
    }
  }
  if(!mark) throw Error('No usable site icon. Extract the header mark in a browser or use the codebase, then render a local brief.')
  const logo='assets/site-mark.png'
  const rgb=/^#[0-9a-f]{6}$/i.test(theme) && theme.slice(1).match(/../g).map(v=>parseInt(v,16))
  const color=mark.accent || (rgb && Math.max(...rgb)-Math.min(...rgb)>35 ? theme : '#1051c9')
  const brand={name,logo,color,description,features}
  mkdirSync('assets',{recursive:true})
  writeFileSync(logo,mark.png,{flag:'wx'})
  writeFileSync('brief.json',JSON.stringify({brand,website:url.origin,source},null,2)+'\n',{flag:'wx'})
  console.log(`Using ${name} (${source}, ${color}). Edit brief.json to refine the result.`)
  return 'brief.json'
}
