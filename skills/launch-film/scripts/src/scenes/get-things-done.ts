/** A black dot shrinks, and three words are pushed out of it word by word. */
import { INK, PAPER } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { filmWidth, remap } from "../brand/fit.ts";
import trackData from "../tracks/get-things-done.json" with { type: "json" };
import { filmed } from "../engine/shutter.ts";
import type { Stage } from "../engine/stage.ts";
import { Tracks } from "../engine/track.ts";
import { measure } from "../engine/type.ts";
import { inkText } from "../parts/ink.ts";

const tracks = new Tracks(trackData);

const LINE = { x: 744.56, y: 564.63, size: 71.03, tracking: -0.007 } as const;
/** How far out of focus a word comes in. */
const SOFTNESS = 2.8;
/** When each word comes in, how far to the right of its last place the line stands from then on, and how far off its even place in the line the word is. */
const FILM = [
  { text: "Get", frame: 600, shift: 136.5, off: 6.7, alpha: 0.86, drying: { frame: 588, step: 0.9, lasts: 28 } },
  { text: "things", frame: 610, shift: 25, off: 0, alpha: 1, drying: { frame: 576.9, step: 4.3, lasts: 28.5 } },
  { text: "done.", frame: 618, shift: 0, off: 0, alpha: 1, drying: { frame: 600.2, step: 4.9, lasts: 24.4 } },
] as const;

const widthOf = (text: string): number => measure("medium", text, LINE.tracking) * LINE.size;
const SET = { font: "medium", ...LINE } as const;
/** The whole line stands in the middle: the dot goes further to the left by half of what the line is longer, and the words come out of it at the same distance. */
const LONGER = (widthOf(words().done.join(" ")) - filmWidth(SET, FILM.map(({ text }) => text).join(" "))) / 2;
const DISC = { from: 1005, to: 692.5 } as const;
const discAt = (frame: number): number => remap(tracks.at("disc.x", frame), [[DISC.from, DISC.from], [DISC.to, DISC.to - LONGER]]);
const WORDS = FILM.map((word, i) => ({ ...word, text: words().done[i], shift: word.shift + discAt(word.frame) - tracks.at("disc.x", word.frame) }));

export function draw(stage: Stage, frame: number): void {
  stage.background(PAPER);
  const paint = (on: Stage, time: number): void => {
    const lift = tracks.at("lift", time);
    on.disc(discAt(frame), 540 + lift, tracks.at("disc.r", time), INK);
    const words = WORDS.filter((w) => frame >= w.frame);
    if (!words.length) return;
    let x = LINE.x + words[words.length - 1].shift;
    for (const { text, off, alpha, drying } of words) {
      inkText(on, text, x + off, LINE.y + lift, { ...LINE, alpha }, drying, frame, SOFTNESS);
      x += widthOf(`${text} .`) - widthOf(".");
    }
  };
  filmed(stage, frame, tracks.travel(["lift", "disc.r"]), paint);
}
