/** The helper's portrait as a sticker that somebody is just placing: a round picture with a tail, inside a square with four handles. */
import { words } from "../brand/brand.ts";
import { tone } from "../brand/tone.ts";
import type { Vec2 } from "../engine/geometry.ts";
import type { Stage } from "../engine/stage.ts";
import { drawFace } from "./cards.ts";

/** From the middle of the square. */
const CORNERS: readonly Vec2[] = [[-169.5, -161], [177.2, -157], [173, 161], [-174, 156]];
const PORTRAIT = { x: -15.3, y: -3.4, radius: 95, picture: 92.6 } as const;
/** The radius of what throws the soft shadow far below. */
const SHADE = 60;
const TAIL = "M82 -47C90 -26 94 8 113.4 25.4C101 28.6 90 44 72 61.4Z";
const SPARKLE = "M0 -1C.16 -.36 .36 -.16 1 0C.36 .16 .16 .36 0 1C-.16 .36 -.36 .16 -1 0C-.36 -.16 -.16 -.36 0 -1Z";

function drawSparkle(stage: Stage, x: number, y: number, size: number): void {
  stage.at(x, y, size, () => {
    stage.strokePath(SPARKLE, 1.7 / size, tone("#a9afd0"));
    stage.fillPath(SPARKLE, "#ffffff");
  }, 12);
}

/** Round the middle of the square. */
export function drawPortraitFrame(stage: Stage): void {
  const { ctx } = stage;
  ctx.beginPath();
  for (const [x, y] of CORNERS) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  for (const [x, y] of CORNERS) {
    stage.disc(x, y, 13, tone("#e4e1f3"));
    stage.disc(x, y, 10.8, "#ffffff");
  }
  stage.at(PORTRAIT.x, PORTRAIT.y, 1, () => {
    stage.shadow({ dx: 40, dy: 67, blur: 61, alpha: 0.55 }, (path) => path.arc(0, 0, SHADE, 0, Math.PI * 2));
    stage.disc(0, 0, PORTRAIT.radius, "#ffffff");
    stage.within((path) => path.arc(0, 0, PORTRAIT.picture, 0, Math.PI * 2), () => {
      stage.disc(0, 0, PORTRAIT.radius, "#f7f5f7");
      stage.at(7.1, -18.3, 1, () => drawFace(stage, 47.6, 12.6));
    });
    stage.fillPath(TAIL, "#ffffff");
    stage.at(86.8, 20.2, 1, () => {
      for (const side of [-0.45, 0.45]) stage.text(words().cards.tail, side, 8.4, { font: "semibold", size: 24, color: tone("#1236c6"), align: "center" });
    }, 8);
    drawSparkle(stage, 111.7, 2.8, 11.6);
    drawSparkle(stage, 102.7, 38.1, 5.6);
  });
}
