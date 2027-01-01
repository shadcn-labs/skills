/**
 * Transparent sheets to paint on, lent out and taken back. A frame needs dozens of them, and a garbage collector does
 * not see how much memory hangs on a canvas: new ones each time would pile up by the gigabyte.
 */
import { platform } from "./platform.ts";

const shelf: CanvasRenderingContext2D[] = [];

/** Runs `use` with an empty sheet of this many pixels. The sheet is wiped afterwards, so nothing may hold on to it. */
export function onSheet<T>(width: number, height: number, use: (ctx: CanvasRenderingContext2D) => T): T {
  const fits = shelf.findIndex(({ canvas }) => canvas.width === width && canvas.height === height);
  const [ctx = platform().canvas(width, height).getContext("2d")!] = fits < 0 ? [] : shelf.splice(fits, 1);
  ctx.save();
  try {
    return use(ctx);
  } finally {
    ctx.restore();
    ctx.clearRect(0, 0, width, height);
    shelf.push(ctx);
  }
}
