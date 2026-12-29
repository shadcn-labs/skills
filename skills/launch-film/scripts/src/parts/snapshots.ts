/** The cards of the opening that look like photographs: a wall with a hedge, a screen, a gadget, some toys or the logo. */
import { brief, words } from "../brand/brand.ts";
import { onAccent, tone } from "../brand/tone.ts";
import { shrink, widthOf } from "../brand/fit.ts";
import { picture } from "../engine/pictures.ts";
import type { Stage } from "../engine/stage.ts";
import { onCard } from "./cards.ts";
import { drawMark } from "./mark.ts";
import { drawWorker, HELPER } from "./mascot.ts";
import { drawWordmark } from "./wordmark.ts";

const HEDGE = "hedge.webp";
const HAND = "gadget.webp";
const WAVING = "waving.webp";
const TOYS = "toys.webp";
const { badge, mascot: MASCOT = false } = brief().brand;
export const SNAPSHOT_PICTURES: readonly string[] = [HEDGE, HAND, ...HELPER, ...(MASCOT ? [WAVING, TOYS] : [])];
/** The mark in full colour: what it stands on, and its own colour there. */
const [GROUND, MARK] = [badge?.ground ?? [tone("#3b7ff4"), tone("#3b7ff4")], badge ? badge.mark : onAccent()] as const;

type Stops = ReadonlyArray<readonly [place: number, color: string]>;

function fade({ ctx }: Stage, [x0, y0, x1, y1]: readonly [number, number, number, number], stops: Stops): CanvasGradient {
  const paint = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [place, color] of stops) paint.addColorStop(place, color);
  return paint;
}

/** Runs `draw` on a wall seen from the side: narrower than it is, and falling away to the right. */
function onWall({ ctx }: Stage, x: number, y: number, narrow: number, slope: number, draw: () => void): void {
  ctx.save();
  ctx.transform(narrow, narrow * slope, 0, 1, x, y);
  draw();
  ctx.restore();
}

const CLAIM = words().cards.billboard;
const CLAIM_SET = { font: "semibold", size: 19.6 } as const;
const CLAIM_SIZE = CLAIM_SET.size * shrink(widthOf(CLAIM_SET, CLAIM), 176);

/** The product on a wall in the open. */
export function drawBillboard(stage: Stage): void {
  onCard(stage, fade(stage, [40, -132, 20, 0], [[0, "#abc3e2"], [0.6, "#bdd0e4"], [1, "#cfdbe3"]]), () => {
    const wall = "M-134 -71.8L124.6 -11.2L124.6 140L-134 140Z";
    stage.fillPath(wall, fade(stage, [0, -60, -12, 100], [[0, "#6d707f"], [0.35, "#60636f"], [0.62, "#4b545b"], [0.85, "#4d5f66"], [1, "#46575c"]]));
    /** Red flowers and a tree, mirrored in the wall. */
    const mirror = (ctx: CanvasRenderingContext2D): void => ctx.rect(-134, -60, 258, 200);
    stage.within(mirror, () => {
      stage.shadow({ blur: 9, alpha: 0.3, color: "#7d2f45" }, (ctx) => ctx.ellipse(-104, 82, 16, 24, 0, 0, Math.PI * 2));
      stage.shadow({ blur: 7, alpha: 0.35, color: "#2c342f" }, (ctx) => ctx.ellipse(-72, 66, 13, 44, 0.15, 0, Math.PI * 2));
    });
    stage.fillPath("M121 -12L125 -11L125 140L121 140Z", "#8d95a5");
    stage.pill(108, -17.4, 14, 4.2, 0.6, "#dfe0dc");
    onWall(stage, 46.5, 14, 0.72, 0.2, () => stage.at(0, 0, 0.36, () => drawWordmark(stage)));
    onWall(stage, -19, 55.2, 0.72, 0.19, () => stage.text(CLAIM, 0, 0, { ...CLAIM_SET, size: CLAIM_SIZE, color: "#16181b" }));
    onWall(stage, 46, 98, 0.78, 0.14, () => drawMark(stage, 13));
    stage.ctx.drawImage(picture(HEDGE), -134, 87, 268, 49);
  });
}

const MINT: Stops = [[0, "#dfe9e6"], [0.35, "#e2ecea"], [0.7, "#e0eceb"], [1, "#d3dfdc"]];
/** The finger that points at the screen, out of focus and against the light. */
const FINGER = "M28.6 41C27 35.6 32 31.2 39 32.6C60 36.8 96 49 134 62L134 100C100 93 70 79 46 65.6C35 59.6 30.4 50 28.6 41ZM134 106L134 133L118 133C120 122 126 112 134 106Z";

const [WORKER, WORKS] = words().cards.working;
const WORKER_SET = { font: "medium", size: 24.3 } as const;
const WORKER_SIZE = WORKER_SET.size * shrink(widthOf(WORKER_SET, WORKER), 92);

/** Who is at work, on a screen that somebody points at. */
export function drawWorking(stage: Stage): void {
  onCard(stage, fade(stage, [-133, -132, 133, 132], MINT), () => {
    stage.within((ctx) => ctx.arc(-41, -73, 52, 0, Math.PI * 2), () => {
      stage.pill(-93, -125, 104, 104, 0, fade(stage, [0, -125, 0, -21], [[0, "#dce8e3"], [1, "#d5d5c3"]]));
      stage.at(-41, -73, 1, () => drawWorker(stage, 52, -62, -51, 0.1123));
    });
    const bubble = (ctx: CanvasRenderingContext2D): void => ctx.roundRect(-116, -26, 150, 90, 19);
    stage.at(0, 0, 1, () => {
      stage.shadow({ dx: 2, dy: 5, blur: 7, alpha: 0.06 }, bubble);
      stage.pill(-116, -26, 150, 90, 19, "#eef5f3", 0.94);
      stage.text(WORKER, -69.5, 11.9, { ...WORKER_SET, size: WORKER_SIZE, color: "#101312" });
      stage.text(WORKS, -70.4, 38.2, { font: "regular", size: 18.6, color: "#6b7472" });
      stage.pill(-99, 30, 20, 9.4, 1, "#c3c3cd");
      for (const y of [32, 34.6, 37.2]) stage.pill(-97.6, y, 17.2, 1, 0, "#8f8f9b");
    }, -3.2);
    stage.fillPath(FINGER, fade(stage, [40, 30, 90, 110], [[0, "#2b1c16"], [0.35, "#17100d"], [1, "#100b09"]]));
  });
}

/** Who waves from the screen of the gadget: the left or the right half of the picture, and where it lies there. */
const WAVERS = {
  plain: { half: 0, x: -48, y: -43, scale: 0.262 },
  suited: { half: 320, x: -51.7, y: -34, scale: 0.298 },
} as const;

/** The gadget with somebody or something on its screen. The dots of the background run across it. */
export function drawGadget(stage: Stage, waver: keyof typeof WAVERS): void {
  onCard(stage, "#fefefe", () =>
    stage.at(-4.5, -54.5, 1, () => {
      const hand = 0.306;
      stage.at(-305 * hand, -347 * hand, hand, () => stage.ctx.drawImage(picture(HAND), 0, 0));
      const { half, x, y, scale } = WAVERS[waver];
      stage.within((ctx) => ctx.roundRect(-34, -34, 68, 74, 14), () => {
        if (MASCOT) return stage.ctx.drawImage(picture(WAVING), half, 0, 320, 320, x, y, 320 * scale, 320 * scale);
        if (waver === "suited") stage.pill(-34, -34, 68, 74, 0, fade(stage, [0, -34, 0, 40], [[0, GROUND[0]], [1, GROUND[1]]]));
        stage.at(0, 3, 1, () => drawMark(stage, 46, { color: waver === "suited" ? MARK : "#ffffff" }));
      });
    }));
}

/** Three toys against a pale sky; or the logo, so close that it runs out of the card. */
export function drawToys(stage: Stage): void {
  if (!MASCOT) {
    return onCard(stage, fade(stage, [0, -132, 0, 132], [[0, GROUND[0]], [1, GROUND[1]]]), () => stage.at(26, 18, 1, () => drawMark(stage, 330, { color: MARK }), -12));
  }
  onCard(stage, fade(stage, [0, -132, 0, 132], [[0, "#dfe3f3"], [0.5, "#d5e2f2"], [1, "#c3dbf0"]]), () => {
    const toys = picture(TOYS);
    stage.at(-283, -117, 1, () => {
      stage.ctx.drawImage(toys, 560, 0, 360, 560, 329, -39, 155, 241);
      stage.ctx.drawImage(toys, 0, 0, 560, 560, 87, 0, 263, 263);
    });
  });
}
