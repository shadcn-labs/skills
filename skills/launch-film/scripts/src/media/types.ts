/** What the film needs from a media library. Each backend answers all of it; `index.ts` picks one and checks its work. */

export type Backend = "native" | "ffmpeg";

export type Quality = "fast" | "best";

export interface VideoOptions {
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  /** "fast" is for looking at while you work, "best" for the film you hand over. */
  readonly quality: Quality;
}

export interface Encoder {
  readonly name: string;
  /** Takes the next frame. When it resolves the bytes have been handed over, and the array may be painted on again. */
  write(rgba: Uint8Array): Promise<void>;
  /** Closes the file. Rejects, and leaves no file, if anything went wrong or a frame is missing. */
  finish(): Promise<void>;
  /** Stops before the end and leaves nothing behind. */
  abandon(): Promise<void>;
}

export interface Probe {
  readonly frames: number;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly seconds: number;
  readonly audio: boolean;
}

export interface FrameOptions {
  /** Which frames, counted from 0. The files are numbered in this order. Default: all of them. */
  readonly frames?: readonly number[];
  /** Resamples in time first, by showing the frame that is on screen at each tick; `frames` then counts these. */
  readonly fps?: number;
  /** Width in pixels; the height follows. Default: the film's own size. */
  readonly width?: number;
  /** A second, grey film of the same length whose brightness becomes the transparency. */
  readonly matte?: string;
}

/** Sound as a file holds it: its own rate, one or two channels, interleaved. */
export interface Recording {
  readonly rate: number;
  readonly channels: number;
  readonly samples: Float32Array;
}

/** Frames per second as a fraction, so that 29.97 stays exactly 30000/1001. */
export interface Rate {
  readonly rate: number;
  readonly scale: number;
}

export interface EncoderCommand {
  readonly name: string;
  readonly file: string;
  readonly args: readonly string[];
}

export interface Library {
  describe(quality: Quality): string;
  /** A program that takes raw RGBA frames on stdin and writes `file`. */
  encoder(file: string, options: VideoOptions): EncoderCommand;
  /** What is left to do to a file the encoder has closed. */
  polish?(file: string): Promise<void>;
  /** `sound` is interleaved stereo at 48 kHz, no longer than the picture. */
  mux(picture: string, sound: Float32Array, out: string): Promise<void>;
  probe(file: string): Promise<Probe>;
  record(file: string): Promise<Recording>;
  /** Writes `frames` (ascending, no doubles; all when missing) as 00000.png, 00001.png and so on. */
  extract(video: string, folder: string, frames?: readonly number[], width?: number, matte?: string): Promise<void>;
}

export function rateOf(fps: number): Rate {
  if (Number.isInteger(fps)) return { rate: fps * 1000, scale: 1000 };
  const ntsc = Math.round(fps * 1.001);
  if (Math.abs(ntsc / 1.001 - fps) < 0.005) return { rate: ntsc * 1000, scale: 1001 };
  return { rate: Math.round(fps * 1000), scale: 1000 };
}
