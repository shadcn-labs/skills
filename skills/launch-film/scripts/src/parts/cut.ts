/** Several cuts of the film happen out of focus: one scene blurs away, and the next one comes in blurred and clears up. */
import { outOfFocus } from "../engine/lens.ts";
import type { Stage } from "../engine/stage.ts";

/** Radius of the blur in film pixels, and how it changes from frame to frame. */
const COMING = { radius: 18, clears: 2.5 } as const;
const GOING: { readonly frames: number; readonly blurs: number } = { frames: 13, blurs: 1.45 };

/** For the first frames after a blurred cut. */
export const clearUp = (stage: Stage, frame: number, cut: number): void =>
  outOfFocus(stage, Math.max(0, COMING.radius - COMING.clears * (frame - cut)));

/** For the last `frames` before one, `blurs` more in each. */
export const blurAway = (stage: Stage, frame: number, cut: number, { frames, blurs } = GOING): void =>
  outOfFocus(stage, blurs * Math.max(0, frame - (cut - frames)));
