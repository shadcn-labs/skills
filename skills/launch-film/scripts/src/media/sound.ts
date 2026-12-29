/** Sound in memory: from whatever a file holds to interleaved stereo at 48 kHz, the same way on every system. */
import { open, readFile } from "node:fs/promises";
import { OggVorbisDecoder } from "@wasm-audio-decoders/ogg-vorbis";
import type { Recording } from "./types.ts";

export const RATE = 48_000;

/** The first bytes of a file, which say what it is better than its name does. */
async function opening(file: string, length: number): Promise<string> {
  const handle = await open(file);
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(length), 0, length, 0);
    return buffer.toString("latin1", 0, bytesRead);
  } finally {
    await handle.close();
  }
}

/** Reads what needs no system library, WAV and Ogg Vorbis; nothing for any other file. */
export async function decodeHere(file: string): Promise<Recording | undefined> {
  const head = await opening(file, 35);
  if (head.startsWith("RIFF") && head.slice(8, 12) === "WAVE") return decodeWav(await readFile(file), file);
  // "OggS", 24 bytes of page header, then the first packet.
  if (head.startsWith("OggS") && head.slice(28) === "\x01vorbis") return decodeVorbis(file);
  return undefined;
}

/**
 * Ogg Vorbis is decoded here and not by the system. Windows cannot, and Core Audio (macOS 26) drops the first 128 to
 * 896 samples of a file, which is the attack of a click. ffmpeg loses the last 128 of some short ones.
 */
async function decodeVorbis(file: string): Promise<Recording> {
  const decoder = new OggVorbisDecoder();
  await decoder.ready;
  try {
    const { channelData, sampleRate, samplesDecoded, errors } = await decoder.decodeFile(await readFile(file));
    if (errors.length > 0) throw new Error(`${file}: ${errors[0].message}`);
    if (samplesDecoded === 0) throw new Error(`${file} holds no sound`);
    const channels = Math.min(2, channelData.length);
    const samples = new Float32Array(samplesDecoded * channels);
    for (let c = 0; c < channels; c++) {
      const from = channelData[c];
      for (let i = 0; i < samplesDecoded; i++) samples[i * channels + c] = from[i];
    }
    return { rate: sampleRate, channels, samples };
  } finally {
    decoder.free();
  }
}

const FLOAT = 3;
const EXTENSIBLE = 0xfffe;

function decodeWav(bytes: Buffer, file: string): Recording {
  let format: { kind: number; channels: number; rate: number; width: number } | undefined;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const name = bytes.toString("latin1", at, at + 4);
    const size = bytes.readUInt32LE(at + 4);
    const body = at + 8;
    if (name === "fmt ") {
      const kind = bytes.readUInt16LE(body);
      format = {
        // The extensible header keeps the real kind at the start of a GUID further on.
        kind: kind === EXTENSIBLE ? bytes.readUInt16LE(body + 24) : kind,
        channels: bytes.readUInt16LE(body + 2),
        rate: bytes.readUInt32LE(body + 4),
        width: bytes.readUInt16LE(body + 14) / 8,
      };
    }
    if (name === "data") {
      if (!format) break;
      if (body + size > bytes.length) throw new Error(`${file} is cut short`);
      return samplesOf(bytes.subarray(body, body + size), format, file);
    }
    at = body + size + (size % 2);
  }
  throw new Error(`${file} holds no sound`);
}

function samplesOf(
  data: Buffer,
  { kind, channels, rate, width }: { kind: number; channels: number; rate: number; width: number },
  file: string,
): Recording {
  const read =
    kind === FLOAT && width === 4 ? (at: number) => data.readFloatLE(at)
    : kind === 1 && (width === 2 || width === 3 || width === 4) ? (at: number) => data.readIntLE(at, width) / 2 ** (8 * width - 1)
    : undefined;
  if (!read) throw new Error(`${file}: WAV of kind ${kind} with ${width * 8} bits is not supported`);
  const kept = Math.min(2, channels);
  const length = Math.floor(data.length / (channels * width));
  const samples = new Float32Array(length * kept);
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < kept; c++) samples[i * kept + c] = read((i * channels + c) * width);
  }
  return { rate, channels: kept, samples };
}

/** Mono goes to both sides 3 dB down, as ffmpeg does it: a recording is as loud in stereo as it was alone. */
function toStereo({ channels, samples }: Recording): Float32Array {
  if (channels === 2) return samples;
  const stereo = new Float32Array(samples.length * 2);
  for (let i = 0; i < samples.length; i++) stereo[2 * i] = stereo[2 * i + 1] = samples[i] * Math.SQRT1_2;
  return stereo;
}

/** Zero crossings of the filter on each side. 32 keep the error under 16-bit noise up to 20 kHz. */
const REACH = 32;
/** Shape of the Kaiser window: about 90 dB of rejection. */
const BETA = 9;

function bessel(x: number): number {
  let [sum, term] = [1, 1];
  for (let k = 1; term > sum * 1e-12; k++) sum += term *= (x / (2 * k)) ** 2;
  return sum;
}

const divisor = (a: number, b: number): number => (b === 0 ? a : divisor(b, a % b));

/** Resamples interleaved stereo with a windowed sinc. One filter is kept per position between two samples. */
function resample(stereo: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return stereo;
  const common = divisor(from, to);
  const [up, down] = [to / common, from / common];
  const cutoff = Math.min(1, to / from) * 0.96;
  const half = Math.ceil(REACH / cutoff);
  const taps = 2 * half;
  const filters = new Float32Array(up * taps);
  for (let phase = 0; phase < up; phase++) {
    let sum = 0;
    for (let t = 0; t < taps; t++) {
      const x = t - half + 1 - phase / up;
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x * cutoff) / (Math.PI * x * cutoff);
      const window = Math.abs(x) >= half ? 0 : bessel(BETA * Math.sqrt(1 - (x / half) ** 2));
      sum += filters[phase * taps + t] = sinc * window;
    }
    for (let t = 0; t < taps; t++) filters[phase * taps + t] /= sum;
  }
  const length = stereo.length / 2;
  const out = new Float32Array(Math.ceil((length * to) / from) * 2);
  for (let i = 0; i < out.length / 2; i++) {
    const start = Math.floor((i * down) / up) - half + 1;
    const filter = ((i * down) % up) * taps;
    let [left, right] = [0, 0];
    for (let t = Math.max(0, -start); t < taps && start + t < length; t++) {
      left += stereo[2 * (start + t)] * filters[filter + t];
      right += stereo[2 * (start + t) + 1] * filters[filter + t];
    }
    out[2 * i] = left;
    out[2 * i + 1] = right;
  }
  return out;
}

/** Any recording as the film wants it: interleaved stereo at 48 kHz. */
export const conform = (recording: Recording): Float32Array => resample(toStereo(recording), recording.rate, RATE);
