/** The stems of the film, each rendered onto its own film-length clip: three groups of the band, and the effects. */
import { decibels, decode, FILM_SAMPLES, RATE, silence, type Clip } from "./clip.ts";
import { attack, bend, fade, highpass, lowpass, mix, pass, peak, repitch, reverb, ride, swell, type Curve, type Room } from "./dsp.ts";
import { EFFECTS, type Air, type Effect } from "./effects.ts";
import type { Group } from "./instruments.ts";
import { RECORDINGS, type Recording } from "./recordings.ts";
import { perform } from "./sampler.ts";
import { FADER } from "./score.ts";

/** Kept before a take so its attack is never clipped. */
const PRE_ROLL = 0.004;
/** The effects are dry. A trace of one small room makes them neighbours. */
const ROOM: Room = { seconds: 0.35, damping: 5000 };
const ROOM_LEVEL = -22;

const duration = ({ left, right }: Air): number => Math.max(left.at(-1)![0], right.at(-1)![0]) - left[0][0];

/** One effect at full scale, cut from its recording and shaped. */
function take({ sound, take: index = 0, length, pitch = 0, to = pitch, bend: line, air, highpass: thinner, lowpass: duller }: Effect): Clip {
  const { path, takes, tone, highpass: low, lowpass: high, fadeIn = 0.001, fadeOut = 1, ...recording } = RECORDINGS[sound];
  const seconds = air ? duration(air) : length ?? recording.length;
  const from = Math.max(0, takes[index % takes.length] - PRE_ROLL);
  const clip = decode(path, { from, to: from + seconds + PRE_ROLL });
  if (low) highpass(clip, low);
  if (high) lowpass(clip, high);
  if (thinner) highpass(clip, thinner);
  if (duller) lowpass(clip, duller);
  if (air) pass(clip, [air.left, air.right], air.hiss);
  fade(clip, fadeIn, Math.min(fadeOut, seconds / 3));
  if (!line) return repitch(clip, pitch, to);
  if (!tone) throw new Error(`"${sound}" has no tone, so it cannot be bent`);
  const speed = (curve: Curve): Curve => curve.map(([at, hz]) => [at, hz / tone]);
  const start = attack(clip);
  const bent = bend({ left: clip.left.subarray(start), right: clip.right.subarray(start) }, [speed(line.left), speed(line.right)], line.seconds);
  ride(bent, line.level);
  fade(bent, 0.0005, line.seconds / 3);
  return bent;
}

/** The sample of a clip that lands on the cue. */
const LANDING: Readonly<Record<NonNullable<Recording["align"]>, (clip: Clip) => number>> = {
  attack,
  swell,
  start: () => 0,
};

export function effectsBus(effects: readonly Effect[] = EFFECTS): Clip {
  const bus = silence(FILM_SAMPLES);
  for (const effect of effects) {
    const { sound, at, level, pan = 0, bend: line, air } = effect;
    const clip = take(effect);
    const landing = line ? 0 : air ? Math.round((PRE_ROLL - air.left[0][0]) * RATE) : LANDING[RECORDINGS[sound].align ?? "attack"](clip);
    const loudest = peak(clip);
    if (!(loudest > 0)) throw new Error(`"${sound}" at ${at} s is silent: its take lies outside ${RECORDINGS[sound].path}`);
    mix(bus, clip, Math.round(at * RATE) - landing, decibels(level) / loudest, pan);
  }
  mix(bus, reverb(bus, ROOM), 0, decibels(ROOM_LEVEL));
  return bus;
}

/** The band, or `track` in its place: a finished piece of music that starts with the film. */
export function musicBuses(track?: string): Partial<Record<Group | "music", Clip>> {
  if (!track) {
    const band = perform();
    for (const stem of Object.values(band)) ride(stem, FADER);
    return band;
  }
  const music = silence(FILM_SAMPLES);
  mix(music, decode(track), 0);
  return { music };
}
