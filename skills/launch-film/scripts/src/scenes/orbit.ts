/** The helper in the middle, with everything it works with turning round it like a wheel, until all of it falls inwards. */
import { tone } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { drawArt } from "../brand/art.ts";
import { widthOf } from "../brand/fit.ts";
import { onAccent } from "../brand/tone.ts";
import trackData from "../tracks/orbit.json" with { type: "json" };
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { Tracks, type Keys } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { clearUp } from "../parts/cut.ts";
import { drawDots } from "../parts/dots.ts";
import { blinking, drawGlow, drawPortrait, HELPER } from "../parts/mascot.ts";
import { drawWordmark } from "../parts/wordmark.ts";

const tracks = new Tracks(trackData);
const START = 505;

const SHEET = { pitch: 13.125, column: 51.782, row: 13.47 } as const;
const PORTRAIT = { scale: 1.694, blink: 536 } as const;
const GLOW = { away: 48.3, step: 16, strength: 0.76 } as const;
/** The light behind the helper moves round it slowly, against the wheel. */
const glowAngle = (frame: number): number => 270 - 0.54 * (frame - 516);

const BLUE = tone("#2f6ade");
const BUBBLE = { font: "medium", color: onAccent() } as const;
const ORBIT = words().orbit;

/** The light of the scene comes from the upper left; what floats in it casts a blue shadow. */
const SHADOW = { dx: 15.2, dy: 15.5, blur: 24, color: tone("#4d7fdc"), alpha: 0.53 } as const;
type Shape = (ctx: CanvasRenderingContext2D) => void;

function drawDisc(stage: Stage, x: number, y: number, art: string): void {
  stage.shadow(SHADOW, (ctx) => ctx.arc(x, y, 73.9, 0, Math.PI * 2));
  stage.disc(x, y, 73.9, tone("#3570cf"));
  stage.disc(x, y, 72, "#f5f5f5");
  stage.at(x, y, 1, () => drawArt(stage, art, 78));
}

/** A bubble is as wide as its words, and has the middle that it has in the film. */
interface Bubble {
  readonly text: string;
  readonly set: { readonly font: "medium"; readonly size: number; readonly tracking: number };
  readonly middle: number;
  /** From the left end of the bubble to its words. */
  readonly indent: number;
}
const CART: Bubble = { text: ORBIT.working, set: { font: "medium", size: 54.4, tracking: 0.0065 }, middle: -0.3, indent: 32.3 };
const BOOKING: Bubble = { text: ORBIT.ask, set: { font: "medium", size: 34.7, tracking: 0.0099 }, middle: 0.8, indent: 32 };
const ANSWER: Bubble = { text: ORBIT.answer, set: { font: "medium", size: 37.9, tracking: 0.0059 }, middle: 1.4, indent: 24.4 };
const spanOf = ({ text, set, middle, indent }: Bubble): { readonly left: number; readonly width: number } => {
  const width = widthOf(set, text) + 2 * indent;
  return { left: middle - width / 2, width };
};

/** A bubble with round corners from (x, y), and the shadow below it. */
function drawBubble(stage: Stage, box: readonly [x: number, y: number, width: number, height: number, radius: number], color: string): void {
  const shape: Shape = (ctx) => ctx.roundRect(...box);
  stage.shadow(SHADOW, shape);
  stage.pill(...box, color);
}

/** A thumb up, in a box of 12 by 14 round the origin. */
const THUMB = "M-6.2 1.2C-6.4 -.6 -5.6 -1.2 -4.4 -1.4C-3 -1.8 -1.2 -3.6 -.9 -5C-.7 -6.2 -1 -7.2 .1 -7.4C1.6 -7.6 2.1 -6 2 -4.4C1.9 -3.4 1.6 -2.6 1.8 -1.9H5.2C6.6 -1.9 6.7 .1 5.9 .3C6.8 .6 6.6 2.4 5.8 2.5C6.5 2.9 6.2 4.4 5.4 4.5C5.9 5 5.3 6.5 4.2 6.6C2 6.8 .2 6 -1.4 5.4C-2.6 5 -4.6 5.4 -5.6 5C-6.2 4.2 -6 2.6 -6.2 1.2Z";
const FINGERS = "M1.2 .3H5.8M1.4 2.5H5.7M1.7 4.5H5.3";

/** The letters of the largest bubble are lit from the left: their grey, by the distance from the middle of the bubble. */
const SHIMMER: Keys = [[-190, 214], [-170, 224], [-140, 238], [-100, 230], [-73, 206], [-47, 181], [-34, 161], [-21, 143], [-8, 127], [5, 118], [18, 113], [31, 110], [200, 110]];

function drawCart(stage: Stage): void {
  const { left, width } = spanOf(CART);
  drawBubble(stage, [left, -60, width, 126, 34.8], "#fefefe");
  const [from, to] = [SHIMMER[0][0], SHIMMER[SHIMMER.length - 1][0]];
  stage.text(CART.text, left + CART.indent, 17.1, {
    ...CART.set,
    color: { from: [from, 0], to: [to, 0], stops: SHIMMER.map(([x, grey]) => [(x - from) / (to - from), `rgb(${grey}, ${grey}, ${grey})`]) },
  });
}

function drawBooking(stage: Stage): void {
  const { left, width } = spanOf(BOOKING);
  drawBubble(stage, [left, -36.5, width, 55.9, 23.8], BLUE);
  stage.text(BOOKING.text, left + BOOKING.indent, 2.01, { ...BUBBLE, ...BOOKING.set });
}

function drawAnswer(stage: Stage): void {
  const { left, width } = spanOf(ANSWER);
  drawBubble(stage, [left, -49.3, width, 66.5, 26.3], BLUE);
  stage.text(ANSWER.text, left + ANSWER.indent, -4.64, { ...BUBBLE, ...ANSWER.set });
  stage.at(left + width - 39.2, 15.8, 1, () => {
    stage.disc(0, 0, 17.5, BLUE);
    stage.disc(0, 0, 14, "#ffffff");
    stage.fillPath(THUMB, "#fbdcc3");
    stage.strokePath(FINGERS, 0.55, "#d9a384");
  });
}

function drawName(stage: Stage): void {
  stage.shadow({ dx: 22, dy: 39, blur: 28, alpha: 0.6, color: "#ffffff" }, (ctx) => ctx.roundRect(-125, -40, 250, 80, 30));
  stage.at(-1.5, 1.5, 1, () => drawWordmark(stage));
}

interface Item {
  /** Its place on the rim, in degrees clockwise from the first. */
  slot: number;
  /** How far its origin lies beside that place. */
  x: number;
  y: number;
  draw: (stage: Stage) => void;
}

/** From the back to the front. */
const ITEMS: readonly Item[] = [
  { slot: 270, x: -6.29, y: 2.46, draw: (stage) => drawDisc(stage, 1.5, -1.8, ORBIT.discs[0]) },
  { slot: 90, x: 3.29, y: -5.47, draw: (stage) => drawDisc(stage, 1.25, 4.75, ORBIT.discs[1]) },
  { slot: 315, x: -4.73, y: 5.52, draw: drawBooking },
  { slot: 45, x: 1.46, y: 12.28, draw: drawAnswer },
  { slot: 0, x: -2.48, y: -4.29, draw: (stage) => drawDisc(stage, 1.8, -0.6, ORBIT.discs[2]) },
  { slot: 225, x: -2.43, y: -14.3, draw: drawName },
  { slot: 180, x: 2.48, y: 1.28, draw: drawCart },
];

export const pictures = (): readonly string[] => HELPER;

export function draw(stage: Stage, frame: number): void {
  const { zoom, angle, radius, mascot } = tracks.group("", ["zoom", "angle", "radius", "mascot"], frame);
  drawSky(stage, frame);
  drawDots(stage, frame - START, { ...SHEET, pitch: SHEET.pitch * zoom });
  stage.at(WIDTH / 2, HEIGHT / 2, zoom, () => {
    stage.at(0, 0, PORTRAIT.scale * mascot, () => {
      drawGlow(stage, glowAngle(frame), GLOW);
      drawPortrait(stage, blinking(frame - PORTRAIT.blink));
    });
    for (const { slot, x, y, draw: drawItem } of ITEMS) {
      const turn = ((angle + slot) * Math.PI) / 180;
      stage.at(x + radius * Math.cos(turn), y + radius * Math.sin(turn), 1, () => drawItem(stage));
    }
  });
  clearUp(stage, frame, START);
}
