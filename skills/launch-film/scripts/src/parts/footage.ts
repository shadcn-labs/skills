/** Filmed pictures under the graphics: clips of 24 pictures a second that keep running at their own speed. */
import { clipFrame, picture, type Picture } from "../engine/pictures.ts";
import { platform } from "../engine/platform.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";

const CLIP_FPS = 24;
const FILM_FPS = 60;

export interface Clip {
  /** Name of the file in `assets/clips`, without its ending. */
  name: string;
  /** The frame of the film that shows the first picture. */
  start: number;
  /** How many pictures there are; the last one stays. */
  length: number;
}

/** The picture of a clip that belongs to a frame of the film. */
export const pictureOf = ({ name, start, length }: Clip, frame: number): string => {
  const index = Math.min(length - 1, Math.max(0, Math.floor(((frame - start) * CLIP_FPS) / FILM_FPS + 1e-6)));
  return clipFrame(name, index);
};

/** Where a camera looks: the middle of the clip goes to (x, y), `size` times as large and turned by `lean` degrees. */
export interface View {
  x: number;
  y: number;
  size: number;
  lean?: number;
}

/** Where a clip does not reach the edge of the frame, its outermost pixels go on for so far. */
const FURTHER = 110;
const spans = (pixels: number, length: number) =>
  [[0, 1, 0, FURTHER], [0, pixels, FURTHER, length], [pixels - 1, 1, FURTHER + length, FURTHER]] as const;

let board: HTMLCanvasElement | undefined;

/** A clip and its border as one picture. Painted side by side they would show a seam wherever the camera stands between two pixels. */
function bordered(image: Picture): HTMLCanvasElement {
  board ??= platform().canvas(WIDTH + 2 * FURTHER, HEIGHT + 2 * FURTHER);
  const ctx = board.getContext("2d")!;
  ctx.clearRect(0, 0, board.width, board.height);
  for (const [left, width, toLeft, toWidth] of spans(image.width, WIDTH))
    for (const [top, height, toTop, toHeight] of spans(image.height, HEIGHT)) ctx.drawImage(image, left, top, width, height, toLeft, toTop, toWidth, toHeight);
  return board;
}

/** Paints a clip as a camera sees it, with a border made of its outermost pixels. */
export function drawView(stage: Stage, clip: Clip, frame: number, { x, y, size, lean = 0 }: View): void {
  const image = bordered(picture(pictureOf(clip, frame)));
  stage.at(x, y, size, () => stage.ctx.drawImage(image, -image.width / 2, -image.height / 2), lean);
}
