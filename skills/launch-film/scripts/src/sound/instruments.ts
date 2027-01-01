/**
 * The band. Every instrument is a handful of short recordings in `audio/instruments/<name>/`, from CC0 sample libraries
 * (see audio/CREDITS.md). They are trimmed to the attack, tuned and matched in level, so a file is its note.
 */

import { AUDIO } from "./clip.ts";
import type { Curve } from "./dsp.ts";

/** The four stems: `node src/cli.ts sound <project> --stems` writes each to its own file. */
export type Group = "drums" | "bass" | "chords";

export interface Instrument {
  readonly group: Group;
  /** The recorded notes, one file each. A note in between is played from the nearest one. */
  readonly notes?: readonly string[];
  /** Or, for an instrument without pitch, the recorded strokes. They are used in turn. */
  readonly strokes?: readonly number[];
  /** Where the recordings are, if another instrument already has them. */
  readonly folder?: string;
  /** dB. With these, a part at level 0 sits where it should in the band. */
  readonly level: number;
  readonly highpass?: number;
  readonly lowpass?: number;
  /** From where up it is lifted, in hertz, and by how many dB. */
  readonly bright?: readonly [hertz: number, db: number];
  /** An overtone that sticks out, in hertz, and by how many dB to turn it. */
  readonly bell?: readonly [hertz: number, db: number];
  /** Seconds a note takes to come in, and to fade once its written length is over. */
  readonly attack?: number;
  readonly release?: number;
  /** Seconds after which a stroke or a string is damped. Without it, it rings as long as it is written. */
  readonly ring?: number;
  /** Semitones a stroke is tuned by. */
  readonly tune?: number;
  /** How fast the recording runs, second by second: a kick that starts high and falls. */
  readonly glide?: Curve;
  /** How much of it is there, second by second, in dB. */
  readonly weight?: Curve;
  /** Seconds by which a whole stroke may come early or late. */
  readonly loose?: number;
  /** Seconds from one string of a chord to the next. */
  readonly strum?: number;
  /** One player in the middle, or two at the sides, this many cents apart, who never play quite together. */
  readonly wide?: number;
  /** How far out the two stand: 1 is each in one speaker only. */
  readonly width?: number;
  /** -1 left to 1 right, for the one in the middle. */
  readonly pan?: number;
  /** How far every kick pushes it down, in dB. */
  readonly pump?: number;
  /** dB sent to the hall. */
  readonly hall?: number;
}

export type InstrumentName =
  | "kick" | "knock" | "tak" | "slap" | "palms" | "clap" | "tip" | "hat" | "closed" | "shaker" | "rim"
  | "sub" | "bass"
  | "room" | "flute" | "pad" | "pluck" | "guitar" | "echo" | "mute" | "choir" | "chime" | "bowed";

const MOOG = ["c1", "f1", "as1", "ds2", "gs2"];
const GUITAR: Instrument = {
  group: "chords", folder: "guitar", notes: ["e3", "fs3", "as3", "d4", "fs4", "a4", "cs5", "f5", "a5"],
  level: -28.5, highpass: 200, bright: [1100, 11], ring: 0.19, strum: 0.01, hall: -8,
};

export const INSTRUMENTS: Readonly<Record<InstrumentName, Instrument>> = {
  /** Starts three octaves up, lightly, and has landed within a twentieth of a second. */
  kick: { group: "drums", strokes: [1], level: -13.4, attack: 0.011, glide: [[0, 3.6], [0.01, 2.6], [0.02, 1.75], [0.032, 1.25], [0.051, 0.95], [0.087, 0.78], [0.145, 0.69]], weight: [[0, -5], [0.013, -5], [0.024, 0]] },
  /** One cajon, struck in two places: the front of the kick, and the "tak" at the heart of the clap. */
  knock: { group: "drums", strokes: [1], level: -11, highpass: 330, tune: 2, ring: 0.02 },
  tak: { group: "drums", folder: "knock", strokes: [1], level: -14, ring: 0.02 },
  slap: { group: "drums", strokes: [2], level: -17, tune: 7, ring: 0.025 },
  /** The splat behind it: one pair of hands in the middle, four around, and the tip of a stick on a closed hat. */
  palms: { group: "drums", strokes: [1], level: -24.5, tune: -4, ring: 0.05 },
  clap: { group: "drums", strokes: [1, 2, 3, 4], level: -27, highpass: 700, ring: 0.065, wide: 25, width: 0.8, hall: -10 },
  tip: { group: "drums", strokes: [1], level: -23, tune: -2, ring: 0.14 },
  hat: { group: "drums", strokes: [3], level: -21, tune: 2 },
  closed: { group: "drums", folder: "hat", strokes: [1, 2, 3], level: -27.5, highpass: 5000, pan: -0.15, hall: -8 },
  shaker: { group: "drums", strokes: [1, 2, 3, 4, 5, 6, 7, 8], level: -25, highpass: 3500, pan: 0.25, hall: -8 },
  rim: { group: "drums", strokes: [1, 2], level: -23, highpass: 400, pan: 0.2, hall: -10 },

  /** The same Moog twice: only its fundamental, and an octave above it with a little of the reed left in. */
  sub: { group: "bass", folder: "bass", notes: MOOG, level: -10.5, lowpass: 60, attack: 0.02, release: 0.06, pump: 28 },
  bass: { group: "bass", notes: MOOG, level: -13, lowpass: 170, highpass: 60, attack: 0.02, release: 0.06, pump: 28 },

  /** Air, a different one in each ear: what is left of a room when nobody plays. Without it the notes stand in a void. */
  room: { group: "chords", strokes: [1, 2], level: -14.5, highpass: 300, lowpass: 9000, bright: [1000, 4], wide: 0, width: 1 },
  /** A wooden organ of flutes, two of them a hair apart, so that every held note slowly breathes. */
  flute: { group: "chords", notes: ["d3", "fs3", "as3", "d4", "fs4", "as4", "d5"], level: -14.4, lowpass: 2600, bright: [260, -3], bell: [880, -5], attack: 0.03, release: 0.25, wide: 3, width: 1, pump: 3, hall: -12 },
  /** Strings, as a Jupiter-4 hears them. Only the air above the chord is left: it fills the room between two strokes. */
  pad: { group: "chords", notes: ["c3", "ds3", "fs3", "a3", "c4", "ds4", "fs4", "a4", "c5", "ds5", "fs5"], level: -18.5, highpass: 850, lowpass: 9000, bright: [2000, 2], attack: 0.05, release: 0.3, wide: 9, width: 1, pump: 2, hall: -9 },
  pluck: { group: "chords", notes: ["cs3", "e3", "g3", "as3", "cs4", "e4", "g4", "as4", "cs5", "e5", "g5"], level: -37, highpass: 160, bright: [1500, 6], release: 0.12, wide: 4, width: 0.7, pump: 2, hall: -10 },
  guitar: { ...GUITAR, highpass: 330 },
  echo: { ...GUITAR, level: -28.5, bright: [1100, 6.5], wide: 6, width: 1 },
  /** The same hand between two strums, with its palm on the strings. */
  mute: { ...GUITAR, level: -37, highpass: 330, ring: 0.12, strum: 0.014, loose: 0.007, wide: 6, width: 0.45 },
  /** Hand chimes. */
  chime: { group: "chords", notes: ["e4", "gs4", "c5", "e5", "fs5", "gs5", "c6", "e6"], level: -21, highpass: 300, ring: 0.12, wide: 5, width: 0.4, hall: -6 },
  /** The bars of a vibraphone, played with a bow. */
  bowed: { group: "chords", notes: ["e4", "g4", "d5", "a5", "e6"], level: -26, highpass: 300, attack: 0.05, release: 0.4, wide: 6, hall: -8 },
  /** One singer on "ah", for the one bar that loses its last kick. */
  choir: { group: "chords", notes: ["ds3", "fs3", "a3", "c4", "ds4", "fs4", "a4"], level: -26, highpass: 200, attack: 0.008, release: 0.12, wide: 12, hall: -6 },
};

/** Every recording the band plays. */
export const INSTRUMENT_FILES = Object.entries(INSTRUMENTS).flatMap(([name, { folder = name, notes, strokes = [1] }]) =>
  (notes ?? strokes).map((file) => `${AUDIO}instruments/${folder}/${file}.ogg`));
