import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { ffmpeg, hasFfmpeg, selection } from "./ffmpeg.ts";
import {
  backend, cutOutPeople, decodeAudio, describeBackend, extractFrames, mux, openEncoder, probe, RATE,
} from "./index.ts";
import { join as joinTracks } from "./mp4.ts";
import { native, obstacle } from "./native.ts";
import { feed } from "./process.ts";

const [WIDTH, HEIGHT, FPS, FRAMES] = [640, 360, 60, 60];
const COLOURS = [
  [0, 0, 0], [255, 255, 255], [128, 128, 128], [224, 32, 32], [32, 200, 64], [40, 60, 230], [250, 180, 40], [18, 20, 32],
];
const BITS = 8;

const folder = mkdtempSync(join(tmpdir(), "launch-film-media-"));
const at = (name: string): string => join(folder, name);
const film = at("film.mp4");

type Paint = (x: number, y: number) => readonly number[];

function paint(colour: Paint): Uint8Array {
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  for (let y = 0, i = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++, i += 4) {
      const [r, g, b] = colour(x, y);
      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
      pixels[i + 3] = 255;
    }
  }
  return pixels;
}

const column = (x: number, count: number): number => Math.floor((x * count) / WIDTH);
/** Colour patches above, and below them the frame's own number in black and white squares. */
const frame = (number: number): Uint8Array =>
  paint((x, y) => (y < HEIGHT / 2 ? COLOURS[column(x, COLOURS.length)] : (number >> column(x, BITS)) & 1 ? [255, 255, 255] : [0, 0, 0]));

async function encode(file: string, frames: readonly Uint8Array[]): Promise<void> {
  const encoder = openEncoder(file, { width: WIDTH, height: HEIGHT, fps: FPS, quality: "best" });
  for (const pixels of frames) await encoder.write(pixels);
  await encoder.finish();
}

async function look(file: string): Promise<{ width: number; height: number; pixel(x: number, y: number): number[] }> {
  const image = await loadImage(file);
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, image.width, image.height);
  return {
    width: image.width,
    height: image.height,
    pixel: (x, y) => {
      const i = (Math.floor(y * image.height) * image.width + Math.floor(x * image.width)) * 4;
      return [...data.subarray(i, i + 4)];
    },
  };
}

async function numberOn(file: string): Promise<number> {
  const { pixel } = await look(file);
  let number = 0;
  for (let bit = 0; bit < BITS; bit++) if (pixel((bit + 0.5) / BITS, 0.75)[0] > 128) number |= 1 << bit;
  return number;
}

async function checkColours(file: string): Promise<void> {
  const { pixel } = await look(file);
  for (const [i, colour] of COLOURS.entries()) {
    const seen = pixel((i + 0.5) / COLOURS.length, 0.25);
    for (const c of [0, 1, 2]) {
      assert.ok(Math.abs(seen[c] - colour[c]) <= 4, `colour ${colour} came back as ${seen.slice(0, 3)}`);
    }
  }
}

function wav(file: string, rate: number, channels: number, samples: ArrayLike<number>): void {
  const bytes = Buffer.alloc(44 + samples.length * 2);
  bytes.write("RIFF", 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(channels, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * channels * 2, 28);
  bytes.writeUInt16LE(channels * 2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) bytes.writeInt16LE(Math.round(samples[i] * 32767), 44 + i * 2);
  writeFileSync(file, bytes);
}

/** Where the loudest moment is, in seconds. */
function peak(stereo: Float32Array): number {
  let best = 0;
  for (let i = 0; i < stereo.length; i++) if (Math.abs(stereo[i]) > Math.abs(stereo[best])) best = i;
  return Math.floor(best / 2) / RATE;
}

before(async () => {
  console.log(`${backend()}: ${describeBackend()}`);
  await encode(film, Array.from({ length: FRAMES }, (_, i) => frame(i)));
});
after(() => rmSync(folder, { recursive: true, force: true }));

test("a film comes back with its length, size, rate and colours", async () => {
  const found = await probe(film);
  assert.deepEqual([found.frames, found.width, found.height, found.audio], [FRAMES, WIDTH, HEIGHT, false]);
  assert.ok(Math.abs(found.fps - FPS) < 0.01, `${found.fps} fps`);
  assert.ok(Math.abs(found.seconds - FRAMES / FPS) < 0.005, `${found.seconds} s`);
  const [still] = await extractFrames(film, at("colours"), { frames: [30] });
  await checkColours(still);
});

test("another library sees the same colours", { skip: !!obstacle() || !hasFfmpeg() }, async () => {
  const other = backend() === "native" ? ffmpeg : native;
  const stills = mkdtempSync(at("other-"));
  await other.extract(film, stills, [30]);
  await checkColours(join(stills, "00000.png"));
  assert.equal(await numberOn(join(stills, "00000.png")), 30);
});

test("the film is tagged BT.709 and starts with its index", () => {
  const bytes = readFileSync(film);
  // `nclx`, then primaries, transfer and matrix as 16-bit numbers. 1 is BT.709.
  const colour = bytes.indexOf("colrnclx");
  if (colour > 0) assert.deepEqual([...bytes.subarray(colour + 8, colour + 14)], [0, 1, 0, 1, 0, 1]);
  assert.ok(bytes.indexOf("moov") < bytes.indexOf("mdat"), "the index comes after the picture");
});

test("exactly the frames that were asked for, in that order", async () => {
  const wanted = [59, 0, 7, 31, 7];
  const stills = await extractFrames(film, at("exact"), { frames: wanted });
  assert.deepEqual(readdirSync(at("exact")).sort(), ["00000.png", "00001.png", "00002.png", "00003.png", "00004.png"]);
  assert.deepEqual(await Promise.all(stills.map(numberOn)), wanted);
  await assert.rejects(extractFrames(film, at("beyond"), { frames: [FRAMES] }), /no frame 60/);
});

test("a lower rate shows what is on screen at each tick", async () => {
  const stills = await extractFrames(film, at("slow"), { fps: 24, width: 320 });
  assert.equal(stills.length, 24);
  assert.deepEqual(await Promise.all(stills.slice(0, 6).map(numberOn)), [0, 2, 5, 7, 10, 12]);
  const { width, height } = await look(stills[0]);
  assert.deepEqual([width, height], [320, 180]);
});

test("all frames, cut out by a matte", async () => {
  const matte = at("matte.mp4");
  const grey = paint((x) => [[0, 0, 0], [128, 128, 128], [255, 255, 255]][column(x, 3)]);
  await encode(matte, Array.from({ length: FRAMES }, () => grey));
  const stills = await extractFrames(film, at("cut"), { matte });
  assert.equal(stills.length, FRAMES);
  const { pixel } = await look(stills[12]);
  assert.ok(pixel(1 / 6, 0.25)[3] <= 3, `clear: ${pixel(1 / 6, 0.25)[3]}`);
  assert.ok(Math.abs(pixel(3 / 6, 0.25)[3] - 128) <= 4, `half: ${pixel(3 / 6, 0.25)[3]}`);
  assert.ok(pixel(5 / 6, 0.25)[3] >= 252, `solid: ${pixel(5 / 6, 0.25)[3]}`);
  // Under the solid part is bit 5 of the frame's number.
  assert.ok((await look(stills[59])).pixel(5.5 / BITS, 0.75)[0] > 128, "bit 5 of frame 59 is white");
  assert.ok(pixel(5.5 / BITS, 0.75)[0] < 128, "bit 5 of frame 12 is black");
});

test("an encode that is given up leaves nothing behind", async () => {
  const before = readdirSync(folder);
  const encoder = openEncoder(at("given-up.mp4"), { width: WIDTH, height: HEIGHT, fps: FPS, quality: "best" });
  await encoder.write(frame(0));
  await encoder.abandon();
  assert.deepEqual(readdirSync(folder), before);
});

test("a cut stream, a wrong frame and a cut file all throw and leave nothing behind", async () => {
  const cut = (backend() === "native" ? native : ffmpeg).encoder(at("cut.mp4"), {
    width: WIDTH, height: HEIGHT, fps: FPS, quality: "best",
  });
  const program = feed(cut.file, cut.args);
  await program.write(frame(0));
  await program.write(frame(1).subarray(0, 1000));
  await assert.rejects(program.end());

  const encoder = openEncoder(at("wrong.mp4"), { width: WIDTH, height: HEIGHT, fps: FPS, quality: "best" });
  await encoder.write(frame(0));
  await assert.rejects(encoder.write(frame(1).subarray(0, 1000)), /1000 bytes/);
  await assert.rejects(encoder.finish(), /1000 bytes/);
  assert.ok(!existsSync(at("wrong.mp4")));

  const bytes = readFileSync(film);
  writeFileSync(at("short.mp4"), bytes.subarray(0, Math.floor(bytes.length * 0.6)));
  await assert.rejects(extractFrames(at("short.mp4"), at("short")));
  assert.deepEqual(readdirSync(at("short")), []);
});

test("sound joins the picture without moving", async () => {
  const click = new Float32Array(RATE * 2 * 1.5);
  click[RATE] = click[RATE + 1] = 0.9;
  wav(at("click.wav"), RATE, 2, click);
  await mux(film, at("click.wav"), at("joined.mp4"), FRAMES / FPS);
  const joined = await probe(at("joined.mp4"));
  assert.deepEqual([joined.frames, joined.audio], [FRAMES, true]);
  assert.ok(Math.abs(joined.seconds - 1) < 0.03, `${joined.seconds} s`);
  const sound = await decodeAudio(at("joined.mp4"));
  assert.ok(Math.abs(sound.length / 2 / RATE - 1) < 0.03, `${sound.length / 2 / RATE} s of sound`);
  assert.ok(Math.abs(peak(sound) - 0.5) <= 0.005, `the click is at ${peak(sound)} s`);
  if (hasFfmpeg()) {
    const { samples } = await ffmpeg.record(at("joined.mp4"));
    assert.ok(Math.abs(peak(samples) - 0.5) <= 0.005, `ffmpeg hears the click at ${peak(samples)} s`);
  }
  if (hasFfmpeg() && !obstacle()) {
    await ffmpeg.mux(film, await decodeAudio(at("click.wav")), at("theirs.mp4"));
    const { samples } = await native.record(at("theirs.mp4"));
    assert.ok(Math.abs(peak(samples) - 0.5) <= 0.005, `the system hears ffmpeg's click at ${peak(samples)} s`);
  }
  const [still] = await extractFrames(at("joined.mp4"), at("joined"), { frames: [41] });
  assert.equal(await numberOn(still), 41);
  await assert.rejects(mux(film, at("click.wav"), at("long.mp4"), 2), /expected 2.000 s/);
});

test("nothing is left beside a finished film", async () => {
  const results = at("results");
  await encode(join(results, "picture.mp4"), Array.from({ length: FRAMES }, (_, i) => frame(i)));
  await mux(join(results, "picture.mp4"), at("click.wav"), join(results, "film.mp4"), FRAMES / FPS);
  assert.deepEqual(readdirSync(results).sort(), ["film.mp4", "picture.mp4"]);
});

test("tracks can be put into a new file as they are", async () => {
  await joinTracks(at("joined.mp4"), at("again.mp4"), { file: at("joined.mp4") });
  const bytes = readFileSync(at("again.mp4"));
  assert.ok(bytes.indexOf("moov") < bytes.indexOf("mdat"));
  const again = await probe(at("again.mp4"));
  assert.deepEqual([again.frames, again.audio], [FRAMES, true]);
  assert.ok(Math.abs(again.seconds - 1) < 0.03, `${again.seconds} s`);
  assert.ok(Math.abs(peak(await decodeAudio(at("again.mp4"))) - 0.5) <= 0.005);
  const stills = await extractFrames(at("again.mp4"), at("again"), { frames: [0, 41, 59] });
  assert.deepEqual(await Promise.all(stills.map(numberOn)), [0, 41, 59]);
});

test("Ogg Vorbis decodes whole", async () => {
  const sound = await decodeAudio(fileURLToPath(new URL("./fixtures/light-switch.ogg", import.meta.url)));
  assert.equal(sound.length, 48_000 * 2);
  assert.ok(sound.some((sample) => Math.abs(sample) > 0.05));
});

test("a mono recording at 44.1 kHz keeps its pitch, length and loudness", async () => {
  const tone = Float32Array.from({ length: 44_100 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 1000 * i) / 44_100));
  wav(at("tone.wav"), 44_100, 1, tone);
  const sound = await decodeAudio(at("tone.wav"));
  assert.ok(Math.abs(sound.length / 2 - RATE) <= 1, `${sound.length / 2} samples`);
  for (let i = 1000; i < RATE - 1000; i++) {
    const expected = 0.5 * Math.SQRT1_2 * Math.sin((2 * Math.PI * 1000 * i) / RATE);
    assert.ok(Math.abs(sound[2 * i] - expected) < 0.002, `sample ${i}: ${sound[2 * i]}, expected ${expected}`);
    assert.equal(sound[2 * i], sound[2 * i + 1]);
  }
});

test("a long list of frames stays a short expression", () => {
  const holds = (frames: readonly number[]): number[] => {
    const js = selection(frames)
      .replaceAll(/\beq\(n,(\d+)\)/g, "(n===$1)")
      .replaceAll(/\bbetween\(n,(\d+),(\d+)\)/g, "(n>=$1&&n<=$2)")
      .replaceAll(/not\(mod\((.*?),(\d+)\)\)/g, "(($1)%$2===0)");
    const test = new Function("n", `return ${js}`) as (n: number) => number;
    return Array.from({ length: 2000 }, (_, n) => n).filter((n) => test(n));
  };
  const from60to24 = Array.from({ length: 800 }, (_, i) => Math.floor(i * 2.5));
  for (const frames of [[4], [0, 1, 2, 3], [1, 3, 5, 7, 8, 9, 30], from60to24]) assert.deepEqual(holds(frames), frames);
  assert.equal(selection(Array.from({ length: 1000 }, (_, i) => i * 2)), "between(n,0,1998)*not(mod(n-0,2))");
});

test("cutting people out says what it needs elsewhere", { skip: process.platform === "darwin" }, async () => {
  await assert.rejects(cutOutPeople(film, at("people.mp4")), /needs a Mac/);
});
