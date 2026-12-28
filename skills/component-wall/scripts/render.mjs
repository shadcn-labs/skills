import {execFileSync, spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp, readdir, readFile, rename, rm, stat} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {loadImage} from '@napi-rs/canvas'
import {createFilm, fps, height, width} from './film.mjs'
import {readOptions} from './options.mjs'

const {columns, theme, positionals} = readOptions()
const [mode, source] = positionals
if (positionals.length > 2 || !((mode === 'wall' && !source) || (mode === 'focus' && source))) {
  throw Error('Usage: node renderer/render.mjs (wall | focus <demo.mp4 or frame directory>) [--columns N] [--theme light|dark]')
}

async function image(path) {
  const result = await loadImage(await readFile(path))
  if (!result.width || !result.height) throw Error(`Empty image: ${path}`)
  return result
}

async function images(dir) {
  return (await readdir(dir))
    .filter(name => /\.(png|jpe?g|webp)$/i.test(name))
    .sort((a, b) => a.localeCompare(b, 'en', {numeric: true}))
    .map(name => join(dir, name))
}

async function demoFrames(work) {
  if (mode === 'wall') return []
  let dir = source
  if (!(await stat(source)).isDirectory()) {
    dir = work
    execFileSync('ffmpeg', [
      '-v', 'error', '-nostdin', '-xerror', '-i', resolve(source), '-an',
      '-vf', `fps=${fps},scale=round(iw*sar):ih,setsar=1`,
      '-frames:v', String(12 * fps + 1), join(dir, '%05d.png'),
    ])
  }
  const frames = await images(dir)
  if (frames.length < fps || frames.length > 12 * fps) {
    throw Error('Use a 1 to 12 second interaction or 60 to 720 frames')
  }
  return frames
}

async function encode(movie, film, first, frames) {
  async function* pixels() {
    let current = first
    for (let i = 0; i < film.length; i++) {
      if (i > film.start && i < film.end) {
        current = await image(frames[i - film.start])
        if (current.width !== first.width || current.height !== first.height) {
          throw Error('Use the same crop for every demo frame')
        }
      }
      yield film.draw(i, current)
    }
  }
  const encoder = spawn('ffmpeg', [
    '-v', 'error', '-nostdin', '-f', 'rawvideo', '-pix_fmt', 'rgba',
    '-video_size', `${width}x${height}`, '-framerate', String(fps), '-i', 'pipe:0',
    '-vf', 'scale=out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709',
    '-color_trc', 'bt709', '-color_primaries', 'bt709', '-c:v', 'libx264',
    '-preset', 'fast', '-crf', '16', '-movflags', '+faststart', movie,
  ], {stdio: ['pipe', 'ignore', 'inherit']})
  const [[code]] = await Promise.all([once(encoder, 'close'), pipeline(pixels(), encoder.stdin)])
  if (code !== 0) throw Error(`FFmpeg exited with code ${code}`)
}

const cards = await images('cards')
if (!cards.length) throw Error('Add component screenshots to cards/')
const logo = await image('logo.png')
const work = await mkdtemp('.render-')
try {
  const frames = await demoFrames(work)
  const first = frames.length ? await image(frames[0]) : null
  const film = createFilm(logo, await Promise.all(cards.map(image)), first, frames.length, columns, theme)
  const output = `component-${mode}.mp4`
  const movie = join(work, output)
  await encode(movie, film, first, frames)
  const [stream] = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_streams', '-of', 'json', movie,
  ])).streams
  if (stream.width !== width || stream.height !== height ||
      stream.avg_frame_rate !== `${fps}/1` || Number(stream.nb_frames) !== film.length) {
    throw Error('Unexpected video size, rate or frame count')
  }
  await rename(movie, output)
  console.log(`${output}: ${width}x${height}, ${film.length} frames at ${fps} fps`)
} finally {
  await rm(work, {recursive: true, force: true})
}
