/** What Node and a browser make differently. Everything else in the film is the same code in both. */
import type { Picture } from "./pictures.ts";

export interface Platform {
  /** A transparent canvas of this many pixels. */
  readonly canvas: (width: number, height: number) => HTMLCanvasElement;
  /** A path from SVG path data. */
  readonly path: (data: string) => Path2D;
  /** A picture from `assets/pictures`, or one frame of an unpacked clip. */
  readonly picture: (path: string) => Promise<Picture>;
}

let current: Platform | undefined;

export const installPlatform = (platform: Platform): void => {
  current = platform;
};

export function platform(): Platform {
  if (!current) throw new Error("no platform installed: call loadAssets() first");
  return current;
}
