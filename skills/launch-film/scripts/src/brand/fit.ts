/**
 * The film was measured with its own words in it. These tools put other words in the same places: a line keeps its middle,
 * its edge or its gap, and a movement keeps its timing while the way it goes is stretched to the new widths.
 */
import { measure, type FontName } from "../engine/type.ts";

export interface Set {
  readonly font: FontName;
  readonly size: number;
  readonly tracking?: number;
}

export const widthOf = ({ font, size, tracking = 0 }: Set, text: string): number => measure(font, text, tracking) * size;

const FILM_FACES: Readonly<Partial<Record<FontName, FontName>>> = { regular: "film-regular", medium: "film-medium", semibold: "film-semibold" };

/** The width a line has in the face that the film was measured with; the small print has the same one in every film. */
export const filmWidth = ({ font, size, tracking = 0 }: Set, text: string): number =>
  measure(FILM_FACES[font] ?? font, text, tracking) * size;

/** How much smaller a line has to be to stay within `most`. */
export const shrink = (width: number, most: number): number => Math.min(1, most / Math.max(1, width));

/**
 * A value on its way between places, `[in the film, here]`, sorted by the first. Between two places it is stretched; beyond
 * the outer ones it goes on at the film's own scale.
 */
export function remap(value: number, places: ReadonlyArray<readonly [film: number, here: number]>): number {
  const sorted = [...places].sort((a, b) => a[0] - b[0]);
  const [first, last] = [sorted[0], sorted[sorted.length - 1]];
  if (value <= first[0]) return value - first[0] + first[1];
  if (value >= last[0]) return value - last[0] + last[1];
  const next = sorted.findIndex(([film]) => film > value);
  const [[f0, h0], [f1, h1]] = [sorted[next - 1], sorted[next]];
  return h0 + ((h1 - h0) * (value - f0)) / (f1 - f0);
}

/** A piece of a line as it stands in the film: its words and where they start. What it does not say, the line does. */
export interface Piece extends Partial<Set> {
  readonly text: string;
  readonly x: number;
}

export interface Relaid {
  /** Where each piece starts, how wide it is, and how large the type is set, as a share of the film's. */
  readonly at: readonly number[];
  readonly widths: readonly number[];
  readonly scale: number;
  readonly left: number;
  readonly right: number;
  /** The two ends of the line in the film. */
  readonly film: { readonly left: number; readonly right: number };
}

interface Room {
  /** What stays where it is in the film. */
  readonly hold?: "left" | "middle" | "right";
  /** The widest the line may get; longer ones are set smaller. */
  readonly most?: number;
  /** The size is given by another line. */
  readonly scale?: number;
}

/** Puts new words in the place of a line of the film, piece for piece, with the gaps that it has there. */
export function relay(set: Set, film: readonly Piece[], here: readonly string[], { hold = "middle", most = Infinity, scale }: Room = {}): Relaid {
  const before = film.map((piece) => filmWidth({ ...set, ...piece }, piece.text));
  const natural = film.map((piece, i) => widthOf({ ...set, ...piece }, here[i]));
  const gaps = film.map((piece, i) => (i ? piece.x - film[i - 1].x - before[i - 1] : 0));
  const total = [...natural, ...gaps].reduce((sum, w) => sum + w, 0);
  const k = scale ?? shrink(total, most);
  const ends = { left: film[0].x, right: film[film.length - 1].x + before[film.length - 1] };
  const width = total * k;
  const left = hold === "left" ? ends.left : hold === "right" ? ends.right - width : (ends.left + ends.right - width) / 2;
  let pen = left;
  const at = natural.map((w, i) => {
    const start = pen + gaps[i] * k;
    pen = start + w * k;
    return start;
  });
  return { at, widths: natural.map((w) => w * k), scale: k, left, right: left + width, film: ends };
}

/** Lines that belong together are set in one size, the one that the longest of them needs. */
export function relayRows(set: Set, film: ReadonlyArray<readonly Piece[]>, here: ReadonlyArray<readonly string[]>, most: number): readonly Relaid[] {
  const scale = Math.min(...film.map((row, i) => relay(set, row, here[i], { most }).scale));
  return film.map((row, i) => relay(set, row, here[i], { scale }));
}

/** The same for a line of one piece. */
export function refit(set: Set, film: Piece, here: string, room?: Room): { readonly x: number; readonly size: number; readonly width: number; readonly grown: number } {
  const { at: [x], widths: [width], scale, film: { left, right } } = relay(set, [film], [here], room);
  return { x, size: (film.size ?? set.size) * scale, width, grown: width - (right - left) };
}
