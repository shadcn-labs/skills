// The little signal processing a mix needs: filters, varispeed, a room, a limiter and a loudness meter (ITU-R BS.1770-4).
// From muse-film (MIT, see ../LICENSE-muse-film). Nothing here makes sound; it only shapes recordings.
import {channels, decibels, RATE, silence} from './clip.mjs'
function biquad(clip, [b0, b1, b2, a1, a2]) {
  for (const x of channels(clip)) {
    let x1 = 0
    let x2 = 0
    let y1 = 0
    let y2 = 0
    for (let i = 0; i < x.length; i++) {
      const input = x[i]
      const output = b0 * input + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
      x2 = x1
      x1 = input
      y2 = y1
      y1 = output
      x[i] = output
    }
  }
}
export function highpass(clip, hz) {
  const {cos, alpha} = pole(hz)
  biquad(clip, normalise((1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha))
}
export function lowpass(clip, hz) {
  const {cos, alpha} = pole(hz)
  biquad(clip, normalise((1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha))
}
const pole = hz => {
  const w = (2 * Math.PI * hz) / RATE
  return {
    cos: Math.cos(w),
    alpha: Math.sin(w) / Math.SQRT2,
  }
}
const normalise = (b0, b1, b2, a0, a1, a2) => [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0]
export function highshelf(clip, hz, db) {
  const {cos, alpha} = pole(hz)
  const a = decibels(db / 2)
  const slope = 2 * Math.sqrt(a) * alpha
  biquad(
    clip,
    normalise(
      a * (a + 1 + (a - 1) * cos + slope),
      -2 * a * (a - 1 + (a + 1) * cos),
      a * (a + 1 + (a - 1) * cos - slope),
      a + 1 - (a - 1) * cos + slope,
      2 * (a - 1 - (a + 1) * cos),
      a + 1 - (a - 1) * cos - slope,
    ),
  )
}
export function bell(clip, hz, db) {
  const {cos, alpha} = pole(hz)
  const a = decibels(db / 2)
  const width = (alpha * Math.SQRT2) / (2 * 4.3)
  biquad(clip, normalise(1 + width * a, -2 * cos, 1 - width * a, 1 + width / a, -2 * cos, 1 - width / a))
}
export function repitch(clip, semitones, to = semitones) {
  if (semitones === 0 && to === 0) return clip
  const n = clip.left.length - 1
  const speed = at => 2 ** ((semitones + ((to - semitones) * at) / n) / 12)
  const slowest = Math.min(speed(0), speed(n))
  const out = silence(Math.ceil(n / slowest))
  let length = 0
  for (let at = 0; at < n && length < out.left.length; at += speed(at)) {
    const k = Math.floor(at)
    const u = at - k
    out.left[length] = clip.left[k] + (clip.left[k + 1] - clip.left[k]) * u
    out.right[length] = clip.right[k] + (clip.right[k + 1] - clip.right[k]) * u
    length++
  }
  return {
    left: out.left.subarray(0, length),
    right: out.right.subarray(0, length),
  }
}
export function fade(clip, into, out) {
  const head = Math.min(clip.left.length, Math.round(into * RATE))
  const tail = Math.min(clip.left.length, Math.round(out * RATE))
  for (const x of channels(clip)) {
    for (let i = 0; i < head; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / head)
    for (let i = 0; i < tail; i++) x[x.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / tail)
  }
}
export const peak = clip => channels(clip).reduce((most, x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), most), 0)
export function scale(clip, gain) {
  for (const x of channels(clip)) for (let i = 0; i < x.length; i++) x[i] *= gain
}
export function attack(clip) {
  const threshold = peak(clip) * decibels(-20)
  return clip.left.findIndex((v, i) => Math.abs(v) >= threshold || Math.abs(clip.right[i]) >= threshold)
}
export function swell(clip) {
  const window = 0.01 * RATE
  let best = 0
  let loudest = 0
  let energy = 0
  for (let i = 0; i < clip.left.length; i++) {
    energy += clip.left[i] ** 2 + clip.right[i] ** 2
    if (i >= window) energy -= clip.left[i - window] ** 2 + clip.right[i - window] ** 2
    if (energy > loudest) {
      loudest = energy
      best = i - window / 2
    }
  }
  return Math.max(0, best)
}
export function mix(bus, clip, at, gain = 1, pan = 0) {
  const gains = [gain * Math.min(1, 1 - pan), gain * Math.min(1, 1 + pan)]
  for (const [c, x] of channels(clip).entries()) {
    const y = channels(bus)[c]
    const last = Math.min(x.length, y.length - at)
    for (let i = Math.max(0, -at); i < last; i++) y[at + i] += x[i] * gains[c]
  }
}
function reader(curve) {
  let k = 0
  return t => {
    while (k < curve.length - 2 && t >= curve[k + 1][0]) k++
    const [t0, v0] = curve[k]
    const [t1, v1] = curve[Math.min(k + 1, curve.length - 1)]
    return t1 > t0 ? v0 + (v1 - v0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : v1
  }
}
function shape(clip, gain) {
  for (let i = 0; i < clip.left.length; i++) {
    const g = gain(i / RATE)
    clip.left[i] *= g
    clip.right[i] *= g
  }
}
export function ride(clip, points) {
  const db = reader(points)
  shape(clip, t => decibels(db(t)))
}
export function bend(clip, speeds, seconds) {
  const out = silence(Math.round(seconds * RATE))
  for (const [c, y] of channels(out).entries()) {
    const x = channels(clip)[c]
    const speed = reader(speeds[c])
    let at = 0
    for (let i = 0; i < y.length && at < x.length - 1; i++) {
      const k = Math.floor(at)
      y[i] = x[k] + (x[k + 1] - x[k]) * (at - k)
      at += speed(i / RATE)
    }
  }
  return out
}
function even(x) {
  const around = Math.round(0.012 * RATE)
  const energy = new Float64Array(x.length + 1)
  for (let i = 0; i < x.length; i++) energy[i + 1] = energy[i] + x[i] ** 2
  return x.map((v, i) => {
    const [from, to] = [Math.max(0, i - around), Math.min(x.length, i + around)]
    return v / Math.sqrt((energy[to] - energy[from]) / (to - from) + 1e-12)
  })
}
function follow(x, hertz, octaves = 0.55) {
  const damping = (2 ** octaves - 1) / 2 ** (octaves / 2)
  const octave = hertz.map(([at, hz]) => [at, Math.log2(hz)])
  let y = x
  for (let stage = 0; stage < 2; stage++) {
    const now = reader(octave)
    let [low, band] = [0, 0]
    y = y.map((v, i) => {
      const g = Math.tan((Math.PI * 2 ** now(i / RATE)) / RATE)
      const through = (band + g * (v - low)) / (1 + g * (g + damping))
      band = 2 * through - band
      low += 2 * g * through
      return through * damping
    })
  }
  return y
}
export function pass(clip, paths, hiss) {
  for (const [c, x] of channels(clip).entries()) {
    const start = paths[c][0][0]
    const level = reader(paths[c].map(([at, db]) => [at - start, db]))
    const band = even(
      follow(
        x,
        paths[c].map(([at, , hz]) => [at - start, hz]),
      ),
    )
    const open = even(x.map((v, i) => (i > 0 ? v - x[i - 1] : 0)))
    for (let i = 0; i < x.length; i++) x[i] = decibels(level(i / RATE)) * (band[i] + decibels(hiss) * open[i])
  }
}
export function pump(clip, hits, depth) {
  const [LEAD, HOLD, BACK] = [0.006, 0.1, 0.185]
  let next = 0
  let last = -Infinity
  shape(clip, t => {
    while (next < hits.length && t >= hits[next] - LEAD) last = hits[next++]
    const since = t - last
    const down =
      since < 0 ? 1 + since / LEAD : 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (since - HOLD) / (BACK - HOLD))))
    return decibels(-depth * down)
  })
}
export function loudness(clip) {
  const weighted = {
    left: clip.left.slice(),
    right: clip.right.slice(),
  }
  biquad(weighted, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585])
  biquad(weighted, [1, -2, 1, -1.99004745483398, 0.99007225036621])
  const block = 0.4 * RATE
  const hop = block / 4
  const powers = []
  for (let start = 0; start + block <= clip.left.length; start += hop) {
    let sum = 0
    for (const x of channels(weighted)) for (let i = start; i < start + block; i++) sum += x[i] * x[i]
    powers.push(sum / block)
  }
  const lufs = power => -0.691 + 10 * Math.log10(power)
  const mean = values => values.reduce((a, b) => a + b, 0) / values.length
  const audible = powers.filter(p => lufs(p) > -70)
  const gate = lufs(mean(audible)) - 10
  return lufs(mean(audible.filter(p => lufs(p) > gate)))
}
export function limit(clip, ceiling, lookahead = 0.004, release = 0.09) {
  const ahead = Math.round(lookahead * RATE)
  const n = clip.left.length
  const needed = new Float32Array(n + ahead).fill(1)
  for (let i = 0; i < n; i++) {
    const v = Math.max(Math.abs(clip.left[i]), Math.abs(clip.right[i]))
    if (v > ceiling) needed[i] = ceiling / v
  }
  const window = []
  const held = new Float32Array(n + ahead)
  const recover = Math.exp(-1 / (release * RATE))
  let gain = 1
  for (let i = n + ahead - 1; i >= 0; i--) {
    while (window.length > 0 && needed[window[window.length - 1]] >= needed[i]) window.pop()
    window.push(i)
    if (window[0] >= i + ahead) window.shift()
    held[i] = needed[window[0]]
  }
  for (let i = 0; i < held.length; i++) {
    gain = Math.min(held[i], 1 - (1 - gain) * recover)
    held[i] = gain
  }
  let sum = ahead * held[0]
  const history = new Float32Array(ahead).fill(held[0])
  for (let i = 0; i < n; i++) {
    sum += held[i] - history[i % ahead]
    history[i % ahead] = held[i]
    clip.left[i] *= sum / ahead
    clip.right[i] *= sum / ahead
  }
}
const LINES = [1427, 1637, 1871, 2137, 2417, 2689, 3001, 3323]
export function reverb(clip, {seconds, damping}) {
  const out = silence(clip.left.length)
  const lines = LINES.map(length => ({
    buffer: new Float32Array(length),
    keep: 10 ** ((-3 * length) / (seconds * RATE)),
    low: 0,
  }))
  const dull = 1 - Math.exp((-2 * Math.PI * damping) / RATE)
  const taps = new Float32Array(LINES.length)
  for (let i = 0; i < clip.left.length; i++) {
    let sum = 0
    lines.forEach((line, k) => {
      line.low += (line.buffer[i % line.buffer.length] - line.low) * dull
      taps[k] = line.low * line.keep
      sum += taps[k]
    })
    const shared = (2 * sum) / LINES.length
    lines.forEach((line, k) => {
      line.buffer[i % line.buffer.length] = taps[k] - shared + (k % 2 ? clip.right[i] : clip.left[i]) * 0.5
    })
    out.left[i] = taps[0] - taps[2] + taps[4] - taps[6]
    out.right[i] = taps[1] - taps[3] + taps[5] - taps[7]
  }
  return out
}
