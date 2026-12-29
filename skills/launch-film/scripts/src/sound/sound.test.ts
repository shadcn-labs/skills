import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { FPS, FRAMES } from "../film.ts";
import { AUDIO, loadTapes, decode, RATE, silence, type Clip } from "./clip.ts";
import { attack, bend, loudness, peak, pump, repitch, scale } from "./dsp.ts";
import { EFFECTS } from "./effects.ts";
import { INSTRUMENTS } from "./instruments.ts";
import { LICENSED, OPEN, RECORDINGS } from "./recordings.ts";
import { midi, read } from "./sampler.ts";
import { DOWNBEAT, SCORE, STEP } from "./score.ts";

/** One second of a full-scale tone on both channels. */
function tone(hz: number): Clip {
  const clip = silence(RATE);
  for (let i = 0; i < RATE; i++) clip.left[i] = clip.right[i] = Math.sin((2 * Math.PI * hz * i) / RATE);
  return clip;
}

/** How often a wave starts over. */
const cycles = (x: Float32Array): number => x.reduce((n, v, i) => n + Number(i > 0 && v >= 0 && x[i - 1] < 0), 0);

test("notes have their numbers", () => {
  assert.deepEqual(["g1", "a4", "ds2"].map(midi), [31, 69, 39]);
  assert.throws(() => midi("h2"));
});

test("a line of notes reads as steps, chords and held notes", () => {
  assert.deepEqual(read({ instrument: "flute", line: "g3 = . d4+g4-6" }), [
    { step: 0, steps: 2, pitch: 55, accent: 0 },
    { step: 3, steps: 1, pitch: 62, accent: 0 },
    { step: 3, steps: 1, pitch: 67, accent: -6 },
  ]);
});

test("a line of strokes reads as accents", () => {
  assert.deepEqual(read({ instrument: "clap", line: "X. .o" }).map(({ step, accent }) => [step, accent]), [[0, 2], [3, -5]]);
});

test("every part plays inside the film", () => {
  const end = FRAMES / FPS;
  for (const { instrument, at, line } of SCORE) {
    const events = read({ instrument, line });
    assert.ok(events.length > 0, `${instrument} at ${at} s plays something`);
    for (const { step } of events) assert.ok(at + (step + 1) * STEP > 0 && at + step * STEP < end, `${instrument} at ${at} s, step ${step}`);
  }
});

test("the kick is on every beat but the one a voice takes over", () => {
  const beats = SCORE.filter(({ instrument }) => instrument === "kick")
    .flatMap((part) => read(part).map(({ step }) => (part.at - DOWNBEAT) / STEP / 4 + step / 4))
    .filter((beat) => beat < 56);
  assert.deepEqual(beats, Array.from({ length: 56 }, (_, i) => i).filter((beat) => beat !== 31));
  assert.ok(SCORE.some(({ instrument, at }) => instrument === "choir" && Math.abs(at - DOWNBEAT - 31 * 4 * STEP) < 1e-9));
});

test("every instrument has its recordings", () => {
  for (const [name, { folder = name, notes, strokes = [] }] of Object.entries(INSTRUMENTS)) {
    const files = notes ?? strokes.map(String);
    assert.ok(files.length > 0, name);
    for (const file of files) assert.ok(existsSync(`audio/instruments/${folder}/${file}.ogg`), `${folder}/${file}`);
  }
});

test("every effect falls inside the film", () => {
  for (const { sound, at, length = RECORDINGS[sound].length } of EFFECTS) {
    assert.ok(at >= 0 && at + length <= FRAMES / FPS, `${sound} at ${at} s`);
  }
});

test("every role has a free recording, and every take of it holds a sound", async () => {
  const fileOf = (name: string): string => `${AUDIO}effects/${name}`;
  await loadTapes(Object.values(OPEN).map(({ file }) => fileOf(file)));
  for (const [name, { file, takes, length }] of Object.entries(OPEN)) {
    const clip = decode(fileOf(file));
    for (const from of takes) {
      const start = Math.round(from * RATE);
      const part = clip.left.subarray(start, start + Math.round(length * RATE));
      assert.ok(part.reduce((most, x) => Math.max(most, Math.abs(x)), 0) > 0.02, `${name}: the take at ${from} s of ${file}`);
    }
  }
  for (const name of Object.keys(LICENSED)) assert.ok(name in OPEN, name);
});

test("every recording is credited, and every credited one is there", () => {
  const credits = readFileSync("audio/CREDITS.md", "utf8");
  for (const file of readdirSync("audio/effects")) assert.ok(credits.includes(`effects/${file}`), file);
  for (const [, file] of credits.matchAll(/`effects\/([^`]+)`/g)) assert.ok(existsSync(`audio/effects/${file}`), file);
  for (const name of readdirSync("audio/instruments")) assert.ok(credits.includes(`instruments/${name}\``), name);
  const licensed = readFileSync("audio/licensed/README.md", "utf8");
  for (const { file } of Object.values(LICENSED)) assert.ok(licensed.includes(`\`${file}\``), file);
});

test("a tone an octave up takes half the time, and one that slides arrives", () => {
  assert.ok(Math.abs(repitch(tone(100), 12).left.length - RATE / 2) < 3);
  const slid = repitch(tone(100), 0, -12).left;
  assert.ok(Math.abs(cycles(slid.subarray(0, 4800)) - 10) <= 1);
  assert.ok(Math.abs(cycles(slid.subarray(slid.length - 4800)) - 5) <= 1);
});

test("a bent tone follows its own line in each ear", () => {
  const bent = bend(tone(100), [[[0, 1], [0.5, 1]], [[0, 2], [0.5, 2]]], 0.4);
  assert.ok(Math.abs(bent.left.length - 0.4 * RATE) <= 1);
  assert.ok(Math.abs(cycles(bent.left) - 40) <= 1);
  assert.ok(Math.abs(cycles(bent.right) - 80) <= 1);
});

test("a kick pushes what is under it down, and lets go again", () => {
  const clip = tone(1000);
  pump(clip, [0.5], 20);
  const level = (seconds: number) => clip.left.subarray(seconds * RATE, (seconds + 0.01) * RATE).reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  assert.ok(level(0.3) > 0.99);
  assert.ok(Math.abs(level(0.53) - 0.1) < 0.01);
  assert.ok(level(0.9) > 0.99);
});

test("loudness follows the level", () => {
  const clip = tone(997);
  assert.ok(Math.abs(loudness(clip)) < 0.1, "a full-scale 1 kHz tone on both channels is 0 LUFS");
  scale(clip, 0.1);
  assert.ok(Math.abs(loudness(clip) + 20) < 0.1);
  assert.ok(Math.abs(peak(clip) - 0.1) < 1e-3);
  assert.ok(attack(clip) < 10);
});
