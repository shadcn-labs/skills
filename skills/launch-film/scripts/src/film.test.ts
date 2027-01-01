import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { unpackClips } from "./cli/clips.ts";
import { loadProject, openStage } from "./engine/node.ts";
import { FRAMES, openFilm, sceneAt, SCENES } from "./film.ts";

/** Any project will do: `LAUNCH_FILM_PROJECT=../acme npm test`. Without one, the test that paints is skipped. */
const PROJECT = process.env.LAUNCH_FILM_PROJECT;

test("scenes cover the film without gaps or overlaps", () => {
  let end = 0;
  for (const scene of SCENES) {
    assert.equal(scene.from, end, `${scene.name} starts where the scene before it ends`);
    end = scene.to;
  }
  assert.equal(end, FRAMES);
  assert.throws(() => sceneAt(FRAMES), RangeError);
});

test("a frame depends on nothing but its number", { skip: !PROJECT && "no project given" }, async () => {
  await unpackClips(PROJECT!);
  await loadProject(PROJECT!);
  const paint = await openFilm();
  const digest = async (frames: readonly number[]): Promise<Map<number, string>> => {
    const { canvas, stage } = openStage(0.25);
    const digests = new Map<number, string>();
    for (const frame of frames) {
      await paint(stage, frame);
      digests.set(frame, createHash("sha256").update(canvas.data()).digest("hex"));
    }
    return digests;
  };
  // The middle of every scene, painted forwards on one canvas and backwards on another.
  const frames = SCENES.map((scene) => Math.floor((scene.from + scene.to) / 2));
  const forwards = await digest(frames);
  const backwards = await digest(frames.toReversed());
  for (const frame of frames) assert.equal(forwards.get(frame), backwards.get(frame), `frame ${frame}`);
  assert.equal(new Set(forwards.values()).size, frames.length, "every scene looks different");
});
