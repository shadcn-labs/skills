/** The mark of the brand: as it is, or painted by a round brush that has only got so far. */
import { art } from "../brand/art.ts";
import { brief } from "../brand/brand.ts";
import { platform } from "../engine/platform.ts";
import type { Stage } from "../engine/stage.ts";

/** What a brush does that has no strokes of its own to follow: seven strokes up and down, all across the mark. */
const SWEEP = { turns: 7, width: 0.24 } as const;

function sweep([left, top, width, height]: readonly [number, number, number, number]): { readonly data: string; readonly width: number } {
  const points = Array.from({ length: SWEEP.turns + 1 }, (_, i) => `${left + (width * i) / SWEEP.turns} ${i % 2 ? top : top + height}`);
  return { data: `M${points.join("L")}`, width: SWEEP.width * Math.max(width, height) };
}

/** Skia can cut a path short; the types of the browser do not know it. */
type Trimmed = Path2D & { trim(from: number, to: number): Path2D };

export interface Look {
  /** One colour for all of it, for its shadow say. */
  readonly color?: string;
  /** How far the brush has got, from 0 to 1. */
  readonly drawn?: number;
}

/** Paints the mark round the origin, inside a square of `size`. */
export function drawMark(stage: Stage, size: number, { color, drawn = 1 }: Look = {}): void {
  const { light, size: share = 1, strokes, brush } = brief().brand.mark;
  const mark = art("mark");
  const [left, top, width, height] = mark.box;
  const paint = (on: Stage): void => {
    if (color || !light) return mark.draw(on, size * share, color);
    const slope = on.ctx.createLinearGradient(0, top, 0, top + height);
    slope.addColorStop(0, light[0]);
    slope.addColorStop(1, light[1]);
    mark.draw(on, size * share, slope);
  };
  if (drawn >= 1) return paint(stage);
  const path = strokes ? { data: strokes.join(""), width: brush ?? 0.2 * Math.max(width, height) } : sweep(mark.box);
  stage.layer((on) => {
    paint(on);
    on.ctx.globalCompositeOperation = "destination-in";
    on.at(0, 0, (size * share) / Math.max(width, height), () => {
      on.ctx.translate(-left - width / 2, -top - height / 2);
      Object.assign(on.ctx, { lineWidth: path.width, lineCap: "round", lineJoin: "round", strokeStyle: "#000000" });
      on.ctx.stroke((platform().path(path.data) as Trimmed).trim(0, Math.max(0.001, drawn)));
    });
  });
}
