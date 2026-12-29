/** An invitation on a pale panel in a selection frame; a hand takes the arrow at its side and pulls. */
import { tone } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { refit } from "../brand/fit.ts";
import trackData from "../tracks/browse.json" with { type: "json" };
import { filmed } from "../engine/shutter.ts";
import type { Stage } from "../engine/stage.ts";
import { HEIGHT } from "../engine/stage.ts";
import { Tracks } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { drawHand } from "../parts/hand.ts";
import { inkText } from "../parts/ink.ts";

const tracks = new Tracks(trackData);

const PANEL = { x: 438.15, y: 389.5, width: 1069.5, height: 301, color: tone("#dae6fd") } as const;
const FRAME = { color: tone("#3a6fdb"), thickness: 2.5, handle: 29.5, border: 5 } as const;
const FILM = { text: "Browse the web", x: 557.08, y: 577.98, size: 111.01, tracking: 0.0053 } as const;
const WORDS = { ...FILM, text: words().browse, ...refit({ font: "medium", size: 0 }, FILM, words().browse, { most: 960 }) };
const SOFTNESS = 2.2;
const DRYING = { frame: 1122.6, step: 1.7, lasts: 25 } as const;
const KNOB = { rim: 22.8, core: 14.1 } as const;
const HAND_COMES = 1145;
const ARROW = { y: 539.9, thickness: 5.2, head: 29.5, spread: 14.3 } as const;

/** Small square specks, a sheet of them that moves along with the panel. */
const SPECKS = { x: 13.26, y: -37.21, pitch: 76.99, size: 4, end: 1938.3, color: "rgba(70, 74, 90, 0.38)" } as const;

function drawSpecks({ ctx }: Stage): void {
  const { x, y, pitch, size, end, color } = SPECKS;
  ctx.fillStyle = color;
  for (let column = x - pitch * 4; column < end; column += pitch) {
    for (let row = y; row < HEIGHT + size; row += pitch) {
      ctx.fillRect(column - size / 2, row - size / 2, Math.min(size, end - column + size / 2), size);
    }
  }
}

function drawPanel(stage: Stage, frame: number): void {
  const { x, y, width, height, color } = PANEL;
  const { ctx } = stage;
  stage.shadow({ dx: 114.5, dy: 111.8, blur: 89.3, alpha: 0.184 }, (path) => path.rect(x, y, width, height));
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = FRAME.color;
  ctx.lineWidth = FRAME.thickness;
  ctx.strokeRect(x, y, width, height);
  for (const cx of [x, x + width]) {
    for (const cy of [y, y + height]) {
      const { handle, border } = FRAME;
      ctx.fillStyle = FRAME.color;
      ctx.fillRect(cx - handle / 2, cy - handle / 2, handle, handle);
      ctx.fillStyle = "#fefefe";
      ctx.fillRect(cx - handle / 2 + border, cy - handle / 2 + border, handle - 2 * border, handle - 2 * border);
    }
  }
  inkText(stage, WORDS.text, WORDS.x, WORDS.y, WORDS, DRYING, frame, SOFTNESS);
}

/** Where the arrow leaves the panel. */
const start = PANEL.x + PANEL.width + 2;

function drawArrow({ ctx }: Stage, tip: number): void {
  const { y, thickness, head, spread } = ARROW;
  ctx.fillStyle = "#000000";
  ctx.fillRect(start, y - thickness / 2, tip - head / 2 - start, thickness);
  ctx.beginPath();
  for (const [px, py] of [[tip, y], [tip - head, y - spread], [tip - head, y + spread]]) ctx.lineTo(px, py);
  ctx.fill();
}

/** The knob that the arrow comes from; it grows out of the edge of the panel at first. */
function drawKnob(stage: Stage, size: number): void {
  stage.disc(start, ARROW.y, KNOB.rim * size, "#eaeceb");
  stage.disc(start, ARROW.y, KNOB.core * size, tone("#306adf"));
}

export function draw(stage: Stage, frame: number): void {
  drawSky(stage, frame);
  /** Only the panel and its knob are blurred when they move; the specks and the arrow go along with them, and stay sharp. */
  const sharp = (paint: () => void): void => stage.at(tracks.at("panel", frame), 0, 1, paint);
  const blurred = (paint: (on: Stage) => void): void =>
    filmed(stage, frame, tracks.travel(["panel"]), (on, time) => on.at(tracks.at("panel", time), 0, 1, () => paint(on)));
  sharp(() => drawSpecks(stage));
  blurred((on) => drawPanel(on, frame));
  sharp(() => drawArrow(stage, tracks.at("tip", frame)));
  blurred((on) => drawKnob(on, tracks.at("knob", frame)));
  if (frame < HAND_COMES) return;
  filmed(stage, frame, tracks.travel(["hand.x", "hand.y"]), (on, time) =>
    on.at(tracks.at("hand.x", time), tracks.at("hand.y", time), 1, () => drawHand(on)));
}
