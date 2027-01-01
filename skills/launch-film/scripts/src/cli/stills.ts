/** Single frames, and sheets of many of them. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts, loadImage, type Canvas, type Image } from "@napi-rs/canvas";
import { loadProject, openStage } from "../engine/node.ts";
import { FPS, FRAMES, openFilm, sceneAt } from "../film.ts";
import { extractFrames } from "../media/index.ts";

/** Expands arguments such as `12 100:130 200:260:4` into frame numbers; ranges exclude the end. */
export function parseFrames(args: readonly string[]): number[] {
  if (args.length === 0) throw new Error("which frames? Name some, such as 120 300:360:10");
  return args.flatMap((arg) => {
    const [from, to, step = 1] = arg.split(":").map(Number);
    if (![from, to ?? from, step].every(Number.isInteger) || step < 1) throw new Error(`"${arg}" is not a frame, nor a range such as 100:200:10`);
    if (to === undefined) return [from];
    if (to <= from) throw new Error(`"${arg}" holds no frames: a range goes from a lower number to a higher one`);
    return Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);
  });
}

type Paint = (frame: number, use: (canvas: Canvas) => void | Promise<void>) => Promise<void>;

async function painter(project: string, frames: readonly number[], scale: number): Promise<Paint> {
  await loadProject(project);
  const { canvas, stage } = openStage(scale);
  const draw = await openFilm(frames);
  return async (frame, use) => {
    await draw(stage, frame);
    await use(canvas);
  };
}

/** Each frame as a PNG of its own. */
export async function stills(project: string, frames: readonly number[], out: string, scale = 1): Promise<void> {
  mkdirSync(out, { recursive: true });
  const paint = await painter(project, frames, scale);
  for (const frame of frames) await paint(frame, async (canvas) => writeFileSync(join(out, `${String(frame).padStart(5, "0")}.png`), await canvas.encode("png")));
}

const [GAP, LABEL] = [12, 30];
const timecode = (frame: number): string => [0, Math.floor(frame / FPS), frame % FPS].map((part) => String(part).padStart(2, "0")).join(":");

async function sheet(frames: readonly number[], columns: number, width: number, out: string, pictureOf: (i: number) => Promise<readonly (Image | Canvas)[]>, side = 1): Promise<void> {
  GlobalFonts.registerFromPath(fileURLToPath(new URL("../../assets/fonts/Inter-Regular.woff", import.meta.url)), "Label");
  const height = Math.round((width * 9) / 16);
  const cell = width * side;
  const board = createCanvas(columns * (cell + GAP) + GAP, Math.ceil(frames.length / columns) * (height + LABEL + GAP) + GAP);
  const ctx = board.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#161616";
  ctx.fillRect(0, 0, board.width, board.height);
  ctx.font = "15px Label, sans-serif";
  for (const [i, frame] of frames.entries()) {
    const [x, y] = [GAP + (i % columns) * (cell + GAP), GAP + Math.floor(i / columns) * (height + LABEL + GAP)];
    for (const [k, image] of (await pictureOf(i)).entries()) ctx.drawImage(image, x + k * width, y, width, height);
    ctx.fillStyle = "#f2f2f2";
    ctx.fillText(`${timecode(frame)}   f${frame} ${sceneAt(frame).name}`, x, y + height + 20);
  }
  writeFileSync(out, await board.encode("jpeg", 90));
  console.log(`${out}: ${frames.length} frames`);
}

/** Runs `use` with the given frames of a finished film, read back from its file. */
async function reading<T>(film: string, frames: readonly number[], use: (load: (i: number) => Promise<Image>) => Promise<T>): Promise<T> {
  const folder = mkdtempSync(join(tmpdir(), "launch-film-"));
  try {
    const files = await extractFrames(film, folder, { frames });
    return await use((i) => loadImage(files[i]));
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/** A contact sheet with timecodes, out of the finished film and not of the renderer. */
export async function contactSheet(film: string, out: string, every = 24, columns = 8, width = 384): Promise<void> {
  const frames = parseFrames([`0:${FRAMES}:${every}`]);
  await reading(film, frames, (load) => sheet(frames, columns, width, out, async (i) => [await load(i)]));
}

/** Pairs of pictures: another film on the left, this one on the right. */
export async function compare(project: string, film: string, frames: readonly number[], out: string, columns = 2, width = 640): Promise<void> {
  const paint = await painter(project, frames, 1);
  await reading(film, frames, (load) =>
    sheet(frames, columns, width, out, async (i) => {
      let copy: Canvas | undefined;
      await paint(frames[i], (canvas) => {
        copy = createCanvas(canvas.width, canvas.height);
        copy.getContext("2d").drawImage(canvas, 0, 0);
      });
      return [await load(i), copy!];
    }, 2));
}
