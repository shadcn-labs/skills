/** The other half of a split picture: pale grey paper with a wide grid of specks. */
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";

const PITCH = 102;
const SPECK = { size: 3.6, color: "#dcdcdc" } as const;

/** Specks all over the right half and well beyond it. One of them lies at (x, y). */
export function drawSpecks(stage: Stage, x: number, y: number): void {
  const { size, color } = SPECK;
  const [left, top] = [WIDTH / 2 + ((x - WIDTH / 2) % PITCH), (y % PITCH) - 2 * PITCH];
  for (let column = left; column < WIDTH + PITCH; column += PITCH) {
    for (let row = top; row < HEIGHT + PITCH; row += PITCH) stage.pill(column - size / 2, row - size / 2, size, size, 0, color);
  }
}
