/**
 * Photographs and clips. A scene names what it needs for a frame, the film fetches that, and only then paints:
 * painting itself never waits.
 */
import { platform } from "./platform.ts";

export type Picture = CanvasImageSource & { readonly width: number; readonly height: number };

/** Frames of clips that stay in memory; stills stay for good. */
const CLIP_FRAMES = 12;

const stills = new Map<string, Picture>();
const frames = new Map<string, Picture>();

const shelfFor = (path: string): Map<string, Picture> => (path.startsWith("clips/") ? frames : stills);

/** The path of one frame of a clip, for `fetchPictures` and `picture`. */
export const clipFrame = (clip: string, index: number): string => `clips/${clip}/${String(index).padStart(5, "0")}.png`;

export async function fetchPictures(paths: readonly string[]): Promise<void> {
  await Promise.all(
    paths.map(async (path) => {
      const shelf = shelfFor(path);
      const picture = shelf.get(path) ?? (await platform().picture(path));
      // Taken out and put back, so that the frame used longest ago is always the first one.
      shelf.delete(path);
      shelf.set(path, picture);
    }),
  );
  while (frames.size > CLIP_FRAMES) frames.delete(frames.keys().next().value!);
}

export function picture(path: string): Picture {
  const found = shelfFor(path).get(path);
  if (!found) throw new Error(`"${path}" was not fetched: name it in the scene's \`pictures\``);
  return found;
}
