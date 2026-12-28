import {execFileSync, spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync, renameSync, rmSync} from 'node:fs'
import {join} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {root,video,audio,asset} from './project.mjs'
import {renderFrame} from './film.mjs'

const common=['-v','error','-nostdin']
const work=mkdtempSync(join(root,'.post-jump-'))
const movie=join(work,'post-jump.mp4'), sheet=join(work,'review.jpg')
const run=(...args)=>execFileSync('ffmpeg',[...common,...args],{stdio:'inherit'})
async function* frames() {
  for(let n=0;n<528;n++) yield await renderFrame(n,work)
}
try {
  if(video) {
    // Cover the 16:9 area without stretching. Short clips hold their last frame.
    run('-ss',String(video.start),'-i',asset(video.file),'-an','-vf',
      'scale=1020:574:force_original_aspect_ratio=increase,crop=1020:574,setsar=1,tpad=stop_mode=clone:stop_duration=1,fps=60',
      '-frames:v','53','-start_number','0','-threads','2',join(work,'%d.png'))
  }
  const sound=[]
  if(audio!==false) {
    const bundled=audio==='effects'
    sound.push('-i',bundled ? join(import.meta.dirname,'foley.m4a') : asset(audio),'-map','0:v:0','-map','1:a:0')
    if(bundled) sound.push('-c:a','copy')
    else sound.push('-af','apad,atrim=duration=8.8,asetpts=PTS-STARTPTS','-ar','48000','-ac','2','-c:a','aac','-b:a','192k')
  }
  const encoder=spawn('ffmpeg',[...common,'-f','rawvideo','-pix_fmt','rgba','-video_size','1080x1080',
    '-framerate','60','-i','pipe:0',...sound,'-vf',
    'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-threads','4',
    '-crf','15','-preset','fast','-g','60','-movflags','+faststart',movie],{stdio:['pipe','ignore','inherit']})
  const [[code]]=await Promise.all([once(encoder,'close'),pipeline(frames(),encoder.stdin)])
  if(code!==0) throw Error(`Encoder failed (${code})`)
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',movie]))
  const v=info.streams.find(s=>s.codec_type==='video'), a=info.streams.find(s=>s.codec_type==='audio')
  if(v.width!==1080 || v.height!==1080 || v.r_frame_rate!=='60/1' || +v.nb_frames!==528 || +v.duration!==8.8 ||
     (audio===false ? !!a : !a || Math.abs(+a.duration-8.8)>.025)) throw Error('Unexpected stream metadata')
  const poses=[0,20,38,73,125,154,180,222,263,281,307,365,383,395,410,438,459,478,487,527]
  const select=poses.map(n=>`eq(n,${n})`).join('+')
  run('-xerror','-i',movie,'-vf',`select='${select}',scale=320:320,tile=4x5`,'-q:v','2','-frames:v','1',sheet)
  renameSync(sheet,join(root,'review.jpg'))
  renameSync(movie,join(root,'post-jump.mp4'))
  console.log(`528 frames at 60 fps, 1080x1080, ${a?'stereo AAC':'silent'}: ${join(root,'post-jump.mp4')}`)
} finally {
  rmSync(work,{recursive:true,force:true})
}
