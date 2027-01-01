/** What it does every day: twice the same words behind somebody at a desk, first as large as the picture, then as one line at the top. */
import { words } from "../brand/brand.ts";
import { drawArt } from "../brand/art.ts";
import { filmWidth, shrink, widthOf } from "../brand/fit.ts";
import { onAccent, tone } from "../brand/tone.ts";
import trackData from "../tracks/manage.json" with { type: "json" };
import type { FontName } from "../engine/type.ts";
import { HEIGHT, WIDTH, type Gradient, type Stage } from "../engine/stage.ts";
import { Tracks, type Keys } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { blurAway } from "../parts/cut.ts";
import { drawView, pictureOf, type Clip } from "../parts/footage.ts";

const tracks = new Tracks(trackData);
const END = 1320;
/** This shot stays sharp for longer than the others and then goes quickly. */
const GOING = { frames: 6, blurs: 3.8 } as const;

/** Somebody at a desk, cut out: the wall behind is the sky of the film. */
const DESK: Clip = { name: "desk", start: 1200, length: 48 };

/** Words move in at ten pictures a second: each one keeps its place, so far to the right, and its strength for six frames. */
const HELD = 6;

interface Word {
  text: string;
  comes: number;
  x: number;
  steps: ReadonlyArray<readonly [right: number, alpha: number]>;
  /** The outer words are paler at the outer end: strength along x. */
  fades?: Keys;
}

const TITLE = { font: "medium" as FontName, y: 529.4, size: 224.4, tracking: 0.0018 } as const;
const FILM_TITLE: readonly Word[] = [
  { text: "Manage", comes: 1212, x: 43.4, steps: [[18.6, 0.65], [8.45, 0.84], [3.95, 0.93], [1.55, 0.97], [0.3, 0.99], [0, 1]], fades: [[20, 0.86], [60, 0.89], [100, 0.94], [140, 0.97], [180, 0.99], [230, 1]] },
  { text: "everyday", comes: 1230, x: 926, steps: [[16.4, 0.68], [7.5, 0.85], [3.3, 0.93], [1.1, 0.98], [0, 1]] },
];

/**
 * The pieces of a line of the film replaced by others, in the middle of the picture. The gaps between them stay, and so
 * do the paler ends. `icon` is the piece of the line that is a picture, and as wide as that.
 */
function rewritten(set: Style, film: readonly Word[], here: readonly string[], most: number, icon?: { readonly after: number; readonly x: number; readonly size: number }) {
  const pieces = film.map((word, i) => ({ word, x: word.x, was: filmWidth(set, word.text), text: here[i], natural: widthOf(set, here[i]) }));
  const spans = [...pieces];
  if (icon) spans.splice(icon.after, 0, { word: film[0], x: icon.x - icon.size / 2, was: icon.size, text: "", natural: icon.size });
  const gaps = spans.map(({ x }, i) => (i ? x - spans[i - 1].x - spans[i - 1].was : 0));
  const total = spans.reduce((sum, { natural }, i) => sum + natural + gaps[i], 0);
  const scale = shrink(total, most);
  const last = spans[spans.length - 1];
  let pen = (spans[0].x + last.x + last.was - total * scale) / 2;
  const starts = spans.map(({ natural }, i) => {
    const start = pen + gaps[i] * scale;
    pen = start + natural * scale;
    return start;
  });
  const laid = spans.flatMap(({ word, text, x, natural, was }, i): Word[] => {
    if (icon && i === icon.after) return [];
    const along = (place: number): number => starts[i] + ((place - x) * natural * scale) / was;
    return [{ ...word, text, x: starts[i], fades: word.fades?.map(([place, alpha]) => [along(place), alpha] as const) }];
  });
  return { words: laid, set: { ...set, size: set.size * scale }, icon: icon && { x: starts[icon.after] + (icon.size * scale) / 2, size: icon.size * scale } };
}

const { title: BIG, art: SIGN, rest: REST } = words().manage;
const LINE = { font: "medium" as FontName, y: 144.4, size: 116.8, tracking: 0.0042 } as const;
const FILM_LINE: readonly Word[] = [
  { text: "Manage", comes: 1260, x: 79.6, steps: [[23.4, 0.59], [5.6, 0.9], [1, 0.98], [0, 1]], fades: [[80, 0.4], [120, 0.47], [160, 0.57], [200, 0.68], [240, 0.76], [280, 0.83], [320, 0.89], [360, 0.92], [400, 0.96], [440, 0.975], [540, 1]] },
  { text: "everyday", comes: 1272, x: 540.5, steps: [[12.4, 0.77], [3.1, 0.95], [0.3, 0.99], [0, 1]] },
  { text: "task", comes: 1290, x: 1217, steps: [[5.9, 0.89], [1, 0.98], [0, 1]] },
  { text: "for", comes: 1290, x: 1472, steps: [[27.7, 0.49], [6.1, 0.88], [1, 0.97], [0.1, 0.99], [0, 1]] },
  { text: "you", comes: 1296, x: 1665.5, steps: [[28.8, 0.44], [5.3, 0.89], [0.2, 0.99], [0, 1]], fades: [[1564, 1], [1604, 0.985], [1684, 0.93], [1724, 0.885], [1764, 0.84], [1804, 0.765], [1845, 0.71]] },
];
const ICON = { comes: 1278, x: 1129.4, y: 111.1, size: 102.8, steps: [28.9, 10, 2.3, 0.3, 0] } as const;

const TITLE_LAID = rewritten(TITLE, FILM_TITLE, BIG, 1850);
const LINE_LAID = rewritten(LINE, FILM_LINE, [...BIG, ...REST], 1780, { after: 2, x: ICON.x, size: ICON.size });
const PLACE = LINE_LAID.icon!;

/** A piece of art on a tile of the brand's colour, one unit wide. */
function drawSign(stage: Stage): void {
  stage.pill(-0.5, -0.5, 1, 1, 0.3, tone("#3b7ff4"));
  drawArt(stage, SIGN, 0.62, onAccent());
}

type Style = { readonly font: FontName; readonly y: number; readonly size: number; readonly tracking: number };
const stepOf = <T>(steps: readonly T[], since: number): T => steps[Math.min(steps.length - 1, Math.floor(since / HELD))]!;

/** Black that is as strong along x as the keys say. */
function fading(keys: Keys): Gradient {
  const from = keys[0]![0];
  const to = keys.at(-1)![0];
  return { from: [from, 0], to: [to, 0], stops: keys.map(([x, alpha]) => [(x - from) / (to - from), `rgba(0, 0, 0, ${alpha})`]) };
}

function drawWords(stage: Stage, line: readonly Word[], { y, ...style }: Style, frame: number): void {
  for (const { text, comes, x, steps, fades } of line) {
    if (frame < comes) continue;
    const [right, alpha] = stepOf(steps, frame - comes);
    stage.at(right, 0, 1, () => stage.text(text, x, y, { ...style, color: fades ? fading(fades) : "#000000", alpha }));
  }
}

/** Everything grows about the middle of the picture, the words a little less than the desk. */
const zoomed = (stage: Stage, zoom: number, draw: () => void): void =>
  stage.at(WIDTH / 2, HEIGHT / 2, zoom, () => stage.at(-WIDTH / 2, -HEIGHT / 2, 1, draw));

export const pictures = (frame: number): readonly string[] => [pictureOf(DESK, frame)];

export function draw(stage: Stage, frame: number): void {
  drawSky(stage, frame);
  if (tracks.covers("title", frame)) zoomed(stage, tracks.at("title", frame), () => drawWords(stage, TITLE_LAID.words, TITLE_LAID.set, frame));
  if (tracks.covers("line", frame))
    zoomed(stage, tracks.at("line", frame), () => {
      drawWords(stage, LINE_LAID.words, LINE_LAID.set, frame);
      if (frame >= ICON.comes) stage.at(PLACE.x + stepOf(ICON.steps, frame - ICON.comes), ICON.y, PLACE.size, () => drawSign(stage));
    });
  drawView(stage, DESK, frame, { x: WIDTH / 2, y: HEIGHT / 2, size: tracks.at("desk", frame) });
  blurAway(stage, frame, END, GOING);
}
