/**
 * The score, written out: 123 BPM, four on the floor, round and round between G minor and E flat. It is counted from one
 * place, the first downbeat at 3.5 s, three frames after "then" appears. The film is cut against the beat, not on it.
 *
 * A line is a row of steps, a sixteenth each. For an instrument with notes they are separated by spaces:
 *
 *   g1        a note            .    nothing (a held note stops here)
 *   =         hold it on        d4+g4  a chord
 *   ds2       E flat            g1-6  six dB softer
 *
 * For one without, each character is a step: X loud, x normal, o soft, g a ghost, anything but a space nothing.
 */
import type { Curve } from "./dsp.ts";
import type { InstrumentName } from "./instruments.ts";

export const STEP = 60 / 123 / 4;
/** Film seconds of the first downbeat. */
export const DOWNBEAT = 3.5;

export interface Part {
  readonly instrument: InstrumentName;
  /** Film seconds at which the line starts. */
  readonly at: number;
  readonly line: string;
  /** dB against the instrument's own level. */
  readonly level: number;
  /** dB by which the line has grown at its last step. Below zero it dies away. */
  readonly rise?: number;
}

type Options = Partial<Pick<Part, "level" | "rise">>;

/** A line that starts on a bar, counted from the downbeat. */
const play = (instrument: InstrumentName, bar: number, line: string, options: Options = {}): Part =>
  ({ instrument, at: DOWNBEAT + bar * 16 * STEP, line, level: 0, ...options });

const hold = (chord: string, steps: number): string => `${chord}${" =".repeat(steps - 1)}`;

/** The harmony: the bar a chord starts on, how many steps it lasts, its notes and its bass. */
interface Chord {
  readonly bar: number;
  readonly steps: number;
  readonly notes: string;
  readonly sub: string;
  readonly bass: string;
}

/** D and G never stop, whatever happens under them. The rest of a chord changes its balance from bar to bar. */
const CHORDS: readonly Chord[] = [
  { bar: 0, steps: 16, notes: "d3-12+g3-15+d4-13+g4-12+as4-13+d5-5+a5-21+f5-18", sub: "g1", bass: "g2-1" },
  { bar: 1, steps: 16, notes: "d3-15+g3-15+d4-11+g4-11+as4-19+d5-18+f5-20", sub: "", bass: "" },
  { bar: 2, steps: 16, notes: "f3-12+a3-38+c4-11+d4-6+f4-11+g4-10+a4-19+c5-13+d5-16+f5-18", sub: "f1", bass: "f2-1+c3-13" },
  { bar: 3, steps: 8, notes: "f3-20+a3-42+c4-15+d4-8+f4-15+g4-16+a4-14+c5-18+d5-18", sub: "", bass: "" },
  { bar: 3.5, steps: 8, notes: "f3-11+a3-24+d4-7+e4-12+g4-8+a4-29+c5-17+d5-12+a5-15", sub: "", bass: "d2-9+a2-16" },
  { bar: 4, steps: 16, notes: "g3-27+as3-29+d4-6+ds4-12+f4-9+g4-5+as4-11+c5-16+d5-11", sub: "ds1", bass: "ds2-1+as2-13" },
  { bar: 5, steps: 16, notes: "g3-31+as3-36+d4-9+g4-9+as4-18+c5-18+d5-17", sub: "", bass: "" },
  { bar: 6, steps: 16, notes: "g3-21+as3-29+d4-10+ds4-13+f4-8+g4-8+as4-10+c5-15+d5-27", sub: "ds1", bass: "ds2-1+as2-13" },
  { bar: 7, steps: 16, notes: "g3-26+as3-20+d4-6+ds4-11+g4-10+as4-26+c5-19+d5-22", sub: "", bass: "" },
  { bar: 8, steps: 16, notes: "d3-13+g3-6+d4+g4-6+as4-11+d5-6+a5-43+f5-17", sub: "g1", bass: "g2-1" },
  { bar: 9, steps: 16, notes: "d3-16+g3-9+d4-3+g4-9+as4-17+d5-17+f5-28", sub: "", bass: "" },
  { bar: 10, steps: 16, notes: "f3-12+a3-33+c4-12+d4-3+f4-13+g4-6+a4-25+c5-20+d5-24+a5-38+f5-20", sub: "f1", bass: "f2-1+c3-13" },
  { bar: 11, steps: 8, notes: "f3-28+a3-45+c4-12+d4-6+f4-17+g4-5+a4-14+c5-24+d5-23", sub: "", bass: "" },
  { bar: 11.5, steps: 8, notes: "f3-17+a3-33+d4-6+e4-8+g4-3+a4-12+c5-15+d5-8+a5-22", sub: "", bass: "d2-9+a2-16" },
  { bar: 12, steps: 16, notes: "g3-31+as3-29+d4-5+ds4-10+f4-8+g4-8+a4-17+as4-10+d5-19", sub: "ds1", bass: "ds2-1+as2-13" },
  { bar: 13, steps: 16, notes: "g3-43+as3-40+d4-7+ds4-17+g4-4+as4-16+c5-18+d5-18", sub: "", bass: "" },
  { bar: 14, steps: 18, notes: "g3-19+as3-26+d4-4+ds4-11+g4-5+as4-8+d5-16", sub: "", bass: "ds2-19+as2-22" },
];

/** The bar in which the strings behind the band take their leave, before everyone else does. */
const LAST = 14;

/** A bass note sits for a bar, then goes while the chord stays. */
const harmony = CHORDS.flatMap(({ bar, steps, notes, sub, bass }): Part[] => {
  const low = (instrument: InstrumentName, note: string): Part[] => note === "" ? [] : [
    play(instrument, bar, hold(note, Math.min(16, steps))),
    ...(steps === 16 ? [play(instrument, bar + 1, hold(note, 16), { level: -4, rise: -13 })] : []),
  ];
  return [play("flute", bar, hold(notes, steps)), play("pad", bar, hold(notes, steps), bar === LAST ? { rise: -14 } : {}), ...low("sub", sub), ...low("bass", bass)];
});

/** Two bars of single notes, one row for each pitch: 9 is the loudest, every digit below it 3 dB softer. A note rings until the next. */
const picked = (bar: number, rows: Readonly<Record<string, string>>): Part[] =>
  Object.entries(rows).map(([note, row]) => {
    let sounding = false;
    const line = [...row.replace(/\s/g, "")].map((mark) => {
      if (mark === ".") return sounding ? "=" : ".";
      sounding = true;
      return `${note}-${(9 - Number(mark)) * 3}`;
    });
    return play("pluck", bar, line.join(" "));
  });

/** How long after a stroke the shaker comes to rest, in bars. */
const SETTLE = 0.075 / (16 * STEP);

/** What a guitar strums on, in the bars with an even number and in those between them. */
const STRUMS = ["7..9......9...5.", "...9.8.7..9...5."];
/** Where its muted strokes fall. */
const MUTES = [".xx..xxx.xx.xx.x", "xxx.x...xx..xx.x"];

/** One bar of guitar, on one chord or on a new one from its middle, and its echo an eighth later from the sides. */
const strummed = (bar: number, chord: string, later = chord): Part[] => {
  const cells = [...STRUMS[bar % 2]].map((mark, step) =>
    mark === "." ? "." : (step < 8 ? chord : later).split(" ").map((note) => `${note}-${(9 - Number(mark)) * 3}`).join("+"));
  const between = [...MUTES[bar % 2]].map((mark, step) => (mark === "." ? "." : (step < 8 ? chord : later).replaceAll(" ", "+")));
  return [play("guitar", bar, cells.join(" ")), play("echo", bar + 2 / 16, cells.join(" ")), play("mute", bar, between.join(" "))];
};

/** Notes that tumble over one another within a moment, each softer than the one before, and then ring together. */
const glissando = (instrument: InstrumentName, at: number, notes: string, { seconds, fall }: { seconds: number; fall: number }): Part[] =>
  notes.split(" ").map((note, i, { length }) => {
    const u = i / (length - 1);
    return { instrument, at: at + u ** 1.15 * seconds, line: note, level: -fall * u };
  });

/** The film begins in the middle of an E flat bar that was already playing: seven quarters before the first downbeat. */
const LEAD_IN = -7 / 4;

export const SCORE: readonly Part[] = [
  // The room, four seconds at a time. The film starts in the middle of one.
  { instrument: "room", at: -STEP / 2, line: `X${".".repeat(31)}`.repeat(9), level: 0 },
  ...([["flute", -1.8], ["pad", -11]] as const).flatMap(([held, level]) => [
    play(held, LEAD_IN - 0.05, hold("ds3-16+g3-8+as3-12+d4-4+f4-9+g4-7+as4-13+c5-13+d5-9", 13), { level }),
    play(held, -1.02, hold("g3-8+as3-5+d4-2+ds4-11+g4-12+as4-16+d5-10", 17), { level }),
  ]),
  play("bass", LEAD_IN - 0.05, hold("ds2-3+as2-9", 12), { level: -4 }),
  play("bass", -1, hold("ds2-9+as2-9", 16), { level: -6 }),
  play("hat", -2, "......o...o...o...o.......g....."),
  play("shaker", -2, ".....g.g.g.g.g.g.g.g........g..."),
  play("mute", -2, ". . . . x x . x x . x x . x x .".replaceAll("x", "g3+d4+g4+d5"), { level: 1.5 }),
  ...picked(-2, {
    d5: ".......6...7.6.8 .7..9.8.6.8...7.",
    c5: ".....7...7.6..8. ....6...........",
    as4: "..............6. ....6...........",
    g4: "......8...7.7... ....6.7.7.6.7...",
    f4: ".....6.....7.... .....6..........",
    d4: "......8...6.8... ..7..8....8...8.",
    g3: "................ ..6.......7..6..",
  }),

  // The line on the screen springs apart: down the five notes of a glass harp, which then hang in the air.
  { instrument: "chime", at: 2.14, line: "a4+b4-9", level: -5 },
  ...glissando("chime", 2.145, "b6 a6 g6-1 e6-2 d6-3 b5-5 a5 g5-7 e5-3", { seconds: 0.1, fall: 6 }),
  play("bowed", -0.72, hold("d5+g5+a5+d6+e6+g6+a6-1+b6-6", 9), { level: -13, rise: -6 }),

  ...harmony,

  // A keyboard walks through the notes of the chord, and only the top of it is ever noticed.
  ...picked(0, {
    d5: "7.8..9.8.9...7.8 .9...6.8.6.7.7..",
    as4: ".6..6....6...... ..6.............",
    g4: ".....7......7... ..8.....8...7...",
    d4: ".......7..6..... ........7...8...",
    g3: ".8.......7...... .7...8..........",
  }),
  ...picked(2, {
    d5: "...8.7..6..9..8. 6.6..7.6.8.8.6..",
    c5: "9......9..7.7..7 .....8.6.6.7....",
    a4: "7..7..7.7...7.6. .............6..",
    g4: "7.6...6.....8... ..8.....8...8...",
    d4: "7.8..8....6.7... ..7.....6..7....",
    a3: "................ ...........6..6.",
    f3: "6.....7.....6... .............6..",
  }),
  ...picked(4, {
    d5: "6.8.7..9...9.8.8 .6.9..8.7.7..7..",
    c5: ".............6.. .....6.6...7.7..",
    as4: "6........7....6. .6....6.......7.",
    g4: "..8...9.....8... ..8.....8...6...",
    f4: "6....6...6...... ................",
    d4: "..8...9......... 6....6...6.8....",
    as3: "6.6............. ............6...",
  }),
  ...picked(6, {
    d5: "..7..8.6.6.9.6.8 .8.7.8.7..7.....",
    c5: "..6...6..6.6.... ...6............",
    as4: "7.9.....7....... ................",
    g4: "......6.....8... ..8....7.......8",
    f4: "6....7...7...... ................",
    d4: "6....7.6.6...7.. ..9...6.8.9.8.9.",
    as3: ".8.............. ..6..6...6...6..",
    g3: ".6....6.......6. ..6...7.....6.6.",
  }),
  ...picked(8, {
    d5: "9..8..8.7.8..... ....6...........",
    as4: "6...7..7.6...... ......6...6.....",
    g4: "......9.....9..7 ..6.....9...7...",
    d4: ".7....9.....9... ..8.............",
    g3: ".8...7....7...7. .9.....8.8...7..",
  }),
  ...picked(10, {
    d5: ".....6.7...9..8. 7.7.6.8.7.8.7.8.",
    c5: "8..8..8.7.8.7.8. .8.8.8...8......",
    a4: "...6.7.6.7.7.6.6 ........7..6..8.",
    g4: "8.....9.....8... ..9.....9...8...",
    e4: "................ .............6..",
    d4: "7.8..8...8..8... ..7...6.7.8.....",
    f3: ".8....6..6..6... ..........6...7.",
  }),
  ...picked(12, {
    d5: ".7...9..7.8...8. ..7.8..9.7.6....",
    as4: ".7.8...8.7.6...7 .....6..6.......",
    g4: "8.....8.....8... ..9.....9....9..",
    f4: "6....7.......... ................",
    d4: "8.8...9....7.... ..7..7.7.7.8....",
    g3: ".7.............. ................",
  }),
  ...picked(14, {
    d5: "...8.8.7..8.7.6. ................",
    as4: "7.7....6..7..... ................",
    g4: "9.....9.....8... ................",
    d4: "7..8............ ................",
  }),
  ...[0, 1, 8, 9].flatMap((bar) => strummed(bar, "g3-3 d4 g4 d5 a5-16")),
  ...[2, 10].flatMap((bar) => strummed(bar, "f3-3 a3-9 a4 c5 d5 a5-10")),
  ...[3, 11].flatMap((bar) => strummed(bar, "f3-3 a3-9 g4 c5-6 d5", "f3 a3-6 e4 a4 a5-7")),
  ...[4, 5, 6, 7, 12, 13, 14].flatMap((bar) => strummed(bar, "g3-7 as3-7 d4 g4 d5 a5-14")),

  // The last chord hangs a moment longer than the hand that played it.
  play("flute", 14.73, hold("d4-16+g4", 3)),

  // The drums. Bar 7 loses its last kick, and a voice falls into the hole.
  play("kick", 0, `${"X...X...X...X...".repeat(7)}X...X...X.......${"X...X...X...X...".repeat(5)}X...X...X...X...`),
  play("kick", 14, "x...x...g...", { level: -2 }), play("kick", 14.75, "g", { level: -12 }),
  // Fingertips on a cajon: the front of every kick, and most of the clap.
  play("knock", 0, `${"o...o...o...o...".repeat(7)}o...o...o.......${"o...o...o...o...".repeat(5)}o...o...o...o...o...o...........`),
  play("tak", 0, "....x.......x...".repeat(15)),
  play("slap", 0, `${"o...x...o...x...".repeat(15)}`),
  ...(["palms", "clap", "tip"] as const).map((hands) => play(hands, 0, "....x.......x...".repeat(15))),
  play("hat", 0, "..x...x...x...x.".repeat(14) + "..x...x...x...o."),
  play("closed", 0, "og.o.g.xox.o.g.g".repeat(15)),
  play("shaker", 0, "xx.x.x.xxx.x.x.x".repeat(15)),
  // Some of the seeds land late.
  play("shaker", SETTLE, "o.g.o.g.o.g.o.g.".repeat(15), { level: 0 }),
  play("rim", 0, ".g.o.g.x.x.o.g.g".repeat(15)),
  ...(["flute", "pad"] as const).map((held) => play(held, 7.7, hold("g3-1+as3-3+d4+g4-2+as4-8", 5), { level: -2 })),
  // The top line answers from behind the beat, on a note the chord does not have.
  play("flute", 9, ". . . . . c5 = . . c5-2 = . . . . c5-4 = . c5-7 = . . . . c5-8 = .", { level: 3 }),
  // A high D opens the door for the band to come back, and another way out leads up to the last chord but two.
  play("flute", 7.93, hold("d5-3", 3)),
  play("flute", 11.75, "a4-12 c5-9 = d5-7"),
  play("choir", 7.75, hold("g3+d4+g4+as4", 1), { level: 2 }),
];

/** The hand on the fader, as [film second, dB]. */
export const FADER: Curve = [[0, 2], [3.4, 2], [3.5, 0], [31.8, 0], [32.3, 0], [32.6, -2.2], [32.75, -6.2], [33.1, -11], [33.25, -24], [33.6, -30], [34.4, -38]];
