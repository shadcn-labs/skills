/** `node src/cli.ts <command> <project> ...`; without a command it lists them. */
import { existsSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { unpackClips } from "./cli/clips.ts";
import { makeProps } from "./cli/props.ts";
import { render } from "./cli/render.ts";
import { sound } from "./cli/sound.ts";
import { compare, contactSheet, parseFrames, stills } from "./cli/stills.ts";
import { readBrief } from "./engine/node.ts";
import { FPS, FRAMES } from "./film.ts";
import { cutOutPeople, describeBackend, extractFrames, mux, type Quality } from "./media/index.ts";

const HELP = `node src/cli.ts <command> <project> [options]

  film     the whole film: picture, sound and a contact sheet
             --draft             half the size, and quick to encode
             --scale 2           4K
             --music track.mp3   your own music in the place of the band
             --workers 3         how many frames are painted at a time
  still    frames as PNG: still <project> 120 300:360:10 [--out folder --scale 1]
  compare  another film beside this one: compare <project> 0:2064:40 --with other.mp4 [--out sheet.jpg --columns 2]
  sound    the soundtrack alone [--stems --music track.mp3]
  props    make the 3D pictures out of props.json, with Baku [--draft --only charm-chain,icons]
  frames   unpack a video: frames <video.mp4> <folder> [--fps 24]
  cut-out  find the people in a clip: cut-out <clip.mp4> <matte.mp4> (macOS)
  doctor   what encodes and decodes on this machine`;

/** What went wrong is for people to read; where in the code is not. */
process.on("uncaughtException", (error) => {
  console.error(process.env.DEBUG ? error : error.message);
  process.exit(1);
});

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string" },
    scale: { type: "string" },
    draft: { type: "boolean", default: false },
    music: { type: "string" },
    stems: { type: "boolean", default: false },
    with: { type: "string" },
    columns: { type: "string", default: "2" },
    fps: { type: "string" },
    only: { type: "string" },
    workers: { type: "string" },
  },
});
const [command, target, ...rest] = positionals;

/** A number that was asked for, or nothing. */
function amount(name: "scale" | "workers" | "columns" | "fps"): number | undefined {
  const text = values[name];
  if (text === undefined) return undefined;
  const value = Number(text);
  if (!(value > 0) || ((name === "workers" || name === "columns") && !Number.isInteger(value))) throw new Error(`--${name} cannot be "${text}"`);
  return value;
}

function projectAt(folder: string | undefined): string {
  if (!folder || !existsSync(join(folder, "brief.json"))) throw new Error(`"${folder ?? ""}" is not a project: it holds no brief.json`);
  const project = resolve(folder);
  readBrief(project);
  return project;
}

async function film(project: string): Promise<void> {
  const quality: Quality = values.draft ? "fast" : "best";
  const scale = amount("scale") ?? (values.draft ? 0.5 : 1);
  const [work, out] = [join(project, ".cache"), values.out ?? join(project, values.draft ? "draft.mp4" : "launch-film.mp4")];
  const picture = join(work, "picture.mp4");
  await unpackClips(project);
  await render({ project, scale, out: picture, from: 0, to: FRAMES, quality, workers: amount("workers") });
  await mux(picture, await sound({ folder: work, music: values.music }), out, FRAMES / FPS);
  rmSync(picture);
  await contactSheet(out, join(project, "review.jpg"));
  console.log(out);
}

const COMMANDS: Readonly<Record<string, () => Promise<void> | void>> = {
  film: () => film(projectAt(target)),
  still: async () => {
    const project = projectAt(target);
    await unpackClips(project);
    await stills(project, parseFrames(rest), values.out ?? join(project, "stills"), amount("scale"));
  },
  compare: async () => {
    if (!values.with) throw new Error("compare needs --with <film.mp4>");
    const project = projectAt(target);
    await unpackClips(project);
    await compare(project, values.with, parseFrames(rest), values.out ?? join(project, "compare.jpg"), amount("columns"));
  },
  sound: async () => {
    const project = projectAt(target);
    console.log(await sound({ folder: values.out ?? join(project, ".cache"), music: values.music, stems: values.stems }));
  },
  props: () => {
    if (!target) throw new Error("props needs a project folder");
    return makeProps(resolve(target), { only: values.only?.split(","), draft: values.draft });
  },
  frames: async () => {
    if (!target || !rest[0]) throw new Error("frames needs a video and a folder");
    console.log(`${(await extractFrames(target, rest[0], { fps: amount("fps") })).length} pictures`);
  },
  "cut-out": () => {
    if (!target || !rest[0]) throw new Error("cut-out needs a clip and the file for its matte");
    return cutOutPeople(target, rest[0]);
  },
  doctor: () => {
    for (const quality of ["fast", "best"] as const) console.log(`${quality}: ${describeBackend(quality)}`);
  },
};

const run = COMMANDS[command ?? ""];
if (run) {
  await run();
} else {
  console.log(HELP);
  if (command) process.exitCode = 1;
}
