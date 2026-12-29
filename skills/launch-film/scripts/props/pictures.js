/** The pictures of a brand. Each builds its scene and returns what was measured on it, in pixels. */
import * as g from "./geo.js";
import * as m from "./materials.js";
import { open, lights, camera, pixels, shoot } from "./studio.js";
import { toy, markLines, bodyOf } from "./character.js";
import { put, furry, group } from "./things.js";
import * as props from "./props.js";
import { icon } from "./icons.js";
import { over, completeToy } from "./brand.js";

const DEG = Math.PI / 180;
const round = (points) => points.map((p) => p.map((v) => Math.round(v * 10) / 10));
const colors = (brand) => ({ main: brand.accent, pale: m.lighter(brand.accent, 0.55), deep: m.darker(brand.accent, 0.55), spark: "#ffc53d", ...brand.palette });

/** The helper with headphones at its laptop. `lid` closes its eyes; nothing else changes. */
async function helper(brand, run, lid) {
  const { yaw = 30, across = 2.5, target = [0.15, 0, 1.15], height = 1.9, distance = 9, laptop = {}, pose = {}, wears } = brand.pictures?.helper ?? {};
  await open({ width: 1000, height: 1000, ...run });
  const spec = { ...brand.helper, wears: [...(wears ?? brand.helper.wears ?? []), { kind: "headphones", ...brand.helper.headphones }] };
  const { eyes } = await toy(spec, { pose: { arms: "type", legs: "sit", ...pose }, lid, thin: run.thin });
  await props.laptop({ at: [0.35, -2.25, 0.02], size: 1, ...laptop });
  lights({ at: [0, 0, 1], size: 2.1, rim: 1.1 });
  camera({ from: [target[0] - distance * Math.sin(yaw * DEG), target[1] - distance * Math.cos(yaw * DEG), height], target, across });
  await shoot(run.out);
  return { eyes: round(pixels(eyes)), radius: Math.round((brand.helper.face.eyes.size * 1000) / across) };
}

/** From the front, cut off below. The middle between the eyes and their distance are given in pixels. */
async function face(brand, run) {
  const want = { x: 448.5, y: 295, apart: 227 };
  await open({ width: 900, height: 735, ...run });
  const { eyes } = await toy(over(brand.helper, brand.pictures?.face?.helper), { pose: { arms: "down", ...brand.pictures?.face?.pose }, thin: run.thin });
  lights({ at: [0, 0, 1], size: 2 });
  const middle = g.between(eyes[0], eyes[1], 0.5), cam = camera({ from: g.add(middle, [0, -11, 0]), target: middle, across: 3 });
  // The camera looks straight at the middle, so its lens and its shift can be solved from one measurement.
  const [a, b] = pixels(eyes);
  cam.data.lens *= want.apart / (b[0] - a[0]);
  cam.data.shift_x = 0.5 - want.x / 900; cam.data.shift_y = (want.y - 367.5) / 900;
  await shoot(run.out);
  const seen = pixels(eyes);
  return { eyes: round(seen), middle: [(seen[0][0] + seen[1][0]) / 2, (seen[0][1] + seen[1][1]) / 2], apart: seen[1][0] - seen[0][0] };
}

async function loop(brand, run) {
  await open({ width: 260, height: 272, ...run });
  await props.splitRing({ r: 1, wire: 0.13, tilt: [4, 0, 10] });
  lights({ size: 2, at: [0, 0, 0], key: 0.8 });
  camera({ from: [0.4, -9, 0.3], target: [0, 0, 0], across: 2.4 });
  await shoot(run.out);
  return {};
}

/** A camera that sees `across` units over the width of the picture, the point `at` on pixel `on`, from far away. */
function flat({ width, height }, across, at, on, distance = 14) {
  const cam = camera({ from: g.add(at, [0, -distance, 0]), target: at, across });
  cam.data.shift_x = 0.5 - on[0] / width; cam.data.shift_y = (on[1] - height / 2) / width;
  return cam;
}

async function charmCape(brand, run) {
  const size = { width: 900, height: 1500 }, p = brand.pictures?.cape ?? {};
  await open({ ...size, ...run });
  const spec = over(brand.helper, { wears: undefined, ...p.helper });
  spec.wears = [...(brand.helper.wears ?? []), { kind: "cape", ...p.cape }];
  const { body } = await toy(spec, { pose: { arms: "out", ...p.pose }, thin: run.thin });
  const top = body.top(0, 0).p[2] + (p.lift ?? 0), ringR = p.ring ?? 0.66, count = p.links ?? 5;
  // From above: the wrapped ring, a chain, a jump ring and a loop of ribbon sewn into the crown.
  await put("Ribbon", g.sweep([...g.circle(0.075, 24, [0, 0, top + 0.1], [[0, 1, 0], [0, 0, 1]], -0.9, Math.PI + 1.8)], 1, { up: [1, 0, 0], section: [[-0.012, -0.05], [0.012, -0.05], [0.012, 0.05], [-0.012, 0.05]] }), m.satin(p.cape?.color ?? brand.accent));
  const jump = top + 0.27;
  await put("Jump ring", g.sweep(g.circle(0.125, 60, [0, 0, jump]), 0.022, { closed: true }), m.metal("#dcdde1", 0.13));
  const chainTop = jump + 0.105 + (0.085 + 2 * 0.062 - 0.04) * (count - 1) + 0.085 + 0.124 - 0.02;
  await props.chain({ top: [0, 0, chainTop], count });
  const ringAt = [0, 0, chainTop + ringR - 0.075];
  await props.scrunchRing({ at: ringAt, r: ringR, color: p.ringColor ?? p.cape?.color ?? brand.accent, bare: p.bare, thin: run.thin });
  lights({ at: [0, 0, 1.4], size: 2.6 });
  const highest = ringAt[2] + ringR, across = p.across ?? 3.25;
  flat(size, across, [0, 0, highest], [450, p.top ?? 60]);
  await shoot(run.out);
  return { hang: round(pixels([[0, 0, highest]]))[0], middle: round(pixels([[0, 0, 0.95]]))[0], unit: Math.round(900 / across) };
}

/** A companion that is an object of the brand with a face on it. Returns the box it takes up. */
async function thing(brand, { icon: kind, at, scale, turn, box, colors: own, face: f }) {
  const root = await icon(kind, { ...colors(brand), ...own }, { at, size: scale, turn });
  if (f) {
    for (const s of [-1, 1]) await put("Eye", g.bend(g.sphere(f.size, 32), (x, y, z) => [x + (s * f.apart) / 2, y * 0.6 + f.y, z * 1.08 + f.z]), m.beads(f.eye ?? "#0a0809"), { parent: root });
    const smile = Array.from({ length: 15 }, (_, i) => { const u = (i / 14) * 2 - 1; return [u * f.apart * 0.17, f.y - 0.004, f.z - f.size * 1.1 + 0.022 * (u * u - 1)]; });
    await put("Smile", g.sweep(smile, 0.0085, { round: true }), m.vinyl(f.color ?? "#0a0809", 0.6), { parent: root });
    for (const s of [-1, 1]) await put("Blush", g.bend(g.sphere(f.size * 0.9, 24), (x, y, z) => [x * 1.2 + s * f.apart * 0.78, y * 0.12 + f.y + 0.006, z * 0.7 + f.z - f.size * 1.3]), m.vinyl(f.blush ?? "#ff8fae", 0.3), { parent: root });
  }
  return box;
}

async function charmCase(brand, run) {
  const size = { width: 700, height: 1300 }, p = brand.pictures?.case ?? {};
  await open({ ...size, ...run });
  const mate = brand.companion, spec = mate.body?.shape ? completeToy(mate, brand.accent) : over(brand.helper, mate);
  const [x0, , x1, topZ] = mate.icon ? await thing(brand, mate) : (await toy(spec, { pose: { arms: "hug", ...p.pose }, thin: run.thin })).body.box, low = p.low ?? (spec.legs === false ? -0.12 : -0.42), wide = (x1 - x0) / 2 + (p.room ?? 0.2), high = topZ + (p.head ?? 0.2), k = p.square ?? 2.7;
  // The case follows a rounded shape round the toy and grows a tab at the top.
  const [cz, h] = [(high + low) / 2, (high - low) / 2], tab = [0, high + 0.11], line = [];
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), x = wide * Math.sign(c) * Math.abs(c) ** (2 / k);
    let z = cz + h * Math.sign(s) * Math.abs(s) ** (2 / k);
    if (s > 0) z = Math.max(z, z + 0.27 * g.bell(x, 0.17) ** 1.2);
    line.push([x, z]);
  }
  line.closed = true;
  const deep = p.depth ?? (spec.body.depth ?? 1.2) + (p.deep ?? 0.35);
  await props.acrylic({ lines: [line], depth: deep, tab });
  const s = p.clasp ?? 1.12, jump = tab[1] + 0.1;
  await put("Jump ring", g.sweep(g.circle(0.14, 60, [0, 0, jump], [[0.35, 0.94, 0], [0, 0, 1]]), 0.026, { closed: true }), m.metal("#dcdde1", 0.13));
  const hang = jump + 0.12 + 1.5 * s;
  const { top } = await props.clasp({ at: [0, 0, hang], size: s });
  // Paracord through the lower ring of the clasp: a loop, a wrapped knot and two tails that hang in front of the case.
  const e = [0.16 * s, 0, hang - 1.32 * s], cordColors = p.cord ?? [brand.accent, m.lighter(brand.accent, 0.4)], dir = g.unit([0.62, 0, -0.95]), side = g.unit([0.95, 0, 0.62]), on = (a, b, y) => { const q = g.add(g.add(e, dir, a), side, b); return [q[0], y - (deep / 2 + 0.06) * g.step(0.15, 1.05, a), q[2]]; };
  const r = 0.06;
  await props.cord({ line: g.through([on(0.62, -0.05, -0.1), on(0.4, -0.13, -0.12), on(0.12, -0.12, -0.14), on(-0.08, 0, -0.06), on(0.1, 0.12, 0.1), on(0.4, 0.12, 0.08), on(0.62, 0.05, 0.02)], 12), radius: r, colors: cordColors });
  const wrap = Array.from({ length: 131 }, (_, i) => { const t = i / 130, a = t * 2 * Math.PI * 5, q = on(0.56 + 0.5 * t, 0.115 * Math.cos(a), -0.04 + 0.115 * Math.sin(a)); return q; });
  await props.cord({ line: wrap, radius: r, colors: cordColors, name: "Wrap" });
  for (const [b, y, long] of [[-0.05, -0.05, p.tail ?? 2.2], [0.06, 0.03, (p.tail ?? 2.2) - 0.12]]) {
    await props.cord({ line: g.through([on(0.9, b * 0.8, y), on(1.5, b * 1.9, y - 0.02), on(long, b * 1.25 + 0.05, y - 0.05)], 14), radius: r, colors: cordColors, name: "Tail" });
    await put("Tip", g.sweep([on(long - 0.02, b * 1.25 + 0.05, y - 0.05), on(long + 0.12, b * 1.25 + 0.058, y - 0.05)], r * 1.08, { round: true }), m.metal("#dcdde1", 0.2));
  }
  lights({ at: [0, 0, 1.4], size: 2.4, key: 1.35, fill: 1.5, sky: 1.3 });
  // As large as it can be: the case with its cord fills the width, or the height.
  const reach = wide + (p.beside ?? 0.58), across = 700 / Math.min(664 / (wide + reach), 1250 / (top[2] - low + 0.06));
  flat(size, across, top, [18 + ((wide + 0.03) * 700) / across, 24]);
  await shoot(run.out);
  return { hang: round(pixels([top]))[0], middle: round(pixels([[0, 0, cz]]))[0], unit: Math.round(700 / across) };
}

async function icons(brand, run) {
  await open({ width: 640, height: 640, ...run });
  const c = colors(brand), size = 0.86;
  for (const [i, entry] of brand.icons.entries()) {
    const cell = i < 4 ? i : i + 1, { kind, ...place } = typeof entry === "string" ? { kind: entry } : entry;
    await icon(kind, { ...c, ...place.colors }, { at: [(cell % 3) - 1, 0, 1 - Math.floor(cell / 3)], size: size * (place.size ?? 1), turn: place.turn });
  }
  lights({ at: [0, 0, 0], size: 2.6, key: 1.05, below: 0.8 });
  camera({ from: [0, -20, 0], target: [0, 0, 0], across: 3, ortho: true });
  await shoot(run.out);
  return {};
}

async function toys(brand, run) {
  const size = { width: 920, height: 560 }, across = brand.pictures?.toys?.across ?? 5.6;
  await open({ ...size, ...run });
  for (const [i, { x, size: tall = 1, pose, turn = 0, ...change }] of brand.toys.entries()) {
    const spec = change.body?.shape ? completeToy(change, brand.accent) : over(brand.helper, change), legs = spec.legs === false ? 0 : (spec.legs?.length ?? 0.42);
    const ground = spec.legs === false ? 0 : bodyOf(spec.body).under(spec.legs?.x ?? 0.33).p[2] + 0.16 - legs - (spec.legs?.radius ?? 0.19) * (spec.boots ? 1.75 : 1.12);
    await toy(spec, { at: [((x - 460) / 920) * across, 0, -Math.min(0, ground) * tall], size: tall, pose, turn: [0, 0, turn], thin: run.thin * 0.8, name: `Toy ${i}` });
  }
  lights({ at: [0, 0, 1], size: 2.8 });
  flat(size, across, [0, 0, 0], [460, 546], 20);
  await shoot(run.out);
  return {};
}

async function waving(brand, run) {
  const size = { width: 640, height: 320 }, across = brand.pictures?.waving?.across ?? 5.7;
  await open({ ...size, ...run });
  const low = brand.pictures?.waving?.low ?? 0.5;
  await toy(brand.helper, { at: [-across / 4, 0, low], pose: { arms: ["down", "wave"] }, turn: [0, 0, 8], thin: run.thin * 0.7, name: "Plain" });
  await toy(over(brand.helper, brand.costume), { at: [across / 4, 0, low], pose: { arms: ["down", "wave"] }, turn: [0, 0, 8], thin: run.thin * 0.7, name: "Dressed" });
  lights({ at: [0, 0, 1.3], size: 2.8 });
  flat(size, across, [0, 0, 0], [320, 312], 20);
  await shoot(run.out);
  return {};
}

/** The gadget with its screen square to the camera, held from behind by a big paw of the helper. */
async function gadgetHeld(brand, run) {
  const size = { width: 666, height: 957 }, middle = [305, 347], unit = 222;
  await open({ ...size, ...run });
  const { low, W, H } = await props.gadget({ screen: [1, 242 / 222], color: brand.gadget?.color });
  const { helper } = brand, tone = brand.gadget?.paw ?? helper.armColor ?? helper.color, y = 0.72;
  // A mitt: the palm behind the gadget, three fingers round its left side, the thumb round its right side, the arm going down.
  const bone = (line, r0, r1) => { const path = g.through(line, 6); return (x, yy, z) => { let best = -9; for (let i = 0; i < path.length; i += 1) { const [a, b, c] = path[i], r = r0 + ((r1 - r0) * i) / (path.length - 1), d = r - Math.hypot(x - a, yy - b, z - c); if (d > best) best = d; } return best; }; };
  const paw = g.melt(0.16, g.ball([0.12, y + 0.18, -0.3], [0.88, 0.42, 0.95]), bone([[0.3, y + 0.25, -0.9], [0.5, y + 0.35, -1.9], [0.72, y + 0.4, -3.1]], 0.62, 0.7),
    bone([[0.55, y + 0.05, -0.55], [W / 2 + 0.24, y - 0.16, -0.1], [W / 2 + 0.2, 0.12, 0.4]], 0.3, 0.215));
  const fingers = [0.34, -0.08, -0.48].map((z, i) => bone([[-0.3, y + 0.1, z - 0.12], [-W / 2 - 0.12, y - 0.12, z - 0.02], [-W / 2 - 0.2, 0.12, z + 0.04], [-W / 2 - 0.08, -0.03, z + 0.05]], 0.24, 0.15 - i * 0.006));
  const field = g.melt(0.07, paw, ...fingers), fabric = { base: "fleece", ...(typeof helper.fabric === "object" && helper.fabric) };
  const mesh = g.solid(field, { min: [-1.35, -0.4, -3.0], max: [1.6, 1.7, 0.95], cells: 120 });
  await furry("Paw", mesh, { fabric, scale: 1.05, thin: run.thin, paint: () => [tone, 1] });
  // The cord hangs in front of the paw, knotted once.
  const cordColors = brand.gadget?.cord ?? ["#2b2a30", "#4a4852"], front = (z) => { const hit = g.meet(field, [-0.05, -3, z], [0, 1, 0]); return Math.min(0.2, (hit ? hit.p[1] : 0.5) - 0.13); };
  for (const s of [-1, 1]) {
    const upper = [low + 0.02, low - 0.3, low - 0.62, low - 0.86].map((z, i) => [s * [0.015, 0.075, 0.06, 0.02][i] - 0.05 * i, i === 0 ? 0.2 : front(z), z]);
    const lower = [low - 0.9, low - 1.3, low - 1.8, low - 2.4].map((z, i) => [s * [0.03, 0.07, 0.1, 0.14][i] - 0.15 - 0.05 * i, front(Math.max(z, -2.7)), z]);
    await props.cord({ line: g.through(upper, 10), radius: 0.03, colors: cordColors });
    await props.cord({ line: g.through(lower, 10), radius: 0.03, colors: cordColors });
  }
  const knot = low - 0.87, wrap = Array.from({ length: 91 }, (_, i) => { const t = i / 90, a = t * 2 * Math.PI * 3.5; return [-0.15 + 0.065 * Math.cos(a), front(knot) - 0.01 + 0.06 * Math.sin(a), knot + 0.09 - 0.18 * t]; });
  await props.cord({ line: wrap, radius: 0.032, colors: cordColors, name: "Knot" });
  lights({ at: [0, 0.3, -0.4], size: 2.2 });
  flat(size, 666 / unit, [0, -0.01, 0], middle, 12);
  await shoot(run.out);
  return { screen: round(pixels([[-0.5, -0.01, 121 / 222], [0.5, -0.01, -121 / 222]])) };
}

async function hedge(brand, run) {
  await open({ width: 1072, height: 196, ...run });
  const long = 10.94;
  await props.hedge({ long, high: 2, ...brand.hedge });
  lights({ at: [0, 0, 1], size: 5, key: 2.4, fill: 0.7, below: 0.1, sky: 0.8 });
  flat({ width: 1072, height: 196 }, long, [0, 0, 0], [536, 196], 30);
  await shoot(run.out);
  return {};
}

export const PICTURES = {
  helper: (brand, run) => helper(brand, run, 0), "helper-half": (brand, run) => helper(brand, run, 0.5), "helper-closed": (brand, run) => helper(brand, run, 1),
  face, loop, "charm-cape": charmCape, "charm-case": charmCase, icons, toys, waving, gadget: gadgetHeld, hedge,
};
