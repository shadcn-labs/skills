/** The little signal processing a mix needs. Nothing here makes sound; it only shapes recordings. */
import { channels, decibels, RATE, silence, type Clip } from "./clip.ts";

type Coefficients = readonly [b0: number, b1: number, b2: number, a1: number, a2: number];

function biquad(clip: Clip, [b0, b1, b2, a1, a2]: Coefficients): void {
  for (const x of channels(clip)) {
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const input = x[i];
      const output = b0 * input + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = input;
      y2 = y1;
      y1 = output;
      x[i] = output;
    }
  }
}

/** Second-order Butterworth filters (Robert Bristow-Johnson's cookbook). */
export function highpass(clip: Clip, hz: number): void {
  const { cos, alpha } = pole(hz);
  biquad(clip, normalise((1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha));
}

export function lowpass(clip: Clip, hz: number): void {
  const { cos, alpha } = pole(hz);
  biquad(clip, normalise((1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha));
}

const pole = (hz: number) => {
  const w = (2 * Math.PI * hz) / RATE;
  return { cos: Math.cos(w), alpha: Math.sin(w) / Math.SQRT2 };
};

const normalise = (b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Coefficients => [
  b0 / a0,
  b1 / a0,
  b2 / a0,
  a1 / a0,
  a2 / a0,
];

/** Lifts everything well above `hz` by `db`: the pick on a string, without the string. */
export function highshelf(clip: Clip, hz: number, db: number): void {
  const { cos, alpha } = pole(hz);
  const a = decibels(db / 2);
  const slope = 2 * Math.sqrt(a) * alpha;
  biquad(clip, normalise(
    a * (a + 1 + (a - 1) * cos + slope), -2 * a * (a - 1 + (a + 1) * cos), a * (a + 1 + (a - 1) * cos - slope),
    a + 1 - (a - 1) * cos + slope, 2 * (a - 1 - (a + 1) * cos), a + 1 - (a - 1) * cos - slope,
  ));
}

/** Turns one narrow place, a third of an octave wide, up or down by `db`: a single overtone that sticks out. */
export function bell(clip: Clip, hz: number, db: number): void {
  const { cos, alpha } = pole(hz);
  const a = decibels(db / 2);
  const width = (alpha * Math.SQRT2) / (2 * 4.3);
  biquad(clip, normalise(1 + width * a, -2 * cos, 1 - width * a, 1 + width / a, -2 * cos, 1 - width / a));
}

/** Varispeed, like tape: pitch and length change together. With `to`, the pitch slides there over the clip. */
export function repitch(clip: Clip, semitones: number, to = semitones): Clip {
  if (semitones === 0 && to === 0) return clip;
  const n = clip.left.length - 1;
  const speed = (at: number) => 2 ** ((semitones + ((to - semitones) * at) / n) / 12);
  const slowest = Math.min(speed(0), speed(n));
  const out = silence(Math.ceil(n / slowest));
  let length = 0;
  for (let at = 0; at < n && length < out.left.length; at += speed(at)) {
    const k = Math.floor(at);
    const u = at - k;
    out.left[length] = clip.left[k] + (clip.left[k + 1] - clip.left[k]) * u;
    out.right[length] = clip.right[k] + (clip.right[k + 1] - clip.right[k]) * u;
    length++;
  }
  return { left: out.left.subarray(0, length), right: out.right.subarray(0, length) };
}

/** Raised-cosine fades at both ends, in seconds. */
export function fade(clip: Clip, into: number, out: number): void {
  const head = Math.min(clip.left.length, Math.round(into * RATE));
  const tail = Math.min(clip.left.length, Math.round(out * RATE));
  for (const x of channels(clip)) {
    for (let i = 0; i < head; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / head);
    for (let i = 0; i < tail; i++) x[x.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / tail);
  }
}

export const peak = (clip: Clip): number =>
  channels(clip).reduce((most, x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), most), 0);

export function scale(clip: Clip, gain: number): void {
  for (const x of channels(clip)) for (let i = 0; i < x.length; i++) x[i] *= gain;
}

/** Index of the transient: the first sample within 20 dB of the peak. This is what lands on the frame. */
export function attack(clip: Clip): number {
  const threshold = peak(clip) * decibels(-20);
  return clip.left.findIndex((v, i) => Math.abs(v) >= threshold || Math.abs(clip.right[i]) >= threshold);
}

/** Index of the loudest 10 ms: where a swish passes the listener. */
export function swell(clip: Clip): number {
  const window = 0.01 * RATE;
  let best = 0;
  let loudest = 0;
  let energy = 0;
  for (let i = 0; i < clip.left.length; i++) {
    energy += clip.left[i] ** 2 + clip.right[i] ** 2;
    if (i >= window) energy -= clip.left[i - window] ** 2 + clip.right[i - window] ** 2;
    if (energy > loudest) {
      loudest = energy;
      best = i - window / 2;
    }
  }
  return Math.max(0, best);
}

/** Adds `clip` into `bus`, starting at sample `at`. `pan` runs from -1 (left) to 1 (right). */
export function mix(bus: Clip, clip: Clip, at: number, gain = 1, pan = 0): void {
  const gains = [gain * Math.min(1, 1 - pan), gain * Math.min(1, 1 + pan)];
  for (const [c, x] of channels(clip).entries()) {
    const y = channels(bus)[c];
    const last = Math.min(x.length, y.length - at);
    for (let i = Math.max(0, -at); i < last; i++) y[at + i] += x[i] * gains[c];
  }
}

/** Something that changes over time: `[seconds, value]`, straight lines between the points, held at both ends. */
export type Curve = readonly (readonly [seconds: number, value: number])[];

/** Reads a curve from left to right: call it with times that only grow. */
function reader(curve: Curve): (t: number) => number {
  let k = 0;
  return (t) => {
    while (k < curve.length - 2 && t >= curve[k + 1][0]) k++;
    const [t0, v0] = curve[k];
    const [t1, v1] = curve[Math.min(k + 1, curve.length - 1)];
    return t1 > t0 ? v0 + (v1 - v0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : v1;
  };
}

/** Multiplies both channels by a gain that depends on the time. */
function shape(clip: Clip, gain: (seconds: number) => number): void {
  for (let i = 0; i < clip.left.length; i++) {
    const g = gain(i / RATE);
    clip.left[i] *= g;
    clip.right[i] *= g;
  }
}

/** A fader move, in decibels. */
export function ride(clip: Clip, points: Curve): void {
  const db = reader(points);
  shape(clip, (t) => decibels(db(t)));
}

/**
 * Bends a sound along a drawn line, the way a thumb on a tape reel does: `speed` is how fast the tape runs, second by
 * second of what is heard. Each channel has its own thumb.
 */
export function bend(clip: Clip, speeds: readonly [left: Curve, right: Curve], seconds: number): Clip {
  const out = silence(Math.round(seconds * RATE));
  for (const [c, y] of channels(out).entries()) {
    const x = channels(clip)[c];
    const speed = reader(speeds[c]);
    let at = 0;
    for (let i = 0; i < y.length && at < x.length - 1; i++) {
      const k = Math.floor(at);
      y[i] = x[k] + (x[k + 1] - x[k]) * (at - k);
      at += speed(i / RATE);
    }
  }
  return out;
}

/** Where something moving is heard, for one ear: `[seconds, dB, hertz]`. */
export type Path = readonly (readonly [seconds: number, level: number, hertz: number])[];

/** Evens a sound out: the same loudness at every moment, however unsteady the recording was. */
function even(x: Float32Array): Float32Array {
  const around = Math.round(0.012 * RATE);
  const energy = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) energy[i + 1] = energy[i] + x[i] ** 2;
  return x.map((v, i) => {
    const [from, to] = [Math.max(0, i - around), Math.min(x.length, i + around)];
    return v / Math.sqrt((energy[to] - energy[from]) / (to - from) + 1e-12);
  });
}

/** Lets through what lies around a frequency that moves: two band-passes in a row, which are retuned at every sample. */
function follow(x: Float32Array, hertz: Curve, octaves = 0.55): Float32Array {
  const damping = (2 ** octaves - 1) / 2 ** (octaves / 2);
  const octave = hertz.map(([at, hz]) => [at, Math.log2(hz)] as const);
  let y = x;
  for (let stage = 0; stage < 2; stage++) {
    const now = reader(octave);
    let [low, band] = [0, 0];
    y = y.map((v, i) => {
      const g = Math.tan((Math.PI * 2 ** now(i / RATE)) / RATE);
      const through = (band + g * (v - low)) / (1 + g * (g + damping));
      band = 2 * through - band;
      low += 2 * g * through;
      return through * damping;
    });
  }
  return y;
}

/**
 * Makes a steady wind fly past: each ear hears a band of it that moves along that ear's own path. `hiss` is how much of
 * the open wind stays above it, in dB. Without any, the band would be a whistle.
 */
export function pass(clip: Clip, paths: readonly [left: Path, right: Path], hiss: number): void {
  for (const [c, x] of channels(clip).entries()) {
    const start = paths[c][0][0];
    const level = reader(paths[c].map(([at, db]) => [at - start, db] as const));
    const band = even(follow(x, paths[c].map(([at, , hz]) => [at - start, hz] as const)));
    // The difference from one sample to the next leaves the pressure out and keeps the air.
    const open = even(x.map((v, i) => (i > 0 ? v - x[i - 1] : 0)));
    for (let i = 0; i < x.length; i++) x[i] = decibels(level(i / RATE)) * (band[i] + decibels(hiss) * open[i]);
  }
}

/**
 * The breath of dance music: at every hit the clip drops by `depth` dB, stays down for as long as the kick is in the
 * way, and comes back before the next one.
 */
export function pump(clip: Clip, hits: readonly number[], depth: number): void {
  const [LEAD, HOLD, BACK] = [0.006, 0.1, 0.185];
  let next = 0;
  let last = -Infinity;
  shape(clip, (t) => {
    while (next < hits.length && t >= hits[next] - LEAD) last = hits[next++];
    const since = t - last;
    const down = since < 0 ? 1 + since / LEAD : 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (since - HOLD) / (BACK - HOLD))));
    return decibels(-depth * down);
  });
}

/** Integrated loudness in LUFS (ITU-R BS.1770-4: K-weighting, 400 ms blocks, two gates). */
export function loudness(clip: Clip): number {
  const weighted: Clip = { left: clip.left.slice(), right: clip.right.slice() };
  biquad(weighted, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]);
  biquad(weighted, [1, -2, 1, -1.99004745483398, 0.99007225036621]);
  const block = 0.4 * RATE;
  const hop = block / 4;
  const powers: number[] = [];
  for (let start = 0; start + block <= clip.left.length; start += hop) {
    let sum = 0;
    for (const x of channels(weighted)) for (let i = start; i < start + block; i++) sum += x[i] * x[i];
    powers.push(sum / block);
  }
  const lufs = (power: number) => -0.691 + 10 * Math.log10(power);
  const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const audible = powers.filter((p) => lufs(p) > -70);
  const gate = lufs(mean(audible)) - 10;
  return lufs(mean(audible.filter((p) => lufs(p) > gate)));
}

/** A look-ahead limiter: the gain is already down when the peak arrives, then recovers over `release`. */
export function limit(clip: Clip, ceiling: number, lookahead = 0.004, release = 0.09): void {
  const ahead = Math.round(lookahead * RATE);
  const n = clip.left.length;
  const needed = new Float32Array(n + ahead).fill(1);
  for (let i = 0; i < n; i++) {
    const v = Math.max(Math.abs(clip.left[i]), Math.abs(clip.right[i]));
    if (v > ceiling) needed[i] = ceiling / v;
  }
  // The lowest gain needed within the look-ahead window, then a moving average of the same length to round the corners.
  const window: number[] = [];
  const held = new Float32Array(n + ahead);
  const recover = Math.exp(-1 / (release * RATE));
  let gain = 1;
  for (let i = n + ahead - 1; i >= 0; i--) {
    while (window.length > 0 && needed[window[window.length - 1]] >= needed[i]) window.pop();
    window.push(i);
    if (window[0] >= i + ahead) window.shift();
    held[i] = needed[window[0]];
  }
  for (let i = 0; i < held.length; i++) {
    gain = Math.min(held[i], 1 - (1 - gain) * recover);
    held[i] = gain;
  }
  let sum = ahead * held[0];
  const history = new Float32Array(ahead).fill(held[0]);
  for (let i = 0; i < n; i++) {
    sum += held[i] - history[i % ahead];
    history[i % ahead] = held[i];
    clip.left[i] *= sum / ahead;
    clip.right[i] *= sum / ahead;
  }
}

export interface Room {
  /** Seconds until the tail has dropped by 60 dB. */
  readonly seconds: number;
  /** The highs die first: above this they are gone sooner. */
  readonly damping: number;
}

/** Delay lines of a room, in samples. No two have a common divisor, so the echoes never pile up. */
const LINES = [1427, 1637, 1871, 2137, 2417, 2689, 3001, 3323];

/** The sound of a room around `clip`, without the clip itself: eight delay lines that feed one another. */
export function reverb(clip: Clip, { seconds, damping }: Room): Clip {
  const out = silence(clip.left.length);
  const lines = LINES.map((length) => ({
    buffer: new Float32Array(length),
    keep: 10 ** ((-3 * length) / (seconds * RATE)),
    low: 0,
  }));
  const dull = 1 - Math.exp((-2 * Math.PI * damping) / RATE);
  const taps = new Float32Array(LINES.length);
  for (let i = 0; i < clip.left.length; i++) {
    let sum = 0;
    lines.forEach((line, k) => {
      line.low += (line.buffer[i % line.buffer.length] - line.low) * dull;
      taps[k] = line.low * line.keep;
      sum += taps[k];
    });
    const shared = (2 * sum) / LINES.length;
    lines.forEach((line, k) => {
      line.buffer[i % line.buffer.length] = taps[k] - shared + (k % 2 ? clip.right[i] : clip.left[i]) * 0.5;
    });
    out.left[i] = taps[0] - taps[2] + taps[4] - taps[6];
    out.right[i] = taps[1] - taps[3] + taps[5] - taps[7];
  }
  return out;
}
