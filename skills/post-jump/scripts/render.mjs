import {execFileSync} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,extname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {root,brand,post,website,video,audio,asset,renderer,studio} from './project.mjs'

const native=renderer==='canvas'
const cwd=import.meta.dirname
const common=['-v','error','-nostdin']
function remotionCli() {
  const manifest=fileURLToPath(import.meta.resolve('@remotion/cli/package.json'))
  return join(dirname(manifest),JSON.parse(readFileSync(manifest,'utf8')).bin.remotion)
}
const cli=native ? null : remotionCli()
function run(tool,args,stdio='inherit') {
  return native ? execFileSync(tool,args,{stdio}) : execFileSync(process.execPath,[cli,tool,...args],{cwd,stdio})
}
const soundFile=audio==='effects' ? join(cwd,'foley.m4a') : audio===false ? null : asset(audio)
const sound=soundFile ? ['-i',soundFile,'-map','0:v:0','-map','1:a:0'] : []
if(audio==='effects') sound.push('-c:a','copy')
else if(soundFile) sound.push('-af','apad,atrim=duration=8.8,asetpts=PTS-STARTPTS','-ar','48000','-ac','2','-c:a','aac','-b:a','192k')

const work=mkdtempSync(join(root,'.post-jump-'))
const media=join(work,'media'),movie=join(work,'post-jump.mp4'),sheet=join(work,'review.jpg')
function preparePlates() {
  if(!video) return 0
  run('ffmpeg',[...common,'-ss',String(video.start),'-i',asset(video.file),'-an','-vf',
    'scale=1020:574:force_original_aspect_ratio=increase,crop=1020:574','-r','60','-frames:v','53',
    '-start_number','0','-threads','2',join(media,'%d.png')])
  const count=readdirSync(media).length
  if(!count) throw Error('No frames at video.start')
  return count
}
function renderRemotion(plates) {
  // Serve only the approved media, never the whole brief directory or node_modules.
  function stage(key,file) {
    if(!file) return undefined
    const name=key+extname(file)
    copyFileSync(file,join(media,name))
    return name
  }
  const props=join(work,'props.json')
  writeFileSync(props,JSON.stringify({
    brand:{...brand,logo:stage('logo',asset(brand.logo)),font:stage('font',brand.font && asset(brand.font))},
    post:{...post,avatar:stage('avatar',post.avatar && asset(post.avatar)),header:stage('header',post.header && asset(post.header))},
    website,plates,sound:studio ? stage('sound',soundFile) : undefined
  }))
  const options=[`--props=${props}`,`--public-dir=${media}`]
  if(studio) {
    run('studio',['remotion.jsx',...options,'--no-open','--force-new'])
    return
  }
  // Render the composition, then mux the original AAC without another generation of loss.
  const picture=soundFile ? join(work,'picture.mp4') : movie
  run('render',['remotion.jsx','PostJump',picture,...options,'--muted','--image-format=png','--color-space=bt709',
    '--crf=15','--x264-preset=fast','--gop=60','--concurrency=2','--log=warn'])
  if(soundFile) run('ffmpeg',[...common,'-i',picture,...sound,'-c:v','copy','-movflags','+faststart',movie])
}
async function review() {
  const info=JSON.parse(run('ffprobe',['-v','error','-show_streams','-of','json',movie],['ignore','pipe','inherit']))
  const v=info.streams.find(s=>s.codec_type==='video'), a=info.streams.find(s=>s.codec_type==='audio')
  if(v.width!==1080 || v.height!==1080 || v.r_frame_rate!=='60/1' || +v.nb_frames!==528 || +v.duration!==8.8 ||
     (audio===false ? !!a : !a || Math.abs(+a.duration-8.8)>.025)) throw Error('Unexpected stream metadata')
  const poses=[0,20,38,73,125,154,180,222,263,281,307,365,383,395,410,438,459,478,487,527]
  if(native) {
    const select=poses.map(n=>`eq(n,${n})`).join('+')
    run('ffmpeg',[...common,'-xerror','-i',movie,'-vf',`select='${select}',scale=320:320,tile=4x5`,'-q:v','2','-frames:v','1',sheet])
  } else {
    // Remotion's FFmpeg includes trim and scale but not select or tile.
    const files=poses.map(n=>join(work,`pose-${n}.png`))
    run('ffmpeg',[...common,'-xerror','-filter_threads','1','-i',movie,...poses.flatMap((n,i)=>[
      '-an','-vf',`trim=start_frame=${n}:end_frame=${n+1},scale=320:320`,'-frames:v','1','-threads','1','-update','1',files[i]])])
    const grid=createCanvas(1280,1600),ctx=grid.getContext('2d')
    for(const [i,file] of files.entries()) ctx.drawImage(await loadImage(file),i%4*320,Math.floor(i/4)*320)
    writeFileSync(sheet,grid.toBuffer('image/jpeg',92))
  }
  renameSync(sheet,join(root,'review.jpg'))
  renameSync(movie,join(root,'post-jump.mp4'))
  console.log(`${renderer}: 528 frames at 60 fps, 1080x1080, ${a?'stereo AAC':'silent'}: ${join(root,'post-jump.mp4')}`)
}
try {
  mkdirSync(media)
  const plates=preparePlates()
  if(native) {
    const {renderCanvas}=await import('./canvas.mjs')
    await renderCanvas(movie,sound,media,plates)
  } else renderRemotion(plates)
  if(!studio) await review()
} finally {
  rmSync(work,{recursive:true,force:true})
}
