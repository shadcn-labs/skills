/** Three agents at work, each with a pointer of its own, over a desk full of windows. The first one clicks, and a sheet unfolds. */
import { tone } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { onAccent } from "../brand/tone.ts";
import trackData from "../tracks/agents.json" with { type: "json" };
import unfolding from "../tracks/unfold.json" with { type: "json" };
import type { Vec2 } from "../engine/geometry.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { Tracks } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { drawSparseDots } from "../parts/dots.ts";
import { drawSlimPointer, drawSlimTag, slimTagWidth } from "../parts/label.ts";
import { drawAccentTile, drawGallery, drawMarkTile, drawNote, drawPromise, drawSearch, drawShop } from "../parts/windows.ts";

const tracks = new Tracks(trackData);
const [CX, CY] = [WIDTH / 2, HEIGHT / 2];

interface Agent {
  readonly name: string;
  readonly text: string;
  readonly color: string;
  /** The colour of its name. */
  readonly ink: string;
  /** Where the middle of the pointer and the corner of the tag rest. */
  readonly pointer: Vec2;
  readonly tag: Vec2;
  /** How far the pointer leans, in degrees, and whether it points to the right. */
  readonly lean: number;
  readonly mirrored: boolean;
}

const [ONE, TWO, THREE] = words().agents.names;
/** The right end of the third tag, which stands to the left of its pointer. */
const THIRD_ENDS = 1759.8;

const AGENTS: readonly Agent[] = [
  { name: "tag1", text: ONE, color: tone("#4681f6"), ink: onAccent(), pointer: [-8, -38], tag: [-1.8, -1.6], lean: 0, mirrored: false },
  { name: "tag2", text: TWO, color: "#252525", ink: "#ffffff", pointer: [942.8, 723], tag: [948.2, 758.9], lean: 0, mirrored: false },
  { name: "tag3", text: THREE, color: tone("#22a9f5"), ink: onAccent(), pointer: [1774, 540.3], tag: [THIRD_ENDS - slimTagWidth(THREE), 577.2], lean: 5.8, mirrored: true },
];

/** The click of the first agent makes it smaller, tag and all, round this point near the tip of the pointer. */
const PRESS = [-12, -52] as const;

function drawAgent(stage: Stage, frame: number, { name, text, color, ink, pointer, tag, lean, mirrored }: Agent): void {
  if (frame < tracks.start(`${name}.x`)) return;
  const press = name === "tag1" ? tracks.at("press", frame) : 1;
  const [pressX, pressY] = PRESS;
  stage.at(tracks.at(`${name}.x`, frame) + pressX * (1 - press), tracks.at(`${name}.y`, frame) + pressY * (1 - press), press, () => {
    stage.at(...tag, 1, () => drawSlimTag(stage, text, color, ink));
    stage.at(...pointer, 1, () => {
      if (mirrored) stage.ctx.scale(-1, 1);
      drawSlimPointer(stage, color);
    }, lean);
  });
}

const CYAN = tone("#22abf6");
const SHEET = { from: tone("#22a0f0"), to: tone("#1fb1f7") } as const;
const SHEET_SHADE = { dx: 4, dy: 24, blur: 24, alpha: 0.09 } as const;
/** The click falls on a disc, which turns into the sheet from here on, and is a plain sheet from `FLAT`. */
const [TURNS, FLAT] = [915, 928];

/** The sheet at one moment: four corners, each followed by the two handles of the side to the next. */
function unfolded(ctx: CanvasRenderingContext2D, frame: number): void {
  const [, ...points] = unfolding.findLast(([at]) => at <= frame) ?? unfolding[0];
  ctx.moveTo(points[0], points[1]);
  for (let i = 0; i < 4; i++) {
    const [ax, ay, bx, by, x, y] = Array.from({ length: 6 }, (_, k) => points[(i * 6 + 2 + k) % points.length]);
    ctx.bezierCurveTo(ax, ay, bx, by, x, y);
  }
  ctx.closePath();
}

const HILLS = ["M-64.3 -3L-32.9 -61.9L-1.9 -3Z", "M-36 -3L.85 -78L38.4 -3Z"] as const;
/** The picture on the sheet grows about this point, from the middle of the sheet. */
const HILL_TOP = [-12.5, -80] as const;

/** What comes up on the sheet: a picture, three lines and two buttons, round its middle. */
function drawSheetContents(stage: Stage, frame: number): void {
  const read = (channel: string): number => tracks.at(channel, frame);
  const white = tone("#f1f1fb");
  const [hillX, hillY] = HILL_TOP;
  stage.at(hillX, hillY, 1, () => {
    stage.ctx.scale(read("hills.x"), read("hills.y"));
    stage.ctx.translate(-hillX, -hillY);
    stage.faded(read("hills.a"), () => {
      for (const hill of HILLS) stage.fillPath(hill, white);
      stage.disc(40.6, -74.6, 14, white);
    });
  });
  const [wide, lineY, lineAlpha] = [read("lines.x"), read("lines.y"), read("lines.a")];
  for (const [half, y, thickness] of [[87.2, 15.6, 10.4], [150.8, 35.7, 2.6], [125, 49.1, 2.6]] as const) {
    stage.pill(-half * wide, lineY + y, 2 * half * wide, thickness, 0, white, lineAlpha);
  }
  const [width, height] = [96.1 * read("buttons.x"), 24 * read("buttons.y")];
  for (const middle of [-55.45, 58.35]) stage.pill(middle - width / 2, read("buttons.top"), width, height, 0, white, read("buttons.a"));
}

/** The disc under the click and the sheet that comes out of it. */
function drawSheet(stage: Stage, frame: number): void {
  if (frame < TURNS) {
    stage.disc(392.3, 538 + tracks.at("front.y", frame), 31, CYAN);
    return;
  }
  const [right, top, bottom, width] = ["right", "top", "bottom", "width"].map((key) => tracks.at(`sheet.${key}`, frame));
  const outline = (ctx: CanvasRenderingContext2D): void => (frame < FLAT ? unfolded(ctx, frame) : ctx.rect(right - width, top, width, bottom - top));
  const { ctx } = stage;
  stage.shadow({ ...SHEET_SHADE, alpha: SHEET_SHADE.alpha * Math.min(1, (frame - TURNS) / 8) }, outline);
  const paint = ctx.createLinearGradient(0, top, 0, bottom);
  paint.addColorStop(0, SHEET.from);
  paint.addColorStop(1, SHEET.to);
  ctx.beginPath();
  outline(ctx);
  ctx.fillStyle = paint;
  ctx.fill();
  if (frame > FLAT) stage.at(right - width / 2 + 1.4, (top + bottom) / 2, 1, () => drawSheetContents(stage, frame));
}

export function draw(stage: Stage, frame: number): void {
  /** Everything zooms about the middle of the picture; each window also rises at a pace of its own. */
  const zoom = tracks.at("zoom", frame);
  const read = (channel: string): number => tracks.at(channel, frame);
  /** Paints a group of things where it has got to, once it has come into the picture. */
  const group = (rise: string, x: number, paint: () => void): void => {
    if (frame >= tracks.start(rise)) stage.at(x, read(rise), 1, paint);
  };
  drawSky(stage, frame);
  drawSparseDots(stage, zoom);
  stage.at(CX, CY, zoom, () => {
    stage.at(-CX, -CY, 1, () => {
      group("far.y", read("far.x"), () => {
        drawSearch(stage);
        drawPromise(stage);
      });
      group("web.y", read("web.x"), () => drawShop(stage));
      if (frame >= tracks.start("note.y")) stage.at(380.3 + read("web.x"), read("note.y") - 0.9, 1, () => drawNote(stage));
      group("front.y", 0, () => drawGallery(stage, read("left.x"), { lines: read("left.lines"), boxes: read("left.boxes") }));
      if (frame >= tracks.start("front.y")) drawSheet(stage, frame);
      group("front.y", read("tile.x"), () => drawMarkTile(stage));
      group("far.y", read("far.x"), () => drawAccentTile(stage));
      for (const agent of AGENTS) drawAgent(stage, frame, agent);
    });
  });
}
