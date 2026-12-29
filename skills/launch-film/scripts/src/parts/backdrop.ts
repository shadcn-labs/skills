/** The daylight that most scenes stand in: nearly white at the top, a pale blue at the bottom. */
import { tone } from "../brand/tone.ts";
import { mixColor } from "../engine/color.ts";
import type { Stage } from "../engine/stage.ts";
import { HEIGHT, WIDTH } from "../engine/stage.ts";
import { sample, type Keys } from "../engine/track.ts";

/** From top to bottom, at its palest and at its deepest. */
const PALE = [
  tone("#ededf0"), tone("#ececf1"), tone("#e9e9f0"), tone("#e6e7f0"), tone("#e5e6f0"), tone("#e2e5f1"), tone("#e0e5f1"),
  tone("#dee3f0"), tone("#dce1ef"), tone("#dae0ee"), tone("#d8deee"), tone("#d6ddee"), tone("#d3dbee"),
] as const;
const DEEP = [
  tone("#f0eef2"), tone("#eeeef2"), tone("#ececf1"), tone("#e9eaf0"), tone("#e6e7f0"), tone("#e3e6f1"), tone("#e0e5f2"),
  tone("#dde2ef"), tone("#dbe0ef"), tone("#d8deee"), tone("#d4dcee"), tone("#d2daee"), tone("#d1d9ee"),
] as const;
/** How deep it is all through the film, from 0 to 1; a scene may start paler than pale, or deeper than deep. */
const DEPTH: Keys = [
  [0, -0.2], [20, 0], [504, 0], [505, -0.4], [515, 0.4], [530, 0.8], [550, 1], [850, 1], [851, -0.5], [880, 0], [920, 0],
  [943, 0.4], [1000, 0.5], [1020, 1], [1443, 1], [1444, 2], [1450, 1.9], [1460, 1.2], [1485, 1], [1620, 1], [1621, -0.7], [1650, -0.2],
  [1680, 0], [1800, 0], [1830, 0.4], [1926, 0.3], [2064, 0.3],
];

export function drawSky({ ctx }: Stage, frame: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  const depth = sample(DEPTH, frame);
  PALE.forEach((color, i) => sky.addColorStop(i / (PALE.length - 1), mixColor(color, DEEP[i], depth)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}
