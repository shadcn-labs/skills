/** The way words come in all through the film: a clear blue, a little out of focus, that dries to black letter by letter. */
import { tone } from "../brand/tone.ts";
import { mixColor } from "../engine/color.ts";
import { clamp } from "../engine/ease.ts";
import type { Stage, TextStyle } from "../engine/stage.ts";
import { sample, type Keys } from "../engine/track.ts";

export const BLUE = tone("#3b7ff4");
export const BLACK = "#000000";

/** `wet` runs from 1, blue, to 0, black. */
export const inkColor = (wet: number): string => mixColor(BLACK, BLUE, clamp(wet));

/** How far out of focus a letter is while it is still wet, in film pixels. */
const SOFT = 1.1;

export interface Drying {
  /** When the first letter starts to dry. */
  frame: number;
  /** Frames between one letter and the next. */
  step: number;
  /** Frames that a letter takes. */
  lasts: number;
}

export const wetness = ({ frame: start, step, lasts }: Drying, frame: number, index: number): number =>
  clamp(1 - (frame - start - index * step) / lasts);

/** One line of text in drying ink. `softness` is how far out of focus a wet letter is. Returns the width of the line. */
export function inkText(stage: Stage, text: string, x: number, y: number, style: Omit<TextStyle, "color" | "soft">, drying: Drying, frame: number, softness = SOFT): number {
  return stage.text(text, x, y, {
    ...style,
    color: (index) => inkColor(wetness(drying, frame, index)),
    soft: (index) => softness * wetness(drying, frame, index),
  });
}

/** A word that comes in at once turns solid in this way, by frames since then. */
const SOLID: Keys = [[0, 0.42], [2, 0.6], [4, 0.69], [6, 0.75], [8, 0.8], [10, 0.845], [12, 0.875], [14, 0.9], [18, 0.93], [22, 0.95], [28, 0.97], [36, 1]];
const WETTEST = 0.89;

/** How a word looks that came in at `comes` and dries, all of it at the same time, between the two frames of `dries`. */
export function freshWord(frame: number, comes: number, [from, to]: readonly [from: number, to: number]): { alpha: number; color: string } | undefined {
  if (frame < comes) return undefined;
  return { alpha: sample(SOLID, frame - comes), color: inkColor(WETTEST * clamp((to - frame) / (to - from))) };
}
