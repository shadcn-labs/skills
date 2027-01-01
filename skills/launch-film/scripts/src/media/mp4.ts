/**
 * Writes finished MP4 files out of the tracks of others, sample by sample, without touching a picture or a sound.
 *
 * Only Windows needs this. Media Foundation puts the index at the end (and the option to put it in front writes broken
 * files), starts films with B-frames one frame late, and ignores what other people's files say to skip at the start.
 */
import { open, readFile, writeFile } from "node:fs/promises";

interface Box {
  readonly type: string;
  /** From the box's own first byte. */
  readonly bytes: Buffer;
  readonly body: Buffer;
}

function boxesOf(bytes: Buffer): Box[] {
  const found: Box[] = [];
  for (let at = 0; at + 8 <= bytes.length; ) {
    let size = bytes.readUInt32BE(at);
    let head = 8;
    if (size === 1) {
      size = Number(bytes.readBigUInt64BE(at + 8));
      head = 16;
    } else if (size === 0) size = bytes.length - at;
    if (size < head || at + size > bytes.length) throw new Error("the file is damaged or cut short");
    const type = bytes.toString("latin1", at + 4, at + 8);
    found.push({ type, bytes: bytes.subarray(at, at + size), body: bytes.subarray(at + head, at + size) });
    at += size;
  }
  return found;
}

function inside(bytes: Buffer, ...path: readonly string[]): Buffer {
  let body = bytes;
  for (const type of path) {
    const found = boxesOf(body).find((box) => box.type === type);
    if (!found) throw new Error(`the file has no ${type}`);
    body = found.body;
  }
  return body;
}

const has = (bytes: Buffer, type: string): boolean => boxesOf(bytes).some((box) => box.type === type);

const box = (type: string, ...parts: readonly Uint8Array[]): Buffer => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(parts.reduce((sum, part) => sum + part.length, 8), 0);
  head.write(type, 4, "latin1");
  return Buffer.concat([head, ...parts]);
};

const numbers = (...values: readonly number[]): Buffer => {
  const bytes = Buffer.alloc(values.length * 4);
  for (const [i, value] of values.entries()) bytes.writeUInt32BE(value >>> 0, i * 4);
  return bytes;
};

/** A table of the index: version and flags, then the numbers. */
const table = (type: string, ...values: readonly number[]): Buffer => box(type, numbers(0, ...values));

interface Track {
  readonly trak: Buffer;
  readonly rate: number;
  /** Samples of silence or hidden frames in front, in the track's own time. */
  readonly lead: number;
  readonly length: number;
  readonly samples: readonly { readonly bytes: Buffer; readonly start: number }[];
}

function leadOf(trak: Buffer): number | undefined {
  if (!has(trak, "edts")) return undefined;
  const list = inside(trak, "edts", "elst");
  const wide = list[0] === 1;
  // An edit of -1 is a pause before the track; the one after it says where the track itself begins.
  for (let i = 0; i < list.readUInt32BE(4); i++) {
    const time = wide ? Number(list.readBigInt64BE(8 + i * 20 + 8)) : list.readInt32BE(8 + i * 12 + 4);
    if (time >= 0) return time;
  }
  return undefined;
}

const rateOf = (trak: Buffer): number => {
  const header = inside(trak, "mdia", "mdhd");
  return header.readUInt32BE(header[0] === 1 ? 20 : 12);
};

function trackOf(file: Buffer, kind: "vide" | "soun"): Buffer {
  for (const { type, body } of boxesOf(inside(file, "moov"))) {
    if (type === "trak" && inside(body, "mdia", "hdlr").toString("latin1", 8, 12) === kind) return body;
  }
  throw new Error(`the file has no ${kind === "vide" ? "picture" : "sound"}`);
}

function load(file: Buffer, kind: "vide" | "soun"): Track {
  const trak = trackOf(file, kind);
  const tables = inside(trak, "mdia", "minf", "stbl");
  const sizes = inside(tables, "stsz");
  const count = sizes.readUInt32BE(8);
  const same = sizes.readUInt32BE(4);

  const starts: number[] = [];
  const times = inside(tables, "stts");
  let clock = 0;
  for (let i = 0; i < times.readUInt32BE(4); i++) {
    const step = times.readUInt32BE(12 + i * 8);
    for (let n = times.readUInt32BE(8 + i * 8); n > 0; n--) {
      starts.push(clock);
      clock += step;
    }
  }

  // With B-frames the first picture is not shown at 0. The smallest offset is how late it is.
  let late = 0;
  if (has(tables, "ctts")) {
    const shifts = inside(tables, "ctts");
    late = Infinity;
    for (let i = 0, n = 0; i < shifts.readUInt32BE(4); i++) {
      late = Math.min(late, starts[n] + shifts.readInt32BE(12 + i * 8));
      n += shifts.readUInt32BE(8 + i * 8);
    }
  }

  const wide = has(tables, "co64");
  const chunks = inside(tables, wide ? "co64" : "stco");
  const chunkCount = chunks.readUInt32BE(4);
  const runs = inside(tables, "stsc");
  const samples: Track["samples"][number][] = [];
  for (let run = 0; run < runs.readUInt32BE(4); run++) {
    const last = run + 1 < runs.readUInt32BE(4) ? runs.readUInt32BE(8 + (run + 1) * 12) : chunkCount + 1;
    for (let chunk = runs.readUInt32BE(8 + run * 12); chunk < last; chunk++) {
      let at = wide ? Number(chunks.readBigUInt64BE(chunk * 8)) : chunks.readUInt32BE(4 + chunk * 4);
      for (let n = runs.readUInt32BE(12 + run * 12); n > 0; n--) {
        const index = samples.length;
        const size = same || sizes.readUInt32BE(12 + index * 4);
        if (at + size > file.length) throw new Error("the file is cut short");
        samples.push({ bytes: file.subarray(at, at + size), start: starts[index] });
        at += size;
      }
    }
  }
  if (samples.length !== count || starts.length !== count) throw new Error("the index of the file does not add up");
  const lead = leadOf(trak) ?? late;
  return { trak, rate: rateOf(trak), lead, length: clock - (kind === "soun" ? lead : 0), samples };
}

const CLOCK = 48_000;
/** Seconds of one track before the other has its turn, so that a player can start before it has everything. */
const TURN = 0.5;

/** A track's part of the index. `chunks` are the counts of samples, `offsets` where they are in the new file. */
function describe(track: Track, id: number, length: number, chunks: readonly number[], offsets: readonly number[]): Buffer {
  const parts: Buffer[] = [];
  for (const { type, bytes, body } of boxesOf(track.trak)) {
    if (type === "tkhd") {
      const header = Buffer.from(bytes);
      const own = header.subarray(bytes.length - body.length);
      if (own[0] === 1) {
        own.writeUInt32BE(id, 20);
        own.writeBigUInt64BE(BigInt(length), 28);
      } else {
        own.writeUInt32BE(id, 12);
        own.writeUInt32BE(length, 20);
      }
      parts.push(header, box("edts", table("elst", 1, length, track.lead, 0x10000)));
    } else if (type === "mdia") {
      parts.push(rebuild("mdia", body, (stbl) => [
        ...boxesOf(stbl).filter((each) => !["stsc", "stco", "co64"].includes(each.type)).map((each) => each.bytes),
        table("stsc", chunks.length, ...chunks.flatMap((count, i) => [i + 1, count, 1])),
        table("stco", offsets.length, ...offsets),
      ]));
    }
  }
  return box("trak", ...parts);
}

/** Copies a box, with new contents for the sample tables somewhere in it. */
function rebuild(name: string, body: Buffer, tables: (stbl: Buffer) => Buffer[]): Buffer {
  const parts = boxesOf(body).map((each) => {
    if (each.type === "stbl") return box("stbl", ...tables(each.body));
    return each.type === "minf" ? rebuild("minf", each.body, tables) : each.bytes;
  });
  return box(name, ...parts);
}

/**
 * Writes `out` from the picture of one file and, if given, the sound of another, with the index in front. `length` is
 * how many samples of the sound are to be heard: AAC only comes in blocks of 1024, and the last one is rarely full.
 */
export async function join(picture: string, out: string, sound?: { file: string; length?: number }): Promise<void> {
  const film = load(await readFile(picture), "vide");
  const tracks = [film];
  if (sound) {
    const voice = load(await readFile(sound.file), "soun");
    tracks.push({ ...voice, length: Math.min(voice.length, sound.length ?? Infinity) });
  }

  const turns = tracks.flatMap((track) => {
    const parts: { track: Track; at: number; samples: Buffer[] }[] = [];
    for (const { bytes, start } of track.samples) {
      const turn = Math.floor(start / track.rate / TURN);
      if (parts.at(-1)?.at !== turn) parts.push({ track, at: turn, samples: [] });
      parts.at(-1)!.samples.push(bytes);
    }
    return parts;
  });
  turns.sort((a, b) => a.at - b.at || tracks.indexOf(a.track) - tracks.indexOf(b.track));

  const lengths = tracks.map((track) => Math.round((track.length / track.rate) * CLOCK));
  const index = (start: number): Buffer => {
    const offsets = new Map(tracks.map((track) => [track, [] as number[]]));
    let at = start;
    for (const { track, samples } of turns) {
      offsets.get(track)!.push(at);
      at += samples.reduce((sum, bytes) => sum + bytes.length, 0);
    }
    if (at >= 2 ** 32) throw new Error("films over 4 GB are not supported");
    const one = 0x10000;
    const header = box("mvhd", numbers(
      0, 0, 0, CLOCK, Math.max(...lengths), one, 0x01000000, 0, 0,
      one, 0, 0, 0, one, 0, 0, 0, 0x40000000, 0, 0, 0, 0, 0, 0, tracks.length + 1,
    ));
    return box("moov", header, ...tracks.map((track, i) => {
      const chunks = turns.filter((turn) => turn.track === track).map((turn) => turn.samples.length);
      return describe(track, i + 1, lengths[i], chunks, offsets.get(track)!);
    }));
  };

  const kind = box("ftyp", Buffer.from("isom"), numbers(0x200), Buffer.from("isomiso2avc1mp41"));
  // The index is as long whatever the offsets in it are, so the first try tells where the samples begin.
  const start = kind.length + index(0).length + 8;
  const data = turns.flatMap((turn) => turn.samples);
  await writeFile(out, Buffer.concat([kind, index(start), box("mdat", ...data)]));
}

/**
 * What an MP4 says to skip at the start of its sound, in seconds; 0 for other files. AAC encoders need a moment to get
 * going, and most write it down here.
 */
export async function silenceBefore(path: string): Promise<number> {
  const file = await readFile(path);
  if (file.toString("latin1", 4, 8) !== "ftyp") return 0;
  const trak = trackOf(file, "soun");
  return (leadOf(trak) ?? 0) / rateOf(trak);
}

/** Throws if an MP4 ends before its last box does. Media Foundation plays such a file as far as it goes and says nothing. */
export async function checkWhole(path: string): Promise<void> {
  const file = await open(path);
  try {
    const { size } = await file.stat();
    const head = Buffer.alloc(16);
    for (let at = 0; at < size; ) {
      const { bytesRead } = await file.read(head, 0, 16, at);
      if (at === 0 && head.toString("latin1", 4, 8) !== "ftyp") return;
      const short = head.readUInt32BE(0);
      const length = short === 1 ? Number(head.readBigUInt64BE(8)) : short || size - at;
      if (bytesRead < 8 || length < 8 || at + length > size) throw new Error(`${path} is damaged or cut short`);
      at += length;
    }
  } finally {
    await file.close();
  }
}
