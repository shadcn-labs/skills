/** The glove pulls the upper end of a range to the right, and a number runs up with it. */
import { INK as INK_COLOR, tone } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { refit } from "../brand/fit.ts";
import trackData from "../tracks/limit.json" with { type: "json" };
import { clamp } from "../engine/ease.ts";
import { outOfFocus } from "../engine/lens.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { hold, Tracks } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { drawGlove } from "../parts/glove.ts";

const tracks = new Tracks(trackData);

const INK = { font: "medium", color: INK_COLOR } as const;
const { title: HEADING, low: LOW, from: FROM, to: TO, prefix: BEFORE = "", suffix: AFTER = "", chips: CHOICES } = words().limit;
const FILM_TITLE = { text: "Shopping cart limet set", x: 507.01, y: 236.6, size: 80.18, tracking: 0.0036 } as const;
const TITLE = { ...FILM_TITLE, text: HEADING, ...refit({ ...INK, size: 0 }, FILM_TITLE, HEADING, { most: 1300 }) };

const NEXT = { x: 1697.6, y: 152, size: 107, radius: 35, color: tone("#d1e1fe"), line: 4.5, arrow: "M1729.3 205.4H1771M1754.2 189.4L1770.4 205.4L1754.2 221.4" } as const;

const RAIL = { from: 102.2, to: 1818, y: 485.8, thickness: 21.8, color: "#c4c4c4", chosen: tone("#3478fd") } as const;
const KNOB = { radius: 36.7, ring: 6.9 } as const;
const LOWEST = 332.2;
const HIGHEST = 1154;
const PRICE = { size: 55.3, y: 419.1, tracking: -0.042 } as const;
/** How far the upper end has got, from the frame that it changes, on the scale of the film: from 207 to 250. */
const PRICES: ReadonlyArray<readonly [frame: number, reached: number]> = [
  [1444, 207], [1455, 210], [1456, 212], [1457, 214], [1458, 216], [1459, 218], [1460, 219], [1461, 221], [1462, 222], [1463, 224],
  [1464, 225], [1465, 226], [1466, 227], [1467, 228], [1468, 229], [1469, 230], [1470, 231], [1471, 232], [1472, 233], [1473, 234],
  [1474, 235], [1476, 236], [1477, 237], [1478, 238], [1480, 239], [1482, 240], [1483, 241], [1485, 242], [1487, 243], [1490, 244],
  [1492, 245], [1495, 246], [1498, 247], [1502, 248], [1507, 249], [1514, 250],
];

const reading = (reached: number): string => `${BEFORE}${Math.round(FROM + ((reached - 207) / (250 - 207)) * (TO - FROM)).toLocaleString("en-US")}${AFTER}`;

const CHIP = { top: 564.6, height: 129.6, radius: 40, line: 1.1, color: tone("#f9f8fc"), edge: tone("#98989f"), baseline: 649.5, size: 57.2 } as const;
const FILM_CHIPS = [
  { text: "T-shirt", left: 104.2, width: 328.7, x: 178.2 },
  { text: "Shirts", left: 482.7, width: 328.7, x: 575.1 },
  { text: "Pants", left: 871.2, width: 219.4, x: 911.6 },
] as const;

const CHIPS = FILM_CHIPS.map((chip, i) => ({ ...chip, text: CHOICES[i], ...refit({ ...INK, size: CHIP.size }, chip, CHOICES[i], { most: chip.width - 56 }), width: chip.width }));

/** The page goes out of focus while it turns white. */
const WASH = { from: 1515.08, lasts: 11, blur: 1520, blurs: 3.7, color: "#fcfcfc" } as const;

function drawEnd(stage: Stage, x: number, reads: string): void {
  stage.disc(x, RAIL.y, KNOB.radius, RAIL.chosen);
  stage.disc(x, RAIL.y, KNOB.radius - KNOB.ring, "#ffffff");
  stage.text(reads, x, PRICE.y, { ...INK, ...PRICE, align: "center" });
}

function drawPage(stage: Stage, frame: number): void {
  stage.text(TITLE.text, TITLE.x, TITLE.y, { ...INK, ...TITLE });
  stage.pill(NEXT.x, NEXT.y, NEXT.size, NEXT.size, NEXT.radius, NEXT.color);
  stage.strokePath(NEXT.arrow, NEXT.line, "#000000");

  const { from, to, y, thickness, color, chosen } = RAIL;
  const highest = HIGHEST + tracks.at("knob", frame);
  stage.pill(from, y - thickness / 2, to - from, thickness, thickness / 2, color);
  stage.pill(LOWEST, y - thickness / 2, highest - LOWEST, thickness, 0, chosen);
  drawEnd(stage, LOWEST, LOW);
  drawEnd(stage, highest, reading(hold(PRICES, frame)));

  for (const { text, left, width, x, size } of CHIPS) {
    const box = [left, CHIP.top, width, CHIP.height, CHIP.radius] as const;
    stage.pill(...box, CHIP.color);
    stage.pillOutline(...box, CHIP.line, CHIP.edge);
    stage.text(text, x, CHIP.baseline, { ...INK, size });
  }
}

export function draw(stage: Stage, frame: number): void {
  drawSky(stage, frame);
  stage.at(0, tracks.at("y", frame), 1, () => drawPage(stage, frame));
  drawGlove(stage, tracks, frame);
  outOfFocus(stage, WASH.blurs * Math.max(0, frame - WASH.blur));
  stage.pill(0, 0, WIDTH, HEIGHT, 0, WASH.color, clamp((frame - WASH.from) / WASH.lasts));
}
