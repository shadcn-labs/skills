/** The round portrait of the little helper at its laptop, and the light that travels round it. */
import { tone, toneA } from "../brand/tone.ts";
import { picture } from "../engine/pictures.ts";
import type { Stage } from "../engine/stage.ts";
import { sample, type Keys } from "../engine/track.ts";

export const TYPING = "helper.webp";
/** The same picture with the eyes half and quite shut. */
const [HALF, SHUT] = ["helper-half.webp", "helper-closed.webp"];
/** The pictures that the portrait is made of. */
export const HELPER = [TYPING, HALF, SHUT] as const;
export const PORTRAIT_RADIUS = 110;

/** Where the picture lies on a portrait round the origin. */
const PLACED = { x: -107.9, y: -109.8, scale: 0.233 } as const;
/** How far the eyes are open in a blink, by frames since it began. */
const BLINK: Keys = [[-1, 1], [0, 0.85], [1, 0.85], [2, 0.45], [3, 0.45], [4, 0.12], [5, 0.06], [6, 0.06], [7, 0], [8, 0], [9, 0.45], [11, 0.45], [12, 0.62], [13, 0.62], [14, 0.95], [15, 1]];

/** The open part of an eye: 1 is wide open, 0 a line. */
export const blinking = (since: number): number => sample(BLINK, since);

/** The light behind the portrait is a disc, blurred until it is nothing but a slope; this is its strength from the middle outwards. */
const SLOPE = [0.742, 0.73, 0.694, 0.638, 0.564, 0.48, 0.391, 0.304, 0.225, 0.159, 0.106, 0.067, 0.04, 0.022, 0.012, 0.006, 0] as const;

export interface Glow {
  /** How far from the middle of the portrait it stands. */
  away: number;
  /** The distance from one value of the slope to the next. */
  step: number;
  strength: number;
}

/** A wide soft spot of light, off to one side of the origin. */
export function drawGlow(stage: Stage, degrees: number, { away, step, strength }: Glow): void {
  const angle = (degrees * Math.PI) / 180;
  const [x, y] = [away * Math.cos(angle), away * Math.sin(angle)];
  const reach = step * (SLOPE.length - 1);
  const paint = stage.ctx.createRadialGradient(x, y, 0, x, y, reach);
  SLOPE.forEach((share, i) => paint.addColorStop(i / (SLOPE.length - 1), toneA(77, 127, 220, strength * share)));
  stage.disc(x, y, reach, paint);
}

/** The helper in its picture. The eyes go from open to half to shut, each picture fading in over the one before. */
function drawHelper({ ctx }: Stage, open: number): void {
  const shut = 2 * (1 - open);
  ctx.drawImage(picture(shut < 1 ? TYPING : HALF), 0, 0);
  const share = shut < 1 ? shut : shut - 1;
  if (share <= 0) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * share;
  ctx.drawImage(picture(shut < 1 ? HALF : SHUT), 0, 0);
  ctx.globalAlpha = before;
}

/** The same picture as a plain round badge of the size of the portrait. */
export function drawBadge(stage: Stage, open = 1): void {
  stage.within((ctx) => ctx.arc(0, 0, PORTRAIT_RADIUS, 0, Math.PI * 2), () => {
    stage.disc(0, 0, PORTRAIT_RADIUS + 1, tone("#f3f1f4"));
    stage.at(PLACED.x, PLACED.y, PLACED.scale, () => drawHelper(stage, open));
  });
}

/** The portrait round the origin. `open` is how far the eyes are open. */
export function drawPortrait(stage: Stage, open = 1): void {
  const r = PORTRAIT_RADIUS;
  const ring = (ctx: CanvasRenderingContext2D, stops: ReadonlyArray<readonly [radius: number, color: string]>): void => {
    const paint = ctx.createRadialGradient(0, 0, 0, 0, 0, r + 6);
    for (const [radius, color] of stops) paint.addColorStop(radius / (r + 6), color);
    ctx.fillStyle = paint;
    ctx.fillRect(-r - 40, -r - 40, 2 * r + 80, 2 * r + 80);
  };
  stage.layer((on) => {
    on.disc(0, 0, r + 6, tone("#f4f2f7"));
    on.at(PLACED.x, PLACED.y, PLACED.scale, () => drawHelper(on, open));
    ring(on.ctx, [[r - 14, "rgba(238, 241, 253, 0)"], [r - 1, "rgba(238, 241, 253, 0.6)"], [r + 6, "rgba(238, 241, 253, 0.8)"]]);
    on.ctx.globalCompositeOperation = "destination-in";
    ring(on.ctx, [[r - 5, "#000000"], [r, "rgba(0, 0, 0, 0.5)"], [r + 5, "rgba(0, 0, 0, 0)"], [r + 6, "rgba(0, 0, 0, 0)"]]);
  });
}
