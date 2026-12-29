/** The mark and the name of the brand beside it, in the light that falls on both. */
import { brief } from "../brand/brand.ts";
import { shrink, widthOf } from "../brand/fit.ts";
import { tone } from "../brand/tone.ts";
import type { Stage } from "../engine/stage.ts";
import { drawMark } from "./mark.ts";

const WIDTH = 350;
const MARK = { size: 66, gap: 14 } as const;
const NAME = { font: "semibold", size: 62, tracking: -0.02 } as const;
/** The light on the paint falls along this line, from a deep tone to a clear one. */
const LIGHT = { x: 60, y: 40, from: tone("#0050d3"), to: tone("#0086fa") } as const;

/** Round the origin, no wider than 350. */
export function drawWordmark(stage: Stage): void {
  const { name } = brief().brand;
  const natural = widthOf(NAME, name);
  const k = shrink(natural, WIDTH - MARK.size - MARK.gap);
  const width = MARK.size + MARK.gap + natural * k;
  stage.at(-width / 2 + MARK.size / 2, 0, 1, () => drawMark(stage, MARK.size));
  stage.text(name, -width / 2 + MARK.size + MARK.gap, 0.36 * NAME.size * k, {
    ...NAME, size: NAME.size * k,
    color: { from: [-LIGHT.x, -LIGHT.y], to: [LIGHT.x, LIGHT.y], stops: [[0, LIGHT.from], [1, LIGHT.to]] },
  });
}
