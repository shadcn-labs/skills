/** The last line of the film: it sits in brackets, and a ring of brackets turns behind it. */
import { tone } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { relay } from "../brand/fit.ts";
import trackData from "../tracks/control.json" with { type: "json" };
import { filmed } from "../engine/shutter.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { hold, Tracks } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";

const tracks = new Tracks(trackData);
/** One frame longer than the scene at both ends: the shutter is open there too. */
const SHOT = [1925, 1992] as const;

const TYPE = { font: "medium", size: 62.77, tracking: -0.0068 } as const;
const BASELINE = 556.89;
const DEEP = tone("#0515fb");
const LIGHT = tone("#3069dd");

/** The words of the line. They stand closer together at first, and the middle one has yet to rise into it. */
const FILM = [
  { text: "You stay", x: 704.08, track: "you" },
  { text: "in", x: 956.89, track: "" },
  { text: "control", x: 1020.77, track: "control" },
] as const;
const LAID = relay(TYPE, FILM, words().control, { most: 1100 });
const WORDS = FILM.map(({ track }, i) => ({ track, text: words().control[i], x: LAID.at[i] }));
const SIZE = TYPE.size * LAID.scale;
/** Half of what the line is longer: the brackets keep their distance from it. */
const LONGER = LAID.film.left - LAID.left;

/** The brackets open from the middle; `share` is how much of that way each one goes. */
const BRACKETS = [
  { text: "{", x: 632, share: 1, color: "#000000" },
  { text: "[", x: 652.5, share: 0.77, color: DEEP },
  { text: "(", x: 670, share: 0.52, color: LIGHT },
  { text: ")", x: 1232.5, share: -0.5, color: DEEP },
  { text: "]", x: 1250, share: -0.75, color: LIGHT },
  { text: "}", x: 1266.5, share: -0.97, color: "#000000" },
] as const;

/** What stands in each place of the ring, from the left, and since when. A change in the middle of an exposure shows both. */
const RING = [
  [1925, "  (<>>(<[))[))\\(<"],
  [1943.5, " <>[>?<>)){"],
  [1950.5, " <[[\\{?)[)"],
  [1955.5, " <>?()[>)<"],
  [1960.5, " <<[<)>?[)"],
  [1964.5, " )<([>>[([ "],
  [1968.9, " >>([{)>)<"],
  [1973.5, ")))?()[<("],
  [1977.87, ")){>\\[>[)"],
  [1983.13, ")<)[<[()(        [\\?"],
  [1990, "\\{?[([<>(        {\\<"],
] as const;
const PLACES = 20;
const COLORS: Readonly<Record<string, string>> = { ">": LIGHT, "\\": LIGHT, "{": DEEP };
/** From the middle of a symbol down to its baseline. */
const HALF = 21.97;
/** The ring is seen in perspective: its two sides are nearer, so that a symbol grows on its way out. */
const near = (x: number): number => {
  const side = x / (WIDTH / 2) - 1;
  return 0.998 + 0.039 * side + 0.192 * side ** 2;
};
const SHADOW = { dx: 37.5, dy: 37.8, blur: 22, alpha: 0.4 } as const;

function drawSymbol(stage: Stage, place: number, time: number, color?: string): void {
  const symbol = hold(RING, time)[place];
  if (!symbol || symbol === " " || !tracks.covers(`${place}.x`, time)) return;
  const { x, y } = tracks.group(String(place), ["x", "y"], time);
  stage.at(x, y, tracks.at("zoom", time) * near(x), () =>
    stage.text(symbol, 0, HALF, { font: TYPE.font, size: TYPE.size, align: "center", color: color ?? COLORS[symbol] ?? "#000000" }));
}

/** How far a place of the ring moves between two times; a change of symbol counts too, so that both are seen. */
const travels = (place: number) => (from: number, to: number): number =>
  Math.max(tracks.travel([`${place}.x`, `${place}.y`])(from, to), hold(RING, from) === hold(RING, to) ? 0 : 8);

function drawRing(stage: Stage, frame: number): void {
  const { dx, dy, blur, alpha } = SHADOW;
  stage.layer((on) => on.at(dx, dy, 1, () => {
    for (let place = 0; place < PLACES; place++) drawSymbol(on, place, frame, "#000000");
  }), { blur, alpha });
  for (let place = 0; place < PLACES; place++) {
    filmed(stage, frame, travels(place), (on, time) => drawSymbol(on, place, time), SHOT);
  }
}

function drawLine(stage: Stage, frame: number): void {
  const reach = WIDTH / 6;
  const travel = (from: number, to: number): number =>
    Math.abs(tracks.at("zoom", to) - tracks.at("zoom", from)) * reach + tracks.travel(["spread", "in.y"])(from, to);
  filmed(stage, frame, travel, (on, time) => {
    const spread = tracks.at("spread", time);
    on.at(WIDTH / 2, HEIGHT / 2, tracks.at("zoom", time), () => on.at(-WIDTH / 2, -HEIGHT / 2, 1, () => {
      for (const { text, x, share, color } of BRACKETS) on.text(text, x - Math.sign(share) * LONGER + spread * share, BASELINE, { ...TYPE, color });
      for (const { text, x, track } of WORDS) {
        const word = { ...TYPE, size: SIZE, color: "#000000" };
        if (track) on.text(text, x + tracks.at(track, time), BASELINE, word);
        else on.text(text, x, BASELINE + tracks.at("in.y", time), word);
      }
    }));
  }, SHOT);
}

export function draw(stage: Stage, frame: number): void {
  drawSky(stage, frame);
  drawRing(stage, frame);
  drawLine(stage, frame);
}
