/** Three pens that a word of the line is written with, in the place of the plain one. */
import { tone } from "../brand/tone.ts";
import { shrink, widthOf } from "../brand/fit.ts";
import type { Stage } from "../engine/stage.ts";
import { BLACK } from "./ink.ts";

const PEN = tone("#366ad3");
/** The size of each, next to that of the line: handwriting is small for its size. */
const HANDS = {
  hand1: { color: PEN, size: 1.7 },
  hand2: { color: BLACK, size: 2 },
  hand3: { color: PEN, size: 1.62 },
} as const;

export type Hand = keyof typeof HANDS;

/** Writes `text` in the middle of a place from `x` on that is `width` wide, no wider than a fifth more than that. */
export function writeWord(stage: Stage, hand: Hand, text: string, x: number, width: number, baseline: number, size: number): void {
  const { color, size: share } = HANDS[hand];
  const natural = size * share;
  const k = shrink(widthOf({ font: hand, size: natural }, text), width * 1.2);
  stage.text(text, x + width / 2, baseline, { font: hand, size: natural * k, color, align: "center" });
}
