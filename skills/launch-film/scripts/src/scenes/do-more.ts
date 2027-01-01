/** What it does, in five pieces: the words push each other aside as they come in, and the last one tries on some handwriting. */
import { INK } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { relay, remap } from "../brand/fit.ts";
import trackData from "../tracks/do-more.json" with { type: "json" };
import { filmed } from "../engine/shutter.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { hold, Tracks } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { writeWord, type Hand } from "../parts/lettering.ts";
import { drawArrow, drawHandles, drawSelection } from "../parts/pointer.ts";

const tracks = new Tracks(trackData);

const STYLE = { font: "medium", size: 85.55, tracking: 0.0145, color: INK } as const;
const BASELINE = 570.85;

/** The line grows twice. The words that are new push the others to the left. */
const THEN = 208;
const JUST_ANSWER = 258;
const CURSOR = 264;

/** Where the first two words start while they are alone, and the point that each of them shrinks towards. */
const FILM_ALONE = [
  { text: "Do", x: 813.99, tracking: -0.0105, middle: [866.5, 540.5] },
  { text: "more", x: 942.27, tracking: STYLE.tracking, middle: [1049.5, 547.5] },
] as const;

/** Where each word starts, to which its track is added. */
const FILM_WORDS = [
  { text: "Do", x: 713.04, tracking: -0.0105, track: "do", from: THEN },
  { text: "more", x: 841.39, tracking: STYLE.tracking, track: "more", from: THEN },
  { text: "then", x: 1080.86, tracking: 0.011, track: "then", from: THEN },
  { text: "just", x: 1014.35, tracking: 0.034, track: "just", from: JUST_ANSWER },
] as const;

const FILM_ANSWER = { text: "answer", x: 1184.5 } as const;
const ANSWER = words().doMore[4];

/** The line as it comes to rest three times: two pieces, three, and all five. Each time it stands in the middle. */
const RESTS = { do: -257, more: -257.2, then: -258.3, just: 2.3, answer: 4.2 } as const;
const WHOLE = relay(STYLE, [...FILM_WORDS, { ...FILM_ANSWER, track: "answer" as const }].map((word) => ({ ...word, x: word.x + RESTS[word.track] })), words().doMore, { most: 1620 });
const SET = { ...STYLE, size: STYLE.size * WHOLE.scale } as const;
const THREE = relay(STYLE, FILM_WORDS.slice(0, 3), words().doMore.slice(0, 3), { scale: WHOLE.scale });
const TWO = relay(STYLE, FILM_ALONE, words().doMore.slice(0, 2), { scale: WHOLE.scale });

/** Each word goes the way of the film's, from its place in one line to its place in the next. */
const WORDS = FILM_WORDS.map((word, i) => {
  const last = [word.x + RESTS[word.track], WHOLE.at[i]] as const;
  const places = i < 3 ? [last, [word.x, THREE.at[i]] as const] : [last];
  return { ...word, text: words().doMore[i], place: (time: number): number => remap(word.x + tracks.at(word.track, time), places) };
});
const ALONE = FILM_ALONE.map(({ middle: [mx, my], tracking, x }, i) => ({
  text: words().doMore[i], tracking, x: TWO.at[i], middle: [TWO.at[i] + ((mx - x) * TWO.widths[i]) / (i ? 221 : 106), my] as const,
}));
/** The corners stand as far from the line as in the film. */
const LEFTS = [[415.2, 415.2 + WHOLE.left - WHOLE.film.left], [667.6, 667.6 + THREE.left - THREE.film.left], [758.1, 758.1 + TWO.left - TWO.film.left]] as const;
const RIGHTS = [[1191, 1191 + TWO.right - TWO.film.right], [1290.4, 1290.4 + THREE.right - THREE.film.right], [1519.9, 1519.9 + WHOLE.right - WHOLE.film.right]] as const;

/** How the last word is written; plain where it says nothing. */
const HANDS: ReadonlyArray<readonly [number, Hand | undefined]> = [
  [JUST_ANSWER, undefined], [260, "hand1"], [269, undefined], [275, "hand2"], [282, undefined], [287, "hand3"], [294, undefined],
];

const CORNER = { size: 12.8, color: "#a3a3a4" } as const;
/** From the middle of the selection to the tip of the arrow. */
const TIP = { x: -17.6, y: -36.7 } as const;

function drawWords(stage: Stage, frame: number, time: number): void {
  if (frame < THEN) {
    const spring = tracks.at("spring", time);
    for (const { text, x, tracking, middle: [mx, my] } of ALONE)
      stage.at(mx, my, spring, () => stage.text(text, x - mx, BASELINE - my, { ...SET, tracking }));
    return;
  }
  for (const { text, tracking, track, from, place } of WORDS) {
    if (frame >= from) stage.text(text, place(time), BASELINE + (track === "do" ? tracks.at("do.y", time) : 0), { ...SET, tracking });
  }
  if (frame < JUST_ANSWER) return;
  const x = WHOLE.at[4] + tracks.at("answer", time) - RESTS.answer;
  const hand = hold(HANDS, frame);
  if (hand) writeWord(stage, hand, ANSWER, x, WHOLE.widths[4], BASELINE, SET.size);
  else stage.text(ANSWER, x, BASELINE, SET);
}

/** Four grey squares mark the corners of a box round the line. */
function drawCorners(stage: Stage, time: number): void {
  const { left, right, top, bottom } = tracks.group("frame", ["left", "right", "top", "bottom"], time);
  const { size, color } = CORNER;
  for (const x of [remap(left, LEFTS), remap(right, RIGHTS)]) for (const y of [top, bottom]) stage.pill(x - size / 2, y - size / 2, size, size, 0, color);
}

const PLACE = ["x", "y", "turn"] as const;

export function draw(stage: Stage, frame: number): void {
  drawSky(stage, frame);
  const shot = frame < THEN ? ([0, THEN] as const) : frame < JUST_ANSWER ? ([THEN, JUST_ANSWER] as const) : ([JUST_ANSWER, Infinity] as const);
  const zoomed = (on: Stage, time: number, paint: () => void): void =>
    on.at(WIDTH / 2, HEIGHT / 2, tracks.at("zoom", time), () => on.at(-WIDTH / 2, -HEIGHT / 2, 1, paint));

  const moves = ["frame.left", "frame.right", "frame.top", "frame.bottom", "do"];
  filmed(stage, frame, tracks.travel(moves), (on, time) => zoomed(on, time, () => {
    drawCorners(on, time);
    drawWords(on, frame, time);
  }), shot);

  if (frame < CURSOR) return;
  filmed(stage, frame, tracks.travel(["cursor.x", "cursor.y"]), (on, time) => zoomed(on, time, () => {
    const { x, y, turn } = tracks.group("cursor", PLACE, time);
    on.at(x, y, 1, () => drawSelection(on), turn);
    drawArrow(on, x + TIP.x, y + TIP.y);
  }));
  // The handles stay sharp however fast they go: they are where the frame was when the shutter opened.
  const opened = frame - 0.25;
  zoomed(stage, opened, () => {
    const { x, y, turn } = tracks.group("cursor", PLACE, opened);
    stage.at(x, y, 1, () => drawHandles(stage), turn);
  });
}
