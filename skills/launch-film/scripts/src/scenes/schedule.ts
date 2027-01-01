/** A question with four answers to choose from, and the glove presses the first. */
import { INK as INK_COLOR, tone } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { refit } from "../brand/fit.ts";
import trackData from "../tracks/schedule.json" with { type: "json" };
import { mixColor } from "../engine/color.ts";
import { filmed } from "../engine/shutter.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { sample, Tracks, type Keys } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { drawGlove } from "../parts/glove.ts";

const tracks = new Tracks(trackData);
/** From the frame before the first one: the shutter is open there too. */
const SHOT = [1360, 1444] as const;

const INK = { font: "medium", color: INK_COLOR } as const;
const { title: QUESTION, choices: CHOICES } = words().schedule;
const FILM_TITLE = { text: "Schedule a meeting for tomorrow.", x: 90.25, y: 213.7, size: 74.09, tracking: 0.0152 } as const;
const TITLE = { ...FILM_TITLE, text: QUESTION, ...refit({ ...INK, size: 0 }, FILM_TITLE, QUESTION, { hold: "left", most: 1620 }) };
/** Three small squares at the right end of the title. */
const SQUARES = { size: 16.2, y: 188.1, places: [[1778.8, "#ffffff"], [1809.3, "#c4c4c4"], [1836.4, "#c4c4c4"]] } as const;

const CARD = { width: 860.1, height: 251.6, radius: 60, line: 1.1 } as const;
const PAPER = { fill: 0.55, color: "#fcfdfb", edge: "rgba(120, 120, 130, 0.5)", chosen: tone("#cfdffb") } as const;
/** `comes` is the frame it is there; its track then lets it sink into place. */
const FILM_CARDS = [
  { track: "c1.y", comes: 1362, left: 73, top: 297.4, text: "10:30 AM", x: 265.68, y: 463.3, size: 115.9 },
  { track: "c2.y", comes: 1363, left: 993.4, top: 297.4, text: "12:00 PM", x: 1185.77, y: 463.3, size: 116.2 },
  { track: "c3.y", comes: 1365, left: 73, top: 607.5, text: "3:30 PM", x: 298.78, y: 773.4, size: 115.9 },
  { track: "c4.y", comes: 1367, left: 993.4, top: 607.5, text: "5:00 PM", x: 1211.51, y: 773.4, size: 116.1 },
] as const;

const CARDS = FILM_CARDS.map((card, i) => ({ ...card, text: CHOICES[i], ...refit({ ...INK, size: 0 }, card, CHOICES[i], { most: 740 }) }));

/** How blue the first card is once it has been pressed. */
const CHOSEN: Keys = [
  [1418, 0], [1419, 0.18], [1421, 0.27], [1422, 0.37], [1424, 0.52], [1425, 0.63], [1427, 0.735], [1429, 0.845], [1430, 0.92], [1431, 0.955], [1433, 1],
];

function drawCard(stage: Stage, { text, x, y, size, left, top }: (typeof CARDS)[number], press: number, chosen: number): void {
  const { width, height, radius, line } = CARD;
  const [cx, cy] = [left + width / 2, top + height / 2];
  stage.at(cx, cy, press, () => {
    const box = [-width / 2, -height / 2, width, height, radius] as const;
    stage.pill(...box, mixColor(PAPER.color, PAPER.chosen, chosen), PAPER.fill + (1 - PAPER.fill) * chosen);
    stage.pillOutline(...box, line, PAPER.edge);
    stage.text(text, x - cx, y - cy, { ...INK, size });
  });
}

/** Everything grows and shrinks round the middle of the picture and leaves upwards; on top of that each thing sinks into place, and only that is blurred. */
function drawPage(stage: Stage, frame: number): void {
  const { zoom, scroll } = tracks.group("", ["zoom", "scroll"], frame);
  const placed = (track: string, draw: (stage: Stage) => void): void =>
    filmed(stage, frame, tracks.travel([track]), (on, time) =>
      on.at(WIDTH / 2, HEIGHT / 2 + scroll + tracks.at(track, time), zoom, () => on.at(-WIDTH / 2, -HEIGHT / 2, 1, () => draw(on))), SHOT);
  placed("title.y", (on) => {
    on.text(TITLE.text, TITLE.x, TITLE.y, { ...INK, ...TITLE });
    for (const [x, color] of SQUARES.places) on.pill(x, SQUARES.y, SQUARES.size, SQUARES.size, 0, color);
  });
  for (const card of CARDS) {
    if (frame < card.comes) continue;
    const first = card === CARDS[0];
    placed(card.track, (on) => drawCard(on, card, first ? tracks.at("press", frame) : 1, first ? sample(CHOSEN, frame) : 0));
  }
}

export function draw(stage: Stage, frame: number): void {
  drawSky(stage, frame);
  drawPage(stage, frame);
  drawGlove(stage, tracks, frame);
}
