import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,extname,join,resolve} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {fromWebsite} from './website.mjs'
import {normalize,prepareArt} from './brand.mjs'
import {createFilm,width,height,frames,fps,poses} from './film.mjs'

const {positionals,values}=parseArgs({allowPositionals:true,options:{renderer:{type:'string',default:'remotion'},studio:{type:'boolean'}}})
const native=values.renderer==='canvas'
if(positionals.length!==1 || (!native && values.renderer!=='remotion') || (native && values.studio)) {
  throw Error('Usage: node render.mjs <website URL or brief.json> [--renderer remotion|canvas] [--studio (Remotion only)]')
}
const input=positionals[0],cwd=import.meta.dirname
const path=resolve(/^https?:\/\//i.test(input) ? await fromWebsite(input) : input)
const root=dirname(path),brief=JSON.parse(readFileSync(path,'utf8')),brand=normalize(brief)
const {audio='effects'}=brief
const track=audio===false ? null : audio==='effects' ? join(cwd,'pulse.m4a') : resolve(root,audio)
const cli=native ? null : join(dirname(fileURLToPath(import.meta.resolve('@remotion/cli/package.json'))),'remotion-cli.js')
function run(tool,args,stdio='inherit') {
  return native ? execFileSync(tool,args,{stdio}) : execFileSync(process.execPath,[cli,tool,...args],{cwd,stdio})
}
const work=mkdtempSync(join(root,'.logo-rush-')),media=join(work,'media')
const movie=join(work,'logo-rush.mp4'),picture=track?join(work,'picture.mp4'):movie
const common=['-v','error','-nostdin']

function remotion() {
  const props=join(work,'props.json')
  const sound=values.studio && track ? 'sound'+extname(track) : undefined
  if(sound) copyFileSync(track,join(media,sound))
  writeFileSync(props,JSON.stringify({brand,sound}))
  const options=[`--public-dir=${media}`,`--props=${props}`]
  if(values.studio) return run('studio',['remotion.jsx',...options,'--no-open','--force-new'])
  run('render',['remotion.jsx','LogoRush',picture,...options,'--muted','--image-format=png','--color-space=bt709',
    '--crf=15','--x264-preset=fast',`--gop=${fps}`,'--concurrency=2','--log=warn'])
}
async function canvas() {
  const [light,dark,cloud,winter]=await Promise.all(['light.png','dark.png','cloud.jpg','winter.jpg'].map(file=>loadImage(join(media,file))))
  const surface=createCanvas(width,height),draw=createFilm(surface.getContext('2d'),brand,{light,dark,cloud,winter})
  async function* pixels() {
    for(let i=0;i<frames;i++) {draw(i);yield surface.data()}
  }
  const encoder=spawn('ffmpeg',[...common,'-f','rawvideo','-pix_fmt','rgba','-video_size',`${width}x${height}`,
    '-framerate',String(fps),'-i','pipe:0','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-threads','4',
    '-crf','15','-preset','fast','-g',String(fps),'-movflags','+faststart',picture],{stdio:['pipe','ignore','inherit']})
  const [[code]]=await Promise.all([once(encoder,'close'),pipeline(pixels(),encoder.stdin)])
  if(code!==0) throw Error(`Encoder failed (${code})`)
}
async function finish() {
  if(track) {
    const codec=audio==='effects' ? ['-c:a','copy'] : ['-af',`apad,atrim=duration=${frames/fps},asetpts=PTS-STARTPTS`,'-c:a','aac','-ac','2','-b:a','192k']
    run('ffmpeg',[...common,'-i',picture,'-i',track,'-map','0:v:0','-map','1:a:0','-c:v','copy',...codec,'-movflags','+faststart',movie])
  }
  const {streams}=JSON.parse(run('ffprobe',['-v','error','-show_streams','-of','json',movie],['ignore','pipe','inherit']))
  const v=streams.find(s=>s.codec_type==='video'),a=streams.find(s=>s.codec_type==='audio')
  if(v?.width!==width || v.height!==height || +v.nb_frames!==frames || v.r_frame_rate!==`${fps}/1` || Math.abs(+v.duration-frames/fps)>.002 ||
    (track ? a?.codec_name!=='aac' || Math.abs(+a.duration-frames/fps)>.03 : !!a)) throw Error('Unexpected stream metadata')
  // Decode thumbnails from the actual movie. Bundled FFmpeg does not include the tile filter.
  const grid=createCanvas(1280,180*Math.ceil(poses.length/4)),c=grid.getContext('2d')
  const files=poses.map(n=>join(work,`pose-${n}.png`))
  run('ffmpeg',[...common,'-xerror','-filter_threads','1','-i',movie,...poses.flatMap((n,i)=>[
    '-an','-vf',`trim=start_frame=${n}:end_frame=${n+1},scale=320:180`,'-frames:v','1','-threads','1','-update','1',files[i]])])
  for(const [i,file] of files.entries()) c.drawImage(await loadImage(file),i%4*320,Math.floor(i/4)*180)
  const sheet=join(work,'review.jpg')
  writeFileSync(sheet,grid.toBuffer('image/jpeg',94))
  renameSync(sheet,join(root,'review.jpg'));renameSync(movie,join(root,'logo-rush.mp4'))
  console.log(`${values.renderer}: ${frames} frames at ${fps} fps, ${width}×${height}, ${track?'stereo AAC':'silent'}: ${join(root,'logo-rush.mp4')}`)
}
try {
  mkdirSync(media)
  await prepareArt(root,media,brief.brand,brand.color)
  if(native) await canvas()
  else remotion()
  if(!values.studio) await finish()
} finally {
  rmSync(work,{recursive:true,force:true})
}
