/**
 * The windows that the agents work in: a search box, a page about AI, a shop in a browser and a page of pictures. They are
 * all made of grey bars, and drawn where they rest in the picture.
 */
import { drawArt } from "../brand/art.ts";
import { words } from "../brand/brand.ts";
import { refit } from "../brand/fit.ts";
import { onAccent, tone } from "../brand/tone.ts";
import type { Stage } from "../engine/stage.ts";
import { drawMark } from "./mark.ts";

type Box = readonly [x: number, y: number, width: number, height: number];
type Stops = ReadonlyArray<readonly [place: number, color: string]>;

/** Colours down the picture, each at its height. */
function down({ ctx }: Stage, stops: Stops): CanvasGradient {
  const [first, last] = [stops[0][0], stops[stops.length - 1][0]];
  const paint = ctx.createLinearGradient(0, first, 0, last);
  for (const [y, color] of stops) paint.addColorStop((y - first) / (last - first), color);
  return paint;
}

const box = (stage: Stage, [x, y, w, h]: Box, radius: number, color: string | CanvasGradient, alpha = 1): void =>
  stage.pill(x, y, w, h, radius, color, alpha);

const GREY = "#dfdfdf";

/** A search box with somebody's picture, two lines and a button. */
export function drawSearch(stage: Stage): void {
  box(stage, [133.9, 208.4, 633.8, 140.7], 28, "#f5f5f5");
  stage.disc(204, 279, 42.4, GREY);
  box(stage, [260.6, 240, 350.3, 33.4], 10, GREY);
  box(stage, [260.6, 287.4, 350.3, 30], 10, GREY);
  box(stage, [625.1, 242.6, 114.5, 72.2], 12, "#6b6b6b");
  box(stage, [646.2, 263.7, 72.2, 29.9], 10, GREY);
}

const PAGE_TOP: Stops = [
  [71, tone("#f4f4f7")], [225, tone("#f3f3f6")], [275, tone("#f2f2f7")], [300, tone("#f0f0f6")], [325, tone("#edeef7")], [350, tone("#ebecf5")],
  [375, tone("#e7ecf6")], [400, tone("#e4e8f5")], [425, tone("#dfe5f5")], [450, tone("#dbe0f4")], [475, tone("#d6def3")], [488.5, tone("#d2dbf3")],
];
const PAGE_BOTTOM: Stops = [
  [488.5, tone("#d7e0f5")], [525, tone("#d1def5")], [550, tone("#ccdaf4")], [575, tone("#c5d6f4")], [600, tone("#c3d3f4")], [625, tone("#bdcff2")],
  [650, tone("#bacdf2")], [675, tone("#b6caf0")], [700, tone("#b3c8f0")], [765, tone("#afc4f0")],
];
const PAGE_BARS: readonly Box[] = [
  [1376.8, 145.7, 332.1, 69],
  [1376.8, 229.3, 332.1, 92.6],
  [1738, 145.8, 89, 31],
];
const PAGE_MENU: readonly Box[] = [
  [1634.8, 90.8, 35, 7.1],
  [1683.4, 90.8, 35, 7.1],
  [1732.5, 90.8, 35, 7.1],
  [1815.4, 90.8, 14.2, 7],
];

const PROMISE = words().agents.promise;
const HEADLINE_SET = { font: "semibold", size: 36.5, tracking: 0.01 } as const;
const HEADLINE = refit(HEADLINE_SET, { text: "AI that gets things done", x: 1229.6 }, PROMISE, { hold: "left", most: 596 });

/** A tall page that promises things. */
export function drawPromise(stage: Stage): void {
  const [x, y, width, height] = [1201.9, 71.1, 654, 693.9];
  stage.within((ctx) => ctx.roundRect(x, y, width, height, 14), () => {
    box(stage, [x, y, width, 418], 0, down(stage, PAGE_TOP));
    box(stage, [x, 488.5, width, 277], 0, down(stage, PAGE_BOTTOM));
    box(stage, [x, y, width, 44.6], 0, "#f2f2f4");
    box(stage, [x, 351, width, 1], 0, tone("#cdd2e0"));
    box(stage, [x, 487.8, width, 1.1], 0, tone("#6c7c9c"));
  });
  box(stage, [1223.7, 87.1, 61.3, 13.7], 3, tone("#d8dce1"));
  for (const bar of PAGE_MENU) box(stage, bar, 3, tone("#d9dbdf"));
  box(stage, [1231.7, 145.8, 116.2, 116.2], 22, GREY);
  for (const bar of PAGE_BARS) box(stage, bar, 10, GREY);
  for (const [left, w] of [[1275.2, 127], [1587.3, 63.5]] as const) box(stage, [left, 380, w, 29], 11, tone("#d1d5df"));
  stage.text(PROMISE, HEADLINE.x, 554.2, { ...HEADLINE_SET, size: HEADLINE.size, color: tone("#0a1433") });
}

const FRAME: Stops = [
  [658, "#c4c4c4"], [835, "#d3d3d3"], [890, "#d9d9d9"], [920, "#dedede"], [980, "#e5e5e5"], [1040, "#ededed"], [1092, "#f3f3f3"],
  [1130, "#f5f5f5"], [1400, "#f5f5f5"],
];
/** The columns of the shop: where each starts, and its lines as height, width, thickness and colour. */
const COLUMNS: ReadonlyArray<readonly [x: number, lines: ReadonlyArray<readonly [y: number, width: number, thickness: number, color: string]>]> = [
  [469.8, [
    [690.9, 111.6, 14.9, "#9f9f9f"], [725.5, 130.3, 13.6, "#d7d7d7"], [756.3, 130.4, 13.6, "#d9d9d9"], [789.9, 142.5, 13.6, "#dadada"],
    [822, 133.9, 13.6, "#dddddd"], [853, 135.1, 13.6, "#e0e0e0"], [897.5, 111.7, 14.9, "#c6c6c6"], [932.3, 146.2, 13.6, "#eaeaea"],
    [963.3, 111.8, 13.6, "#eeeeee"], [996.8, 132.6, 13.6, "#f2f2f2"], [1028.8, 128.4, 13.6, "#f4f4f4"],
  ]],
  [665.5, [
    [690.9, 115.1, 14.9, "#a2a2a2"], [725.5, 149.8, 13.6, "#d9d9d9"], [756.7, 115.1, 13.6, "#dadada"], [789.8, 136.1, 13.6, "#dedede"],
    [836.9, 115.1, 14.9, "#b8b8b8"], [871.6, 149.7, 13.6, "#e5e5e5"], [902.4, 115.2, 13.6, "#e7e7e7"], [935.8, 136.2, 13.6, "#ebebeb"],
    [968, 132.3, 13.6, "#efefef"], [999.2, 115.3, 13.6, "#f3f3f3"], [1030.1, 114.8, 13.6, "#f5f5f5"],
  ]],
  [864.7, [
    [690.9, 115.1, 14.9, "#a3a3a3"], [725.5, 149.8, 13.6, "#d8d8d8"], [756.7, 115.1, 13.6, "#dadada"], [789.9, 136, 13.6, "#dddddd"],
    [822, 132.5, 13.6, "#dfdfdf"], [853, 115.4, 13.6, "#e2e2e2"], [883.8, 115.1, 13.6, "#e6e6e6"], [940.9, 115.1, 14.9, "#d3d3d3"],
    [975.7, 149.7, 13.6, "#efefef"], [1006.4, 115.2, 13.6, "#f4f4f4"], [1039.8, 136, 13.6, "#f6f6f6"],
  ]],
];
/** The two things on offer: the square, its little picture, two lines and a price. */
const OFFERS = [
  { y: 892.6, square: ["#ebccb5", "#f1dac8"], sign: "#f8eee6", lines: ["#e7e7e7", "#eaeaea"], price: [tone("#96c7f0"), tone("#a4ccf1")] },
  { y: 987.7, square: ["#e4f4d5", "#eef6e5"], sign: "#f5faf0", lines: ["#f1f1f1", "#f4f4f4"], price: [tone("#cee2f7"), tone("#d6e7f9")] },
] as const;
/** A picture sign: a hill and a sun in a frame, 10 by 10 round its middle. */
const PICTURE = "M-4 -5H4A1 1 0 0 1 5 -4V4A1 1 0 0 1 4 5H-4A1 1 0 0 1 -5 4V-4A1 1 0 0 1 -4 -5ZM-3.8 3.2H3.8L1.4 -.6L-.6 2L-2 .4Z";

const BROWSER_LINKS: readonly Box[] = [
  [754.6, 613, 112.5, 19.9],
  [915.3, 613, 96.7, 19.9],
  [1058.8, 613, 110.4, 19.9],
  [1374.7, 613, 96.4, 19.9],
];
const LIGHTS = [[403.1, "#fd6060"], [433, "#fccb2f"], [462.6, tone("#27c736")]] as const;

/** A shop in a browser. */
export function drawShop(stage: Stage): void {
  const [left, top, width, bar] = [385.9, 543.9, 1147.1, 582.1];
  stage.shadow({ dx: 77, dy: 77, blur: 32, alpha: 0.08 }, (ctx) => ctx.rect(left, top, width, 760));
  stage.pill(left, top, width, 900, 12, down(stage, FRAME));
  stage.within((ctx) => ctx.roundRect(left, top, width, 200, 12), () => {
    box(stage, [left, top, width, bar - top], 0, "#e7e7e7");
    box(stage, [left, bar, width, 76.6], 0, tone("#1784e4"));
  });
  for (const [x, color] of LIGHTS) stage.disc(x, 562, 9.9, color);
  box(stage, [429, 602, 40, 34], 6, "#bbcf45");
  box(stage, [442.8, 597.5, 46, 45.5], 6, tone("#59dafb"));
  box(stage, [493.5, 606, 61.3, 17.8], 3, tone("#60b7fe"));
  box(stage, [493.5, 627, 45, 10], 3, tone("#60b7fe"));
  for (const link of BROWSER_LINKS) box(stage, link, 5, tone("#87cafd"));
  box(stage, [1216.2, 613, 110.1, 19.9], 5, tone("#eefbfd"));

  box(stage, [429.2, 658.7, 1063, 433.3], 0, "#fdfdfd");
  stage.fillPath("M1260 659L1270 650.7L1280 659Z", "#fdfdfd");
  for (const [x, lines] of COLUMNS) for (const [y, w, h, color] of lines) box(stage, [x, y, w, h], 4, color);

  box(stage, [1120.9, 690, 341.7, 180.5], 8, down(stage, [[690, "#e0df86"], [870, "#e0e19a"]]));
  stage.strokePath("M1435.4 771.6L1443.6 781L1435.4 790.4M1142.6 771.6L1134.4 781L1142.6 790.4", 2.8, "#b7ab62");
  for (const line of [[1136.7, 818.4, 245.3, 12.3], [1137, 841.8, 143.5, 12.6], [1291.7, 841.8, 32, 12.5]] as const) box(stage, line, 5, "#d2d18e");
  for (const { y, square, sign, lines, price } of OFFERS) {
    box(stage, [1120.9, y, 84.2, 76.6], 6, down(stage, [[y, square[0]], [y + 76.6, square[1]]]));
    stage.at(1163.5, y + 38.6, 2.1, () => stage.fillPath(PICTURE, sign, "evenodd"));
    box(stage, [1219.8, y + 3.7, 149.7, 13.6], 5, lines[0]);
    box(stage, [1219.8, y + 27.3, 115.1, 13.6], 5, lines[1]);
    box(stage, [1219.8, y + 50.8, 81.7, 25.9], 3, down(stage, [[y + 50.8, price[0]], [y + 76.7, price[1]]]));
  }
}

const PANEL: Stops = [
  [277.5, tone("#c6d7f2")], [310, tone("#c6d7f3")], [340, tone("#cbd9f3")], [370, tone("#d0def5")], [400, tone("#d3e0f6")], [430, tone("#d9e2f7")], [460, tone("#dee7f6")],
  [490, tone("#e1ebf7")], [520, tone("#e8eefb")], [550, tone("#edf2f7")], [580, tone("#eff5fa")], [610, tone("#f4f6fc")], [640, tone("#f6f9fb")], [700, "#fbfbfd"], [870.3, "#fcfcfc"],
];
const PICTURES: readonly Box[] = [[-60, 377.4, 254.2, 104.1], [214.9, 377.4, 208.3, 104.1]];
const PARAGRAPHS: readonly Box[] = [[-60, 593.3, 139.8, 104.1], [100.5, 593.3, 322.7, 104.1], [-60, 718.2, 483.2, 103.9]];

/** What is left of the things on the page of pictures while the sheet comes up. */
export interface Fading {
  lines: number;
  boxes: number;
}

/** A page of pictures that runs out of the picture on the left. Its right side can be pulled out by `more`. */
export function drawGallery(stage: Stage, more: number, { lines, boxes }: Fading): void {
  const [right, top, height] = [469.8 + more, 277.5, 592.8];
  const outline = (ctx: CanvasRenderingContext2D): void => ctx.roundRect(right - 700, top, 700, height, 14);
  stage.shadow({ dx: 53, dy: 36, blur: 27, alpha: 0.03 }, outline);
  stage.within(outline, () => {
    box(stage, [right - 700, top, 700, height], 0, down(stage, PANEL));
    const light = stage.ctx.createLinearGradient(right - 200, 0, right, 0);
    light.addColorStop(0, "rgba(255, 255, 255, 0)");
    light.addColorStop(1, "rgba(255, 255, 255, 0.26)");
    box(stage, [right - 200, top, 200, height], 0, light);
  });
  for (const picture of PICTURES) box(stage, picture, 0, down(stage, [[377.4, tone("#c1cce5")], [481.5, tone("#cdd5e6")]]), boxes);
  for (const y of [551.4, 560]) box(stage, [-60, y, 358, 2.2], 0, tone("#c4cad6"), lines);
  for (const paragraph of PARAGRAPHS) box(stage, paragraph, 0, down(stage, [[593, tone("#e1e2e8")], [697, tone("#e6e5e8")], [718, "#e6e6e6"], [822, "#e6e6e6"]]), boxes);
}

/** A glass tile with a piece of art on it, from its upper left corner. */
export function drawNote(stage: Stage): void {
  const side = 180.4;
  stage.pill(0, 0, side, side, 0, "#ffffff", 0.62);
  stage.pillOutline(0, 0, side, side, 0, 1.9, "#000000");
  stage.at(side / 2, side / 2, 1, () => {
    stage.at(12, 14, 1, () => stage.layer((on) => drawArt(on, words().agents.note, 100, "#000000"), { blur: 8, alpha: 0.24 }));
    drawArt(stage, words().agents.note, 100);
  });
}

/** The mark on a glass tile. */
export function drawMarkTile(stage: Stage): void {
  const [x, y, side] = [1437, 662, 180.4];
  stage.pill(x, y, side, side, 0, "#ffffff", 0.67);
  stage.pillOutline(x, y, side, side, 0, 1.9, tone("#2d69dd"));
  stage.at(x + side / 2, y + side / 2, 1, () => {
    stage.at(20, 26, 1, () => stage.layer((on) => drawMark(on, 104, { color: "#000000" }), { blur: 11, alpha: 0.22 }));
    drawMark(stage, 104);
  });
}

/** The last tile, in the colour of the brand. */
export function drawAccentTile(stage: Stage): void {
  const [x, y, side] = [1728.5, 911.7, 126];
  stage.pill(x, y, side, side, 0, tone("#6b92e5"));
  stage.pillOutline(x, y, side, side, 0, 1.6, tone("#4a74d8"));
  stage.at(x + side / 2, y + side / 2, 1, () => drawArt(stage, words().agents.tile, 74, onAccent()));
}
