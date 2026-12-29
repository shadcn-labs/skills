import assert from "node:assert/strict";
import { test } from "node:test";
import { colorAt, mixColor } from "./color.ts";
import { seeded } from "./random.ts";
import { hold, sample } from "./track.ts";

test("tracks interpolate between keys and hold outside them", () => {
  const keys = [[10, 0], [20, 5], [21, 100]] as const;
  assert.equal(sample(keys, 0), 0);
  assert.equal(sample(keys, 15), 2.5);
  assert.equal(sample(keys, 99), 100);
  assert.equal(hold([[0, "red"], [12, "green"]], 11), "red");
  assert.equal(hold([[0, "red"], [12, "green"]], 12), "green");
});

test("a colour blends straight from one key to the next", () => {
  const keys = [[10, "#000000"], [20, "#ff8040"]] as const;
  assert.equal(colorAt(keys, 0), "#000000");
  assert.equal(colorAt(keys, 15), "#804020");
  assert.equal(colorAt(keys, 99), "#ff8040");
});

test("a blend that goes on past a colour stays one that can be shown", () => {
  assert.equal(mixColor("#ffffff", "#c0d8ff", -0.5), "#ffffff");
  assert.equal(mixColor("#101010", "#0060ff", 2), "#00b0ff");
});

test("seeded noise repeats", () => {
  const [a, b] = [seeded(7), seeded(7)];
  assert.deepEqual(Array.from({ length: 5 }, a), Array.from({ length: 5 }, b));
});
