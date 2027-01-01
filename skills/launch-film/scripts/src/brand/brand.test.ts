import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { Stage } from "../engine/stage.ts";
import { installPlatform } from "../engine/platform.ts";
import { Path2D as SkiaPath } from "@napi-rs/canvas";
import { art, loadArt } from "./art.ts";
import { setBrief, type Brief } from "./brand.ts";
import { remap } from "./fit.ts";
import { wordFaults } from "./words.ts";

const folder = mkdtempSync(join(tmpdir(), "brand-"));
test.after(() => rmSync(folder, { recursive: true }));

const THEME = { paper: "#fffdf8", sky: "#ffd873", panel: "#ffca4d", ink: "#111114" } as const;

const briefWith = (accent: string, files: Readonly<Record<string, string>>): Brief => {
  mkdirSync(folder, { recursive: true });
  for (const [name, svg] of Object.entries(files)) writeFileSync(join(folder, `${name}.svg`), svg);
  const paths = Object.fromEntries(Object.keys(files).map((name) => [name, `${name}.svg`]));
  return { brand: { name: "Orbit", accent, theme: THEME, mark: { art: "mark.svg" } }, art: paths } as unknown as Brief;
};

test("an SVG is painted as its attributes, classes and styles say", async () => {
  installPlatform({
    canvas: (width, height) => createCanvas(width, height) as unknown as HTMLCanvasElement,
    path: (data) => new SkiaPath(data) as unknown as Path2D,
    picture: () => Promise.reject(new Error("no pictures here")),
  });
  const square = (more: string, before = ""): string => `<svg viewBox="0 0 10 10">${before}<rect width="10" height="10" ${more}/></svg>`;
  setBrief(briefWith("#3b7ff4", {
    mark: square('fill="#ff0000"'),
    styled: square('fill="#ff0000" style="fill:#00ff00"'),
    classed: square('class="a"', "<style>.a,.b{fill:#0000ff}</style>"),
    oval: '<svg viewBox="0 0 10 10"><ellipse cx="5" cy="5" rx="9" ry="8" fill="#ffff00"/></svg>',
    thick: '<svg viewBox="0 0 10 10"><style>.a{fill:none;stroke:#00ffff;stroke-width:10px}</style><path class="a" d="M0 5H10"/></svg>',
    hidden: square('fill="#ff0000"', '<rect width="10" height="10" fill="#ffffff"/>').replace("/></svg>", ' display="none"/></svg>'),
    faint: square('fill="#000000" fill-opacity="0.2"', '<rect width="10" height="10" fill="#ffffff"/>'),
    unboxed: '<svg width="20" height="20"><defs><mask id="m"><rect width="20" height="20" fill="#fff"/></mask></defs><rect width="20" height="20" fill="#ff00ff" mask="url(#m)"/></svg>',
  }), folder);
  await loadArt();
  const canvas = createCanvas(40, 40);
  const stage = new Stage(canvas.getContext("2d") as unknown as CanvasRenderingContext2D);
  for (const [name, color] of Object.entries({ mark: [255, 0, 0], styled: [0, 255, 0], classed: [0, 0, 255], oval: [255, 255, 0], thick: [0, 255, 255], hidden: [255, 255, 255], faint: [204, 204, 204], unboxed: [255, 0, 255] })) {
    stage.at(20, 20, 1, () => art(name).draw(stage, 40));
    for (const [x, y] of [[4, 4], [35, 35]]) assert.deepEqual([...canvas.getContext("2d").getImageData(x, y, 1, 1).data].slice(0, 3), color, `${name} at ${x}, ${y}`);
  }
});

test("a place between two others is stretched, one beyond them is moved", () => {
  const places = [[100, 80], [200, 280]] as const;
  assert.deepEqual([50, 100, 150, 200, 210].map((x) => remap(x, places)), [30, 80, 180, 280, 290]);
});

test("a brief is told all that it lacks, by name", () => {
  const faults = wordFaults({ doMore: ["Do", "more"], browse: " ", schedule: { title: "When?", choices: ["a", "b", "c", 4] }, orbit: { discs: ["bell", "nut", "bell"] } }, new Set(["bell"]));
  for (const fault of ["words.doMore needs exactly 5 pieces", "words.browse needs words", "words.schedule.choices[3] needs words", 'words.orbit.discs[1] names the art "nut", which "art" does not hold', "words.trip is missing"]) {
    assert.ok(faults.includes(fault), `${fault}\n${faults.join("\n")}`);
  }
});

test("the blues of the film become the colours of the site, and grey stays grey", async () => {
  // The colours are read from the brief once, when the module loads.
  setBrief(briefWith("#ffbe25", {}), folder);
  const { onAccent, tone, WET } = await import("./tone.ts");
  assert.equal(tone("#3b7ff4"), "#ffbe25", "the accent");
  assert.equal(tone("#808080"), "#808080", "grey");
  const near = (color: string, wanted: string): void => {
    const away = [1, 3, 5].map((i) => Math.abs(parseInt(color.slice(i, i + 2), 16) - parseInt(wanted.slice(i, i + 2), 16)));
    assert.ok(Math.max(...away) <= 14, `${color} is not near ${wanted}`);
  };
  near(tone("#f0eef2"), THEME.paper);
  near(tone("#d1d9ee"), THEME.sky);
  near(tone("#222429"), THEME.ink);
  assert.equal(onAccent(), THEME.ink, "a light accent has dark writing on it");
  assert.notEqual(WET, "#ffbe25", "yellow writing on a yellow sky is darker than the accent");
});
