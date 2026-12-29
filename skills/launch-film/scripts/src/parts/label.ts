/** The coloured pointers of the film and the name tags that travel with them. */
import { widthOf } from "../brand/fit.ts";
import { onAccent, tone } from "../brand/tone.ts";
import type { Stage } from "../engine/stage.ts";

const TAG_BLUE = tone("#4681f6");
const RIM = tone("#fbfcff");
const SHADOW = { dx: 10, dy: 26, blur: 28, alpha: 0.185 } as const;

/** The pointer round its middle, pointing up and to the left. */
const POINTER = "M-37 -25C-38.2 -33-30.5-38.8-23.6-34.9L22.9-6.1C29.8-1.8 28.2 7.6 20.4 8.9L9 10.7C3.5 11.6-.8 14-3.7 18.7L-12.6 32.3C-17 38.6-27.5 37-29 29.4z";

export function drawPointer(stage: Stage, color = TAG_BLUE): void {
  stage.shadow(SHADOW, (ctx) => ctx.arc(-6, 0, 26, 0, Math.PI * 2));
  stage.strokePath(POINTER, 5.2, RIM);
  stage.fillPath(POINTER, color);
}

const TAG = { font: "medium", height: 67.2, rim: 1.7, size: 35.34, tracking: 0.0011, baseline: 10, indent: 23.3 } as const;

/** How wide a name tag is with these words on it. */
export const tagWidth = (text: string): number => widthOf(TAG, text) + 2 * TAG.indent;

/** A name tag round the origin. */
export function drawTag(stage: Stage, text: string, color = TAG_BLUE): void {
  const { font, height, rim, size, tracking, baseline, indent } = TAG;
  const width = tagWidth(text);
  const box = [-width / 2, -height / 2, width, height, height / 2] as const;
  stage.shadow(SHADOW, (ctx) => ctx.roundRect(...box));
  stage.pill(...box, RIM);
  stage.pill(box[0] + rim, box[1] + rim, width - 2 * rim, height - 2 * rim, height / 2 - rim, color);
  stage.text(text, box[0] + indent, baseline, { font, size, tracking, color: onAccent() });
}

/** The pointer of the agents: slimmer, with a thicker rim and no shadow. */
const SLIM_POINTER =
  "M-22.2 -21.1C-22.3 -25.3-19.2 -27.4-15.8 -27.4C-14.3 -27.4-13 -26.9-11.9 -25.9L20.8 .9C22.3 2.1 23.1 3.7 23.1 5.6C23.1 9 21 11.4 17.9 11.4H4.4C1.3 11.4-1.3 12.9-3.2 15.5L-10.4 25.1C-11.6 26.7-13.1 27.5-14.9 27.5C-17.9 27.5-20 25.4-20.2 22.2Z";

export function drawSlimPointer(stage: Stage, color: string): void {
  stage.strokePath(SLIM_POINTER, 5.4, "#ffffff");
  stage.fillPath(SLIM_POINTER, color);
}

const SLIM_TAG = { font: "medium", height: 56, rim: 1.4, size: 37.5, tracking: 0.003, indent: 37.9, baseline: 39 } as const;

/** How wide the tag of an agent is. */
export const slimTagWidth = (text: string): number => widthOf(SLIM_TAG, text) + 2 * SLIM_TAG.indent;

/** The name tag of an agent, from its upper left corner. */
export function drawSlimTag(stage: Stage, text: string, color: string, ink: string): void {
  const { font, height, rim, size, tracking, indent, baseline } = SLIM_TAG;
  const width = slimTagWidth(text);
  stage.pill(0, 0, width, height, height / 2, "#ffffff");
  stage.pill(rim, rim, width - 2 * rim, height - 2 * rim, height / 2 - rim, color);
  stage.text(text, indent, baseline, { font, size, tracking, color: ink });
}
