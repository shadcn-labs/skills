/** The pointer as a hand that is about to take hold of something. */
import type { Stage } from "../engine/stage.ts";

/** Round the middle of the palm, in film pixels: the outline runs from the cuff up the thumb and over the fingers. */
const OUTLINE = [
  "M-13.7 20.2V16.3C-13.8 14.4-15.2 13.4-16.8 12L-24.2 5.2C-27 2.4-28.6-2-28.2-5.6C-27.8-9.3-24.8-10.8-21.9-10.4",
  "C-19.9-10.2-18.4-8.6-17.6-6.4C-18.4-10.2-20.8-14.6-20.8-17.4C-20.6-20.7-17.4-22.2-14.9-21.4C-11.9-20.6-11-17.6-10-14.6",
  "C-10.2-18.4-9.6-24.2-4.6-24.4C.4-24.4 1.4-19.8 1.8-14.6C1.8-19.4 2.6-23.8 6.8-23.8C11.4-23.8 12.6-19.2 13.6-14.4",
  "C14-17.8 15.6-19.8 18-19.8C21.4-19.8 22.4-16.6 22.4-12V-6.8C22.4-1.2 20.6 3 17.4 6.8C14.4 10.2 13.4 13.4 13.4 16.6V20.2H8.4",
  "C5.6 20.2 5 15.4 2 15.4C-1 15.4-1.4 20.2-4.6 20.2Z",
].join("");
const LINES = "M-6.3-5.2V9.4M1.7-5.2V9.4M9.7-5.2V9.4";

export function drawHand(stage: Stage): void {
  const line = 3.7;
  stage.shadow({ dy: 3, blur: 4.5, alpha: 0.4 }, (ctx) => ctx.ellipse(-2, 0, 25, 21, 0, 0, Math.PI * 2));
  stage.fillPath(OUTLINE, "#ffffff");
  stage.strokePath(OUTLINE, line, "#000000");
  stage.strokePath(LINES, 3, "#000000");
}
