// node render.mjs <website URL or brief.json> [--sheet] [--still 3.2,10] [--from 4 --to 9] [--scale .5] [--workers 6] [--sound]
import {createCanvas,GlobalFonts,loadImage} from '@napi-rs/canvas'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {availableParallelism} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {Worker} from 'node:worker_threads'
import {openFilm} from './film.mjs'
import {writeWav} from './sound/clip.mjs'
import {soundtrack} from './sound/mix.mjs'
import {H,Stage,W} from './stage.mjs'
import {fromWebsite} from './website.mjs'

const {positionals:[input],values}=parseArgs({allowPositionals:true,options:{
  sheet:{type:'boolean'},still:{type:'string'},from:{type:'string'},to:{type:'string'},scale:{type:'string',default:'1'},
  workers:{type:'string',default:String(Math.max(1,availableParallelism()-1))},sound:{type:'boolean'}
}})
if(!input) throw Error('Usage: node render.mjs <website URL or brief.json> [--sheet] [--still s,s] [--from s --to s] [--scale n] [--sound]')
const path=resolve(/^https?:\/\//i.test(input) ? await fromWebsite(input) : input),root=dirname(path)
const brief=JSON.parse(readFileSync(path,'utf8')),film=await openFilm(brief,root),{fps,frames,scenes}=film
const scale=Number(values.scale),ffmpeg=(...args)=>execFileSync('ffmpeg',['-v','error','-xerror','-nostdin','-y',...args],{stdio:['ignore','inherit','inherit']})
const clock=seconds=>seconds.toFixed(2).padStart(5,'0')

/** Paints frames on every core and hands them over in order. */
async function painted(list,size,use) {
  const waiting=new Map(),count=Math.min(Number(values.workers),list.length)
  let next=0,wake
  const failed=new Promise((_,reject)=>{ wake=reject })
  let arrived=Promise.withResolvers()
  const workers=Array.from({length:count},()=>{
    const worker=new Worker(new URL('./worker.mjs',import.meta.url),{workerData:{brief,root,scale:size}})
    worker.on('error',wake)
    worker.on('message',({frame,pixels})=>{ waiting.set(frame,pixels);worker.idle=true;arrived.resolve();arrived=Promise.withResolvers() })
    worker.idle=true
    return worker
  })
  try {
    for(const [i,frame] of list.entries()) {
      while(!waiting.has(frame)) {
        for(const worker of workers) if(worker.idle && next<list.length && next<i+count*3) { worker.idle=false;worker.postMessage(list[next++]) }
        await Promise.race([arrived.promise,failed])
      }
      const pixels=waiting.get(frame)
      waiting.delete(frame)
      await use(pixels,frame,i)
    }
  } finally { await Promise.all(workers.map(w=>w.terminate())) }
}

/** Four moments of every scene, or frames of the finished movie, side by side. */
async function sheet(file,load,list,columns=4) {
  const w=480,h=270,gap=10,label=30
  GlobalFonts.registerFromPath(join(import.meta.dirname,'fonts','GeistMono-Medium.ttf'),'Label')
  const canvas=createCanvas(columns*(w+gap)+gap,Math.ceil(list.length/columns)*(h+label+gap)+gap),c=canvas.getContext('2d')
  c.fillStyle='#17171a'
  c.fillRect(0,0,canvas.width,canvas.height)
  c.font='16px Label'
  await load((image,i)=>{
    const x=gap+i%columns*(w+gap),y=gap+Math.floor(i/columns)*(h+label+gap),scene=film.sceneAt(list[i])
    c.drawImage(image,x,y,w,h)
    c.fillStyle='#b9b9c2'
    c.fillText(`${clock(list[i]/fps)}s  ${scene.index+1} ${scene.spec.type}`,x,y+h+20)
  })
  writeFileSync(file,canvas.toBuffer('image/jpeg',92))
  console.log(file)
}
const moments=scenes.flatMap(s=>[.12,.38,.66,.95].map(p=>Math.min(s.to-1,Math.round(s.from+(s.to-s.from)*p))))

if(values.still) {
  const list=values.still.split(',').map(s=>Math.min(frames-1,Math.round(Number(s)*fps)))
  mkdirSync(join(root,'stills'),{recursive:true})
  const canvas=createCanvas(Math.round(W*scale),Math.round(H*scale)),ctx=canvas.getContext('2d')
  ctx.scale(scale,scale)
  for(const frame of list) {
    await film.paint(new Stage(ctx),frame)
    const file=join(root,'stills',`${clock(frame/fps)}.png`)
    writeFileSync(file,canvas.toBuffer('image/png'))
    console.log(file)
  }
} else if(values.sheet) {
  await sheet(join(root,'storyboard.jpg'),async put=>{
    const canvas=createCanvas(W/4,H/4),c=canvas.getContext('2d')
    await painted(moments,.25,(pixels,_,i)=>{
      const picture=c.createImageData(W/4,H/4)
      picture.data.set(pixels)
      c.putImageData(picture,0,0)
      put(canvas,i)
    })
  },moments)
} else await movie()

async function movie() {
  const work=mkdtempSync(join(root,'.launch-film-')),name='launch-film.mp4',done=join(work,name)
  const from=Math.round(Number(values.from ?? 0)*fps),to=values.to ? Math.min(frames,Math.round(Number(values.to)*fps)) : frames,part=from>0 || to<frames
  try {
    const track=brief.audio===false ? undefined : join(work,'sound.wav')
    if(track) {
      const mixed=soundtrack(film,{track:typeof brief.audio==='string' ? resolve(root,brief.audio) : undefined})
      writeWav(track,mixed.clip)
      console.log(`Sound: ${mixed.loudness.toFixed(1)} LUFS, peak ${mixed.peak.toFixed(1)} dBFS`)
      if(values.sound) { renameSync(track,join(root,'sound.wav'));return }
    }
    const picture=join(work,'picture.mp4'),width=Math.round(W*scale),height=Math.round(H*scale)
    const encoder=spawn('ffmpeg',['-v','error','-xerror','-y','-f','rawvideo','-pix_fmt','rgba','-s',`${width}x${height}`,'-framerate',String(fps),'-i','-',
      '-vf','scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv',
      '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-c:v','libx264','-preset','medium','-crf','17','-g',String(fps*2),'-movflags','+faststart',picture],
      {stdio:['pipe','inherit','inherit']}),closed=once(encoder,'close'),started=performance.now()
    await painted(Array.from({length:to-from},(_,i)=>from+i),scale,async (pixels,_,i)=>{
      if(!encoder.stdin.write(pixels)) await once(encoder.stdin,'drain')
      if((i+1)%300===0) console.log(`${i+1}/${to-from} frames`)
    })
    encoder.stdin.end()
    const [code]=await closed
    if(code!==0) throw Error(`The encoder failed (${code})`)
    const length=String((to-from)/fps)
    ffmpeg('-i',picture,...(track ? ['-ss',String(from/fps),'-i',track,'-map','0:v:0','-map','1:a:0','-c:a','aac','-b:a','256k','-ar','48000'] : []),'-c:v','copy','-t',length,'-movflags','+faststart',done)
    const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',done])),video=streams.find(s=>s.codec_type==='video')
    if(+video.nb_frames!==to-from || video.width!==width || !!track!==streams.some(s=>s.codec_type==='audio')) throw Error('The movie does not match the brief')
    if(!part) {
      // Read back from the movie itself, not from the renderer.
      ffmpeg('-i',done,'-vf',`select='${moments.map(f=>`eq(n,${f})`).join('+')}',scale=480:270`,'-fps_mode','vfr',join(work,'%03d.png'))
      await sheet(join(root,'review.jpg'),async put=>{ for(const i of moments.keys()) put(await loadImage(join(work,`${String(i+1).padStart(3,'0')}.png`)),i) },moments)
    }
    const target=join(root,part ? 'part.mp4' : name)
    renameSync(done,target)
    console.log(`${target}: ${to-from} frames, ${width}×${height}, ${fps} fps, ${length} s, ${track ? 'stereo AAC' : 'silent'} (${((performance.now()-started)/1000).toFixed(0)} s)`)
  } finally { rmSync(work,{recursive:true,force:true}) }
}
