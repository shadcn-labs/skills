/** Paints the frame numbers it is sent and hands back raw RGBA pixels. */
import { parentPort, workerData } from "node:worker_threads";
import { loadProject, openStage } from "../engine/node.ts";
import { openFilm } from "../film.ts";

export interface Order {
  readonly project: string;
  readonly scale: number;
}

export interface Painted {
  readonly frame: number;
  readonly pixels: Uint8Array;
}

const { project, scale } = workerData as Order;
await loadProject(project);
const { canvas, stage } = openStage(scale);
const drawFrame = await openFilm();

parentPort!.on("message", async (frame: number) => {
  try {
    await drawFrame(stage, frame);
  } catch (error) {
    // Errors of the canvas lose their words on the way to the main thread; a plain one keeps them.
    throw new Error(`frame ${frame}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const pixels = Uint8Array.from(canvas.data());
  parentPort!.postMessage({ frame, pixels } satisfies Painted, [pixels.buffer]);
});
