/** Four words beside a card with what it can reach. Both sides run at 18 pictures a second. */
import { words } from "../brand/brand.ts";
import { refit, relay, relayRows } from "../brand/fit.ts";
import { toneA } from "../brand/tone.ts";
import trackData from "../tracks/connections.json" with { type: "json" };
import { stepped } from "../engine/clock.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { Tracks } from "../engine/track.ts";
import { blurAway } from "../parts/cut.ts";
import { freshWord, inkText } from "../parts/ink.ts";
import { drawPanel } from "../parts/panel.ts";
import { drawSpecks } from "../parts/paper.ts";
import { drawTile, TILE } from "../parts/tiles.ts";

const tracks = new Tracks(trackData);
const START = 424;
const END = 505;

const EVERY = 60 / 18;
const WORDS_FIRST = 425;
const CARD_FIRST = 424.4;

const TITLE = { font: "medium", size: 107.95 } as const;
const FILM = [
  { text: "Your", x: 90.2, y: 521.2, tracking: -0.0009, comes: 425, dries: [423.5, 445.5] },
  { text: "personal", x: 341.9, y: 521.5, tracking: 0.0012, comes: 436.7, dries: [444, 457.6] },
  { text: "AI", x: 236.1, y: 610.7, tracking: 0.0215, comes: 450, dries: [457, 470.3] },
  { text: "agent", x: 363.2, y: 611.7, tracking: -0.004, comes: 461, dries: [470.5, 490] },
] as const;
/** Two rows of two words, each row in the middle of the clear place. */
const ROWS = relayRows(TITLE, [FILM.slice(0, 2), FILM.slice(2)], words().connections.rows, 780);
const WORDS = FILM.map((word, i) => {
  const { at, scale } = ROWS[i >> 1];
  return { ...word, track: word.text, text: words().connections.rows[i >> 1][i % 2], x: at[i % 2], size: TITLE.size * scale };
});
const wider = (end: "left" | "right", pick: (...values: number[]) => number): number =>
  pick(...ROWS.map((row) => row[end])) - pick(...ROWS.map((row) => row.film[end]));
const CLEAR = [79 + wider("left", Math.min), 416, 787 + wider("right", Math.max), 656] as const;

const PAPER = "#f3f3f3";
const SPECK = { x: 1010.8, y: 793.5 } as const;
const CARD = { x: 1070, y: 342, width: 1100, height: 393, radius: 58, color: "#fcfcfc" } as const;
const HEADING = { font: "smallMedium", size: 63.15, tracking: -0.0239, color: "#000000", alpha: 0.218 } as const;
const TITLE_OF_CARD = refit(HEADING, { text: "Connections", x: 1148.4 }, words().connections.heading, { hold: "left", most: 700 });
const MORE = { font: "smallMedium", alpha: 0.34 } as const;
/** The two words behind the last tile, and when their first letters dry. */
const FILM_MORE = [
  { text: "10+", x: 13.46, y: 632.2, size: 30.9, tracking: -0.0427, dries: 433 },
  { text: "more", x: 66.64, y: 631.8, size: 29.24, tracking: -0.0819, dries: 447.8 },
] as const;
const MORE_SET = { font: "smallMedium", size: FILM_MORE[0].size } as const;
const MORE_LINE = relay(MORE_SET, FILM_MORE, words().connections.more, { hold: "left" });
const MORE_WORDS = FILM_MORE.map((word, i) => ({ ...word, text: words().connections.more[i], x: MORE_LINE.at[i] }));
const MORE_DRIES = { step: 3.7, lasts: 13, softness: 2.4 } as const;

/** The first tile stays where it is and the others come out from under the last one, each by its share of the way. */
const TILES = [0, 0.2, 0.412, 0.611, 0.811, 1].map((share, i) => [words().connections.tiles[i], share] as const);
const TILE_AT = { x: 1186.5, y: 619.9, scale: 0.3876, alpha: 0.76 } as const;

/** Light from below the card: soft spots, measured from its lower edge up, that drift while the scene lasts. */
const SPOTS = [
  { x: 1197, drift: -5, up: -94, wide: 131, high: 98, strength: 0.531 },
  { x: 2703, drift: 60, up: -19, wide: 663, high: 44, strength: 0.866 },
  { x: 1476, drift: -6, up: -14, wide: 78, high: 53, strength: 0.507 },
  { x: 1636, drift: 12, up: -23, wide: 62, high: 60, strength: 0.442 },
  { x: 1842, drift: -35, up: 51, wide: 278, high: 66, strength: 0.173 },
] as const;
const DRIFT = { from: 456, over: 32 } as const;

function drawTitle(stage: Stage, frame: number): void {
  for (const { text, track, x, y, size, tracking, comes, dries } of WORDS) {
    const ink = freshWord(frame, comes, dries);
    if (ink) stage.text(text, x, y + tracks.at(track, frame), { ...TITLE, ...ink, size, tracking });
  }
}

/** A spot that fades out like a bell curve, one unit wide, round the origin. */
function drawSpot(stage: Stage, strength: number): void {
  const paint = stage.ctx.createRadialGradient(0, 0, 0, 0, 0, 3.2);
  for (let i = 0; i <= 16; i++) paint.addColorStop(i / 16, toneA(127, 162, 230, i < 16 ? strength * Math.exp(-((i / 5) ** 2) / 2) : 0));
  stage.disc(0, 0, 3.2, paint);
}

function drawCard(stage: Stage, frame: number): void {
  const { x, y, width, height, radius, color } = CARD;
  stage.pill(x, y, width, height, radius, color);
  const time = (frame - DRIFT.from) / DRIFT.over;
  stage.within((ctx) => ctx.roundRect(x, y, width, height, radius), () => {
    for (const spot of SPOTS) {
      stage.at(spot.x + spot.drift * time, y + height - spot.up, 1, () => {
        stage.ctx.scale(spot.wide, spot.high);
        drawSpot(stage, spot.strength);
      });
    }
  });
  stage.text(words().connections.heading, TITLE_OF_CARD.x, 483.3, { ...HEADING, size: TITLE_OF_CARD.size });
  const spread = tracks.at("spread", frame);
  stage.layer((on) => {
    for (const [app, share] of TILES) on.at(TILE_AT.x + share * spread, TILE_AT.y, TILE_AT.scale, () => drawTile(on, app, 0));
  }, { alpha: TILE_AT.alpha });
  const behind = TILE_AT.x + spread + (TILE.width / 2) * TILE_AT.scale;
  for (const { text, x, y, size, tracking, dries } of MORE_WORDS) inkText(stage, text, behind + x, y, { ...MORE, size, tracking }, { ...MORE_DRIES, frame: dries }, frame, MORE_DRIES.softness);
}

export function draw(stage: Stage, frame: number): void {
  const zoomed = (time: number, paint: () => void): void =>
    stage.at(WIDTH / 2, HEIGHT / 2, tracks.at("zoom", time), () => stage.at(-WIDTH / 2, -HEIGHT / 2, 1, paint));
  const onCard = stepped(frame, CARD_FIRST, EVERY);
  const onWords = stepped(frame, WORDS_FIRST, EVERY);
  stage.background(PAPER);
  zoomed(onCard, () => stage.at(0, tracks.at("card", onCard), 1, () => {
    drawSpecks(stage, SPECK.x, SPECK.y);
    drawCard(stage, onCard);
  }));
  drawPanel(stage, { time: frame - START, row: tracks.at("row", frame), zoom: tracks.at("zoom", frame), clear: CLEAR });
  zoomed(onWords, () => drawTitle(stage, onWords));
  blurAway(stage, frame, END);
}
