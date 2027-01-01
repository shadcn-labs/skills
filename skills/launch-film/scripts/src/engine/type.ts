import opentype from "opentype.js";

/**
 * Inter sets the small print, and all of a film that brings no fonts of its own. Patchwork Grotesk is the face that the
 * film was measured in: as `film-*` it says how wide a line used to be, and holds no letters but the ones that takes.
 */
export const FONT_FILES = {
  regular: "Inter-Regular.woff",
  medium: "Inter-Medium.woff",
  semibold: "Inter-SemiBold.woff",
  small: "Inter-Regular.woff",
  smallMedium: "Inter-Medium.woff",
  smallSemibold: "Inter-SemiBold.woff",
  mono: "GeistMono-Regular.woff",
  hand1: "GreatVibes-Regular.ttf",
  hand2: "Italianno-Regular.ttf",
  hand3: "PinyonScript-Regular.ttf",
  "film-regular": "Patchwork-Regular.ttf",
  "film-medium": "Patchwork-Medium.ttf",
  "film-semibold": "Patchwork-Semibold.ttf",
} as const satisfies Readonly<Record<string, string>>;

export type FontName = keyof typeof FONT_FILES;

/** One path command in em units, y down: move, line, quadratic, cubic or close. */
type Command =
  | readonly ["M" | "L", number, number]
  | readonly ["Q", number, number, number, number]
  | readonly ["C", number, number, number, number, number, number]
  | readonly ["Z"];

export interface Glyph {
  readonly commands: readonly Command[];
  readonly advance: number;
}

const fonts = new Map<FontName, opentype.Font>();
/** How much larger a face has to be set so that its small letters are as tall as the film's. */
const fits = new Map<FontName, number>();
const glyphs = new Map<string, Glyph>();
const kerning = new Map<string, number>();

const smallLetters = (face: opentype.Font): number => face.charToGlyph("x").getBoundingBox().y2 / face.unitsPerEm;

/** With `like`, the face is set at the size at which its small letters match those of that one. */
export function registerFont(name: FontName, file: ArrayBuffer, like?: FontName): void {
  const face = opentype.parse(file);
  fonts.set(name, face);
  fits.set(name, like ? smallLetters(fontOf(like)) / smallLetters(face) : 1);
}

/** The face that draws a letter: the film's own steps in for what another lacks. */
const faceFor = (font: FontName, char: string): FontName =>
  char !== " " && fontOf(font).charToGlyphIndex(char) === 0 && fontOf("small").charToGlyphIndex(char) !== 0 ? "small" : font;

function fontOf(name: FontName): opentype.Font {
  const face = fonts.get(name);
  if (!face) throw new Error(`font "${name}" is not registered`);
  return face;
}

export function glyph(font: FontName, char: string): Glyph {
  const key = font + char;
  const cached = glyphs.get(key);
  if (cached) return cached;
  const used = faceFor(font, char);
  const face = fontOf(used);
  const source = face.charToGlyph(char);
  const fit = fits.get(used) ?? 1;
  const commands = source.getPath(0, 0, fit).commands.map((c): Command => {
    switch (c.type) {
      case "M": case "L": return [c.type, c.x, c.y];
      case "Q": return ["Q", c.x1, c.y1, c.x, c.y];
      case "C": return ["C", c.x1, c.y1, c.x2, c.y2, c.x, c.y];
      default: return ["Z"];
    }
  });
  const made = { commands, advance: ((source.advanceWidth ?? 0) / face.unitsPerEm) * fit };
  glyphs.set(key, made);
  return made;
}

/** How far the second of two letters moves from its usual place, in em. */
export function kern(font: FontName, left: string, right: string): number {
  if (!left) return 0;
  const key = `${font}${left}${right}`;
  const cached = kerning.get(key);
  if (cached !== undefined) return cached;
  const face = fontOf(font);
  const made = (face.getKerningValue(face.charToGlyph(left), face.charToGlyph(right)) / face.unitsPerEm) * (fits.get(font) ?? 1);
  kerning.set(key, made);
  return made;
}

/** Width of a line in units of its font size. `tracking` is extra space per glyph, in em. */
export const measure = (font: FontName, text: string, tracking = 0): number => {
  let width = 0;
  let previous = "";
  for (const char of text) {
    width += kern(font, previous, char) + glyph(font, char).advance + tracking;
    previous = char;
  }
  return width - (text ? tracking : 0);
};
