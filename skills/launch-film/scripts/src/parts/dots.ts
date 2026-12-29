/**
 * The sheet of dots that lives behind half of the film. It is one plane, larger than the picture, on which little signs
 * keep forming and dissolving; every scene looks at it through a camera of its own.
 */
import { tone } from "../brand/tone.ts";
import type { Stage } from "../engine/stage.ts";
import { HEIGHT, WIDTH } from "../engine/stage.ts";
import { CHANGES, COLUMNS, FADE, FADES, FRAMES, ORIGIN, ROWS } from "../tracks/dot-texture.ts";

export interface DotView {
  /** Distance between two dots, in film pixels. */
  pitch: number;
  /** The column and row that lie in the middle of the picture, counted from the first dot of the opening. */
  column: number;
  row: number;
  /** Where to paint, if not everywhere. */
  area?: readonly [x: number, y: number, width: number, height: number];
  alpha?: number;
  /** Leave the others out. */
  only?: "pale" | "dark";
}

/** Columns and rows were measured from the middle of pixels, not from their edges. */
const HALF_PIXEL = 0.45;
/** Every dot is a little square; its side, as a share of the pitch, and how much smaller the pale ones are. */
const SIDE = 0.24;
const PALE = -0.5;
/** The edge of a dot is soft: a pale square this much larger lies under a full one this much smaller. */
const SOFT = 0.55;
const HALO = 0.4;
const DARK = tone("#222429");
const FAINT = tone("#d3d5dc");

/** The numbers in a string of 7-bit groups. */
function* unpack(packed: string): Generator<number> {
  let value = 0;
  let shift = 0;
  for (const letter of atob(packed)) {
    const byte = letter.charCodeAt(0);
    value |= (byte & 127) << shift;
    shift += 7;
    if (byte & 128) continue;
    yield value;
    value = shift = 0;
  }
}

/** Which dots are dark, one byte for each, frame by frame. */
function readSheets(): readonly Uint8Array[] {
  const sheets: Uint8Array[] = [];
  let sheet = new Uint8Array(ROWS * COLUMNS);
  let place = -1;
  for (const distance of unpack(CHANGES)) {
    if (distance === 0) {
      sheets.push(sheet);
      sheet = sheet.slice();
      place = -1;
    } else {
      place += distance;
      sheet[place] ^= 1;
    }
  }
  return sheets;
}

/** For each place, the frames on which the dot there begins to fade. */
function readFades(): ReadonlyMap<number, readonly number[]> {
  const fades = new Map<number, number[]>();
  const numbers = [...unpack(FADES)];
  let place = 0;
  for (let i = 0; i < numbers.length; i += 2) {
    place += numbers[i];
    const starts = fades.get(place) ?? [];
    starts.push(numbers[i + 1] - FADE);
    fades.set(place, starts);
  }
  return fades;
}

let texture: { sheets: readonly Uint8Array[]; fades: ReadonlyMap<number, readonly number[]> } | undefined;

/** How dark the dot at a place is, from 0 to 1. */
function darkness(frame: number, row: number, column: number): number {
  texture ??= { sheets: readSheets(), fades: readFades() };
  if (row < 0 || row >= ROWS || column < 0 || column >= COLUMNS) return 0;
  const place = row * COLUMNS + column;
  if (!texture.sheets[frame][place]) return 0;
  const start = texture.fades.get(place)?.find((from) => frame >= from && frame <= from + FADE);
  return start === undefined ? 1 : 1 - (frame - start) / FADE;
}

export function drawDots(stage: Stage, time: number, { pitch, column, row, area = [0, 0, WIDTH, HEIGHT], alpha = 1, only }: DotView): void {
  const frame = Math.min(FRAMES - 1, Math.max(0, Math.round(time)));
  const { ctx } = stage;
  const [left, top, width, height] = area;
  const side = pitch * SIDE;
  const half = side / 2;
  const x = (c: number): number => WIDTH / 2 + HALF_PIXEL + (c - ORIGIN.column - column) * pitch;
  const y = (r: number): number => HEIGHT / 2 + HALF_PIXEL + (r - ORIGIN.row - row) * pitch;
  const first = (edge: number, origin: number, middle: number, center: number): number =>
    Math.ceil((edge - center - half) / pitch + origin + middle);
  const [c0, c1] = [first(left, ORIGIN.column, column, WIDTH / 2), first(left + width + side, ORIGIN.column, column, WIDTH / 2)];
  const [r0, r1] = [first(top, ORIGIN.row, row, HEIGHT / 2), first(top + height + side, ORIGIN.row, row, HEIGHT / 2)];
  stage.within((path) => path.rect(...area), () => {
    /** The dots of each degree of darkness are painted together; 0 stands for the pale ones, which lie under the others. */
    const groups = new Map<number, [x: number, y: number][]>([[0, []]]);
    for (let r = r0; r < r1; r++) {
      for (let c = c0; c < c1; c++) {
        const dark = darkness(frame, r, c);
        const corner: [number, number] = [x(c) - half, y(r) - half];
        if (dark < 1 && only !== "dark") groups.get(0)!.push(corner);
        if (dark === 0 || only === "pale") continue;
        const group = groups.get(dark);
        if (group) group.push(corner);
        else groups.set(dark, [corner]);
      }
    }
    for (const [dark, corners] of groups) {
      ctx.fillStyle = dark ? DARK : FAINT;
      for (const [edge, strength] of [[SOFT, HALO], [-SOFT, 1]]) {
        const grown = dark ? edge : edge + PALE;
        ctx.beginPath();
        for (const [cx, cy] of corners) ctx.rect(cx - grown / 2, cy - grown / 2, side + grown, side + grown);
        stage.faded(alpha * strength * (dark || 1), () => ctx.fill());
      }
    }
  });
}

const SPARSE = { pitch: 96.755, side: 3.15, color: tone("#adb1c2") } as const;

/** A few dots far apart, in even rows round the middle of the picture. */
export function drawSparseDots({ ctx }: Stage, zoom: number): void {
  const pitch = SPARSE.pitch * zoom;
  const side = SPARSE.side * zoom;
  const reach = Math.ceil(WIDTH / 2 / pitch);
  ctx.beginPath();
  for (let r = -reach; r < reach; r++) {
    for (let c = -reach; c < reach; c++) {
      ctx.rect(WIDTH / 2 + HALF_PIXEL + (c + 0.5) * pitch - side / 2, HEIGHT / 2 + (r + 0.5) * pitch - side / 2, side, side);
    }
  }
  ctx.fillStyle = SPARSE.color;
  ctx.fill();
}
