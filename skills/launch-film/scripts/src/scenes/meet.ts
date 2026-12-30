/** The name and who is behind it, beside a diagram: the logo or the mascot, and two of the instructions it follows. */
import { NIGHT, PAPER } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { drawArt } from "../brand/art.ts";
import { relayRows } from "../brand/fit.ts";
import trackData from "../tracks/meet.json" with { type: "json" };
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { sample, Tracks, type Keys } from "../engine/track.ts";
import { freshWord } from "../parts/ink.ts";
import { drawGlow, drawPortrait, HELPER } from "../parts/mascot.ts";
import { drawPanel } from "../parts/panel.ts";
import { drawSpecks } from "../parts/paper.ts";

const tracks = new Tracks(trackData);
const START = 309;

const TITLE = { font: "medium", size: 109.7 } as const;
const FILM = [
  { text: "Meet", x: 184.94, y: 521.5, tracking: -0.0044, comes: 316, dries: [317, 334.7] },
  { text: "Muse", x: 457.95, y: 521.5, tracking: -0.0042, comes: 328, dries: [334.6, 348.2] },
  { text: "by", x: 243.16, y: 611.6, tracking: 0.006, comes: 340, dries: [348, 361.8] },
  { text: "Meta", x: 396.03, y: 611.6, tracking: -0.003, comes: 352, dries: [360.5, 381.5] },
] as const;
const ROW = 13.474;
const ROW_HEIGHT = 13.169;
/** Two rows of two words, each row in the middle of the clear place. */
const ROWS = relayRows(TITLE, [FILM.slice(0, 2), FILM.slice(2)], words().meet.rows, 770);
const WORDS = FILM.map((word, i) => {
  const { at, scale } = ROWS[i >> 1];
  return { ...word, track: word.text, text: words().meet.rows[i >> 1][i % 2], x: at[i % 2], size: TITLE.size * scale };
});
const wider = (end: "left" | "right", pick: (...values: number[]) => number): number =>
  pick(...ROWS.map((row) => row[end])) - pick(...ROWS.map((row) => row.film[end]));
const CLEAR = [135 + wider("left", Math.min), 409, 755 + wider("right", Math.max), 661] as const;

/** The first word comes in while the picture is still large. A long line would begin outside it, so it grows from a point further to the left. */
const EDGE = 20;
const FIRST_ZOOM = tracks.at("zoom", FILM[0].comes);
const TITLE_PIVOT = Math.min(WIDTH / 2, (Math.min(...ROWS.map((row) => row.left)) * FIRST_ZOOM - EDGE) / (FIRST_ZOOM - 1));

const MASCOT = { x: 1457, y: 540 } as const;
const SPECK = { x: 1010.4, y: 166.6 } as const;
const GLOW = { away: 63.5, step: 18, strength: 0.62 } as const;
const BLINK = 340;

const LABEL = { font: "smallMedium", size: 24.4, tracking: -0.003, color: "#363636" } as const;
const NOTE = { font: "small", size: 23.65, tracking: -0.003, color: "#8c8c8c" } as const;
const NOTE_LINE = 34.15;

const { email: EMAIL, shopping: SHOPPING } = words().meet;
const SIGN = 25;

type Point = readonly [x: number, y: number];

/** The cords grow only a little when the picture comes closer. */
const cordThickness = (zoom: number): number => (2.55 * Math.min(1.2, 1 + 0.7 * (zoom - 1))) / zoom;

/** A line that hangs between the portrait and a label, as it runs when the picture has settled. */
interface Cord {
  readonly from: Point;
  readonly to: Point;
  /** The points of its curves, from one end to the other. */
  readonly points: readonly Point[];
  /** How far the ends stand aside when the label has come all the way to the portrait. */
  readonly aside: readonly [from: number, to: number];
}

const EMAIL_CORD: Cord = {
  from: [1455.5, 435],
  to: [1462.5, 209],
  points: [[1462.5, 209], [1475, 234], [1478, 262], [1476.5, 290], [1474, 340], [1458, 385], [1455.5, 435]],
  aside: [17, 0],
};

/** The cord to the shopping label begins behind the portrait and leans less the further its label has gone down. */
const SHOP_CORD = { top: 632, bottom: 809 } as const;
const SHOP_BENDS: readonly Keys[] = [
  [[-133.3, 1524.1], [-97.6, 1511.8], [-58.2, 1500.4], [0, 1488.1]],
  [[-133.3, 1535.5], [-97.6, 1532], [-58.2, 1526.5], [0, 1515.7]],
  [[-133.3, 1544.6], [-97.6, 1549.2], [-58.2, 1554.8], [0, 1563.7]],
  [[-133.3, 1549.4], [-97.6, 1553.6], [-58.2, 1556.9], [0, 1559.4]],
];
function shopCord(moved: number): string {
  const { top, bottom } = SHOP_CORD;
  const points = SHOP_BENDS.map((bend, i): Point => [sample(bend, Math.min(0, moved)), top + ((bottom + moved - top) * i) / 3]);
  const [[x, y], [nextX, nextY]] = points;
  return `M${x - (nextX - x) / 2} ${y - (nextY - y) / 2}L${x} ${y}C${points.slice(1).map(([px, py]) => `${px} ${py}`).join(" ")}`;
}

/** The nearer a label is, the straighter its cord: the bends shrink with the distance. */
function pathOf({ from, to, points, aside }: Cord, moved: number): string {
  const share = 1 + moved / (to[1] - from[1]);
  const placed = points.map(([x, y]) => {
    const along = (y - from[1]) / (to[1] - from[1]);
    const straight = from[0] + (to[0] - from[0]) * along;
    const beside = (1 - share) * (aside[0] * (1 - along) + aside[1] * along);
    return `${straight + beside + (x - straight) * share} ${y + moved * along}`;
  });
  return `M${placed[0]}C${placed.slice(1).join(" ")}`;
}

/** The cord to the third card, off the picture, which moves with the email card: down to its lowest point, then up and away. */
function farCord(moved: number): string {
  const q = moved / 100;
  const [x, y] = [1562 + 86.3 * Math.exp(-q), 553.8 - 4.8 * q];
  const [start, across] = [532.5 + 10 * q, 0.4 * (x - 1560)];
  return `M1560 ${start}C${1560 + across} ${start + 0.9 * (y - start)} ${x - across} ${y} ${x} ${y}C${1736.6 - 16.1 * q} ${y} 1880.6 ${411.8 - 51.5 * q} 1925 ${368 - 16.7 * q}`;
}

function drawTitle(stage: Stage, frame: number): void {
  for (const { text, track, x, y, size, tracking, comes, dries } of WORDS) {
    const ink = freshWord(frame, comes, dries);
    if (ink) stage.text(text, x, y + tracks.at(track, frame), { ...TITLE, ...ink, size, tracking });
  }
}

function drawConnectors(stage: Stage, frame: number, zoom: number): void {
  const pan = tracks.at("diagram", frame);
  const [email, shop] = [tracks.at("email", frame) - pan, tracks.at("shop", frame) - pan];
  stage.at(0, pan, 1, () => {
    stage.ctx.lineCap = "butt";
    for (const path of [pathOf(EMAIL_CORD, email), farCord(email), shopCord(shop)]) stage.strokePath(path, cordThickness(zoom), "#000000");
  });
}

function drawEmail(stage: Stage): void {
  stage.at(1455.8, 192.6, 1, () => drawArt(stage, EMAIL.label.art, SIGN, LABEL.color));
  stage.text(EMAIL.label.text, 1481.6, 201.4, LABEL);
  stage.pill(1422.1, -400, 800, 551, 46, NIGHT);
  EMAIL.note.forEach((line, i) => stage.text(line, 1459.6, 101.8 - (EMAIL.note.length - 1 - i) * NOTE_LINE, NOTE));
}

function drawShopping(stage: Stage): void {
  stage.at(1556.1, 837, 1, () => drawArt(stage, SHOPPING.label.art, SIGN, LABEL.color));
  stage.text(SHOPPING.label.text, 1582.6, 845.6, LABEL);
  stage.pill(1515.9, 884.6, 800, 600, 46, NIGHT);
  SHOPPING.note.forEach((line, i) => stage.text(line, 1553.3, 945 + i * NOTE_LINE, NOTE));
}

export const pictures = (): readonly string[] => HELPER;

export function draw(stage: Stage, frame: number): void {
  const { zoom, left, diagram, email, shop } = tracks.group("", ["zoom", "left", "diagram", "email", "shop"], frame);
  const zoomed = (paint: () => void): void => stage.at(WIDTH / 2, HEIGHT / 2, zoom, () => stage.at(-WIDTH / 2, -HEIGHT / 2, 1, paint));
  stage.background(PAPER);
  zoomed(() => {
    drawSpecks(stage, SPECK.x, SPECK.y + left);
    stage.at(MASCOT.x, MASCOT.y + diagram, 1, () => drawGlow(stage, 220.4 - 1.2 * (frame - 380), GLOW));
    drawConnectors(stage, frame, zoom);
    stage.at(MASCOT.x, MASCOT.y + diagram, 1, () => drawPortrait(stage, frame - BLINK));
    stage.at(0, email, 1, () => drawEmail(stage));
    stage.at(0, shop, 1, () => drawShopping(stage));
  });
  const [l, t, r, b] = CLEAR;
  drawPanel(stage, { time: frame - START, row: ROW - left / ROW_HEIGHT, zoom, clear: [l, t + left, r, b + left] });
  zoomed(() => stage.at(((TITLE_PIVOT - WIDTH / 2) * (1 - zoom)) / zoom, left, 1, () => drawTitle(stage, frame)));
}
