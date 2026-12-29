/** White tiles with round corners and a thin edge: what every piece of art in the film sits on. */
import { drawArt } from "../brand/art.ts";
import { tone } from "../brand/tone.ts";
import type { Stage } from "../engine/stage.ts";

/** A tile is this wide at its natural size. */
export const TILE = { width: 190.4, height: 186.2, radius: 47 } as const;
const EDGE = { color: tone("#3570cf"), thickness: 1.8 } as const;
/** How large the art is, as a share of its tile. */
const SHARE = 0.56;

/** A tile round the origin. The light comes from the upper right, so its shadow falls far to the lower left. */
export function drawTile(stage: Stage, art: string, shadow = 0.126): void {
  const { width, height, radius } = TILE;
  const box = [-width / 2, -height / 2, width, height, radius] as const;
  stage.shadow({ dx: -62.6, dy: 83, blur: 45, alpha: shadow }, (ctx) => ctx.roundRect(...box));
  stage.pill(...box, "#fdfdfd");
  stage.pillOutline(...box, EDGE.thickness, EDGE.color);
  drawArt(stage, art, SHARE * width);
}
