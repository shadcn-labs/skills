export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Progress of `frame` through [start, end], clamped to 0..1. */
export const progress = (frame: number, start: number, end: number): number =>
  clamp((frame - start) / (end - start));

export type Ease = (t: number) => number;
export const easeOut: Ease = (t) => 1 - (1 - t) ** 3;
