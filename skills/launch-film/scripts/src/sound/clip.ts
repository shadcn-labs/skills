/** Stereo audio in memory: 48 kHz floats. The mix is written as WAV. */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FPS, FRAMES } from "../film.ts";
import { decodeAudio } from "../media/index.ts";

export const RATE = 48_000;
/** Exactly 800 samples: every picture frame starts on a whole sample. */
const SAMPLES_PER_FRAME = RATE / FPS;
export const FILM_SAMPLES = FRAMES * SAMPLES_PER_FRAME;

/** The recordings that come with the engine. */
export const AUDIO = fileURLToPath(new URL("../../audio/", import.meta.url));

export interface Clip {
  readonly left: Float32Array;
  readonly right: Float32Array;
}

export const silence = (samples: number): Clip => ({
  left: new Float32Array(samples),
  right: new Float32Array(samples),
});

export const channels = (clip: Clip): readonly Float32Array[] => [clip.left, clip.right];

export const excerpt = (clip: Clip, from: number, to: number): Clip => ({
  left: clip.left.slice(from, to),
  right: clip.right.slice(from, to),
});

export const decibels = (db: number): number => 10 ** (db / 20);

export interface Cut {
  /** In seconds of the recording. */
  readonly from?: number;
  readonly to?: number;
}

const tapes = new Map<string, Clip>();

/** Reads recordings, all at once. Everything after this finds them in memory. */
export async function loadTapes(files: Iterable<string>): Promise<void> {
  await Promise.all([...new Set(files)].filter((file) => !tapes.has(file)).map(async (file) => {
    const samples = await decodeAudio(file);
    const clip = silence(samples.length / 2);
    for (let i = 0; i < clip.left.length; i++) {
      clip.left[i] = samples[2 * i];
      clip.right[i] = samples[2 * i + 1];
    }
    tapes.set(file, clip);
  }));
}

/** A piece of a recording, to do with as one likes. */
export function decode(file: string, { from = 0, to = Infinity }: Cut = {}): Clip {
  const tape = tapes.get(file);
  if (!tape) throw new Error(`${file} was not loaded`);
  const clip = excerpt(tape, Math.round(from * RATE), Math.min(tape.left.length, Math.round(to * RATE)));
  if (clip.left.length === 0) throw new Error(`${file} holds no audio between ${from} and ${to} s`);
  return clip;
}

/** Writes a 24-bit PCM WAV: a 44-byte header, then the samples, left and right in turn. */
export function writeWav(file: string, clip: Clip): void {
  const [HEADER, CHANNELS, BYTES] = [44, 2, 3];
  const FULL_SCALE = 2 ** 23 - 1;
  const size = clip.left.length * CHANNELS * BYTES;
  const wav = Buffer.alloc(HEADER + size);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(HEADER - 8 + size, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(CHANNELS, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * CHANNELS * BYTES, 28);
  wav.writeUInt16LE(CHANNELS * BYTES, 32);
  wav.writeUInt16LE(BYTES * 8, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(size, 40);
  let at = HEADER;
  for (let i = 0; i < clip.left.length; i++) {
    for (const sample of [clip.left[i], clip.right[i]]) {
      at = wav.writeIntLE(Math.round(Math.max(-1, Math.min(1, sample)) * FULL_SCALE), at, BYTES);
    }
  }
  writeFileSync(file, wav);
}
