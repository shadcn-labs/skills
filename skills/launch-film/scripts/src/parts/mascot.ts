/** What stands in the middle of things: the logo of the brand on a round badge, or its mascot if it has one. And the light that travels round it. */
import { brief } from "../brand/brand.ts";
import { tone, toneA } from "../brand/tone.ts";
import { picture } from "../engine/pictures.ts";
import type { Stage } from "../engine/stage.ts";
import { sample, type Keys } from "../engine/track.ts";
import { drawMark } from "./mark.ts";

const { badge, mascot: MASCOT = false } = brief().brand;

const OPEN = "helper.webp";
/** The same picture with the eyes half and quite shut. */
const [HALF, SHUT] = ["helper-half.webp", "helper-closed.webp"];
const FACE = "face.webp";
/** The pictures that it is made of: none for a logo. */
export const HELPER: readonly string[] = MASCOT ? [OPEN, HALF, SHUT, FACE] : [];
export const PORTRAIT_RADIUS = 110;

/** Where the picture lies on a portrait round the origin. */
const PLACED = { x: -107.9, y: -109.8, scale: 0.233 } as const;
/** How far the eyes are open in a blink, by frames since it began. */
const BLINK: Keys = [[-1, 1], [0, 0.85], [1, 0.85], [2, 0.45], [3, 0.45], [4, 0.12], [5, 0.06], [6, 0.06], [7, 0], [8, 0], [9, 0.45], [11, 0.45], [12, 0.62], [13, 0.62], [14, 0.95], [15, 1]];

/** The badge: its colours from top to bottom, and how large the mark stands on it. */
const GROUND = badge?.ground ?? ["#ffffff", tone("#e9edf9")];
const ON_BADGE = 1.12 * (badge?.size ?? 1);
/** Where a mascot blinks, a gleam runs over the badge: from one side to the other, in so many frames. */
const GLEAM = { lasts: 34, wide: 0.42, strength: 0.5 } as const;

/** The logo on a disc of `radius` round the origin. */
function drawLogo(stage: Stage, radius: number, since: number): void {
  const { ctx } = stage;
  const ground = ctx.createLinearGradient(0, -radius, 0, radius);
  GROUND.forEach((color, i) => ground.addColorStop(i, color));
  stage.within((path) => path.arc(0, 0, radius, 0, Math.PI * 2), () => {
    stage.disc(0, 0, radius + 1, ground);
    drawMark(stage, radius * ON_BADGE, { color: badge?.mark });
    const time = since / GLEAM.lasts;
    if (time <= 0 || time >= 1) return;
    const [middle, half] = [radius * (3.2 * time * time * (3 - 2 * time) - 1.6), radius * GLEAM.wide];
    const light = ctx.createLinearGradient(middle - half, -half / 2, middle + half, half / 2);
    light.addColorStop(0, "rgba(255, 255, 255, 0)");
    light.addColorStop(0.5, `rgba(255, 255, 255, ${GLEAM.strength})`);
    light.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = light;
    ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  });
}

/** The middle between the eyes of the face, and the distance from one to the other, in pixels of the picture. */
const EYES = { x: 448.5, y: 295, apart: 227 } as const;

export interface Facing {
  /** From the middle of the disc to the middle between the eyes, how far apart the eyes are, and how the head leans. */
  readonly x: number;
  readonly y: number;
  readonly apart: number;
  readonly tilt?: number;
}

/** From the front, in a disc of `radius` round the origin. The body of a mascot goes on below its picture, as if in a mirror. */
export function drawFront(stage: Stage, radius: number, { x, y, apart, tilt = 0 }: Facing): void {
  if (!MASCOT) return drawLogo(stage, radius, 0);
  const face = picture(FACE);
  stage.within((ctx) => ctx.arc(0, 0, radius, 0, Math.PI * 2), () => stage.at(x, y, apart / EYES.apart, () => {
    const { ctx } = stage;
    ctx.translate(-EYES.x, -EYES.y);
    ctx.drawImage(face, 0, 0);
    ctx.scale(1, -1);
    ctx.drawImage(face, 0, 1 - 2 * face.height);
  }, tilt));
}

/** The picture of the mascot at work with its upper left corner at (x, y), in a disc of `radius` round the origin; or the logo on that disc. */
export function drawWorker(stage: Stage, radius: number, x: number, y: number, scale: number): void {
  if (!MASCOT) return drawLogo(stage, radius, 0);
  stage.within((ctx) => ctx.arc(0, 0, radius, 0, Math.PI * 2), () => stage.at(x, y, scale, () => stage.ctx.drawImage(picture(OPEN), 0, 0)));
}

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

/** The mascot in its picture. The eyes go from open to half to shut, each picture fading in over the one before. */
function drawHelper({ ctx }: Stage, since: number): void {
  const shut = 2 * (1 - sample(BLINK, since));
  ctx.drawImage(picture(shut < 1 ? OPEN : HALF), 0, 0);
  const share = shut < 1 ? shut : shut - 1;
  if (share <= 0) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * share;
  ctx.drawImage(picture(shut < 1 ? HALF : SHUT), 0, 0);
  ctx.globalAlpha = before;
}

/** As a plain round badge of the size of the portrait. `since` counts the frames since it blinked. */
export function drawBadge(stage: Stage, since: number): void {
  if (!MASCOT) return drawLogo(stage, PORTRAIT_RADIUS, since);
  stage.within((ctx) => ctx.arc(0, 0, PORTRAIT_RADIUS, 0, Math.PI * 2), () => {
    stage.disc(0, 0, PORTRAIT_RADIUS + 1, tone("#f3f1f4"));
    stage.at(PLACED.x, PLACED.y, PLACED.scale, () => drawHelper(stage, since));
  });
}

/** The portrait round the origin. `since` counts the frames since it blinked. */
export function drawPortrait(stage: Stage, since: number): void {
  const r = PORTRAIT_RADIUS;
  if (!MASCOT) {
    stage.shadow({ dx: 9, dy: 14, blur: 17, alpha: 0.24, color: tone("#1c3c82") }, (ctx) => ctx.arc(0, 0, r - 4, 0, Math.PI * 2));
    stage.disc(0, 0, r, "#ffffff");
    return drawLogo(stage, r - 5, since);
  }
  const ring = (ctx: CanvasRenderingContext2D, stops: ReadonlyArray<readonly [radius: number, color: string]>): void => {
    const paint = ctx.createRadialGradient(0, 0, 0, 0, 0, r + 6);
    for (const [radius, color] of stops) paint.addColorStop(radius / (r + 6), color);
    ctx.fillStyle = paint;
    ctx.fillRect(-r - 40, -r - 40, 2 * r + 80, 2 * r + 80);
  };
  stage.layer((on) => {
    on.disc(0, 0, r + 6, tone("#f4f2f7"));
    on.at(PLACED.x, PLACED.y, PLACED.scale, () => drawHelper(on, since));
    ring(on.ctx, [[r - 14, "rgba(238, 241, 253, 0)"], [r - 1, "rgba(238, 241, 253, 0.6)"], [r + 6, "rgba(238, 241, 253, 0.8)"]]);
    on.ctx.globalCompositeOperation = "destination-in";
    ring(on.ctx, [[r - 5, "#000000"], [r, "rgba(0, 0, 0, 0.5)"], [r + 5, "rgba(0, 0, 0, 0)"], [r + 6, "rgba(0, 0, 0, 0)"]]);
  });
}
