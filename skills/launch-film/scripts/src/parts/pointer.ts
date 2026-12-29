/** The mouse pointers of the film. */
import type { Stage } from "../engine/stage.ts";
import type { Vec2 } from "../engine/geometry.ts";

/** The black arrow with its white edge, from its tip. */
const ARROW: readonly Vec2[] = [[0, 0], [0, 53.8], [12.4, 42.3], [23.8, 69.3], [33.2, 65.5], [22, 39.5], [40, 39.5]];
const EDGE = 9.5;

const outline = (ctx: CanvasRenderingContext2D): void => {
  for (const [x, y] of ARROW) ctx.lineTo(x, y);
  ctx.closePath();
};

export function drawArrow(stage: Stage, x: number, y: number, scale = 1): void {
  stage.at(x, y, scale, () => {
    const { ctx } = stage;
    const stroke = (): void => {
      ctx.beginPath();
      outline(ctx);
      Object.assign(ctx, { lineWidth: EDGE, lineJoin: "miter", miterLimit: 8 });
      ctx.stroke();
    };
    ctx.save();
    ctx.filter = `blur(${3.2 * stage.scale}px)`;
    ctx.globalAlpha *= 0.3;
    ctx.translate(0, 4.5);
    ctx.strokeStyle = "#000000";
    stroke();
    ctx.restore();
    ctx.strokeStyle = "#ffffff";
    stroke();
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    outline(ctx);
    ctx.fill();
  });
}

const FRAME = { width: 134, height: 133.2, line: 3.1, handle: 13, ring: 12.3, border: 3, inside: "#ebe8f5" } as const;

/** The sides of a selection round the origin. */
export function drawSelection(stage: Stage): void {
  const { width, height, line } = FRAME;
  stage.pillOutline(-(width + line) / 2, -(height + line) / 2, width + line, height + line, 0, line, "#ffffff");
}

/** Its handles: round ones at the upper left and lower right, square ones at the other corners. */
export function drawHandles(stage: Stage): void {
  const { width, height, handle, ring, border, inside } = FRAME;
  for (const side of [-1, 1]) {
    const [x, y] = [(side * width) / 2, (side * height) / 2];
    stage.disc(x, y, ring / 2, "#ffffff");
    stage.disc(x, y, ring / 2 - 2.5, inside);
    stage.pill(-x - handle / 2, y - handle / 2, handle, handle, 0, "#ffffff");
    stage.pill(-x - handle / 2 + border, y - handle / 2 + border, handle - 2 * border, handle - 2 * border, 0, inside);
  }
}
