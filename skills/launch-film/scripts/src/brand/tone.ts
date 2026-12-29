/**
 * The film is blue all over: sky, dots, shadows, ink. Every one of its blues goes through here and comes out as the brand's
 * own colour in that place. Pale blues lie between the page and the sky of the brand, stronger ones between its panel and its
 * accent, dark ones between its ink and its accent. What is not blue stays as it is.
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
const hexOf = (rgb: readonly number[]): string => `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const lch = (hex: string): Lch => toLch(rgbOf(hex));

/** Mixed as light looks, not round the circle of hues: between white and a colour nothing third may come up. */
function between([l0, c0, h0]: Lch, [l1, c1, h1]: Lch, share: number): Lch {
  const t = Math.min(1, Math.max(0, share));
  const flat = (c: number, h: number): readonly [number, number] => [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
  const [[a0, b0], [a1, b1]] = [flat(c0, h0), flat(c1, h1)];
  const [a, b] = [a0 + (a1 - a0) * t, b0 + (b1 - b0) * t];
  return [l0 + (l1 - l0) * t, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
}

const { accent: ACCENT, onAccent: ON_ACCENT, theme = {} } = brief().brand;
const WHITE: Lch = [1, 0, 0];
const mixed = (share: number): string => hexOf(toRgb(between(WHITE, lch(ACCENT), share)));

/** The page of the brand, its text, the colour beside its accent and its darkest one. */
export const PAPER = theme.paper ?? "#f7f7f8";
export const INK = theme.ink ?? "#0a0a0c";
export const SECOND = theme.second ?? INK;
export const NIGHT = theme.night ?? "#131316";
const SKY = theme.sky ?? mixed(0.24);
export const PANEL = theme.panel ?? mixed(0.2);

/** Text and signs on a colour: white, unless that is too light for it. */
const on = (hex: string): string => (lch(hex)[0] > 0.74 ? INK : "#ffffff");
export const onAccent = (): string => ON_ACCENT ?? on(ACCENT);
export const onSecond = (): string => on(SECOND);

/** The film's own accent, how colourful its deepest sky is, and how light its pale blues are for how colourful they are. */
const FILM: Lch = lch("#3b7ff4");
const FILM_SKY = 0.031;
/** The least colourful of its pale blues, which is the page itself. */
const FILM_PAPER = 0.005;
const PALE = { from: 0.955, falls: 2.05 } as const;
const BLUES = { from: 195, to: 325 } as const;
/** Greys have a trace of blue as well, but no more than this is no colour. */
const GREY = 0.0025;
/** Darker than this, a blue of the film is ink that is not dry. */
const DARK = 0.44;

/** From a tint on, a colour that is stronger than the sky has gone over to the panel, by so much more colour. */
const OVER = 0.02;

const [page, sky, panel, full, ink] = [PAPER, SKY, PANEL, ACCENT, INK].map(lch) as [Lch, Lch, Lch, Lch, Lch];
const known = new Map<string, number[]>();

function themed([l, c]: Lch): Lch {
  if (l < DARK) return between(ink, full, c / FILM[1]);
  if (c <= FILM_SKY) {
    const made = between(page, sky, (c - FILM_PAPER) / (FILM_SKY - FILM_PAPER));
    // A grey blue that is darker than the sky has in that place is a line or a dot, and stays that much darker.
    return [made[0] + Math.min(0, l - (PALE.from - PALE.falls * c) + 0.02), made[1], made[2]];
  }
  const share = (c - FILM_SKY) / (FILM[1] - FILM_SKY);
  const made = between(between(sky, panel, (c - FILM_SKY) / OVER), full, share);
  return [made[0] + Math.min(0, l - (0.89 + (FILM[0] - 0.89) * Math.min(1, share)) + 0.03) * 0.8, made[1], made[2]];
}

function shifted(rgb: readonly number[]): number[] {
  const key = rgb.join();
  const found = known.get(key);
  if (found) return found;
  const color = toLch(rgb);
  const blue = color[1] > GREY && color[2] > BLUES.from && color[2] < BLUES.to;
  const made = blue ? toRgb(themed(color)) : [...rgb];
  known.set(key, made);
  return made;
}

/** A `#rrggbb` colour of the film, as the brand has it. */
export const tone = (hex: string): string => hexOf(shifted(rgbOf(hex)));

/** The same for a colour with an alpha channel. */
export const toneA = (red: number, green: number, blue: number, alpha: number): string => `rgba(${shifted([red, green, blue]).join(", ")}, ${alpha})`;

/** The darkest colour of the brand as a shade. */
export const nightA = (alpha: number): string => `rgba(${rgbOf(NIGHT).join(", ")}, ${alpha})`;

/** The accent as writing on the sky: a yellow has to be darker than itself there. */
export const WET = hexOf(toRgb([Math.min(full[0], sky[0] - 0.22), full[1], full[2]]));

/** The accent as writing on a dark picture: no darker than the blue of the film, or it could not be read there. */
export const accentOnDark = (): string => hexOf(toRgb([Math.max(full[0], FILM[0] + 0.04), full[1], full[2]]));
