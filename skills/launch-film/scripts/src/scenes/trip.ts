/** A line in three pieces, written over a picture of somebody at a laptop, between the four corners of a text box. */
import { words } from "../brand/brand.ts";
import { accentOnDark } from "../brand/tone.ts";
import { relay, remap } from "../brand/fit.ts";
import trackData from "../tracks/trip.json" with { type: "json" };
import { mixColor } from "../engine/color.ts";
import { filmed } from "../engine/shutter.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { hold, Tracks, type Keys } from "../engine/track.ts";
import { clearUp } from "../parts/cut.ts";
import { pictureOf, type Clip } from "../parts/footage.ts";
import { picture } from "../engine/pictures.ts";
import { wetness } from "../parts/ink.ts";

const tracks = new Tracks(trackData);
const SHOT = [1527, 1621] as const;
const WHITE = "#ffffff";
const WET = accentOnDark();

/** The clip is taller than the picture, so that the camera can tilt down over it. At rest its first `above` rows are out of sight. */
const CLIP: Clip = { name: "trip", start: 1527, length: 38 };
const TALL = { above: 124, height: HEIGHT + 124 } as const;
const SHADE = "rgba(0, 0, 0, 0.42)";
/** The white of the scene before dissolves over the first frames. */
const VEIL = { from: 1526, frames: 8, color: "#fcfcfc" } as const;

/** The line is typed in pieces: from each of these frames on, so many of its letters are there. */
const PIECES = words().trip.line;
const LINE = PIECES.join(" ");
const STARTS = PIECES.map((_, i) => PIECES.slice(0, i).join(" ").length + Math.min(1, i));
const TYPED: Keys = [[1527, 8], [1531, 10], [1535, 11], [1539, 12], [1552, 17], [1568, 18], [1571, 20], [1575, 21], [1579, 22], [1583, 23]];
const FILM = [
  { from: 0, to: 8, font: "semibold", x: 514.39, y: 560.28, size: 85.65, tracking: 0.0062 },
  { from: 9, to: 18, font: "medium", x: 879.41, y: 559.66, size: 82.91, tracking: 0.0027 },
  { from: 19, to: 23, font: "semibold", x: 1263.03, y: 560.2, size: 85.78, tracking: 0.0032 },
] as const;
const LAID = relay({ font: "medium", size: 0 }, FILM.map((piece) => ({ ...piece, text: "planning your next trip".slice(piece.from, piece.to) })), PIECES, { most: 1560 });
const WORDS = FILM.map((piece, i) => ({ ...piece, from: STARTS[i], to: STARTS[i] + PIECES[i].length, x: LAID.at[i], size: piece.size * LAID.scale }));
/** As many letters as in the film, for the length that each piece has here. */
const typedAt = (frame: number): number => Math.round(remap(hold(TYPED, frame), [[0, 0], ...FILM.flatMap(({ from, to }, i) => (i ? [[from, WORDS[i].from], [to, WORDS[i].to]] as const : [[to, WORDS[i].to]] as const))]));
/** How far both ends of the line stand from where they are in the film; the corners and the label go along. */
const [LEFT_BY, RIGHT_BY] = [LAID.left - LAID.film.left, LAID.right - LAID.film.right];
const DRYING = { frame: 1530.4, step: 1, lasts: 24 } as const;
/** From this frame on everything that is there or comes is white. */
const DRY = 1568;
/** Letters are out of focus while they are wet, and that goes later than the blue. */
const SOFT = 1.44;

const LABEL = { text: words().trip.label, font: "medium", x: 565.5 + LEFT_BY, y: 474.54, size: 32.38, tracking: 0.007, color: WHITE } as const;
/** A paper plane, 32 by 31. */
const PLANE =
  "M5.1 19.5L33.5 4.6C35.2 3.7 36.8 4.7 36.6 6.5L32.9 29.7C32.7 31.2 31.4 31.8 29.9 31.2L17.7 27L31.2 10.4L14.6 25.9L5.6 22.9C4.1 22.3 4 20.1 5.1 19.5Z" +
  "M15.8 27.9L23.2 30.5L19.1 34C17.7 35.2 15.8 34.6 15.8 32.9Z";

/** The right corners jump to a new place while the line grows, and then follow their track. */
const CORNER = 16.7;
const LEFT_CORNERS = [409.67, 654.3] as const;
const RIGHT_CORNERS = [
  { until: 1533, x: 1837, y: [216.1, 822.2] },
  { until: 1540, x: 1772.5, y: [249.1, 793.2] },
  { until: 1549, x: 1713.5, y: [407.6, 657.9] },
] as const;

function drawCorners(stage: Stage, frame: number, time: number): void {
  const held = RIGHT_CORNERS.find(({ until }) => frame < until);
  const right = held ?? { x: tracks.at("right", time), y: [409.68, 654.3] };
  for (const [x, ys] of [[tracks.at("left", time) + LEFT_BY, LEFT_CORNERS], [Math.min(right.x + RIGHT_BY, WIDTH - 40), right.y]] as const)
    for (const y of ys) stage.pill(x - CORNER / 2, y - CORNER / 2, CORNER, CORNER, 0, WHITE);
}

function drawLine(stage: Stage, frame: number): void {
  const typed = typedAt(frame);
  for (const { from, to, x, y, font, size, tracking } of WORDS) {
    const wet = (index: number): number => (frame >= DRY ? 0 : wetness(DRYING, frame, from + index));
    stage.text(LINE.slice(from, Math.max(from, Math.min(to, typed))), x, y, {
      font, size, tracking,
      color: (index) => mixColor(WHITE, WET, wet(index)),
      soft: (index) => SOFT * wet(index) ** 0.42,
    });
  }
}

export const pictures = (frame: number): readonly string[] => [pictureOf(CLIP, frame)];

export function draw(stage: Stage, frame: number): void {
  stage.ctx.drawImage(picture(pictureOf(CLIP, frame)), 0, tracks.at("pan", frame) - TALL.above, WIDTH, TALL.height);
  stage.pill(0, 0, WIDTH, HEIGHT, 0, SHADE);
  filmed(stage, frame, tracks.travel(["left", "right"]), (on, time) => drawCorners(on, frame, time), SHOT);
  stage.at(518 + LEFT_BY, 444, 1, () => stage.fillPath(PLANE, WHITE));
  stage.text(LABEL.text, LABEL.x, LABEL.y, LABEL);
  drawLine(stage, frame);
  const veil = 1 - (frame - VEIL.from) / VEIL.frames;
  if (veil > 0) stage.pill(0, 0, WIDTH, HEIGHT, 0, VEIL.color, veil);
  clearUp(stage, frame, SHOT[0]);
}
