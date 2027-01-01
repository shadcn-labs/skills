/** "Introducing" and the name. The line opens in the middle, and everything the product can do flies out of it on cards. */
import { words } from "../brand/brand.ts";
import { filmWidth, shrink, widthOf } from "../brand/fit.ts";
import trackData from "../tracks/introducing.json" with { type: "json" };
import { clamp } from "../engine/ease.ts";
import { filmed } from "../engine/shutter.ts";
import type { Stage } from "../engine/stage.ts";
import { Tracks } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { CARD_PICTURES, drawApps, drawAppsPaper, drawChat, drawOrganizing, drawWonder } from "../parts/cards.ts";
import { drawDots, type DotView } from "../parts/dots.ts";
import { BLACK, inkText, type Drying } from "../parts/ink.ts";
import { drawPortraitFrame } from "../parts/portrait-frame.ts";
import { drawBillboard, drawGadget, drawToys, drawWorking, SNAPSHOT_PICTURES } from "../parts/snapshots.ts";
import { drawMark } from "../parts/mark.ts";

const tracks = new Tracks(trackData);

/** The line parts and the cards come out; then the words turn blue and grow. */
const [PARTS, GROWS, ENDS] = [84, 130, 175];
/** The line gets longer while it slides to the left: one word more at each of these frames. */
const { first: FIRST, name: [NAME, REST] } = words().introducing;
const LINE = [[0, FIRST], [46, `${FIRST} ${NAME}`], [50, `${FIRST} ${NAME}${REST}`]] as const;
const TRACKING = 0.0013;
const SET = { font: "medium", size: 1, tracking: TRACKING } as const;
/** What the film was measured with, and how wide the words are for each pixel of their size: in the film, and here. */
const FILM = { first: "Introducing", name: "Meta ai", line: "Introducing Meta ai" } as const;
const WIDE = {
  first: [filmWidth(SET, FILM.first), widthOf(SET, FIRST)],
  name: [filmWidth(SET, FILM.name), widthOf(SET, NAME + REST)],
  line: [filmWidth(SET, FILM.line), widthOf(SET, LINE[2][1])],
} as const;
/** The line slides to the left between these two places, to make room for the name. */
const SLIDE = { from: 712, to: 577.6 } as const;
/** The size of the name while it flies, and the one that it settles at after it has grown. */
const SIZES = { small: 87, large: 136 } as const;
/** The widest that the name may settle, and how far to the right it may end while the words stand apart. */
const MOST = { name: 930, right: 1896 } as const;
/** The gap between the words when they have settled, and when they stand well apart. */
const GAPS = { settled: 14, apart: 304 } as const;
const GROWTH = (SIZES.large * shrink(WIDE.name[1] * SIZES.large, MOST.name) - SIZES.small) / (SIZES.large - SIZES.small);

/** The two words from `PARTS` on. They dry from blue to black, one letter after the other. */
const WORDS: ReadonlyArray<{ name: string; text: string; tracking: number; drying: Drying }> = [
  { name: "introducing", text: FIRST, tracking: 0.0095, drying: { frame: 134.6, step: 2.17, lasts: 23.5 } },
  { name: "meta", text: NAME + REST, tracking: 0.005, drying: { frame: 135.65, step: 3.27, lasts: 23.5 } },
];
const SOFTNESS = 2.4;

export const pictures = (frame: number): readonly string[] => (frame < PARTS ? [] : [...CARD_PICTURES, ...SNAPSHOT_PICTURES]);

interface Place {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** The line stays in the middle, however long it is. */
function linePlace(time: number): Place {
  const place = tracks.group("line", ["x", "y", "size"], time);
  const longer = ([film, here]: readonly [number, number]): number => ((here - film) * place.size) / 2;
  const slid = time < 40 ? 0 : clamp((SLIDE.from - place.x) / (SLIDE.from - SLIDE.to));
  return { ...place, x: place.x - longer(WIDE.first) * (1 - slid) - longer(WIDE.line) * slid };
}

/** Apart, both words stand where they do in the film, for the cards to fly out between them. Settled, they share its middle. */
function wordPlace(name: string, time: number): Place {
  const [first, second] = ["introducing", "meta"].map((word) => tracks.group(word, ["x", "y", "size"], time));
  const size = SIZES.small + (second.size - SIZES.small) * GROWTH;
  const [firstWide, secondWide] = [WIDE.first[1] * first.size, WIDE.name[1] * size];
  const gap = second.x - first.x - WIDE.first[0] * first.size;
  const left = (first.x + second.x + WIDE.name[0] * second.size - firstWide - gap - secondWide) / 2;
  const apart = clamp((gap - GAPS.settled) / (GAPS.apart - GAPS.settled));
  const blend = (settled: number, spread: number): number => settled + (spread - settled) * apart;
  if (name === "meta") return { ...second, size, x: blend(left + firstWide + gap, Math.min(second.x, MOST.right - secondWide)) };
  return { ...first, x: blend(left, first.x + WIDE.first[0] * first.size - firstWide) };
}

function drawWords(stage: Stage, frame: number): void {
  const place = (name: string, time: number): Place => (name === "line" ? linePlace(time) : wordPlace(name, time));
  /** The far end of a word moves further than its first letter: it grows as well. */
  const travel = (name: string, length: number) => (from: number, to: number): number => {
    const [a, b] = [place(name, from), place(name, to)];
    return Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), Math.abs(b.x - a.x + (b.size - a.size) * length));
  };
  if (frame < PARTS) {
    const text = LINE.findLast(([from]) => frame >= from)![1];
    filmed(stage, frame, travel("line", 5), (on, time) => {
      const { x, y, size } = place("line", time);
      on.text(text, x, y, { size, tracking: TRACKING, color: BLACK });
    }, [0, PARTS]);
    return;
  }
  const blue = frame >= GROWS;
  for (const { name, text, tracking, drying } of WORDS) {
    filmed(stage, frame, travel(name, 5), (on, time) => {
      const { x, y, size } = place(name, time);
      if (blue) inkText(on, text, x, y, { size, tracking }, drying, frame, SOFTNESS);
      else on.text(text, x, y, { size, tracking: TRACKING, color: BLACK });
    }, blue ? [GROWS, ENDS + 1] : [PARTS, GROWS]);
  }
}

/** Paints one of the cards where it is just now. */
function fly(stage: Stage, frame: number, card: string, draw: () => void, degrees = 0): void {
  const { x, y, s } = tracks.group(card, ["x", "y", "s"], frame);
  stage.at(x, y, s, draw, degrees);
}

/** The mark leans; and it throws a soft shadow far below. */
const MARK = { size: 158, degrees: 8.45 } as const;
const MARK_SHADE = { dx: 58, dy: 93, blur: 57, alpha: 0.29 } as const;

export function draw(stage: Stage, frame: number): void {
  const view: DotView = { pitch: tracks.at("pitch", frame), column: 65.91, row: 36.875 };
  /** The dots only ever darken what is under them: on black and on blue, the pale ones vanish. */
  const dots = (only?: DotView["only"]): void => {
    stage.ctx.save();
    stage.ctx.globalCompositeOperation = "darken";
    drawDots(stage, frame, { ...view, only });
    stage.ctx.restore();
  };
  drawSky(stage, frame);
  if (frame < PARTS) {
    drawWords(stage, frame);
    dots();
    return;
  }
  fly(stage, frame, "toys", () => drawToys(stage));
  fly(stage, frame, "gadget", () => drawGadget(stage, frame < 144 ? "plain" : "suited"));
  fly(stage, frame, "working", () => drawWorking(stage));
  fly(stage, frame, "apps", () => drawAppsPaper(stage));
  drawWords(stage, frame);
  dots("pale");
  fly(stage, frame, "apps", () => drawApps(stage));
  fly(stage, frame, "mark", () => {
    const { dx, dy, blur, alpha } = MARK_SHADE;
    const mark = (on: Stage, color?: string): void => on.at(0, 0, 1, () => drawMark(on, MARK.size, { color }), MARK.degrees);
    stage.layer((on) => on.at(dx, dy, 1, () => mark(on, "#000000")), { blur, alpha });
    mark(stage);
  });
  dots("dark");
  fly(stage, frame, "wonder", () => drawWonder(stage));
  fly(stage, frame, "billboard", () => drawBillboard(stage));
  fly(stage, frame, "chat", () => drawChat(stage));
  fly(stage, frame, "portrait", () => drawPortraitFrame(stage), tracks.at("portrait.lean", frame));
  fly(stage, frame, "organizing", () => drawOrganizing(stage));
}
