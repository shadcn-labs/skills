/** Mixes the soundtrack from the recordings in `audio/`. */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { effectsBus, musicBuses } from "../sound/buses.ts";
import { decibels, FILM_SAMPLES, loadTapes, silence, writeWav, type Clip } from "../sound/clip.ts";
import { fade, limit, loudness, mix, peak } from "../sound/dsp.ts";
import { INSTRUMENT_FILES } from "../sound/instruments.ts";
import { RECORDINGS } from "../sound/recordings.ts";

/**
 * The pops stand more than twenty decibels above the band, and that is the point of them. So the mix is not pushed
 * towards a loudness target, which would only squash them: every part carries its final level, and the limiter merely
 * keeps two sounds that land together from clipping.
 */
const CEILING_DB = -2.4;

export interface SoundOptions {
  readonly folder: string;
  /** A finished piece of music in the place of the band; it starts with the film. */
  readonly music?: string;
  readonly stems?: boolean;
}

/** Writes `soundtrack.wav` into the folder and returns its path. */
export async function sound({ folder, music, stems: apart = false }: SoundOptions): Promise<string> {
  mkdirSync(folder, { recursive: true });
  await loadTapes([...Object.values(RECORDINGS).map(({ path }) => path), ...(music ? [music] : INSTRUMENT_FILES)]);
  const stems: Record<string, Clip> = { ...musicBuses(music), effects: effectsBus() };
  const master = silence(FILM_SAMPLES);
  for (const stem of Object.values(stems)) mix(master, stem, 0);
  limit(master, decibels(CEILING_DB));
  fade(master, 0, 0.005);
  const file = join(folder, "soundtrack.wav");
  writeWav(file, master);
  if (apart) for (const [name, stem] of Object.entries(stems)) writeWav(join(folder, `${name}.wav`), stem);
  for (const [name, clip] of Object.entries({ ...stems, master })) {
    console.log(`${name.padEnd(8)} ${loudness(clip).toFixed(1).padStart(6)} LUFS, peak ${(20 * Math.log10(peak(clip))).toFixed(1)} dBFS`);
  }
  return file;
}
