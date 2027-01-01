/** The running order. A film frame is a pure function of its number: scene lookup, then paint. */
import { fetchPictures } from "./engine/pictures.ts";
import type { Stage } from "./engine/stage.ts";

export const FPS = 60;
export const FRAMES = 2064;

export interface SceneModule {
  /** Paints one frame. `frame` is the absolute film frame and the only input. */
  readonly draw: (stage: Stage, frame: number) => void;
  /** The photographs and clip frames this frame is painted with. */
  readonly pictures?: (frame: number) => readonly string[];
}

export interface Scene {
  readonly name: string;
  /** First frame, and the frame after the last. */
  readonly from: number;
  readonly to: number;
  readonly load: () => Promise<SceneModule>;
}

export const SCENES: readonly Scene[] = [
  { name: "introducing", from: 0, to: 175, load: () => import("./scenes/introducing.ts") },
  { name: "do-more", from: 175, to: 309, load: () => import("./scenes/do-more.ts") },
  { name: "meet", from: 309, to: 424, load: () => import("./scenes/meet.ts") },
  { name: "connections", from: 424, to: 505, load: () => import("./scenes/connections.ts") },
  { name: "orbit", from: 505, to: 568, load: () => import("./scenes/orbit.ts") },
  { name: "get-things-done", from: 568, to: 641, load: () => import("./scenes/get-things-done.ts") },
  { name: "train", from: 641, to: 730, load: () => import("./scenes/train.ts") },
  { name: "break-it-down", from: 730, to: 851, load: () => import("./scenes/break-it-down.ts") },
  { name: "agents", from: 851, to: 944, load: () => import("./scenes/agents.ts") },
  { name: "work", from: 944, to: 1119, load: () => import("./scenes/work.ts") },
  { name: "browse", from: 1119, to: 1200, load: () => import("./scenes/browse.ts") },
  { name: "manage", from: 1200, to: 1320, load: () => import("./scenes/manage.ts") },
  { name: "organizing", from: 1320, to: 1361, load: () => import("./scenes/organizing.ts") },
  { name: "schedule", from: 1361, to: 1444, load: () => import("./scenes/schedule.ts") },
  { name: "limit", from: 1444, to: 1527, load: () => import("./scenes/limit.ts") },
  { name: "trip", from: 1527, to: 1621, load: () => import("./scenes/trip.ts") },
  { name: "background", from: 1621, to: 1832, load: () => import("./scenes/background.ts") },
  { name: "safeguard", from: 1832, to: 1926, load: () => import("./scenes/safeguard.ts") },
  { name: "control", from: 1926, to: 1991, load: () => import("./scenes/control.ts") },
  { name: "logo", from: 1991, to: 2064, load: () => import("./scenes/logo.ts") },
];

export const sceneAt = (frame: number): Scene => {
  const scene = SCENES.find((s) => frame >= s.from && frame < s.to);
  if (!scene) throw new RangeError(`frame ${frame} is outside the film (0-${FRAMES - 1})`);
  return scene;
};

/** Loads the scenes that hold `frames` (all of them by default) and returns the frame painter. */
export async function openFilm(frames?: readonly number[]): Promise<(stage: Stage, frame: number) => Promise<void>> {
  const wanted = frames ? new Set(frames.map(sceneAt)) : new Set(SCENES);
  const loaded = new Map(await Promise.all([...wanted].map(async (s) => [s, await s.load()] as const)));
  return async (stage, frame) => {
    const scene = loaded.get(sceneAt(frame));
    if (!scene) throw new Error(`the scene for frame ${frame} was not loaded`);
    await fetchPictures(scene.pictures?.(frame) ?? []);
    // Line styles and the like belong to a frame. The next one on this canvas starts from a clean slate.
    stage.ctx.save();
    scene.draw(stage, frame);
    stage.ctx.restore();
  };
}
