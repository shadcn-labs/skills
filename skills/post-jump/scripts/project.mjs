import {readFileSync, statSync} from 'node:fs'
import {dirname, resolve} from 'node:path'
import {fromWebsite} from './website.mjs'
import {parseArgs} from 'node:util'

const {values,positionals}=parseArgs({
  options:{renderer:{type:'string',default:'remotion'},studio:{type:'boolean',default:false}},
  allowPositionals:true
})
export const {renderer,studio}=values
if(positionals.length!==1 || !['remotion','canvas'].includes(renderer) || (studio && renderer==='canvas')) {
  throw Error('Usage: node render.mjs <website URL or brief.json> [--renderer remotion|canvas] [--studio (Remotion only)]')
}
const [input]=positionals
const brief=resolve(/^https?:\/\//i.test(input) ? await fromWebsite(input) : input)
export const root=dirname(brief)
export const {brand,website,post={},video,audio='effects'}=JSON.parse(readFileSync(brief,'utf8'))

function required(value,key) {
  if(typeof value!=='string' || !value.trim()) throw Error(`Missing ${key}`)
}
export function asset(name) {
  required(name,'asset path')
  const file=resolve(root,name)
  if(!statSync(file).isFile()) throw Error(`Expected a file: ${file}`)
  return file
}
required(brand?.name,'brand.name')
required(brand.logo,'brand.logo')
brand.paper ??= '#ffffff'
brand.bottom ??= brand.color
for(const key of ['color','bottom','paper']) {
  if(!/^#[0-9a-f]{6}$/i.test(brand[key])) throw Error(`brand.${key} must be #RRGGBB`)
}
if(!post.header && !post.caption) {
  post.concept=true
  post.caption='Wait, where’s our logo going?'
}
if(!post.header) {
  required(post.caption,'post.caption or post.header')
  if(post.caption.split('\n').length>2) throw Error('Use one or two caption lines, or supply a post.header crop')
}
if(post.concept) {
  if(post.header) throw Error('Mock posts need the generated header for the mock label')
  post.handle ??= brand.name.toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,15)
  post.verified ??= true
  post.date ??= '9:15 PM · Dec 20, 2026'
  post.views ??= 16600
  post.replies ??= 15
  post.reposts ??= 9
  post.likes ??= 519
  post.bookmarks ??= 426
}
for(const [key,value] of Object.entries({round:brand.round,mascot:brand.mascot,verified:post.verified,concept:post.concept})) {
  if(value!==undefined && typeof value!=='boolean') throw Error(`${key} must be a boolean`)
}
const compact=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1})
for(const key of ['views','replies','likes','reposts','bookmarks']) {
  const value=post[key]
  if(value==null) continue
  if(Number.isSafeInteger(value) && value>=0) post[key]=compact.format(value)
  else if(typeof value!=='string' || !/^\d[\d.,]*[KMBT]?$/i.test(value)) throw Error(`Invalid post.${key}`)
}
if(video) {
  required(video.file,'video.file')
  video.start ??= 0
  if(!Number.isFinite(video.start) || video.start<0) throw Error('video.start must be seconds >= 0')
}
