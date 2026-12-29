/** Unpacks the clips of a project to single frames in `.cache/clips`, which is what the scenes paint with. */
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { extractFrames, probe } from "../media/index.ts";

/** What the scenes count on: how many pictures each clip holds. All of them run at 24 a second. */
const CLIPS = { train: 36, desk: 48, organizing: 17, trip: 38, doze: 73, awake: 73 } as const;
/** These show somebody cut out, with a second, grey film beside them for the transparency. */
const CUT_OUT = ["desk"];

/** A clip that has not changed since it was unpacked is left alone. */
export async function unpackClips(project: string): Promise<void> {
  const cache = join(project, ".cache/clips");
  for (const [name, length] of Object.entries(CLIPS)) {
    const file = join(project, "clips", `${name}.mp4`);
    if (!existsSync(file)) throw new Error(`${file} is missing; every film needs the clips ${Object.keys(CLIPS).join(", ")}`);
    const target = join(cache, name);
    if (existsSync(target) && statSync(target).mtimeMs > statSync(file).mtimeMs) continue;
    const { frames, fps } = await probe(file);
    if (frames < length) throw new Error(`${file} holds ${frames} pictures, but its scene needs ${length}, at 24 a second`);
    if (Math.abs(fps - 24) > 0.1) throw new Error(`${file} runs at ${fps} pictures a second; the film needs 24`);
    const matte = join(project, "clips", `${name}.matte.mp4`);
    if (CUT_OUT.includes(name) && !existsSync(matte)) throw new Error(`${matte} is missing: make it with \`cut-out\``);
    // Unpacked next door and moved into place when complete, so that a broken run never passes for a finished one.
    const unfinished = `${target}.part`;
    for (const folder of [target, unfinished]) rmSync(folder, { recursive: true, force: true });
    mkdirSync(unfinished, { recursive: true });
    await extractFrames(file, unfinished, { matte: CUT_OUT.includes(name) ? matte : undefined });
    renameSync(unfinished, target);
    console.log(`${name}: ${readdirSync(target).length} pictures`);
  }
}
