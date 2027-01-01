/**
 * Pictures and sound in and out of files.
 *
 * The operating system's own media library does the work where there is one, ffmpeg does it on Linux and wherever the
 * system cannot. `LAUNCH_FILM_MEDIA=native|ffmpeg` insists on one of them, `LAUNCH_FILM_ENCODER=<name>` on an encoder of
 * ffmpeg's. Whoever did it, the result is counted before it gets its name: a bad encode never passes for a finished one.
 */
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { ffmpeg, hasFfmpeg } from "./ffmpeg.ts";
import { cutOut, native, obstacle } from "./native.ts";
import { feed } from "./process.ts";
import { conform, decodeHere, RATE } from "./sound.ts";
import type { Backend, Encoder, FrameOptions, Library, Probe, Quality, VideoOptions } from "./types.ts";

export type { Backend, Encoder, FrameOptions, Probe, Quality, VideoOptions } from "./types.ts";
export { RATE } from "./sound.ts";

const NO_FFMPEG = "ffmpeg and ffprobe are not on the PATH";

let picked: Backend | undefined;

/** Which library does the work in this process. */
export function backend(): Backend {
  if (picked) return picked;
  const wish = process.env.LAUNCH_FILM_MEDIA || (process.env.LAUNCH_FILM_ENCODER ? "ffmpeg" : undefined);
  if (wish === "native") {
    const reason = obstacle();
    if (reason) throw new Error(`LAUNCH_FILM_MEDIA=native, but ${reason}`);
    return (picked = "native");
  }
  if (wish === "ffmpeg") {
    if (!hasFfmpeg()) throw new Error(`ffmpeg was asked for, but ${NO_FFMPEG}`);
    return (picked = "ffmpeg");
  }
  if (wish) throw new Error(`LAUNCH_FILM_MEDIA is "${wish}"; it can be "native" or "ffmpeg"`);
  const reason = obstacle();
  if (!reason) return (picked = "native");
  if (!hasFfmpeg()) throw new Error(`Nothing here can read or write video: ${reason}, and ${NO_FFMPEG}`);
  if (process.platform !== "linux") console.error(`Using ffmpeg: ${reason}`);
  return (picked = "ffmpeg");
}

const library = (): Library => (backend() === "native" ? native : ffmpeg);

/** The library and encoder in use, for people: "VideoToolbox (Apple M3)", "ffmpeg libx264". */
export const describeBackend = (quality: Quality = "best"): string => library().describe(quality);

/**
 * Reads a file. What the system cannot open, WebM for one, ffmpeg gets to try, unless `LAUNCH_FILM_MEDIA` forbids it.
 */
async function reading<T>(read: (from: Library) => Promise<T>): Promise<T> {
  if (library() === ffmpeg) return read(ffmpeg);
  try {
    return await read(native);
  } catch (error) {
    if (process.env.LAUNCH_FILM_MEDIA || !hasFfmpeg()) throw error;
    return read(ffmpeg);
  }
}

/**
 * A folder of its own beside `file` to write it in. The file only gets its place if all went well, and whatever else
 * was left in the folder goes with it: AVFoundation, for one, forgets a copy of every film it has put the index in
 * front of.
 */
function workshop(file: string): { readonly unfinished: string; keep(): void; clear(): void } {
  const target = resolve(file);
  mkdirSync(dirname(target), { recursive: true });
  const folder = mkdtempSync(join(dirname(target), ".part-"));
  const unfinished = join(folder, "film.mp4");
  return {
    unfinished,
    keep: () => renameSync(unfinished, target),
    clear: () => rmSync(folder, { recursive: true, force: true }),
  };
}

async function whole(file: string, make: (unfinished: string) => Promise<void>): Promise<void> {
  const { unfinished, keep, clear } = workshop(file);
  try {
    await make(unfinished);
    keep();
  } finally {
    clear();
  }
}

async function expectFrames(file: string, frames: number, name: string): Promise<void> {
  const found = await library().probe(file);
  if (found.frames !== frames) throw new Error(`${name} holds ${found.frames} frames, expected ${frames}`);
}

/** An H.264 encoder that takes RGBA frames in order. Alpha is ignored. */
export function openEncoder(file: string, options: VideoOptions): Encoder {
  const { width, height } = options;
  if (width % 2 || height % 2) throw new Error(`H.264 needs even sizes, not ${width} x ${height}`);
  const { unfinished, keep, clear } = workshop(file);
  const command = library().encoder(unfinished, options);
  const program = feed(command.file, command.args);
  const size = width * height * 4;
  let frames = 0;
  let broken: unknown;
  return {
    name: command.name,
    async write(rgba) {
      if (broken) throw broken;
      try {
        if (rgba.byteLength !== size) throw new Error(`Frame ${frames} is ${rgba.byteLength} bytes, expected ${size}`);
        await program.write(rgba);
        frames++;
      } catch (error) {
        broken = error;
        throw error;
      }
    },
    finish: async () => {
      try {
        await program.end();
        if (broken) throw broken;
        await library().polish?.(unfinished);
        await expectFrames(unfinished, frames, file);
        keep();
      } finally {
        clear();
      }
    },
    abandon: async () => {
      await program.stop();
      clear();
    },
  };
}

/** Joins picture and sound. The picture is copied; sound beyond `seconds`, the length of the picture, is left out. */
export async function mux(picture: string, wav: string, out: string, seconds: number): Promise<void> {
  const { frames, fps } = await library().probe(picture);
  if (Math.abs(frames / fps - seconds) > 0.5 / fps) {
    throw new Error(`${picture} is ${(frames / fps).toFixed(3)} s long, expected ${seconds.toFixed(3)} s`);
  }
  const sound = (await decodeAudio(wav)).subarray(0, Math.round(seconds * RATE) * 2);
  await whole(out, async (unfinished) => {
    await library().mux(picture, sound, unfinished);
    await expectFrames(unfinished, frames, out);
  });
}

export const probe = (file: string): Promise<Probe> =>
  reading(async (from) => {
    const { frames, width, height, fps, seconds, audio } = await from.probe(file);
    // Three decimals tell 29.97 from 30; the rest is rounding on the system's side.
    return { frames, width, height, fps: Math.round(fps * 1000) / 1000, seconds, audio };
  });

/** Decodes sound to interleaved stereo at 48 kHz. */
export async function decodeAudio(file: string): Promise<Float32Array> {
  const recording = (await decodeHere(file)) ?? (await reading((from) => from.record(file)));
  if (recording.samples.length === 0) throw new Error(`${file} holds no sound`);
  return conform(recording);
}

const STILL = /^\d{5}\.png$/;
const still = (index: number): string => `${String(index).padStart(5, "0")}.png`;

/** Unpacks a film to PNG files, 00000.png and up, and returns their paths. Stills from an earlier run are replaced. */
export async function extractFrames(video: string, folder: string, options: FrameOptions = {}): Promise<string[]> {
  const wanted = await timeline(video, options);
  const sorted = wanted && [...new Set(wanted)].sort((a, b) => a - b);
  mkdirSync(folder, { recursive: true });
  const unfinished = mkdtempSync(join(folder, ".part-"));
  try {
    await reading((from) => from.extract(video, unfinished, sorted, options.width, options.matte));
    const made = readdirSync(unfinished).filter((name) => STILL.test(name)).length;
    const expected = sorted?.length ?? (await probe(video)).frames;
    if (made !== expected) throw new Error(`${video} gave ${made} frames, expected ${expected}`);
    for (const name of readdirSync(folder)) if (STILL.test(name)) rmSync(join(folder, name));
    const order = wanted ?? Array.from({ length: made }, (_, index) => index);
    const placeOf = new Map(sorted?.map((frame, place) => [frame, place]));
    const homes = new Map<number, string>();
    return order.map((frame, index) => {
      const target = join(folder, still(index));
      const earlier = homes.get(frame);
      if (earlier) copyFileSync(earlier, target);
      else renameSync(join(unfinished, still(placeOf.get(frame) ?? frame)), target);
      homes.set(frame, target);
      return target;
    });
  } finally {
    rmSync(unfinished, { recursive: true, force: true });
  }
}

/** The film's own frame numbers behind the stills that were asked for, or nothing when that is simply all of them. */
async function timeline(video: string, { frames, fps }: FrameOptions): Promise<number[] | undefined> {
  if (!frames && !fps) return undefined;
  const film = await probe(video);
  const ticks = fps
    ? Array.from({ length: Math.max(1, Math.round((film.frames * fps) / film.fps)) }, (_, tick) =>
        // A tick that falls on a frame must not slip to the one before it by a rounding error.
        Math.min(film.frames - 1, Math.floor((tick * film.fps) / fps + 1e-6)),
      )
    : undefined;
  const length = ticks?.length ?? film.frames;
  if (!frames) return ticks;
  if (frames.length === 0) throw new Error("No frames were asked for");
  return frames.map((frame) => {
    if (!Number.isInteger(frame) || frame < 0 || frame >= length) {
      throw new Error(`${video} has no frame ${frame}; it has ${length}`);
    }
    return ticks ? ticks[frame] : frame;
  });
}

/** Finds the people in a film and writes a grey film of them, white on black: the `matte` for `extractFrames`. */
export async function cutOutPeople(video: string, matteOut: string): Promise<void> {
  if (process.platform !== "darwin") {
    throw new Error("Cutting people out needs a Mac: it uses Apple's Vision. Bring a matte made elsewhere, or film on a plain backdrop");
  }
  await whole(matteOut, (unfinished) => cutOut(video, unfinished));
}
