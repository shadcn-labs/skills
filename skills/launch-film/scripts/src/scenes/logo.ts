/** A brush finishes the mark, and the picture goes black. */
import { tone } from "../brand/tone.ts";
import { withAlpha } from "../engine/color.ts";
import { clamp } from "../engine/ease.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { hold } from "../engine/track.ts";
import { drawMark } from "../parts/mark.ts";
import poses from "../tracks/logo.json" with { type: "json" };

/**
 * The mark is held for two or three frames, as in an animation at 24 pictures a second: how large it is, and how far the
 * brush has got. It never goes back: a pose that was measured a hair short of the one before would tear the mark open again.
 */
const POSES = poses.map(([from, radius], i) => [from, { size: 14.6 * radius, drawn: Math.max(...poses.slice(0, i + 1).map(([, , drawn]) => drawn)) / 7 }] as const);

/** From top to bottom. */
const BACKDROP = [tone("#e5f0f5"), tone("#e8f1f5"), tone("#e1ecf6")] as const;
/** Two wide soft lights in it. */
const LIGHTS = [{ x: 522, y: 419, radius: 619 }, { x: 1679, y: 720, radius: 787 }] as const;
const LIGHT = tone("#f3f6f6");

/** Out of focus at first, sharper with every picture, and never quite sharp. */
const SOFT = [[1991, 5], [1993, 4.1], [1995, 3.4], [1998, 2.8], [2000, 2.2], [2003, 1.7], [2005, 1.2], [2013, 1]] as const;

/** Black from this frame on, after a fade of this many. */
const BLACK = { frame: 2040, lasts: 26 } as const;

function drawBackdrop({ ctx }: Stage): void {
  const base = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  BACKDROP.forEach((color, i) => base.addColorStop(i / (BACKDROP.length - 1), color));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (const { x, y, radius } of LIGHTS) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, LIGHT);
    light.addColorStop(1, withAlpha(LIGHT, 0));
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

export function draw(stage: Stage, frame: number): void {
  drawBackdrop(stage);
  const { size, drawn } = hold(POSES, frame);
  stage.layer((on) => on.at(WIDTH / 2, HEIGHT / 2, 1, () => drawMark(on, size, { drawn })), { blur: hold(SOFT, frame) });
  stage.faded(clamp(1 - (BLACK.frame - frame) / BLACK.lasts), () => stage.background("#000000"));
}
