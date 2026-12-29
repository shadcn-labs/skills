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
  await drawFrame(stage, frame);
  const pixels = Uint8Array.from(canvas.data());
  parentPort!.postMessage({ frame, pixels } satisfies Painted, [pixels.buffer]);
});
