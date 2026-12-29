/** Three words of comfort: they come in one by one while everything moves away, in front of an editor where the code is being written. */
import { tone } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { relay } from "../brand/fit.ts";
import trackData from "../tracks/safeguard.json" with { type: "json" };
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { sample, Tracks, type Keys } from "../engine/track.ts";
import { drawCodeEditor } from "../parts/code-editor.ts";

const tracks = new Tracks(trackData);

const LINE = { font: "medium", size: 136.2, tracking: -0.0251, y: 572.95, color: "#000000" } as const;
const FILM = [{ text: "built", x: 450.34 }, { text: "in", x: 727.4 }, { text: "safeguard", x: 855.9 }] as const;
const LAID = relay(LINE, FILM, words().safeguard, { most: 1420 });
const WORDS = FILM.map(({ text: track }, i) => ({ track, text: words().safeguard[i], x: LAID.at[i] }));

/** The editor slides a little to the left while the picture moves away from it; `size` is the zoom at which it was measured. */
const EDITOR = { size: 1.02966, slide: [[1832, 18], [1845, 12.5], [1870, 6], [1900, 0], [1925, -13]] satisfies Keys };

/** The light behind the editor belongs to it: it grows and shrinks along. */
const LIGHT = [
  [-120, tone("#e6e4ec")], [-20, tone("#e4e0ea")], [10, tone("#e3e1eb")], [40, tone("#e1e0e9")], [72, tone("#e1e0e9")], [82, tone("#e4e3ed")], [114, tone("#e4e3ed")], [124, tone("#e1e0ea")], [146, tone("#dcdce9")], [180, tone("#dadbe9")], [240, tone("#dadae9")],
  [300, tone("#d6dae8")], [360, tone("#d3d8e8")], [420, tone("#d2d6e8")], [480, tone("#cfd3e7")], [540, tone("#cdd2e8")], [600, tone("#cad2e9")], [660, tone("#c8d0e8")], [720, tone("#c5cde6")], [780, tone("#c2cbe6")], [840, tone("#c1cae5")], [900, tone("#bdc8e5")],
  [960, tone("#bbc6e6")], [1020, tone("#b9c4e6")], [1079, tone("#b6c3e5")], [1200, tone("#b6c3e6")],
] as const;

function drawLight(stage: Stage): void {
  const [top, bottom] = [LIGHT[0][0], LIGHT.at(-1)![0]];
  const light = stage.ctx.createLinearGradient(0, top, 0, bottom);
  for (const [y, color] of LIGHT) light.addColorStop((y - top) / (bottom - top), color);
  stage.ctx.fillStyle = light;
  stage.ctx.fillRect(-WIDTH, top, 3 * WIDTH, bottom - top);
}

/** Run `draw` with everything `zoom` times as large round the middle of the picture. */
const zoomed = (stage: Stage, zoom: number, dx: number, dy: number, draw: () => void): void =>
  stage.at(WIDTH / 2, HEIGHT / 2, zoom, () => stage.at(dx - WIDTH / 2, dy - HEIGHT / 2, 1, draw));

export function draw(stage: Stage, frame: number): void {
  const zoom = tracks.at("zoom", frame);
  zoomed(stage, zoom / EDITOR.size, 0, 0, () => drawLight(stage));
  zoomed(stage, zoom / EDITOR.size, (sample(EDITOR.slide, frame) * EDITOR.size) / zoom, 0, () => drawCodeEditor(stage, frame));
  for (const { track, text, x } of WORDS) {
    if (frame < tracks.start(`${track}.ink`)) continue;
    zoomed(stage, zoom, 0, tracks.at(`${track}.y`, frame), () => stage.text(text, x, LINE.y, { ...LINE, size: LINE.size * LAID.scale, alpha: tracks.at(`${track}.ink`, frame) }));
  }
}
