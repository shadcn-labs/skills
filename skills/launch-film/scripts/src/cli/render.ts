/**
 * Renders the picture. Workers paint frames in any order; the main thread puts them back in order and feeds one encoder.
 * Frames depend on nothing but their number, so the worker count never changes a pixel.
 */
import { availableParallelism, totalmem } from "node:os";
import { Worker } from "node:worker_threads";
import { HEIGHT, WIDTH } from "../engine/stage.ts";
import { FPS } from "../film.ts";
import { openEncoder, type Quality } from "../media/index.ts";
import type { Order, Painted } from "./render-worker.ts";

/** One for each core but one, as long as each has this much memory: a machine that swaps is slower than one that waits. */
const MEMORY = 1.6 * 2 ** 30;
const WORKERS = Math.max(1, Math.min(availableParallelism() - 1, Math.floor(totalmem() / MEMORY)));

export interface RenderOptions extends Order {
  readonly out: string;
  readonly from: number;
  readonly to: number;
  readonly quality: Quality;
  readonly workers?: number;
}

export async function render({ project, scale, out, from, to, quality, workers: count = WORKERS }: RenderOptions): Promise<void> {
  const started = performance.now();
  const encoder = openEncoder(out, { width: Math.round(WIDTH * scale), height: Math.round(HEIGHT * scale), fps: FPS, quality });
  /** Frames the workers may run ahead of the encoder. It bounds memory: a frame at scale 1 is 8 MB. */
  const ahead = count * 2;
  const painted = new Map<number, Uint8Array>();
  const idle: Worker[] = [];
  let next = from;
  let written = from;
  /** Settles whenever a frame arrives, or a worker fails. */
  let turn = Promise.withResolvers<void>();
  /** Kept apart from `turn`, which a frame may have settled already when a worker fails. */
  let failure: unknown;

  const assign = (): void => {
    while (idle.length > 0 && next < to && next < written + ahead) idle.pop()!.postMessage(next++);
  };
  const workers = Array.from({ length: count }, () => {
    const worker = new Worker(new URL("./render-worker.ts", import.meta.url), { workerData: { project, scale } satisfies Order });
    worker.on("message", ({ frame, pixels }: Painted) => {
      painted.set(frame, pixels);
      idle.push(worker);
      assign();
      turn.resolve();
    });
    worker.on("error", (error) => {
      failure ??= error;
      turn.resolve();
    });
    return worker;
  });
  idle.push(...workers);
  assign();
  try {
    while (written < to) {
      if (failure) throw failure;
      const pixels = painted.get(written);
      if (!pixels) {
        await turn.promise;
        turn = Promise.withResolvers();
        continue;
      }
      painted.delete(written);
      await encoder.write(pixels);
      written++;
      if ((written - from) % 200 === 0) console.log(`${written - from}/${to - from} frames`);
      assign();
    }
    await encoder.finish();
  } catch (error) {
    await encoder.abandon();
    throw error;
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()));
  }
  console.log(`${out}: ${to - from} frames in ${((performance.now() - started) / 1000).toFixed(1)} s, ${encoder.name}`);
}
