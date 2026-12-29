/** The pale blue half of a split picture: the dot sheet, with a clear place in it for words. */
import { tone } from "../brand/tone.ts";
import type { Stage } from "../engine/stage.ts";
import { HEIGHT, WIDTH } from "../engine/stage.ts";
import { drawDots } from "./dots.ts";

export const PANEL_COLOR = tone("#dde6fb");
/** Distance between the dots when the scene has settled. */
export const PANEL_PITCH = 13.187;
const COLUMN = 51.782;

export interface PanelView {
  /** Time on the dot sheet. */
  time: number;
  /** The row in the middle of the picture. */
  row: number;
  zoom: number;
  /** The clear place, when the zoom is 1. */
  clear: readonly [left: number, top: number, right: number, bottom: number];
}

export function drawPanel(stage: Stage, { time, row, zoom, clear: [left, top, right, bottom] }: PanelView): void {
  const half = WIDTH / 2;
  stage.pill(0, 0, half, HEIGHT, 0, PANEL_COLOR);
  drawDots(stage, time, { pitch: PANEL_PITCH * zoom, column: COLUMN, row, area: [0, 0, half, HEIGHT] });
  stage.within((ctx) => ctx.rect(0, 0, half, HEIGHT), () =>
    stage.at(half, HEIGHT / 2, zoom, () =>
      stage.shadow({ blur: 7, alpha: 1, color: PANEL_COLOR }, (ctx) => ctx.roundRect(left - half, top - HEIGHT / 2, right - left, bottom - top, 10))));
}
