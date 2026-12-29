/** The arrow lifts the middle of the line out of the line, and a key ring drops into the next one. */
import { INK } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { refit, relay } from "../brand/fit.ts";
import trackData from "../tracks/break-it-down.json" with { type: "json" };
import { filmed } from "../engine/shutter.ts";
import { WIDTH, type Stage } from "../engine/stage.ts";
import { Tracks } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { clearUp } from "../parts/cut.ts";
import { BLACK, inkText, type Drying } from "../parts/ink.ts";
import { drawKeyring, KEYRING } from "../parts/keyring.ts";
import { drawArrow } from "../parts/pointer.ts";

const tracks = new Tracks(trackData);
const START = 730;
const ARROW_COMES = 775;
const INTO_STEPS = 795;
const END = 851;

/** The first line, in the three parts that the arrow makes of it; the letters go on drying across them. */
const LINE = { font: "medium", size: 55.63, tracking: 0.0023 } as const;
const BASELINE = 558.7;
const FILM = [{ text: "Muse", x: 654.55 }, { text: "can break", x: 804.54 }, { text: "it down", x: 1073.62 }] as const;
const PIECES = words().breakDown.line;
const LAID = relay(LINE, FILM, PIECES, { most: 1560 });
const SET = { ...LINE, size: LINE.size * LAID.scale } as const;
const WORDS = PIECES.map((text, i) => ({ text, x: LAID.at[i], letter: PIECES.slice(0, i).join(" ").length + Math.min(1, i), lifts: i === 1 }));
/** The arrow takes hold of the middle piece at the place where it does in the film: so much of the way along it. */
const HOLD = 0.985;
const FILM_HOLD = 804.54 + HOLD * relay(LINE, [FILM[1]], ["can break"]).film.right - HOLD * 804.54;
const ARROW_SHIFT = LAID.at[1] + HOLD * LAID.widths[1] - FILM_HOLD;
/** Once the arrow is there, what is still wet turns black at once. */
const DRYING: Drying = { frame: 733.5, step: 1.07, lasts: 25 };
const MIDDLE_Y = 539;

const PLAIN = { font: "medium", color: INK } as const;
const FILM_INTO = { text: "into actionable", x: 453.4, y: 559.05, size: 71.78, tracking: 0.0023 } as const;
const FILM_STEPS = { text: "steps", x: 1214.87, y: 558.98, size: 70.49, tracking: 0.0136 } as const;
/** The words on both sides keep their distance from the key ring. */
const INTO = { ...FILM_INTO, text: words().breakDown.into, ...refit({ font: "medium", size: 0 }, FILM_INTO, words().breakDown.into, { hold: "right", most: 860 }) };
const STEPS = { ...FILM_STEPS, text: words().breakDown.steps, ...refit({ font: "medium", size: 0 }, FILM_STEPS, words().breakDown.steps, { hold: "left", most: 620 }) };

const [held, shrunk] = [tracks.travel(["tip.x", "tip.y"]), tracks.travel(["keys.zoom"])];
/** What the key ring moves at its lower end. */
const arrowTravel = (from: number, to: number): number => held(from, to) + 220 * shrunk(from, to);

function drawLine(stage: Stage, frame: number): void {
  const half = WIDTH / 2;
  /** What a zoom moves at the ends of the line. */
  const spread = tracks.travel(["zoom"]);
  const lift = tracks.travel(["lift"]);
  for (const { text, x: left, letter, lifts } of WORDS) {
    const drying = { ...DRYING, frame: DRYING.frame + letter * DRYING.step };
    filmed(stage, frame, (from, to) => 310 * spread(from, to) + (lifts ? lift(from, to) : 0), (on, time) =>
      on.at(half, MIDDLE_Y, tracks.at("zoom", time), () => {
        const [x, y] = [left - half, BASELINE - MIDDLE_Y + (lifts ? tracks.at("lift", time) : 0)];
        if (frame < ARROW_COMES) inkText(on, text, x, y, SET, drying, frame);
        else on.text(text, x, y, { ...SET, color: BLACK });
      }), [START - 1, INTO_STEPS]);
  }
}

function drawSteps(stage: Stage, frame: number): void {
  const half = WIDTH / 2;
  const spread = tracks.travel(["steps.zoom"]);
  filmed(stage, frame, (from, to) => 510 * spread(from, to), (on, time) => {
    on.at(half, 540, tracks.at("steps.zoom", time), () => {
      on.text(INTO.text, INTO.x - half + tracks.at("into", time), INTO.y - 540, { ...PLAIN, ...INTO });
      on.text(STEPS.text, STEPS.x - half + tracks.at("steps", time), STEPS.y - 540, { ...PLAIN, ...STEPS });
    });
  }, [INTO_STEPS, END]);
}

export const pictures = (frame: number): readonly string[] => (frame < INTO_STEPS ? [] : KEYRING);

export function draw(stage: Stage, frame: number): void {
  drawSky(stage, frame);
  if (frame < INTO_STEPS) drawLine(stage, frame);
  else drawSteps(stage, frame);
  if (frame >= ARROW_COMES) {
    filmed(stage, frame, arrowTravel, (on, time) => {
      // It goes from its hold on the line to the key ring in the middle while the line gives way to the next one.
      const aside = frame < INTO_STEPS ? ARROW_SHIFT : 0;
      on.at(tracks.at("tip.x", time) + aside, tracks.at("tip.y", time), frame < INTO_STEPS ? 1 : tracks.at("keys.zoom", time), () => {
        if (frame >= INTO_STEPS) drawKeyring(on, tracks.at("cape", time), tracks.at("charm", time));
        drawArrow(on, 0, 0);
      });
    }, frame < INTO_STEPS ? [ARROW_COMES, INTO_STEPS] : [INTO_STEPS, END]);
  }
  clearUp(stage, frame, START);
}
