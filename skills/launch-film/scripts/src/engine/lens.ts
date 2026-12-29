/**
 * A picture out of focus, as a lens makes it: every point opens into an even disc. The edges of things stay visible
 * inside each other, which a Gaussian blur would wash away. The light is added up as light, not as pixel values, so
 * dark things grow thin in front of bright ones.
 */
import { platform } from "./platform.ts";
import type { Stage } from "./stage.ts";

/** From this radius on, in pixels, half the resolution shows no difference. */
const COARSE = 6;

const GAMMA = 2.2;
const LIGHT = Float64Array.from({ length: 256 }, (_, value) => (value / 255) ** GAMMA);
const STEPS = 8192;
const VALUE = Uint8ClampedArray.from({ length: STEPS + 1 }, (_, light) => 255 * (light / STEPS) ** (1 / GAMMA));

/** Adds up a disc around every pixel, row by row, from running sums along the rows. */
function openDiscs({ data, width, height }: ImageData, radius: number): void {
  const reach = Math.ceil(radius) + 1;
  const stride = width + 2 * reach + 1;
  /** For every row and colour, the sum of all pixels to the left; the border pixels go on for ever. */
  const sums = Array.from({ length: height }, (_, y) => {
    const row = new Float64Array(3 * stride);
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let i = 0; i < stride - 1; i++) {
        const x = Math.min(width - 1, Math.max(0, i - reach));
        sum += LIGHT[data[4 * (y * width + x) + c]];
        row[c * stride + i + 1] = sum;
      }
    }
    return row;
  });
  const slices: { dy: number; whole: number; rest: number }[] = [];
  let area = 0;
  for (let dy = -reach; dy <= reach; dy++) {
    const half = Math.sqrt(Math.max(0, radius * radius - dy * dy));
    if (half <= 0) continue;
    const whole = Math.max(0, Math.floor(half - 0.5));
    const rest = Math.max(0, Math.min(1, half - 0.5 - whole));
    slices.push({ dy, whole, rest });
    area += 2 * (whole + rest) + 1;
  }
  const line = new Float64Array(width);
  for (let y = 0; y < height; y++) {
    for (let c = 0; c < 3; c++) {
      line.fill(0);
      for (const { dy, whole, rest } of slices) {
        const row = sums[Math.min(height - 1, Math.max(0, y + dy))];
        const inner = c * stride + reach;
        for (let x = 0; x < width; x++) {
          const at = inner + x;
          const right = row[at + whole + 1];
          const left = row[at - whole];
          line[x] += right - left + rest * (row[at + whole + 2] - right + left - row[at - whole - 1]);
        }
      }
      for (let x = 0; x < width; x++) data[4 * (y * width + x) + c] = VALUE[Math.round((line[x] / area) * STEPS)];
    }
  }
}

/** Puts everything painted so far out of focus. `radius` is that of the disc, in the units of the stage. */
export function outOfFocus(stage: Stage, radius: number): void {
  const pixels = radius * stage.scale;
  if (pixels < 0.6) return;
  const { ctx } = stage;
  const shrink = pixels >= COARSE ? 2 : 1;
  const [width, height] = [Math.ceil(ctx.canvas.width / shrink), Math.ceil(ctx.canvas.height / shrink)];
  // Not borrowed sheets: the canvas keeps looking at these pixels until its picture is finished, so nobody may wipe them.
  const [before, after] = [0, 1].map(() => platform().canvas(width, height).getContext("2d")!);
  before.drawImage(ctx.canvas, 0, 0, width, height);
  const picture = before.getImageData(0, 0, width, height);
  openDiscs(picture, pixels / shrink);
  after.putImageData(picture, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(after.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}
