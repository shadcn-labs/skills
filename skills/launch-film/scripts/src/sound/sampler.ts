/** Plays the score: finds the recording for each note, tunes it, shapes it, lays it on the beat and mixes the band. */
import { seeded } from "../engine/random.ts";
import { AUDIO, decibels, decode, excerpt, FILM_SAMPLES, RATE, silence, type Clip } from "./clip.ts";
import { attack, bell, bend, fade, highpass, highshelf, lowpass, mix, pump, repitch, reverb, ride, type Room } from "./dsp.ts";
import { INSTRUMENTS, type Group, type InstrumentName } from "./instruments.ts";
import { SCORE, STEP, type Part } from "./score.ts";

/** One note or stroke of a line, before it is given a sound. */
export interface Event {
  /** Steps from the start of the line, and how many it lasts. */
  readonly step: number;
  readonly steps: number;
  /** MIDI number; strokes have none. */
  readonly pitch?: number;
  /** dB against the rest of the line. */
  readonly accent: number;
}

const ACCENTS: Readonly<Record<string, number>> = { X: 2, x: 0, o: -5, g: -9 };
const SEMITONES: Readonly<Record<string, number>> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const NOTE = /^([a-g])(s?)(\d)$/;

/** "g1" is 31, "a4" is 69, "ds2" (D sharp, or E flat) is 39. */
export function midi(note: string): number {
  const [, letter, sharp, octave] = NOTE.exec(note) ?? [];
  if (!letter) throw new Error(`"${note}" is not a note`);
  return 12 * (Number(octave) + 1) + SEMITONES[letter] + sharp.length;
}

/** Reads a line in the notation of score.ts. */
export function read({ instrument, line }: Pick<Part, "instrument" | "line">): Event[] {
  if (INSTRUMENTS[instrument].strokes) {
    return [...line.replace(/\s/g, "")].flatMap((mark, step) =>
      mark in ACCENTS ? [{ step, steps: 1, accent: ACCENTS[mark] }] : []);
  }
  const cells = line.trim().split(/\s+/);
  return cells.flatMap((cell, step) => {
    if (cell === "." || cell === "=") return [];
    let steps = 1;
    while (cells[step + steps] === "=") steps++;
    return cell.split("+").map((note) => {
      const [name, ...softer] = note.split("-");
      return { step, steps, pitch: midi(name), accent: softer.reduce((level, db) => level - Number(db), 0) };
    });
  });
}

/** How many steps a line has. */
const span = ({ instrument, line }: Pick<Part, "instrument" | "line">): number =>
  INSTRUMENTS[instrument].strokes ? line.replace(/\s/g, "").length : line.trim().split(/\s+/).length;

/** The kick is a machine. Everyone else strays by up to this much. */
const LOOSE = { seconds: 0.002, db: 0.7 };
/** Two players at the sides: the right one is always a moment behind the left one. */
const BEHIND = 0.011;
const HALL: Room = { seconds: 1.2, damping: 4200 };

const recordings = new Map<string, Clip>();

function recording(name: InstrumentName, file: string): Clip {
  const { folder = name, lowpass: above, highpass: below, bright } = INSTRUMENTS[name];
  const key = `${name}/${file}`;
  let clip = recordings.get(key);
  if (!clip) {
    clip = decode(`${AUDIO}instruments/${folder}/${file}.ogg`);
    if (above) lowpass(clip, above);
    if (below) highpass(clip, below);
    if (bright) highshelf(clip, ...bright);
    recordings.set(key, clip);
  }
  return clip;
}

const nearest = (notes: readonly string[], pitch: number): string =>
  notes.reduce((best, note) => (Math.abs(midi(note) - pitch) < Math.abs(midi(best) - pitch) ? note : best));

/** The sound of one event. A stroke rings until it is damped, a note as long as it is written. */
function voice(part: Part, event: Event, turn: number, cents: number): Clip {
  const { notes, strokes = [1], tune = 0, ring, glide, weight, attack: into = 0, release = 0.02 } = INSTRUMENTS[part.instrument];
  if (event.pitch === undefined || !notes) {
    const stroke = recording(part.instrument, String(strokes[turn % strokes.length]));
    if (glide) {
      const slide = bend(stroke, [glide, glide], stroke.left.length / RATE);
      fade(slide, into, 0);
      if (weight) ride(slide, weight);
      return slide;
    }
    const end = ring ? attack(stroke) + Math.round(ring * RATE) : stroke.left.length;
    const clip = repitch(excerpt(stroke, 0, end), tune + cents / 100);
    if (ring) fade(clip, 0, ring * 0.7);
    return clip;
  }
  const root = nearest(notes, event.pitch);
  const clip = repitch(recording(part.instrument, root), event.pitch - midi(root) + cents / 100);
  const length = Math.round((event.steps * STEP + release) * RATE);
  const note = excerpt(clip, 0, Math.min(clip.left.length, ring ? Math.round(ring * RATE) : length));
  fade(note, into, ring ? ring * 0.6 : release);
  return note;
}

/** The part's own crescendo, as the fader sees it from the start of an event. */
function crescendo(clip: Clip, { instrument, line, rise = 0 }: Part, event: Event): void {
  if (rise === 0) return;
  const total = span({ instrument, line }) * STEP;
  const at = (seconds: number) => rise * Math.min(1, seconds / total);
  const start = event.step * STEP;
  ride(clip, [[0, at(start)], [total - start, at(total)]]);
}

/** Every note of one instrument, on its own tape. */
function record(name: InstrumentName, parts: readonly Part[]): Clip {
  const { strokes, strum = 0, loose = 0, wide, width = 1, pan = 0 } = INSTRUMENTS[name];
  const random = seeded(name.length * 31 + name.charCodeAt(0));
  const stray = (most: number) => (name === "kick" ? 0 : (2 * random() - 1) * most);
  const tape = silence(FILM_SAMPLES);
  let turn = 0;
  for (const part of parts) {
    const events = read(part);
    let hand = 0;
    for (const [i, event] of events.entries()) {
      // A strum runs over the strings of a chord, from the lowest up.
      const string = i - events.findIndex(({ step }) => step === event.step);
      if (loose && string === 0) hand = stray(loose);
      const at = part.at + event.step * STEP + hand + string * strum + stray(LOOSE.seconds);
      const level = decibels(part.level + event.accent + stray(LOOSE.db));
      const lay = (cents: number, late: number, side: number): void => {
        const clip = voice(part, event, turn++, cents);
        crescendo(clip, part, event);
        mix(tape, clip, Math.round((at + late) * RATE) - (strokes ? attack(clip) : 0), level, side);
      };
      if (wide === undefined) lay(0, 0, pan);
      else {
        // Two strokes that are meant as one stay together; held notes may drift apart.
        lay(-wide, 0, -width);
        lay(wide, strokes ? BEHIND / 4 : BEHIND, width);
      }
    }
  }
  return tape;
}

/** The band, one clip for each group, already in its hall. */
export function perform(score: readonly Part[] = SCORE): Record<Group, Clip> {
  const kicks = score.filter((part) => part.instrument === "kick")
    .flatMap((part) => read(part).map(({ step }) => part.at + step * STEP))
    .sort((a, b) => a - b);
  const stems: Record<Group, Clip> = { drums: silence(FILM_SAMPLES), bass: silence(FILM_SAMPLES), chords: silence(FILM_SAMPLES) };
  const halls: Record<Group, Clip> = { drums: silence(FILM_SAMPLES), bass: silence(FILM_SAMPLES), chords: silence(FILM_SAMPLES) };
  for (const name of Object.keys(INSTRUMENTS) as InstrumentName[]) {
    const { group, level, hall, pump: depth, bell: overtone } = INSTRUMENTS[name];
    const tape = record(name, score.filter((part) => part.instrument === name));
    if (overtone) bell(tape, ...overtone);
    if (depth) pump(tape, kicks, depth);
    mix(stems[group], tape, 0, decibels(level));
    if (hall !== undefined) mix(halls[group], tape, 0, decibels(level + hall));
  }
  for (const group of ["drums", "chords"] as const) mix(stems[group], reverb(halls[group], HALL), 0);
  return stems;
}
