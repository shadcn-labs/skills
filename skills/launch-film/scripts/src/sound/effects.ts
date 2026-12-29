/**
 * Where every effect sits, in film seconds. The picture moves in sixtieths of a second, sounds do not have to. Most of
 * them come a hair before or after what they belong to, as they do in the film. The mixer puts the recording's landing
 * point on that exact sample.
 */
import type { Curve, Path } from "./dsp.ts";
import type { SoundName } from "./recordings.ts";

/** The pitch a sound is dragged along, in hertz, once for each ear. */
export interface Bend {
  readonly left: Curve;
  readonly right: Curve;
  /** How it dies away, in dB. */
  readonly level: Curve;
  /** Seconds it lasts. */
  readonly seconds: number;
}

/** Something that flies past, heard by each ear. The cue is second 0. Both ears start together. */
export interface Air {
  readonly left: Path;
  readonly right: Path;
  /** How much of the open wind there is above it, in dB. */
  readonly hiss: number;
}

export interface Effect {
  readonly sound: SoundName;
  readonly at: number;
  /** Peak level in dBFS. */
  readonly level: number;
  readonly take?: number;
  /** Semitones, by varispeed. With `to`, the pitch slides there. */
  readonly pitch?: number;
  readonly to?: number;
  readonly bend?: Bend;
  readonly air?: Air;
  /** Hertz, to take more off this one than off its recording. */
  readonly highpass?: number;
  readonly lowpass?: number;
  /** Seconds to keep, when the recording's own length is too much. */
  readonly length?: number;
  /** -1 left to 1 right. */
  readonly pan?: number;
}

type Options = Partial<Omit<Effect, "sound" | "at" | "level">>;

const hit = (sound: SoundName, at: number, level: number, options: Options = {}): Effect => ({ sound, at, level, ...options });

/** Several small sounds of one kind: `[second, dB, pan]`, each from the next take. */
const run = (sound: SoundName, hits: readonly (readonly [at: number, level: number, pan: number])[], options: Options = {}): Effect[] =>
  hits.map(([at, level, pan], i) => hit(sound, at, level, { take: i, pan, ...options }));

type Contact = readonly [sound: SoundName, at: number, level: number, pan: number, take: number, pitch?: number];

/** A handful of small things that touch: each its own material, place and size. */
const contacts = (...hits: readonly Contact[]): Effect[] =>
  hits.map(([sound, at, level, pan, take, pitch = 0]) => hit(sound, at, level, { pan, take, pitch }));

/**
 * The film's three signature pops are one pair of lips. What makes them round is the fall: the pitch drops an octave or
 * three within thirty milliseconds, a little differently in each ear, and as it goes a floor answers under it.
 */
const POK: Bend = {
  left: [[0, 700], [0.007, 560], [0.013, 400], [0.018, 230], [0.023, 160], [0.032, 95], [0.07, 60]],
  right: [[0, 1150], [0.006, 780], [0.013, 430], [0.017, 260], [0.022, 175], [0.03, 120], [0.04, 85], [0.07, 60]],
  level: [[0, -16], [0.005, -7.5], [0.01, -2], [0.013, 0], [0.017, -1], [0.024, -6.5], [0.034, -14], [0.05, -19], [0.07, -30]],
  seconds: 0.075,
};
/** The lower one swallows: it opens a moment later, and answers itself once it has gone. */
const BUP: Bend = {
  left: [[0, 650], [0.007, 480], [0.015, 310], [0.022, 235], [0.03, 160], [0.042, 105], [0.054, 150], [0.066, 140], [0.095, 60]],
  right: [[0, 850], [0.007, 600], [0.015, 320], [0.021, 210], [0.031, 145], [0.044, 105], [0.054, 160], [0.066, 145], [0.095, 60]],
  level: [[0, -16], [0.007, -6.5], [0.013, -1], [0.016, 0], [0.022, -1], [0.027, -5], [0.032, -11], [0.044, -15], [0.056, -9], [0.066, -11], [0.095, -28]],
  seconds: 0.1,
};
/** Under both, a second and lower mouth that is already open while the first one still falls: the gulp in the pop. */
const GULP_LINE: Curve = [[0, 370], [0.008, 285], [0.018, 215], [0.03, 165]];
const GULP: Bend = { left: GULP_LINE, right: GULP_LINE, level: [[0, -6], [0.003, 0], [0.012, -1], [0.02, -7], [0.03, -18]], seconds: 0.034 };
const FLOOR_LINE: Curve = [[0, 62], [0.03, 52], [0.07, 47], [0.14, 44]];
const FLOOR: Bend = { left: FLOOR_LINE, right: FLOOR_LINE, level: [[0, -10], [0.01, 0], [0.04, 0], [0.06, -7], [0.09, -14], [0.14, -24]], seconds: 0.14 };
const TAP_LINE: Curve = [[0, 490], [0.003, 345], [0.007, 240], [0.011, 170], [0.016, 125], [0.025, 102], [0.05, 90]];
const TAP: Bend = {
  left: TAP_LINE,
  right: TAP_LINE,
  level: [[0, -3], [0.007, 0], [0.012, -1], [0.02, -5], [0.032, -11], [0.05, -20]],
  seconds: 0.052,
};
/** The same lips, slowed to something heavy that lands behind a click. */
const THUD_LINE: Curve = [[0, 150], [0.012, 105], [0.03, 72], [0.06, 54]];
const THUD: Bend = { left: THUD_LINE, right: THUD_LINE, level: [[0, -6], [0.01, 0], [0.03, -5], [0.06, -14]], seconds: 0.065 };
/** And slower still: a floor that gives way, and catches the next downbeat. */
const DIP_LINE: Curve = [[0, 130], [0.02, 74], [0.04, 56], [0.06, 46], [0.1, 40], [0.18, 38]];
const DIP: Bend = { left: DIP_LINE, right: DIP_LINE, level: [[0, -8], [0.02, 0], [0.06, 0], [0.12, -4], [0.18, -10]], seconds: 0.2 };

/** The round part of a switch: it answers from inside the wall, a moment after the finger. */
const TOCK_LINE: Curve = [[0, 1000], [0.012, 800]];
const TOCK: Bend = { left: TOCK_LINE, right: TOCK_LINE, level: [[0, -10], [0.004, 0], [0.009, -3], [0.014, -18]], seconds: 0.015 };

/** Seconds from the first of a pop to its strongest moment. */
const pok = (at: number, level = -4.6): Effect[] => [hit("pop", at - 0.01, level, { bend: POK, pan: 0.5 }), hit("pop", at - 0.002, level - 9.5, { bend: GULP, pan: 0.3 }), hit("pop", at - 0.002, level - 11, { bend: FLOOR })];
const bup = (at: number, level = -4.2): Effect[] => [hit("pop", at - 0.0125, level, { bend: BUP, pan: 0.36 }), hit("pop", at - 0.005, level - 10, { bend: GULP, pan: 0.3 }), hit("pop", at, level - 10, { bend: FLOOR })];
const taps = (...at: readonly number[]): Effect[] => at.map((t) => hit("pop", t - 0.01, -15.5, { bend: TAP }));

/** Elastic: high on the left, an octave lower by the time it leaves on the right. */
const SWOOP: Air = {
  hiss: -28,
  left: [[-0.13, -14, 705], [-0.09, -9, 615], [-0.05, -6, 550], [-0.03, -4, 515], [-0.01, 0, 530], [0.01, 0, 485], [0.03, -9, 440], [0.05, -10, 405], [0.08, -18, 385], [0.12, -24, 365], [0.19, -34, 330]],
  right: [[-0.13, -30, 705], [-0.09, -20, 660], [-0.05, -18, 615], [-0.03, -14, 570], [-0.01, -11, 515], [0.01, -6, 460], [0.03, -5, 395], [0.05, -5, 340], [0.09, -8, 310], [0.11, -13, 315], [0.13, -14, 290], [0.19, -30, 265]],
};
/** Broad: it comes from the left, is everywhere for a moment, and sinks away on the right. */
const SWEEP: Air = {
  hiss: -17,
  left: [[-0.24, -17, 720], [-0.14, -12, 1100], [-0.1, -9, 1080], [-0.08, -5, 1120], [-0.04, -3, 1060], [-0.02, -1, 1020], [0, 0, 990], [0.02, -10, 850], [0.04, -12, 800], [0.1, -22, 700], [0.18, -32, 600]],
  right: [[-0.24, -24, 720], [-0.14, -20, 900], [-0.06, -16, 800], [-0.04, -11, 760], [-0.02, -8, 960], [0, -1, 985], [0.02, -2, 840], [0.04, -1, 730], [0.06, -6, 670], [0.08, -7, 660], [0.1, -9, 640], [0.18, -16, 590]],
};
/** The same, but it comes in higher: the train goes by. */
const brighter = (path: Path): Path => path.map(([at, db, hz]) => [at, db, hz * (at < -0.01 ? 1.19 : at < 0.05 ? 1.1 : 1)]);
const TRAIN: Air = { hiss: SWEEP.hiss, left: brighter(SWEEP.left), right: brighter(SWEEP.right) };
/** Small and quick, from the glint of an edge down to nothing. */
const FLICK: Air = {
  hiss: -10,
  left: [[-0.05, -16, 3400], [-0.02, -3, 3050], [0, -2, 2600], [0.02, -1, 2150], [0.04, -5, 1650], [0.06, -8, 1250], [0.09, -18, 950]],
  right: [[-0.05, -14, 3400], [-0.02, 0, 3050], [0, -1, 2750], [0.02, -1, 2000], [0.04, -6, 1500], [0.06, -12, 1200], [0.09, -22, 950]],
};
/** A lorry two streets away. */
const RUMBLE: Air = {
  hiss: -60,
  left: [[0, -14, 42], [0.05, 0, 38], [0.9, 0, 36], [0.96, -20, 36]],
  right: [[0, -14, 42], [0.05, 0, 38], [0.9, 0, 36], [0.96, -20, 36]],
};
const air = (at: number, level: number, path: Air): Effect => hit("air", at, level, { air: path });

/** A freewheel: it starts in a blur, settles, holds its strength for a moment, and drifts to the left as it dies. */
const WHEEL = [
  2.163, 2.175, 2.188, 2.201, 2.215, 2.231, 2.261, 2.281, 2.3, 2.317, 2.339, 2.366, 2.389, 2.415, 2.45, 2.475, 2.499, 2.524, 2.55,
  2.576, 2.601, 2.618, 2.642, 2.666, 2.689, 2.713, 2.744, 2.771, 2.803, 2.825, 2.863, 2.885,
].map((at) => [at, at < 2.55 ? -14 : -14 - (at - 2.55) * 50, 0.25 - (at - 2.16) * 0.8] as const);

/** "Introducing" and the name, and nine cards out of the gap. */
const OPENING: readonly Effect[] = [
  air(0.13, -10, SWOOP),
  ...pok(0.7), ...bup(0.84),
  ...contacts(["fleck", 1.35, -24, -0.45, 0, -4], ["flake", 1.352, -22, -0.55, 1]),
  ...run("card", [[1.371, -26, -0.5], [1.395, -26, -0.3], [1.438, -25, 0.4], [1.52, -27, 0]], { lowpass: 5000 }),
  air(1.38, -19, RUMBLE),
  hit("riffle", 1.32, -29, { length: 0.35, lowpass: 6000 }),
  // Water through a narrow neck, every drop a different size, and grit between the drops.
  ...([[1.575, -27, 2], [1.605, -30, 6], [1.655, -27, 13], [1.735, -34, 21], [1.87, -28, 14], [1.965, -32, 9]] as const)
    .map(([at, level, pitch], i) => hit("plip", at, level, { pitch, pan: i % 2 ? 0.4 : -0.4 })),
  ...run("drop", [[1.63, -30, -0.4], [1.907, -26, 0.2]], { pitch: 5 }),
  ...contacts(
    ["bead", 1.547, -21, 0.78, 7, 2], ["rain", 1.623, -24, 0, 0, -4], ["speck", 1.623, -22, -0.1, 2, -2], ["card", 1.63, -26, -0.4, 0, 4],
    ["speck", 1.738, -23, 0.3, 3], ["card", 1.738, -26, 0.4, 1, 4], ["card", 1.893, -20, 0, 12], ["speck", 1.907, -22, -0.2, 4, 3],
    ["speck", 1.964, -24, 0.1, 0, 5], ["speck", 1.985, -24, -0.2, 0, 4], ["jingle", 2.026, -21, 0, 1], ["speck", 2.052, -18, 0, 1, 6]),
  // The line blooms into blue and springs apart: air, and the glass harp of the score with a wheel that runs down behind it.
  air(2.1, -21, FLICK),
  // The faster it turns, the brighter it is.
  ...run("tick", WHEEL.slice(0, 19), { pitch: -5, to: -8, lowpass: 4500 }), ...run("tick", WHEEL.slice(19), { pitch: -5, to: -8, lowpass: 2600 }),
  hit("speck", 2.578, -28, { take: 3, pan: -0.4, lowpass: 4000 }),
  hit("breath", 2.5, -24, { pitch: 9, to: 4 }), hit("breath", 2.72, -26, { pitch: 7, to: 2 }),
  ...contacts(
    ["jingle", 2.175, -20, 0.2, 2], ["jingle", 2.215, -20, -0.2, 3],
    ["fleck", 2.343, -21, 0.2, 0, -5], ["card", 2.36, -20, 0.1, 6, 2], ["fleck", 2.385, -21, -0.1, 0, -1], ["card", 2.441, -25, -0.2, 6, 1],
    ["card", 2.462, -21, -0.2, 6, -1], ["card", 2.51, -25, -0.3, 6, -2], ["speck", 2.78, -28, -0.6, 0, 4], ["fleck", 2.8, -28, -0.7, 1]),
];

/** "Do more then just answer", in five kinds of lettering. */
const ANSWER: readonly Effect[] = [
  ...pok(2.967), ...bup(3.073), ...pok(3.5), ...bup(4.307),
  air(4.44, -25, SWEEP),
  ...contacts(
    ["fleck", 4.337, -21, 0, 2, 3], ["bead", 4.347, -24, -0.5, 0, 3], ["up", 4.533, -23, -0.4, 0, 1], ["fleck", 4.569, -26, -0.2, 1, -2], ["bead", 4.605, -25, 0.7, 8, -2],
    ["rain", 4.627, -21, 0.55, 0, 1], ["card", 4.647, -17, 0.44, 13, -5], ["bead", 4.785, -25, 0.1, 5, 3], ["bead", 4.905, -26, 0.4, 0, 3]),
];

/** Every word of the next lines gets one soft tap. */
const MEET: readonly Effect[] = [
  hit("key", 5.178, -24, { pitch: 3 }), hit("pop", 5.168, -19, { bend: THUD }),
  ...taps(5.297, 5.497, 5.73, 5.897),
  air(7.07, -25, SWEEP),
  ...taps(7.097, 7.297, 7.597, 7.83),
  // The apps go into orbit, and collapse.
  air(8.54, -24, SWEEP),
  ...contacts(
    ["key", 8.609, -22, -0.2, 0, 2], ["plip", 8.61, -28, 0, 0],
    ["bead", 8.73, -26, 0.5, 0, 3], ["up", 8.84, -19, 0.9, 0], ["bead", 8.842, -24, 0.7, 1, 3], ["card", 8.927, -19, 0.78, 9, -6], ["bead", 8.963, -21, -0.6, 3, 3], ["fleck", 8.96, -21, -0.7, 1],
    ["cap", 9.035, -17, 0, 0, -7], ["bead", 9.12, -26, 0.3, 5, 3], ["card", 9.209, -17, 0.55, 9, -9], ["bead", 9.212, -19, 0.3, 11],
    ["cap", 9.278, -20, -0.1, 0, -4], ["bead", 9.277, -17, 0, 9, 6], ["card", 9.281, -18, -0.3, 13, -9],
    ["key", 9.398, -22, -0.44, 0, -3], ["bead", 9.4, -23, -0.6, 2, 3]),
];

/** "Get things done.", the train, and one goal broken into steps. */
const DONE: readonly Effect[] = [
  ...pok(9.967), ...bup(10.173), ...taps(10.33),
  air(10.74, -26, SWEEP),
  ...pok(11.033),
  air(12.513, -16.5, TRAIN),
  ...bup(13.173, -3.6),
  air(14.03, -18.5, SWOOP),
];

/** Three agents rise like bubbles. */
const AGENTS: readonly Effect[] = [
  hit("rain", 14.149, -25, { pan: 0.2, pitch: 3, lowpass: 4000 }), hit("drip", 14.235, -25, { pan: 0.05, take: 1, pitch: 2, lowpass: 4000 }),
  hit("drop", 14.601, -25, { pan: -0.3, take: 4, pitch: 4, highpass: 600 }),
  ...contacts(
    ["drop", 14.149, -27, 0, 0, 4],
    ["key", 14.328, -24, -0.97, 0, 6], ["drop", 14.33, -26, -0.5, 2, 4], ["drip", 14.409, -21, -0.97, 0, 5], ["drop", 14.423, -23, -0.9, 3, 8],
    ["up", 14.521, -25, -0.3, 0, 4], ["drip", 14.583, -25, 0.78, 0, 3], ["drip", 14.603, -23, 0, 2], ["bead", 14.655, -22, -0.6, 6, -5]),
  air(14.73, -19, SWOOP),
  ...contacts(
    ["fleck", 15.101, -29, 0, 2, -4], ["down", 15.105, -26, 0, 0],
    ["drip", 15.148, -28, 0, 1, -9], ["fleck", 15.154, -26, 0, 3, 10], ["up", 15.156, -24, 0, 0], ["down", 15.188, -25, 0, 0, 3]),
];

/** Typing, small enough to be felt more than heard, and one key that is not. */
const WORK: readonly Effect[] = [
  ...run("key", [[15.8, -29, -0.4], [15.926, -30, 0.4], [16.016, -29, -0.2], [16.16, -30, 0.3], [16.283, -30, 0]], { take: 0 }),
  ...contacts(["speck", 16.64, -23, 0, 1, 5], ["flake", 16.641, -22, 0.1, 0], ["cog", 16.643, -16, 0.1, 0, -1], ["key", 16.644, -25, 0, 0]),
  ...run("key", [[16.91, -33, 0.2], [16.996, -33, -0.2], [17.25, -34, 0.1]], { take: 0, pitch: 2 }),
  // The wheel of apps turns over like a hand of cards.
  hit("cog", 17.653, -18.5, { pitch: -3, length: 0.022, lowpass: 2800 }), hit("card", 17.655, -23, { pan: 0.1, length: 0.022, lowpass: 2800 }), hit("riffle", 17.7, -31, { length: 0.6, pitch: -3 }),
  ...contacts(
    ["card", 17.74, -23, 0.3, 1], ["card", 17.87, -23, 0.2, 2], ["card", 17.99, -21, 0.3, 3],
    ["bead", 18.03, -28, 0.5, 11], ["bead", 18.06, -25, 0.6, 7], ["bead", 18.105, -21, 0.4, 11, -8], ["cap", 18.108, -19, 0.44, 0, -2],
    ["bead", 18.135, -24, 0.5, 11], ["bead", 18.159, -20, 0.5, 11], ["card", 18.213, -20, 0.6, 5, -9], ["knock", 18.225, -23, 0.78, 0, 3], ["fleck", 18.22, -24, 0.4, 3],
    ["card", 18.295, -24, 0, 7], ["knock", 18.381, -24, -0.55, 0, 2], ["bead", 18.39, -24, 0.1, 11]),
  hit("pop", 18.15, -24, { bend: DIP }),
];

const BROWSE: readonly Effect[] = [
  air(18.8, -31, FLICK), hit("pop", 18.875, -25, { bend: DIP }),
  ...taps(20.163, 20.43),
  ...pok(20.867),
  ...taps(20.997, 21.23),
  ...pok(21.5),
  air(22.054, -24, FLICK), hit("breath", 22.105, -33, { length: 0.1 }),
  ...contacts(
    ["jingle", 22.595, -28, -0.5, 2, 1], ["speck", 22.602, -28, -0.55, 4, 4], ["jingle", 22.604, -30, -0.55, 3], ["jingle", 22.625, -32, -0.6, 0], ["jingle", 22.652, -34, -0.65, 4]),
];

/** The glove on the button, the slider, and its limit. */
const SCHEDULE: readonly Effect[] = [
  ...contacts(
    ["down", 23.608, -23, 0, 0], ["drip", 23.658, -21, 0, 1, 3], ["fleck", 23.662, -25, 0, 1, -4], ["rain", 23.666, -25, 0, 0, 4], ["up", 23.67, -24, 0, 0, 3],
    ["down", 23.696, -29, 0, 0, -2], ["up", 23.725, -24, 0, 0]),
  air(24.08, -30, FLICK), hit("breath", 24.115, -32, { length: 0.1 }),
  ...run("tick", [[24.361, -32, 0], [24.624, -32, 0.1], [24.717, -33, 0]], { pitch: -4 }),
  ...taps(25.297),
];

const BACKGROUND: readonly Effect[] = [
  hit("crackle", 27.95, -36, { pan: 0.1 }),
  ...contacts(
    ["fleck", 27.996, -26, -0.4, 0, 3], ["drip", 28, -30, -0.3, 2, 6], ["card", 28.021, -26, 0.5, 10], ["flake", 28.033, -27, 0.8, 2], ["card", 28.069, -25, -0.44, 12],
    ["drip", 28.074, -30, -0.4, 0, 9], ["speck", 28.078, -27, -0.4, 3], ["card", 28.205, -28, -0.2, 4, 3], ["card", 28.231, -28, 0.37, 2, -9], ["fleck", 28.312, -28, 0.3, 1]),
  air(30.33, -33, SWOOP),
  ...taps(30.597, 30.897, 31.13),
];

/** The brackets let go of their symbols, which rattle down to nothing. Then a switch, and the logo. */
const LOGO: readonly Effect[] = [
  air(32.16, -21, SWOOP),
  ...contacts(["jingle", 32.17, -25, -0.3, 2], ["jingle", 32.21, -29, -0.1, 0]),
  ...run("tick", [32.293, 32.324, 32.378, 32.435, 32.528].map((at, i) => [at, -24 - i * 0.8, i % 2 ? 0.2 : -0.2] as const)),
  ...run("tick", [32.64, 32.733, 32.817, 32.903, 32.991, 33.068, 33.134, 33.214, 33.279, 33.356, 33.427, 33.498]
    .map((at, i) => [at, -26.5 - i * 0.8 - (at > 33.2 ? 3 : 0), i % 2 ? 0.08 : -0.08] as const), { pitch: 9 }),
  hit("up", 33.153, -33, { pitch: 6, highpass: 7000 }), hit("flake", 33.186, -19, { take: 3, pitch: 7 }),
  hit("cog", 33.188, -19, { take: 2, pitch: -1, length: 0.018, highpass: 2500 }), hit("pop", 33.19, -24.5, { bend: TOCK }),
  hit("snap", 33.151, -21, { pitch: 4, length: 0.02, highpass: 7000 }),
  // The room it all happened in.
  hit("air", 33.2, -53, { length: 0.55 }), hit("air", 33.69, -61, { length: 0.65 }),
];

export const EFFECTS: readonly Effect[] = [
  ...OPENING, ...ANSWER, ...MEET, ...DONE, ...AGENTS, ...WORK, ...BROWSE, ...SCHEDULE, ...BACKGROUND, ...LOGO,
];
