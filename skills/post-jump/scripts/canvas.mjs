import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {pipeline} from 'node:stream/promises'
import {join} from 'node:path'
import {createCanvas,loadImage,GlobalFonts,Path2D} from '@napi-rs/canvas'
import {brand,post,website,asset} from './project.mjs'
import {createFilm,plateIndex} from './film.mjs'

export async function renderCanvas(movie,sound,dir,plates) {
  if(brand.font && !GlobalFonts.registerFromPath(asset(brand.font),'PostFont')) throw Error('Cannot load brand.font')
  const logo=await loadImage(asset(brand.logo))
  const avatar=post.avatar ? await loadImage(asset(post.avatar)) : logo
  const capture=post.header ? await loadImage(asset(post.header)) : null
  const draw=createFilm({brand,post,website},{createCanvas,Path2D,logo,avatar,capture})
  async function* frames() {
    for(let n=0;n<528;n++) {
      const index=plateIndex(n,plates)
      const plate=index===null ? null : await loadImage(join(dir,`${index}.png`))
      yield draw(n,plate).data()
    }
  }
  const encoder=spawn('ffmpeg',['-v','error','-nostdin','-f','rawvideo','-pix_fmt','rgba','-video_size','1080x1080',
    '-framerate','60','-i','pipe:0',...sound,'-vf',
    'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-threads','4',
    '-crf','15','-preset','fast','-g','60','-movflags','+faststart',movie],{stdio:['pipe','ignore','inherit']})
  const [[code]]=await Promise.all([once(encoder,'close'),pipeline(frames(),encoder.stdin)])
  if(code!==0) throw Error(`Encoder failed (${code})`)
}
