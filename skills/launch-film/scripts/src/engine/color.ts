/** Red, green and blue of a `#rrggbb` colour, 0 to 255. */
export const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Straight blend of two `#rrggbb` colours. `t` may lie outside 0 to 1: the blend goes on in the same direction, as far as a screen can. */
export function mixColor(a: string, b: string, t: number): string {
  const [from, to] = [channels(a), channels(b)];
  return `#${from.map((v, i) => Math.round(Math.min(255, Math.max(0, v + (to[i] - v) * t))).toString(16).padStart(2, "0")).join("")}`;
}

/** The colour with an alpha channel, for gradients that fade to nothing. */
export const withAlpha = (hex: string, alpha: number): string => {
  const [r, g, b] = channels(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/** The sRGB curve: from a colour code to the amount of light it stands for. Both run from 0 to 1. */
export const toLight = (code: number): number => (code <= 0.04045 ? code / 12.92 : ((code + 0.055) / 1.055) ** 2.4);

/** A colour that changes over time: `[frame, "#rrggbb"]` keys, straight blends in between. */
export function colorAt(keys: ReadonlyArray<readonly [frame: number, color: string]>, frame: number): string {
  const next = keys.findIndex(([f]) => f > frame);
  if (next === 0) return keys[0][1];
  if (next < 0) return keys[keys.length - 1][1];
  const [[f0, from], [f1, to]] = [keys[next - 1], keys[next]];
  return mixColor(from, to, (frame - f0) / (f1 - f0));
}
