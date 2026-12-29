/**
 * The cards that fly past in the opening, each round its middle: a day being organised, a chat, a helper among its apps, a
 * page of words. The ones that look like photographs are in snapshots.ts.
 */
import { drawArt } from "../brand/art.ts";
import { words } from "../brand/brand.ts";
import { shrink, widthOf } from "../brand/fit.ts";
import { tone } from "../brand/tone.ts";
import { picture } from "../engine/pictures.ts";
import type { Stage } from "../engine/stage.ts";
import { drawMark } from "./mark.ts";
import { TYPING } from "./mascot.ts";

export const FACE = "face.webp";
export const ICONS = "icons.webp";
export const CARD_PICTURES = [FACE, ICONS, TYPING] as const;

/** Nearly all the cards have this size. */
export const CARD = { width: 267.2, height: 264.2 } as const;

/** Paints inside a card of plain paper round the origin. */
export function onCard(stage: Stage, color: string | CanvasGradient, draw: () => void, { width, height }: { width: number; height: number } = CARD): void {
  const outline = (ctx: CanvasRenderingContext2D): void => ctx.rect(-width / 2, -height / 2, width, height);
  stage.within(outline, () => {
    stage.pill(-width / 2, -height / 2, width, height, 0, color);
    draw();
  });
}

/** The middle between the eyes of the face, and the distance from one to the other, in pixels of the picture. */
const EYES = { x: 448.5, y: 295, apart: 227 } as const;

/** The helper's face with the middle between its eyes at the origin. Its fur goes on below the picture, as if in a mirror. */
export function drawFace(stage: Stage, apart: number, tilt = 0): void {
  const { ctx } = stage;
  const face = picture(FACE);
  stage.at(0, 0, apart / EYES.apart, () => {
    ctx.translate(-EYES.x, -EYES.y);
    ctx.drawImage(face, 0, 0);
    ctx.scale(1, -1);
    ctx.drawImage(face, 0, 1 - 2 * face.height);
  }, tilt);
}

interface Chip {
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
}

/** A little bubble that floats just above the paper; (x, y) is its middle. */
function drawChip(stage: Stage, { x, y, width, height, color = "#ffffff" }: Chip): void {
  const [left, top] = [x - width / 2, y - height / 2];
  const outline = (ctx: CanvasRenderingContext2D): void => ctx.roundRect(left, top, width, height, height / 2);
  stage.shadow({ dx: 0.8, dy: 1.6, blur: 1.9, alpha: 0.13 }, outline);
  stage.pill(left, top, width, height, height / 2, color);
}

const ICON_CELL = 640 / 3;
/** Everything the day needs: which cell of the sheet of little pictures, where it lies, and how large the cell is there. */
const THINGS: ReadonlyArray<readonly [cell: readonly [column: number, row: number], x: number, y: number, size: number]> = [
  [[0, 0], -83.5, -99.2, 34],
  [[1, 0], 0.1, -95.8, 37],
  [[2, 0], 85.7, -98.8, 30],
  [[0, 1], -83.3, -34.8, 32],
  [[2, 1], 84.7, -33.8, 36],
  [[0, 2], -83.8, 99.2, 36],
  [[1, 2], 0.3, 100.2, 38],
  [[2, 2], 84.7, 99.2, 34],
];

const DAY_SET = { font: "smallSemibold", size: 12.62 } as const;
const DAY = { text: words().cards.organizing, set: DAY_SET, size: DAY_SET.size * shrink(widthOf(DAY_SET, words().cards.organizing), 142) };

/** A line about the day, with the helper in the middle of all that it has to think of. */
export function drawOrganizing(stage: Stage): void {
  onCard(stage, "#ffffff", () => {
    for (const [[column, row], x, y, size] of THINGS) {
      stage.ctx.drawImage(picture(ICONS), column * ICON_CELL, row * ICON_CELL, ICON_CELL, ICON_CELL, x - size / 2, y - size / 2, size, size);
    }
    const round = (ctx: CanvasRenderingContext2D): void => ctx.arc(1.4, -16.4, 28.6, 0, Math.PI * 2);
    stage.shadow({ blur: 4, alpha: 0.05 }, round);
    stage.disc(1.4, -16.4, 28.6, "#fdfdfd");
    stage.within(round, () => stage.at(1.4, -24.8, 1, () => drawFace(stage, 16.8)));
    stage.shadow({ dy: 7, blur: 3.2, alpha: 0.05 }, (ctx) => ctx.roundRect(-78, 8, 158, 31.6, 12));
    stage.pill(-78, 8, 158, 31.6, 12, "#ffffff");
    stage.text(DAY.text, 1, 26.6, { ...DAY.set, size: DAY.size, align: "center", color: tone("#17181a") });
  });
}

/** A light bulb in thin lines, 8 wide. */
function drawBulb(stage: Stage): void {
  stage.strokePath("M-1.7 2.3C-1.8 0.8 -4 0.2 -4 -2.2A4 4 0 0 1 4 -2.2C4 0.2 1.8 0.8 1.7 2.3Z", 1, tone("#2a2b2e"));
  stage.strokePath("M-1.4 4.1L1.4 4.1M-0.8 5.6L0.8 5.6", 0.9, tone("#2a2b2e"));
}

const CHAT_INK = tone("#2b2c30");
const REPLY = tone("#cde5fc");
const CHAT = { font: "smallSemibold", color: CHAT_INK } as const;
const [QUESTION, YES, SECOND_YES, REPORT] = words().cards.chat;
/** A chip is as wide as its words and this much more. */
const chipWidth = (text: string, size: number, more: number): number => widthOf({ ...CHAT, size }, text) + more;

/** A sheet of a chat, with the mark across the middle. */
export function drawChat(stage: Stage): void {
  onCard(stage, "#f7f7f3", () => {
    const say = (text: string, x: number, y: number, size: number, align: "left" | "right" | "center"): number => stage.text(text, x, y, { ...CHAT, size, align });
    const asked = chipWidth(QUESTION, 5.1, 14.6);
    drawChip(stage, { x: -12.7 - asked / 2, y: -61.7, width: asked, height: 19, color: "#fafaf8" });
    say(QUESTION, -20.2, -59.7, 5.1, "right");

    drawChip(stage, { x: 22.4, y: -65.4, width: 31.4, height: 25.6 });
    stage.pillOutline(17.2, -70.6, 10.4, 10.4, 2.4, 1.2, tone("#2a2b2e"));
    stage.strokePath("M19.9 -65.3L21.7 -63.5L25.1 -67.5", 1.2, tone("#2a2b2e"));

    stage.at(-27.4, 1.5, 1, () => drawMark(stage, 92));

    drawChip(stage, { x: 73.9, y: -29.2, width: chipWidth(YES, 5.74, 14.8), height: 17.2, color: REPLY });
    say(YES, 73.9, -27.2, 5.74, "center");

    const second = chipWidth(SECOND_YES, 5.74, 14.8);
    drawChip(stage, { x: -114.4 - second / 2, y: -6.9, width: second, height: 17.2, color: REPLY });
    say(SECOND_YES, -121.7, -4.9, 5.74, "right");

    drawChip(stage, { x: 73.7, y: 27.1, width: 34.4, height: 34.4 });
    stage.within((ctx) => ctx.arc(73.7, 27.1, 15.6, 0, Math.PI * 2), () => stage.at(73.8, 23, 1, () => drawFace(stage, 9)));

    drawChip(stage, { x: -119.8, y: 47.4, width: 31.4, height: 25.6 });
    stage.at(-120.4, 47.4, 1, () => drawBulb(stage));

    const report = chipWidth(REPORT, 5.06, 30);
    drawChip(stage, { x: -65.7 + report / 2, y: 74.3, width: report, height: 20.8, color: "#fbfbf9" });
    stage.at(-56, 74.3, 1, () => drawArt(stage, words().cards.apps[0], 8.5));
    say(REPORT, -48.5, 76.1, 5.06, "left");
  });
}

const APPS_CARD = { width: 265.6, height: 261.6 } as const;
const HELPER = { x: 2.2, y: 29.5, radius: 54.5 } as const;

/** The paper under the apps: the dots of the background run across it, so it is painted before them. */
export const drawAppsPaper = (stage: Stage): void => onCard(stage, "#ffffff", () => {}, APPS_CARD);

/** Where each app lies on the card, and how large its tile is. */
const PLACES: ReadonlyArray<readonly [x: number, y: number, size: number]> = [
  [-62.5, -58.9, 40], [3, -73.1, 39.4], [69.4, -57.9, 42], [-97.9, -8.3, 36], [93.5, -4.1, 34], [-95.4, 48, 32], [94.3, 48.3, 34],
];

/** A white tile that hides the dots under a piece of art. */
function drawApp(stage: Stage, art: string, size: number): void {
  const box = [-size / 2, -size / 2, size, size, size * 0.24] as const;
  stage.shadow({ dy: 2, blur: 4, alpha: 0.09 }, (ctx) => ctx.roundRect(...box));
  stage.pill(...box, "#ffffff");
  drawArt(stage, art, size * 0.66);
}

/** The helper at its laptop, and the apps it works with. */
export function drawApps(stage: Stage): void {
  const { x, y, radius } = HELPER;
  stage.within((ctx) => ctx.rect(-APPS_CARD.width / 2, -APPS_CARD.height / 2, APPS_CARD.width, APPS_CARD.height), () => {
    PLACES.forEach(([left, top, size], i) => stage.at(left, top, 1, () => drawApp(stage, words().cards.apps[i], size)));
    stage.shadow({ dy: 2, blur: 5, alpha: 0.07 }, (ctx) => ctx.arc(x, y, radius, 0, Math.PI * 2));
    const paint = stage.ctx.createLinearGradient(0, y - radius, 0, y + radius);
    paint.addColorStop(0, "#fbfafc");
    paint.addColorStop(0.7, tone("#f1eef2"));
    paint.addColorStop(1, "#d9d4d8");
    stage.disc(x, y, radius, paint);
    stage.within((ctx) => ctx.arc(x, y, radius, 0, Math.PI * 2), () =>
      stage.at(x - 63.4, y - 51.3, 0.1159, () => stage.ctx.drawImage(picture(TYPING), 0, 0)));
  });
}

const PAGE = { width: 266.2, height: 242.1 } as const;
const PAGE_COLUMNS = [-121.8, -56.2, 9.1, 74.1] as const;
const PAGE_ROWS: ReadonlyArray<readonly [y: number, columns: readonly number[]]> = [
  [-111.1, [0, 1, 3]],
  ...[-95.3, -79.8, -64, -48.3].map((y) => [y, [0, 1, 2, 3]] as const),
  ...[30, 45.5, 61.3].map((y) => [y, [0, 3]] as const),
  ...[77.1, 92.6, 108.1, 123.7].map((y) => [y, [0, 1, 2, 3]] as const),
];

const PAGE_WORDS = words().cards.wonder;
/** One word of the grid fills its column; the title goes across the page. */
const GRID = { font: "mono", size: 8.3 * shrink(widthOf({ font: "mono", size: 8.3, tracking: 0.46 }, PAGE_WORDS.grid), 52), tracking: 0.46 } as const;
const PAGE_TITLE = 24.6 * shrink(widthOf({ font: "mono", size: 24.6, tracking: 0.057 }, PAGE_WORDS.title), 190);

/** A page that is full of one word. */
export function drawWonder(stage: Stage): void {
  onCard(stage, "#fcfcfc", () => {
    for (const [y, columns] of PAGE_ROWS) {
      for (const column of columns) {
        stage.text(PAGE_WORDS.grid, PAGE_COLUMNS[column], y + 2.9, { ...GRID, color: "#d3d3cc" });
      }
    }
    stage.text(PAGE_WORDS.title, 0, -1.8, { font: "mono", size: PAGE_TITLE, tracking: 0.057, align: "center", color: tone("#3b78cf") });
  }, PAGE);
}
