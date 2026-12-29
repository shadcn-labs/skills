/** A short word is typed as large as the picture, grows into a line, and the line turns out to stand in a prompt that deals out what it works with. */
import { tone } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { filmWidth, shrink, widthOf } from "../brand/fit.ts";
import trackData from "../tracks/work.json" with { type: "json" };
import type { Stage } from "../engine/stage.ts";
import { HEIGHT, WIDTH } from "../engine/stage.ts";
import { hold, Tracks } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { drawCaret } from "../parts/caret.ts";
import { drawTile } from "../parts/tiles.ts";

const tracks = new Tracks(trackData);

interface Typed {
  readonly text: string;
  /** Where the line starts, and the left edge of the cursor if there is one. */
  readonly x: number;
  readonly caret?: number;
}

const LARGE = { font: "regular", y: 755.4, size: 615.92, tracking: 0.0008, color: "#000000" } as const;
const LARGE_CARET = { y: 233.5, width: 51, height: 708.5 } as const;
const FILM_LARGE: ReadonlyArray<readonly [number, Typed]> = [
  [944, { text: "", x: 0, caret: 933.1 }],
  [950, { text: "W", x: 629.8, caret: 1305.3 }],
  [961, { text: "Wo", x: 525.1, caret: 1487 }],
  [972, { text: "Wor", x: 406.8, caret: 1634.7 }],
  [983, { text: "Work", x: 203.9 }],
  [998, { text: "Work", x: 128.5 }],
];

const { word: WORD, line: PHRASE, prompt: ASKED, tiles: APPS } = words().work;
/** So many of the letters are there when `typed` of the film's `of` are. */
const letters = (typed: number, of: number, here: number): number => Math.round((typed / of) * here);

type Style = { readonly font: "regular"; readonly size: number; readonly tracking: number; readonly y: number; readonly color: string };

/** The largest size at which the word still fits the picture. */
const LARGE_SCALE = shrink(widthOf(LARGE, WORD), 1716);
/** What is typed and its cursor share a middle, and keep the one that they have in the film. */
const LARGE_KEYS = FILM_LARGE.map(([frame, { text, x, caret }]): readonly [number, Typed] => {
  const here = WORD.slice(0, letters(text.length, 4, WORD.length));
  const longer = (widthOf(LARGE, here) * LARGE_SCALE - filmWidth(LARGE, text)) / 2;
  return [frame, { text: here, x: x - longer, caret: caret === undefined ? undefined : caret + longer }];
});

const SMALL = { font: "regular", y: 593.5, size: 148.6, tracking: 0.0008, color: "#000000" } as const;
const SMALL_CARET = { y: 461.42, width: 12.17, height: 169.04 } as const;
const FILM_SMALL: ReadonlyArray<readonly [number, Typed]> = [
  [1003, { text: "Wor", x: 601.2, caret: 897.97 }],
  [1006, { text: "Work", x: 532.24, caret: 901.73 }],
  [1010, { text: "Work a", x: 440.54, caret: 932.49 }],
  [1016, { text: "Work ac", x: 440.54, caret: 1012.3 }],
  [1020, { text: "Work acr", x: 440.54, caret: 1077.48 }],
  [1023, { text: "Work acro", x: 440.54, caret: 1159.94 }],
  [1026, { text: "Work acros", x: 440.54, caret: 1235.72 }],
  [1030, { text: "Work across", x: 440.54, caret: 1310.25 }],
  [1033, { text: "Work across a", x: 440.54, caret: 1431.26 }],
  [1040, { text: "Work across al", x: 440.54, caret: 1453.8 }],
  [1043, { text: "Work across all", x: 440.54 }],
];
const FILM_PHRASE = "Work across all";
const SMALL_SCALE = shrink(widthOf(SMALL, PHRASE), 1560);
/** The word stands in the middle; then the line has its final place from the first letter on that follows. */
const SMALL_KEYS = FILM_SMALL.map(([frame, { text, x, caret }]): readonly [number, Typed] => {
  const typed = text.length;
  const here = typed <= 4 ? WORD.slice(0, WORD.length - 4 + typed) : PHRASE.slice(0, WORD.length + Math.max(1, letters(typed - 4, FILM_PHRASE.length - 4, PHRASE.length - WORD.length)));
  const [now, then] = typed <= 4 ? [here, text] : [PHRASE, FILM_PHRASE];
  const left = x - (widthOf(SMALL, now) * SMALL_SCALE - filmWidth(SMALL, then)) / 2;
  const after = caret === undefined ? undefined : left + widthOf(SMALL, here) * SMALL_SCALE + caret - x - filmWidth(SMALL, text);
  return [frame, { text: here, x: left, caret: after }];
});

/** The prompt, in the place it has when the apps are out. */
const PROMPT = { x: 296, y: 463, width: 1334.5, height: 159.5, radius: 32 } as const;
const BUTTON = { x: 1502.5, y: 494.5, width: 95, height: 96, radius: 33 } as const;
const PROMPT_TEXT = { font: "regular", x: 336.9, y: 561.6, size: 62.55, tracking: 0.0008, color: "#000000" } as const;
const FILM_PROMPT: ReadonlyArray<readonly [number, string]> = [
  [1055, "Work across all a"],
  [1057, "Work across all ap"],
  [1061, "Work across all app"],
  [1065, "Work across all apps"],
];
const PROMPT_SCALE = shrink(widthOf(PROMPT_TEXT, ASKED), 1130);
const PROMPT_KEYS = FILM_PROMPT.map(([frame], i) => [frame, ASKED.slice(0, PHRASE.length + Math.ceil(((i + 1) / FILM_PROMPT.length) * (ASKED.length - PHRASE.length)))] as const);
const PROMPT_CARET_UNTIL = 1066;

/** The apps in the order of the ring. It is dealt out one by one, and the ones that are there make room for each new one. */
const RING: ReadonlyArray<readonly [number, readonly string[]]> = [
  [1062, [APPS[0], APPS[3], APPS[4], APPS[5]]],
  [1067, [APPS[0], APPS[1], APPS[3], APPS[4], APPS[5]]],
  [1074, APPS],
];
/** How high the middle of the ring lies, and how far from the picture the eye. */
const HUB_Y = 540.07;
const EYE = 2664;

interface Dealt {
  readonly app: string;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** Towards the eye. */
  readonly depth: number;
}

/** The ring stands in space, turned away round its upright axis. */
function dealt(frame: number): readonly Dealt[] {
  if (frame < RING[0][0]) return [];
  const apps = hold(RING, frame);
  const ring = tracks.group("ring", ["x", "radius", "spin", "yaw", "size"], frame);
  const turn = (ring.yaw * Math.PI) / 180;
  return apps
    .map((app, i): Dealt => {
      const angle = ((ring.spin + (i * 360) / apps.length) * Math.PI) / 180;
      const depth = ring.radius * Math.cos(angle) * Math.sin(turn);
      const near = EYE / (EYE - depth);
      const x = ring.x + ring.radius * Math.cos(angle) * Math.cos(turn);
      const y = HUB_Y + ring.radius * Math.sin(angle);
      return { app, x: WIDTH / 2 + (x - WIDTH / 2) * near, y: HEIGHT / 2 + (y - HEIGHT / 2) * near, scale: near * ring.size, depth };
    })
    .sort((a, b) => a.depth - b.depth);
}

function drawPrompt(stage: Stage, frame: number): void {
  const { x, y, width, height, radius } = PROMPT;
  const { x: left, y: top, width: across, height: down, radius: round } = BUTTON;
  stage.pill(x, y, width, height, radius, "#fefefe");
  stage.pill(left, top, across, down, round, tone("#aac0f0"));
  const { ctx } = stage;
  const middle = left + across / 2;
  ctx.beginPath();
  for (const [px, py] of [[middle - 16.9, 540.8], [middle, 523.4], [middle + 16.9, 540.8]]) ctx.lineTo(px, py);
  ctx.moveTo(middle, 523.4);
  ctx.lineTo(middle, 565.4);
  Object.assign(ctx, { strokeStyle: "#000000", lineWidth: 4.7, lineCap: "butt", lineJoin: "miter" });
  ctx.stroke();
  const text = hold(PROMPT_KEYS, frame);
  const end = PROMPT_TEXT.x + stage.text(text, PROMPT_TEXT.x, PROMPT_TEXT.y, { ...PROMPT_TEXT, size: PROMPT_TEXT.size * PROMPT_SCALE });
  if (frame < PROMPT_CARET_UNTIL) drawCaret(stage, end + 4.5, 506, 5.1, 70.8, frame);
}

function drawTyped(stage: Stage, { text, x, caret }: Typed, style: Style, bar: typeof LARGE_CARET | typeof SMALL_CARET, frame: number): void {
  stage.text(text, x, style.y, style);
  if (caret !== undefined) drawCaret(stage, caret, bar.y, bar.width, bar.height, frame);
}

export function draw(stage: Stage, frame: number): void {
  drawSky(stage, frame);
  if (frame < SMALL_KEYS[0][0]) {
    const zoom = tracks.at("zoom", frame);
    stage.at(WIDTH / 2, HEIGHT / 2, zoom, () =>
      stage.at(-WIDTH / 2, -HEIGHT / 2, 1, () => drawTyped(stage, hold(LARGE_KEYS, frame), { ...LARGE, size: LARGE.size * LARGE_SCALE }, LARGE_CARET, frame)));
    return;
  }
  if (frame < PROMPT_KEYS[0][0]) {
    stage.at(tracks.at("slide", frame), 0, 1, () => drawTyped(stage, hold(SMALL_KEYS, frame), { ...SMALL, size: SMALL.size * SMALL_SCALE }, SMALL_CARET, frame));
    return;
  }
  const tiles = dealt(frame);
  const deal = (some: readonly Dealt[]): void => {
    for (const { app, x, y, scale } of some) stage.at(x, y, scale, () => drawTile(stage, app));
  };
  deal(tiles.filter((t) => t.depth < 0));
  stage.at(tracks.at("prompt", frame), 0, 1, () => drawPrompt(stage, frame));
  deal(tiles.filter((t) => t.depth >= 0));
}
