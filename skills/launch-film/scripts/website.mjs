import {createCanvas, loadImage} from '@napi-rs/canvas'
import {parse, serializeOuter} from 'parse5'
import {existsSync, mkdirSync, writeFileSync} from 'node:fs'

// Reads a homepage and drafts a brief from it. Only the site and its own assets are fetched; page scripts never run.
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

const attr=(node,name)=>node.attrs?.find(a=>a.name===name)?.value

function markCandidate(node,a,base,url) {
  const label=[a.alt,a['aria-label'],a.id,a.class,a.src].join(' ')
  if(/favicon|apple-touch|app[-_ ]?icon|(?:^|\/)icon(?:[-_.]|\s|$)|wordmark|lockup/i.test(label)) return
  let home=false,header=false
  for(let parent=node.parentNode;parent;parent=parent.parentNode) {
    if(parent.tagName==='svg' || parent.tagName==='footer') return
    if(['header','nav','h1'].includes(parent.tagName)) header=true
    if(parent.tagName==='a') {
      const href=attr(parent,'href')
      if(!href || !URL.canParse(href,base)) return
      const link=new URL(href,base)
      if(link.origin!==url.origin || link.pathname!=='/' || !['','#top'].includes(link.hash) || link.search) return
      home=true
    }
  }
  const named=/logo|brand[-_ ]?mark/i.test(label)
  if(!named && !home) return
  const weight=(header?4:0)+(home?4:0)+(named?1:0)
  if(node.tagName==='img') return a.src && {src:a.src,weight}
  // CSS fill utilities override presentation attributes only on the live page.
  if(/\bfill-(?:foreground|current|primary)\b/.test(a.class)) {
    const fill=node.attrs.find(a=>a.name==='fill')
    if(fill) fill.value='currentColor'
  }
  return {inline:serializeOuter(node),weight}
}

function inspect(html,url) {
  const meta=new Map(), marks=[], items=[], links=[], styles=[]
  const text=node=>node.nodeName==='#text' ? node.value :
    (node.childNodes||[]).filter(child=>!['svg','style','script'].includes(child.tagName)).map(text).join(' ').replace(/\s+/g,' ').trim()
  let title,heading,base=url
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
    if(!['title','h1','base','meta','img','link','svg'].includes(tag)) continue
    if(tag==='title') title ??= node.childNodes[0]?.value
    if(tag==='h1') heading ??= text(node)
    if(tag==='base' && a.href && URL.canParse(a.href,url)) base=new URL(a.href,url)
    if(tag==='meta' && a.content) meta.set((a.property||a.name||'').toLowerCase(),a.content.trim())
    if(tag==='link' && a.rel==='stylesheet' && a.href) styles.push(a.href)
    if(tag==='img' || tag==='svg') {
      const candidate=markCandidate(node,a,base,url)
      if(candidate) marks.push(candidate)
    }
  }
  const name=meta.get('og:site_name') || meta.get('application-name') ||
    (title||meta.get('og:title')||'').split(/\s+[|–—-]\s+/)[0].trim() || url.hostname.replace(/^www\./,'')
  const theme=meta.get('theme-color')
  const description=meta.get('description') || meta.get('og:description')
  const features=[...new Set([...items,...links])].filter(v=>v!==name).slice(0,12)
  return {name,theme,description,heading,features,base,styles,marks:marks.sort((a,b)=>b.weight-a.weight)}
}

function prepareSvg(xml) {
  // Standalone icons only; a linked sprite needs an agent to extract the symbol.
  if(/<(?:script|foreignObject|image)\b|<!ENTITY|@import|(?:href\s*=\s*['"]|url\(\s*['"]?)(?!#)/i.test(xml)) {
    throw Error('SVG is not self-contained')
  }
  const box=xml.match(/\bviewBox\s*=\s*['"]([^'"]+)['"]/i)?.[1].trim().split(/[\s,]+/).map(Number)
  if(!box || !(box[2]>0 && box[3]>0)) return Buffer.from(xml)
  // Keep the symbol sharp even when it occupies only the left end of a lockup.
  const k=Math.min(512/box[3],4096/box[2])
  return Buffer.from(xml.replace(/<svg\b([^>]*)>/i,(_,attrs)=>{
    const rest=attrs.replace(/\s(?:width|height)\s*=\s*(['"]).*?\1/gi,'')
    return `<svg width="${Math.round(box[2]*k)}" height="${Math.round(box[3]*k)}"${rest}>`
  }))
}

function symbolBounds(canvas) {
  const {width,height}=canvas, pixels=canvas.data()
  const columns=new Uint8Array(width)
  let left=width,right=-1,top=height,bottom=-1
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    if(pixels[(y*width+x)*4+3]<16) continue
    columns[x]=1
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
  if(right<left) throw Error('Empty artwork')
  const h=bottom-top+1
  // Split a wide header lockup only at a clear gap between symbol and lettering.
  // A wide, continuous symbol (for example a zigzag) must stay intact.
  if(right-left+1>2.6*h) {
    let gap=0
    for(let x=left;x<=right;x++) {
      gap=columns[x]?0:gap+1
      if(gap>=.25*h && x-gap+1-left>=.45*h) {
        right=x-gap
        break
      }
    }
    if(right-left+1>2.6*h) throw Error('No separate symbol in wide artwork')
  }
  return [left,top,right-left+1,h]
}

async function artwork(bytes) {
  if(/<svg\b/i.test(bytes.toString('utf8',0,1024))) bytes=prepareSvg(bytes.toString())
  const image=await loadImage(bytes)
  const scale=Math.min(512/image.height,4096/image.width)
  const source=createCanvas(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)))
  source.getContext('2d').drawImage(image,0,0,source.width,source.height)
  const [x,y,w,h]=symbolBounds(source)
  const k=512/Math.max(w,h)
  const canvas=createCanvas(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)))
  canvas.getContext('2d').drawImage(source,x,y,w,h,0,0,canvas.width,canvas.height)
  const pixels=canvas.data(), colors=new Map()
  let total=0, best=0, accent
  for(let i=0;i<pixels.length;i+=16) {
    if(pixels[i+3]<230) continue
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
    total++
    if(Math.max(r,g,b)-Math.min(r,g,b)<35) continue
    const key=(r>>4)*256+(g>>4)*16+(b>>4)
    const n=(colors.get(key)||0)+1
    colors.set(key,n)
    if(n>best) { best=n; accent='#'+pixels.toString('hex',i,i+3) }
  }
  if(!total) throw Error('Empty artwork')
  // Reject opaque backgrounds and rounded app tiles rather than guessing which
  // pixels are backing and destroying negative space inside the symbol.
  if(total>=.89*Math.ceil(pixels.length/16)) throw Error('Artwork includes a solid tile')
  return {png:canvas.toBuffer('image/png'),accent}
}

function chromatic(value) {
  if(!/^#[0-9a-f]{6}$/i.test(value)) return
  const rgb=value.slice(1).match(/../g).map(v=>parseInt(v,16))
  if(Math.max(...rgb)-Math.min(...rgb)>35) return value
}

async function stylesheetAccent(styles,base,url) {
  for(const src of styles.slice(0,2)) {
    let css
    try {
      css=(await get(new URL(src,base),url,1_000_000)).bytes.toString()
    } catch(error) {
      console.warn(`Skipped stylesheet: ${error.message}`)
      continue
    }
    for(const [,hex] of css.matchAll(/--(?:color-)?(?:brand|primary|accent|cta-to)\s*:\s*(#[\da-f]{6})\b/gi)) {
      if(chromatic(hex)) return hex
    }
  }
}

/** A short line from a longer one: its first clause, if that fits on the screen. */
const clause=str=>str?.split(/[.!?:]\s| [—–|] /)[0].replace(/[.!?:]$/,'').trim()

function draft({heading,description,features}) {
  const lines=[clause(heading),clause(description)].filter(l=>l && l.length<=48),scenes=[
    {type:'spring',cards:features.slice(0,8).map(text=>({kind:'text',text}))}
  ]
  if(lines[0]) scenes.push({type:'headline',text:lines[0]})
  if(features.length>=5) scenes.push({type:'wheel',rows:features})
  if(lines[1] && lines[1]!==lines[0]) scenes.push({type:'headline',fill:'accent',text:lines[1]})
  return [...scenes,{type:'logo'}]
}

export async function fromWebsite(input) {
  if(existsSync('brief.json')) throw Error('Existing project: edit brief.json or start in a fresh folder')
  const home=new URL(input)
  const {bytes,url}=await get(home,home,8_000_000).catch(cause=>{
    throw new Error('Cannot read this homepage. Write brief.json by hand, with the mark from a browser or the codebase.',{cause})
  })
  const {name,theme,description,heading,features,base,styles,marks}=inspect(bytes.toString(),url)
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
      console.warn(`Skipped logo: ${error.message}`)
    }
  }
  if(!mark) throw Error('No standalone logo mark found. Use a transparent symbol from the header, brand kit or codebase in a local brief. Do not use a favicon or app icon.')
  const logo='assets/site-mark.png'
  const color=mark.accent || chromatic(theme) || await stylesheetAccent(styles,base,url) || '#1051c9'
  const brand={name,url:url.hostname.replace(/^www\./,''),mark:logo,accent:color}
  mkdirSync('assets',{recursive:true})
  writeFileSync(logo,mark.png,{flag:'wx'})
  writeFileSync('brief.json',JSON.stringify({brand,music:{bpm:120},scenes:draft({heading,description,features})},null,2)+'\n',{flag:'wx'})
  console.log(`Drafted brief.json for ${name} (mark: ${source}, accent: ${color}). It holds only words found on the page: rewrite the scenes before you deliver.`)
  return 'brief.json'
}
