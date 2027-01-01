/** The round picture of somebody who dozes at a desk while loaders turn all over the room, and then looks up. */
import { brief } from "../brand/brand.ts";
import { clamp } from "../engine/ease.ts";
import type { Vec2 } from "../engine/geometry.ts";
import { picture } from "../engine/pictures.ts";
import { seeded } from "../engine/random.ts";
import type { Stage } from "../engine/stage.ts";
import { sample, type Keys } from "../engine/track.ts";
import { pictureOf, type Clip } from "./footage.ts";

/** Up to the outer edge of its white ring. */
export const DAYDREAM_RADIUS = 182.5;
const RING = { thickness: 5.8, color: "#fdfdfe" } as const;

/** A clip, how large its square is here, and where its upper left corner lies from the middle. */
interface Shot {
  readonly clip: Clip;
  readonly size: number;
  readonly x: number;
  readonly y: number;
}
const START = 1621;
const CUT = 1793;
const DOZING: Shot = { clip: { name: "doze", start: START, length: 73 }, size: 432, x: -250, y: -250 };
const AWAKE: Shot = { clip: { name: "awake", start: 1791, length: 73 }, size: 374, x: -192, y: -192 };

/** The pictures of both clips that a frame needs. */
export const daydreamPictures = (frame: number): readonly string[] => [
  ...(frame < CUT ? [pictureOf(DOZING.clip, frame)] : []),
  ...(frame >= AWAKE.clip.start ? [pictureOf(AWAKE.clip, frame)] : []),
];

/** The first of the four loaders in the room sets the pace: where its arc ends and where it begins, in degrees. */
const lead = (time: number): number => 234 + 2.12 * (time - 1640);
const trail = (time: number): number => 138 + 1.82 * (time - 1640);
/** The room was filmed with 24 pictures a second. */
const filmTime = (frame: number): number => START + Math.floor((frame - START) * 0.4 + 1e-6) / 0.4;

interface Loader {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly thickness: number;
  readonly soft: number;
}

function drawLoader(stage: Stage, { x, y, radius, thickness, soft }: Loader, from: number, to: number, alpha = 1): void {
  stage.layer(({ ctx }) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, (from * Math.PI) / 180, (to * Math.PI) / 180);
    Object.assign(ctx, { lineWidth: thickness, lineCap: "round", strokeStyle: "#fbfbfb" });
    ctx.stroke();
  }, { blur: soft, alpha });
}

/** What the loaders say, and when each number is halfway to the next. */
const NUMBERS: ReadonlyArray<readonly [text: string, from: number]> = [["25%", 0], [ "30%", 1653.3], ["35%", 1711.2], ["40%", 1768.7], ["50%", 1792], ["55%", 1808.4]];
const TURNS_IN = 4;

function drawNumber(stage: Stage, frame: number, x: number, y: number, size: number, alpha: number, soft = 0): void {
  NUMBERS.forEach(([text, from], i) => {
    const ends = NUMBERS[i + 1]?.[1] ?? Infinity;
    const shown = clamp((frame - from) / TURNS_IN + 0.5) * clamp((ends - frame) / TURNS_IN + 0.5);
    if (shown > 0) stage.text(text, x, y, { font: "medium", size, align: "center", color: "#ffffff", alpha: alpha * shown, soft: soft ? () => soft : undefined });
  });
}

const FRONT = { x: 0, y: 0, radius: 65, thickness: 9.6, soft: 0.3 } as const;
const SCREEN = { x: 71, y: -121, radius: 44, thickness: 7, soft: 0.6 } as const;
const NEAR = { x: -130, y: 160, radius: 102, thickness: 22, soft: 4.5 } as const;
const NEAR_COMES = 1730;
const CORNER = { x: -167, y: -149, radius: 44, thickness: 9, soft: 2 } as const;

function drawDozing(stage: Stage, frame: number): void {
  const { clip, size, x, y } = DOZING;
  stage.ctx.drawImage(picture(pictureOf(clip, frame)), x, y, size, size);
  const time = filmTime(frame);
  const [from, to] = [trail(time), lead(time)];
  drawLoader(stage, SCREEN, from, to, 0.95);
  drawNumber(stage, frame, SCREEN.x, SCREEN.y + 9, 20.5, 0.9);
  drawLoader(stage, CORNER, from + 94, to + 94);
  drawNumber(stage, frame, 0, 8.8, 29.7, 0.92);
  drawLoader(stage, FRONT, from, to);
  if (frame >= NEAR_COMES) drawLoader(stage, NEAR, to + 96, to + 167);
}

const CLOSE = { x: -173, y: 203, radius: 252.7, thickness: 30, soft: 5 } as const;
const WALL = { x: 139, y: -79, radius: 80, thickness: 9, soft: 1.4 } as const;
/** What is to be seen of the wall behind the face; all of it if the brief does not say. */
const BEHIND: readonly Vec2[] = brief().daydream?.wall ?? [[-200, -200], [200, -200], [200, 200], [-200, 200]];

function drawAwake(stage: Stage, frame: number): void {
  const { clip, size, x, y } = AWAKE;
  stage.ctx.drawImage(picture(pictureOf(clip, frame)), x, y, size, size);
  const time = filmTime(frame) - 1800;
  stage.within((ctx) => BEHIND.forEach(([px, py]) => ctx.lineTo(px, py)), () => {
    drawLoader(stage, WALL, 60, 150 + 2.6 * time, 0.92);
    drawNumber(stage, frame, 146, -65, 42, 0.72, 0.8);
  });
  const from = 289 + 3.5 * time;
  if (from < 385) drawLoader(stage, CLOSE, from, 400);
}

/** Between the two shots the picture falls to pieces for two frames, out of both of them and none in its place: so much of it is the second one by then. */
const PIECES: Keys = [[1790, 0], [1791, 0.12], [1792, 0.5]];
/** The pieces are wide, and torn: a rough outline of `corners` steps, each on a grid of `step` pixels. */
const TORN = { count: 34, corners: 120, step: 2, shift: 260, soft: 2.2 } as const;

function drawPieces(stage: Stage, frame: number): void {
  const random = seeded(1791);
  const share = sample(PIECES, frame);
  const away = TORN.shift * share * (1 - share);
  const step = (value: number): number => Math.round(value / TORN.step) * TORN.step;
  for (let i = 0; i < TORN.count; i++) {
    const [x, y, r] = [(random() - 0.5) * 360, (random() - 0.5) * 360, 22 + 44 * random()];
    const [chance, dx, dy, blurred] = [random(), random() - 0.5, random() - 0.5, random()];
    const waves = Array.from({ length: 6 }, (_, k) => ({ times: [2, 3, 5, 9, 17, 31][k], size: [0.34, 0.26, 0.2, 0.1, 0.05, 0.035][k], from: random() * 6.283 }));
    const outline = (ctx: CanvasRenderingContext2D): void => {
      for (let k = 0; k < TORN.corners; k++) {
        const angle = (k / TORN.corners) * Math.PI * 2;
        const reach = r * waves.reduce((sum, { times, size, from }) => sum + size * Math.sin(times * angle + from), 1);
        ctx.lineTo(step(x + 1.7 * reach * Math.cos(angle)), step(y + 0.8 * reach * Math.sin(angle)));
      }
    };
    stage.within(outline, () => stage.layer((on) =>
      on.at(dx * away, dy * away, 1, () => (chance < share ? drawAwake : drawDozing)(on, frame)), { blur: blurred < 0.6 ? TORN.soft * share * 2 : 0, alpha: 0.85 }));
  }
}

/** The picture in its ring round the origin. */
export function drawDaydream(stage: Stage, frame: number): void {
  stage.disc(0, 0, DAYDREAM_RADIUS, RING.color);
  stage.within((ctx) => ctx.arc(0, 0, DAYDREAM_RADIUS - RING.thickness, 0, Math.PI * 2), () => {
    if (frame < CUT) drawDozing(stage, frame);
    else drawAwake(stage, frame);
    if (frame > PIECES[0][0] && frame < CUT) drawPieces(stage, frame);
  });
}
