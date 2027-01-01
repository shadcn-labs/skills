/** Node-only plumbing: a Skia-backed canvas, and fonts and pictures from disk. */
import { readFileSync } from "node:fs";
import { createCanvas, loadImage, Path2D as SkiaPath, type Canvas } from "@napi-rs/canvas";
import { resolve } from "node:path";
import { loadArt } from "../brand/art.ts";
import { checkBrief } from "../brand/check.ts";
import { brief, projectRoot, setBrief, type BrandFont, type Brief } from "../brand/brand.ts";
import type { Picture } from "./pictures.ts";
import { installPlatform } from "./platform.ts";
import { HEIGHT, Stage, WIDTH } from "./stage.ts";
import { FONT_FILES, registerFont, type FontName } from "./type.ts";

/** What comes with the engine. */
const own = new URL("../../assets/fonts/", import.meta.url);

/** The frames of the clips are unpacked once per project; see cli/clips.ts. */
const placeOf = (path: string): string => resolve(projectRoot(), path.startsWith("clips/") ? ".cache" : "pictures", path);

const bytesOf = (file: string | URL): ArrayBuffer => {
  const bytes = readFileSync(file);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer;
};

/** The canvas and the fonts. A face of the brand is set so large that its small letters are as tall as the film's. */
function loadAssets(): void {
  installPlatform({
    canvas: (width, height) => createCanvas(width, height) as unknown as HTMLCanvasElement,
    path: (data) => new SkiaPath(data) as unknown as Path2D,
    picture: async (path) => (await loadImage(readFileSync(placeOf(path)))) as unknown as Picture,
  });
  const brands = brief().brand.fonts ?? {};
  const names = Object.keys(FONT_FILES) as FontName[];
  for (const name of names.toSorted((a, b) => Number(b.startsWith("film-")) - Number(a.startsWith("film-")))) {
    const file = brands[name as BrandFont];
    const like = ["regular", "medium", "semibold"].includes(name) ? (`film-${name}` as FontName) : undefined;
    registerFont(name, bytesOf(file ? resolve(projectRoot(), file) : new URL(FONT_FILES[name], own)), like);
  }
}

/** The brief of a project; it throws with a list of all that is missing. */
export function readBrief(root: string): Brief {
  const brief = JSON.parse(readFileSync(resolve(root, "brief.json"), "utf8")) as Brief;
  checkBrief(brief, root);
  return brief;
}

/**
 * Everything a scene may ask for. Call it once per process or worker, before the first frame: the scenes lay out their
 * words when they are loaded.
 */
export async function loadProject(folder: string): Promise<void> {
  const root = resolve(folder);
  setBrief(readBrief(root), root);
  loadAssets();
  await loadArt();
}

/** A stage in film coordinates (1920x1080), rasterised at `scale`. */
export function openStage(scale = 1): { canvas: Canvas; stage: Stage } {
  const canvas = createCanvas(Math.round(WIDTH * scale), Math.round(HEIGHT * scale));
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  return { canvas, stage: new Stage(ctx as unknown as CanvasRenderingContext2D) };
}
