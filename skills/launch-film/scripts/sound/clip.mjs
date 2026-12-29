// Stereo audio in memory: 48 kHz floats. ffmpeg decodes the recordings, the mix leaves as WAV. From muse-film (MIT).
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'

export const RATE=48_000
export const silence=samples=>({left:new Float32Array(samples),right:new Float32Array(samples)})
export const channels=clip=>[clip.left,clip.right]
export const excerpt=(clip,from,to)=>({left:clip.left.slice(from,to),right:clip.right.slice(from,to)})
export const decibels=db=>10**(db/20)

const decoded=new Map()
/** Decodes a whole file once; what comes back may be changed freely. `from` and `to` are seconds. */
export function decode(file,{from=0,to}={}) {
  let clip=decoded.get(file)
  if(!clip) {
    const bytes=execFileSync('ffmpeg',['-v','error','-xerror','-i',file,'-map','0:a:0','-ac','2','-ar',String(RATE),'-f','f32le','-'],{maxBuffer:2**30})
    const samples=new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
    clip=silence(samples.length/2)
    for(let i=0;i<clip.left.length;i++) { clip.left[i]=samples[2*i];clip.right[i]=samples[2*i+1] }
    decoded.set(file,clip)
  }
  return excerpt(clip,Math.round(from*RATE),to===undefined ? clip.left.length : Math.round(to*RATE))
}

/** 24-bit PCM: a 44-byte header, then left and right in turn. */
export function writeWav(file,clip) {
  const size=clip.left.length*6,wav=Buffer.alloc(44+size)
  wav.write('RIFF',0);wav.writeUInt32LE(36+size,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(RATE,24);wav.writeUInt32LE(RATE*6,28)
  wav.writeUInt16LE(6,32);wav.writeUInt16LE(24,34);wav.write('data',36);wav.writeUInt32LE(size,40)
  let at=44
  for(let i=0;i<clip.left.length;i++) for(const v of [clip.left[i],clip.right[i]]) at=wav.writeIntLE(Math.round(Math.max(-1,Math.min(1,v))*(2**23-1)),at,3)
  writeFileSync(file,wav)
}
