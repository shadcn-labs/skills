/**
 * The recordings behind every effect. Each role has two of them. The one in `audio/effects/` is CC0 and comes with the
 * project, so that a fork always has its sound. The one in `audio/licensed/` is what the finished film uses: it was
 * licensed or generated for this film, may not be passed on, and is looked for first (see the README there). Nothing is
 * synthesised in code.
 *
 * `takes` are the source seconds of clean single sounds; an effect picks one of them.
 */
import { existsSync } from "node:fs";
import { AUDIO } from "./clip.ts";

export interface Recording {
  readonly file: string;
  readonly takes: readonly number[];
  /** Seconds kept after the start of a take. */
  readonly length: number;
  /** Hertz at which it rings, for the sounds that are bent along a line (see `bend` in effects.ts). */
  readonly tone?: number;
  readonly fadeIn?: number;
  readonly fadeOut?: number;
  /** What lands on the cue: the first transient (default), the loudest moment, or the start of the take. */
  readonly align?: "attack" | "swell" | "start";
  readonly highpass?: number;
  readonly lowpass?: number;
}

export type SoundName =
  | "pop" | "air" | "breath"
  | "drop" | "plip" | "drip" | "rain"
  | "bead" | "speck" | "knock" | "card" | "fleck" | "flake" | "riffle" | "crackle" | "jingle"
  | "down" | "up" | "key" | "tick" | "cog" | "cap" | "snap";

export const OPEN: Readonly<Record<SoundName, Recording>> = {
  /** Lips. */
  pop: { file: "mouth-plop.ogg", takes: [0], length: 0.09, tone: 700 },
  /** A steady wind. Whatever flies past or rumbles in this film is a band of it (see `Air` in effects.ts). */
  air: { file: "wind-gust.ogg", takes: [2.4], length: 1.2, fadeIn: 0.02, fadeOut: 0.06, align: "start" },
  breath: { file: "fishing-rod.ogg", takes: [0], length: 0.3, fadeIn: 0.05, fadeOut: 0.12, align: "swell", highpass: 500, lowpass: 5000 },
  bead: { file: "wood-block.ogg", takes: [0, 1, 2], length: 0.08, highpass: 200 },
  drop: { file: "water-droplet.ogg", takes: [0, 1, 2, 3], length: 0.14 },
  plip: { file: "water-drip.ogg", takes: [0, 1, 2, 3, 4], length: 0.12 },
  drip: { file: "water-droplet.ogg", takes: [0, 1, 2], length: 0.1, highpass: 300 },
  rain: { file: "water-drip.ogg", takes: [3], length: 0.08, highpass: 500 },
  speck: { file: "glass-beads.ogg", takes: [0], length: 0.05, highpass: 600 },
  knock: { file: "wood-block.ogg", takes: [1], length: 0.06, lowpass: 2500 },
  fleck: { file: "playing-card.ogg", takes: [1], length: 0.05, highpass: 600 },
  flake: { file: "playing-card.ogg", takes: [0], length: 0.05, highpass: 900 },
  down: { file: "mouse-click.ogg", takes: [0], length: 0.05, highpass: 120 },
  up: { file: "mouse-click.ogg", takes: [0.2], length: 0.05, highpass: 200 },
  key: { file: "laptop-keys.ogg", takes: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4], length: 0.07, highpass: 100 },
  card: { file: "playing-card.ogg", takes: [0, 1], length: 0.08, highpass: 200 },
  riffle: { file: "card-riffle.ogg", takes: [0], length: 0.5, fadeIn: 0.05, fadeOut: 0.15, align: "start", highpass: 300 },
  jingle: { file: "glass-beads.ogg", takes: [0], length: 0.2, fadeOut: 0.12, lowpass: 9000 },
  tick: { file: "toy-ratchet.ogg", takes: [0], length: 0.03, highpass: 800, lowpass: 9000 },
  cog: { file: "toy-ratchet.ogg", takes: [0], length: 0.05, highpass: 400 },
  cap: { file: "light-switch.ogg", takes: [0], length: 0.06, highpass: 200, lowpass: 5000 },
  crackle: { file: "scotch-tape.ogg", takes: [0], length: 0.4, fadeIn: 0.03, fadeOut: 0.15, align: "start", highpass: 600 },
  snap: { file: "light-switch.ogg", takes: [0], length: 0.06, highpass: 300 },
};

export const LICENSED: Readonly<Partial<Record<SoundName, Recording>>> = {
  pop: { file: "mouth-pop.mp3", takes: [0], length: 0.09, tone: 730 },
  breath: { file: "swish-breath.mp3", takes: [0], length: 0.42, fadeIn: 0.02, fadeOut: 0.2, align: "swell", lowpass: 7000 },
  bead: { file: "beads-in-a-bowl.mp3", takes: [0.035, 0.344, 0.389, 0.973, 1.514, 0.155, 0.061, 0.133, 0.322, 0.373, 0.431, 0.552], length: 0.085, highpass: 120 },
  drop: { file: "droplets.mp3", takes: [0.007, 1.746, 1.796, 1.858, 2.679], length: 0.13 },
  plip: { file: "water-plink.mp3", takes: [0.157], length: 0.12, highpass: 300 },
  drip: { file: "water-plink-3.mp3", takes: [0.089, 0.369, 0.154], length: 0.1 },
  rain: { file: "water-plink-2.mp3", takes: [0.026], length: 0.08 },
  speck: { file: "wooden-beads.mp3", takes: [0.377, 0.751, 0.824, 0.701, 0.517], length: 0.05 },
  knock: { file: "padded-box.mp3", takes: [0], length: 0.09 },
  fleck: { file: "plastic-cards.mp3", takes: [0.269, 0.676, 0.556, 0.194], length: 0.05 },
  flake: { file: "plastic-cards-2.mp3", takes: [0.192, 0.625, 0.795, 0.312, 0.282], length: 0.05 },
  down: { file: "mouse.mp3", takes: [0.004], length: 0.045 },
  up: { file: "mouse.mp3", takes: [0.091], length: 0.045 },
  key: { file: "laptop-key.mp3", takes: [0, 0.1], length: 0.06 },
  card: { file: "card-shuffle.mp3", takes: [0.304, 0.486, 0.873, 1.055, 1.235, 1.484, 1.629, 1.958, 2.322, 0.331, 0.489, 0.922, 1.238, 1.512], length: 0.07, highpass: 150 },
  riffle: { file: "card-shuffle.mp3", takes: [1.45], length: 0.6, fadeIn: 0.05, fadeOut: 0.2, align: "start", highpass: 200 },
  jingle: { file: "keys.mp3", takes: [1.69, 0.811, 1.177, 1.004, 0.226], length: 0.18, fadeOut: 0.12, lowpass: 12000 },
  tick: { file: "bicycle-hub.mp3", takes: [0.372, 0.466, 0.561, 0.649, 0.741, 1.305, 1.382], length: 0.02, lowpass: 8500 },
  cog: { file: "bicycle-hub.mp3", takes: [0.745, 0.865, 1.041], length: 0.05 },
  cap: { file: "snap-cap-2.mp3", takes: [0], length: 0.06 },
  crackle: { file: "cellophane.mp3", takes: [1.46], length: 0.45, fadeIn: 0.03, fadeOut: 0.15, align: "start", highpass: 500, lowpass: 9000 },
  snap: { file: "snap-cap.mp3", takes: [0.08], length: 0.06 },
};

/** The licensed recording of a role if it is on this machine, the free one if not. */
function pick(name: SoundName): Recording & { readonly path: string } {
  const licensed = LICENSED[name];
  const path = `${AUDIO}licensed/${licensed?.file}`;
  return licensed && existsSync(path) ? { ...licensed, path } : { ...OPEN[name], path: `${AUDIO}effects/${OPEN[name].file}` };
}

export const RECORDINGS = Object.fromEntries((Object.keys(OPEN) as SoundName[]).map((name) => [name, pick(name)])) as
  Readonly<Record<SoundName, Recording & { readonly path: string }>>;
