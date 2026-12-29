/** The text cursor: a bar that is blue at the top and black at the foot. */
import { tone } from "../brand/tone.ts";
import type { Stage } from "../engine/stage.ts";
import { sample, type Keys } from "../engine/track.ts";

/** The blue slowly sinks: how far down the bar its brightest place lies, as a share of the height. */
const BRIGHTEST: Keys = [[946, 0.17], [972, 0.205], [1003, 0.185], [1024, 0.21], [1036, 0.23], [1066, 0.23]];
const STOPS = [
  [-0.24, tone("#193570")], [-0.2, tone("#1c3c82")], [-0.15, tone("#1f4693")], [-0.1, tone("#234fa7")], [-0.05, tone("#2655b2")], [0, tone("#2756b6")], [0.05, tone("#2552ae")], [0.1, tone("#224ca0")],
  [0.15, tone("#1c428b")], [0.2, tone("#173570")], [0.25, tone("#112856")], [0.3, tone("#0c1d3e")], [0.4, tone("#050b18")], [0.5, tone("#010205")], [0.6, "#000000"],
] as const;

export function drawCaret({ ctx }: Stage, x: number, y: number, width: number, height: number, frame: number): void {
  const brightest = sample(BRIGHTEST, frame);
  const paint = ctx.createLinearGradient(0, y, 0, y + height);
  for (const [offset, color] of STOPS) paint.addColorStop(Math.max(0, brightest + offset), color);
  ctx.fillStyle = paint;
  ctx.fillRect(x, y, width, height);
}
