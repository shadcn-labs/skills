/**
 * The film is blue all over: sky, dots, shadows, ink. Every one of its blues goes through here and comes out in the hue of
 * the brand, as light as it was and as strong in proportion, so that the light of the film stays the same. What is not
 * blue stays as it is.
 */
import { brief } from "./brand.ts";

type Lch = readonly [l: number, c: number, h: number];

const toLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toCode = (v: number): number => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function toLch([red, green, blue]: readonly number[]): Lch {
  const [r, g, b] = [red, green, blue].map((v) => toLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, bb), ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360];
}

function linearOf([light, chroma, hue]: Lch): number[] {
  const [a, b] = [chroma * Math.cos((hue * Math.PI) / 180), chroma * Math.sin((hue * Math.PI) / 180)];
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** Less colourful until a screen can show it. */
function toRgb([l, c, h]: Lch): number[] {
  let chroma = c;
  let rgb = linearOf([l, chroma, h]);
  while (chroma > 0.001 && rgb.some((v) => v < -0.0005 || v > 1.0005)) rgb = linearOf([l, (chroma *= 0.96), h]);
  return rgb.map((v) => Math.round(255 * toCode(Math.min(1, Math.max(0, v)))));
}

const rgbOf = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The blue that the whole film is mixed from. */
const FILM: Lch = toLch(rgbOf("#3b7ff4"));
const BLUES = { from: 215, to: 300 } as const;
/** Greys have a trace of blue as well, but no more than this is no colour. */
const GREY = 0.0025;

/** Tints from this lightness on may be lifted, so much of the way to nearly white. */
const LIFT = { from: 0.8, to: 0.985, most: 0.55 } as const;

const known = new Map<string, number[]>();

function shifted(rgb: readonly number[]): number[] {
  const key = rgb.join();
  const found = known.get(key);
  if (found) return found;
  const [l, c, h] = toLch(rgb);
  let made = [...rgb];
  if (c > GREY && h > BLUES.from && h < BLUES.to) {
    const [accentL, accentC, accentH] = toLch(rgbOf(brief().brand.accent));
    // Pale tints keep their lightness, or the sky would change; the full accent becomes exactly the brand's.
    const share = Math.min(1, c / FILM[1]);
    // Only a light accent such as yellow lifts them: a yellow as dark as the film's sky is khaki.
    const lift = l > LIFT.from ? (LIFT.to - l) * LIFT.most * Math.min(1, Math.max(0, (accentL - 0.66) / 0.18)) : 0;
    made = toRgb([l + lift + (accentL - FILM[0]) * share ** 1.5, c * (accentC / FILM[1]), accentH + (h - FILM[2]) * 0.6]);
  }
  known.set(key, made);
  return made;
}

/** A `#rrggbb` colour of the film, in the brand's hue. */
export const tone = (hex: string): string => `#${shifted(rgbOf(hex)).map((v) => v.toString(16).padStart(2, "0")).join("")}`;

/** The same for a colour with an alpha channel. */
export const toneA = (red: number, green: number, blue: number, alpha: number): string => `rgba(${shifted([red, green, blue]).join(", ")}, ${alpha})`;

/** The accent on a dark picture: no darker than the blue of the film, or it could not be read there. */
export function accentOnDark(): string {
  const [l, c, h] = toLch(rgbOf(brief().brand.accent));
  return `#${toRgb([Math.max(l, FILM[0] + 0.04), c, h]).map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Text and signs on the accent: white, unless the brand's colour is too light for it. */
export const onAccent = (): string => brief().brand.onAccent ?? (toLch(rgbOf(brief().brand.accent))[0] > 0.76 ? "#111114" : "#ffffff");
