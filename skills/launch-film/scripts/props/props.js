/** Things that are not plush: laptop, key ring, clasp, chain, acrylic case, gadget, cord, hedge. */
import * as g from "./geo.js";
import { put, group, furry } from "./things.js";
import * as m from "./materials.js";

/** An open laptop, its hinge at the origin, its lid leaning back over -y, the keyboard towards +y. */
export async function laptop({ at, turn = [0, 0, 0], size = 1, color = "#8e8d92", open = 108, mark, parent } = {}) {
  const root = group("Laptop", { at, turn, size, parent }), shell = m.aluminium(color), w = 2.3, d = 1.55, sew = (n, mesh, mat, o) => put(n, mesh, mat, { parent: root, ...o });
  const flat = (mesh) => g.bend(mesh, (x, y, z) => [x, z, -y]);
  await sew("base", flat(g.plate(w, d, 0.07, 0.1, 0.022)), shell, { at: [0, d / 2, 0] });
  await sew("well", flat(g.plate(w * 0.86, d * 0.46, 0.012, 0.03, 0.004)), m.vinyl("#1b1b1e", 0.1, 0), { at: [0, d * 0.32, 0.031] });
  const keys = [], rows = [14, 14, 13, 12, 9];
  rows.forEach((n, j) => { for (let i = 0; i < n; i++) { const wide = (w * 0.84) / n, key = flat(g.plate(wide - 0.018, 0.115, 0.03, 0.018, 0.008, 3)); keys.push(g.bend(key, (x, y, z) => [x - w * 0.42 + wide * (i + 0.5), y + 0.21 + j * 0.135, z + 0.045])); } });
  await sew("keys", g.join(...keys), m.vinyl("#232327", 0.25, 0));
  await sew("pad", flat(g.plate(0.85, 0.5, 0.008, 0.03, 0.003)), m.aluminium(m.lighter(color, 0.12)), { at: [0, d * 0.79, 0.034] });
  const lid = group("Lid", { at: [0, -0.02, 0.045], turn: [open - 90, 0, 0], parent: root });
  await sew("lid", g.plate(w, d, 0.045, 0.1, 0.018, 12), shell, { at: [0, 0, d / 2], parent: lid });
  await sew("screen", g.plate(w * 0.965, d * 0.945, 0.006, 0.06, 0.002), m.vinyl("#0b0b10", 0.9, 0), { at: [0, 0.024, d / 2], parent: lid });
  await sew("hinge", g.sweep([[-w * 0.36, 0, 0], [w * 0.36, 0, 0]], 0.036), m.vinyl("#2a2a2e", 0.3, 0), { at: [0, 0, 0.03] });
  if (mark) {
    const lines = g.place(mark.lines, { height: mark.height ?? 0.34, at: [0, 0] }), shape = g.outline(lines, { soft: 0.002, winding: mark.winding }), [x0, z0, x1, z1] = shape.box;
    await sew("lid mark", g.bend(g.solid(g.pillow(shape, { depth: 0.02, edge: 0.006 }), { min: [x0 - 0.02, -0.02, z0 - 0.02], max: [x1 + 0.02, 0.02, z1 + 0.02], cells: 150, relax: 1 }), (x, y, z) => [x, y * 0.6, z]), m.metal("#e9e9ee", 0.12), { at: [0, -0.024, d * 0.55], parent: lid });
  }
  return root;
}

const STEEL = () => m.metal("#c2c4ca", 0.13);
/** A split ring: two turns of flat wire, one end slipping under the other. */
export async function splitRing({ at = [0, 0, 0], r = 1, wire = 0.085, tilt = [0, 0, 0], parent }) {
  const n = 240, line = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = Math.PI / 2 + 0.18 + t * 2 * Math.PI * 1.93, side = (g.step(0.44, 0.56, t) - 0.5) * wire * 1.08; return [r * Math.cos(a), side, r * Math.sin(a)]; });
  const section = g.rounded([[0, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0, -0.5]], 0.34, 5).slice(0, -1);
  return put("Split ring", g.sweep(line, wire, { section: section.map(([a, b]) => [a * 0.98, b * 1.35]), up: [0, 1, 0], round: true }), STEEL(), { at, turn: tilt, parent });
}
const stadium = (r, long, n = 20) => { const out = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; out.push([r * Math.cos(a), 0, long / 2 + r * Math.sin(a)]); } for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * Math.PI; out.push([r * Math.cos(a), 0, -long / 2 + r * Math.sin(a)]); } return out; };
/** A chain that hangs from `top`, `count` links long. Returns the height of its lowest point. */
export async function chain({ top, count, r = 0.062, long = 0.085, wire = 0.02, parent, hex = "#dcdde1", first = 0 }) {
  const pitch = long + 2 * r - 2 * wire, one = stadium(r, long), links = [];
  for (let i = 0; i < count; i++) {
    const turn = (i + first) % 2 ? 78 : 12, a = (turn * Math.PI) / 180, z = top[2] - r - long / 2 - i * pitch, lean = (i % 3 - 1) * 0.004;
    links.push(g.sweep(one.map(([x, , c]) => [top[0] + x * Math.cos(a) + lean, top[1] + x * Math.sin(a), z + c]), wire, { closed: true, around: 14 }));
  }
  await put("Chain", g.join(...links), m.metal(hex, 0.14), { parent });
  return top[2] - long - 2 * r - (count - 1) * pitch;
}
/** A ring wrapped in ruched velour for most of its way, bare metal for the rest. */
export async function scrunchRing({ at, r, color, bare = "#d99a78", parent, thin }) {
  await put("Wrap core", g.torus(r, 0.052), m.metal(bare, 0.15), { at, parent });
  const from = 0.35, turn = 2 * Math.PI * 0.72, n = 420, line = Array.from({ length: n + 1 }, (_, i) => { const a = from + (turn * i) / n; return [r * Math.cos(a), 0, r * Math.sin(a)]; });
  const mesh = g.sweep(line, (t) => { const k = t * 23, fold = Math.abs(Math.sin(k * Math.PI)) ** 0.7; return 0.075 + 0.036 * fold + 0.006 * Math.sin(k * 5.1); }, { round: true, around: 30 });
  await furry("Wrap", mesh, { fabric: { base: "velour", length: 0.02, density: 80000 }, paint: () => [color, 1], at, parent, thin });
}
/** A trigger clasp that hangs from its bow: `at` is the inside top of the bow. Returns the place of its lower ring. */
export async function clasp({ at, size = 1, parent }) {
  const root = group("Clasp", { at, size, parent }), sew = (n, mesh, o) => put(n, mesh, STEEL(), { parent: root, ...o });
  const flat = g.rounded([[0, -0.6], [1, -0.6], [1, 0.6], [-1, 0.6], [-1, -0.6], [0, -0.6]], 0.45, 5).slice(0, -1);
  const hook = g.through([[-0.2, 0, -0.78], [-0.2, 0, -0.35], [-0.16, 0, -0.1], [0, 0, 0.03], [0.16, 0, -0.1], [0.2, 0, -0.35], [0.2, 0, -0.8]], 12);
  await sew("bow", g.sweep(hook, 0.056, { section: flat, up: [0, 1, 0] }));
  await sew("gate", g.sweep([[-0.2, -0.015, -0.76], [-0.198, -0.015, -0.3]], 0.05, { round: true, around: 20 }), {});
  await sew("slot", g.sphere(0.03, 20), { at: [-0.2, -0.05, -0.34] });
  await sew("block", g.plate(0.54, 0.24, 0.17, 0.06, 0.03), { at: [0, 0, -0.87] });
  await sew("rivet", g.bend(g.drum(0.045, 0.03, 0.01, 32), (x, y, z) => [x, z, y]), { at: [-0.17, -0.09, -0.87] });
  await sew("neck", g.lathe(g.rounded([[0, -0.1], [0.12, -0.1], [0.12, -0.035], [0.07, -0.02], [0.07, 0.03], [0, 0.03]], 0.02), 40), { at: [0, 0, -1.02] });
  const eye = g.circle(0.2, 60, [0, 0, -1.3]);
  await sew("eye", g.sweep(eye, 0.05, { closed: true, section: flat.map(([a, b]) => [a * 0.95, b * 0.95]), up: (t, p) => [0, 1, 0] }));
  return { low: [at[0], at[1], at[2] - 1.5 * size], top: [at[0], at[1], at[2] + 0.086 * size] };
}
/** Braided cord along a line: strands that cross over and under. */
export async function cord({ line, radius = 0.055, colors, parent, name = "Cord" }) {
  const count = 8, turns = line.reduce((s, p, i) => (i ? s + Math.hypot(...g.add(p, line[i - 1], -1)) : 0), 0) / (radius * 5.2);
  await put(name, g.sweep(line, radius * 0.86, { round: true, around: 16 }), m.thread(m.darker(colors[0], 0.4)), { parent });
  // Every strand is a helix round the line, laid on the frames of the line itself.
  const frames = []; let side = null;
  line.forEach((p, i) => { const along = g.unit(g.add(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)], -1)); side = g.unit(side ? g.add(side, along, -g.dot(side, along)) : g.cross(along, Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); frames.push([p, side, g.cross(side, along)]); });
  const at = (t) => { const f = t * (frames.length - 1), i = Math.min(frames.length - 2, Math.floor(f)), k = f - i; return [0, 1, 2].map((q) => g.between(frames[i][q], frames[i + 1][q], k)); };
  for (const way of [1, -1]) {
    const meshes = [];
    for (let s = 0; s < count; s++) {
      const steps = Math.max(24, Math.round(turns * 18)), points = [];
      for (let i = 0; i <= steps; i++) { const t = i / steps, a = way * t * turns * 2 * Math.PI + (s / count) * 2 * Math.PI, [p, u, v] = at(t), lift = radius * (0.95 + 0.1 * way * Math.sin(t * turns * 2 * Math.PI * count + s * 3)); points.push(g.add(g.add(p, u, Math.cos(a) * lift), v, Math.sin(a) * lift)); }
      meshes.push(g.sweep(points, radius * 0.27, { around: 6 }));
    }
    await put(`${name} braid`, g.join(...meshes), m.thread(colors[way > 0 ? 0 : 1 % colors.length]), { parent });
  }
}

/** A case of clear acrylic with a metal rim, a tab with a hole on top; `lines` is its outline, `tab` the middle of the hole. */
export async function acrylic({ lines, depth, tab, parent }) {
  const shape = g.outline(lines, { soft: 0.03, cells: 160 }), [x0, z0, x1, z1] = shape.box;
  const hole = (x, z) => Math.hypot(x - tab[0], z - tab[1]) - 0.075;
  const outer = g.pillow({ at: (x, z) => Math.min(shape.at(x, z), hole(x, z)) }, { depth, edge: 0.12 });
  const box = { min: [x0 - 0.05, -depth, z0 - 0.05], max: [x1 + 0.05, depth, z1 + 0.05], cells: 150, relax: 3 };
  const shell = await put("Acrylic", g.solid(outer, box), m.clear(), { parent });
  shell.visible_shadow = false;
  const rim = lines[0].map(([x, z]) => [x, 0, z]), smooth = [];
  for (let i = 0; i < rim.length; i++) { const p = rim[i], q = rim[(i + 1) % rim.length]; smooth.push(p.map((v, k) => (v + q[k]) / 2)); }
  await put("Rim", g.sweep(smooth, 0.032, { closed: true, around: 18, section: g.rounded([[0, -2.1], [1, -2.1], [1, 2.1], [-1, 2.1], [-1, -2.1], [0, -2.1]], 0.7, 5).slice(0, -1), up: [0, 1, 0] }), STEEL(), { parent });
  await put("Eyelet", g.bend(g.torus(0.085, 0.024), (x, y, z) => [x + tab[0], y * 3, z + tab[1]]), STEEL(), { parent });
}

/** A gadget with a black glass screen `screen` wide and high, its middle at the origin, facing -y. */
export async function gadget({ screen: [w, h], color = "#2a2a2e", parent }) {
  const root = group("Gadget", { parent }), edge = 0.13, sew = (n, mesh, mat, o) => put(n, mesh, mat, { parent: root, ...o });
  const [W, H] = [w + 2 * edge, h + 2 * edge], r = 0.46;
  await sew("case", g.plate(W + 0.1, H + 0.1, 0.42, r + 0.05, 0.17, 14), m.metal(color, 0.2), { at: [0, 0.26, 0] });
  await sew("bezel", g.plate(W, H, 0.09, r, 0.035, 14), m.screen(), { at: [0, 0.035, 0] });
  await sew("bezel ring", g.sweep(ringOf(W + 0.012, H + 0.012, r).map(([x, z]) => [x, 0.045, z]), 0.017, { closed: true }), m.metal("#8d8d94", 0.15));
  await sew("lens", g.bend(g.drum(0.026, 0.01, 0.004, 32), (x, y, z) => [x, z, y]), m.glass("#30344a"), { at: [0, -0.012, h / 2 + edge * 0.45] });
  await sew("crown", g.bend(g.drum(0.1, 0.09, 0.02, 48), (x, y, z) => [z, x, y]), m.metal(m.lighter(color, 0.15), 0.2), { at: [W / 2 + 0.08, 0.26, h * 0.2] });
  await sew("loop", g.sweep([[-0.13, 0.26, -H / 2 - 0.03], [-0.12, 0.26, -H / 2 - 0.13], [0, 0.26, -H / 2 - 0.16], [0.12, 0.26, -H / 2 - 0.13], [0.13, 0.26, -H / 2 - 0.03]], 0.032, { round: true }), m.metal("#6c6c73", 0.2));
  return { root, low: -H / 2 - 0.14, W, H };
}
export function ringOf(w, h, r, per = 12) {
  const out = [];
  for (const [cx, cz, q] of [[w / 2 - r, h / 2 - r, 0], [r - w / 2, h / 2 - r, 1], [r - w / 2, r - h / 2, 2], [w / 2 - r, r - h / 2, 3]]) for (let i = 0; i <= per; i++) { const a = ((q + i / per) * Math.PI) / 2; out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  return out;
}

/** A clipped conifer hedge `long` wide and `high` tall: thousands of flat, feathered sprays over a dark core. */
export async function hedge({ long, high, dark = "#2a5226", light = "#bdd267", seed = 4 }) {
  const roll = g.dice(seed), hill = (x) => high * (0.63 + 0.03 * Math.sin(x * 1.7 + 1) + 0.025 * Math.sin(x * 4.1) + 0.02 * Math.sin(x * 9.3 + 2)), material = m.leaves(dark, light);
  // Some sprays to choose from, each one unit long, lying in x and y with the tip along y.
  const sprays = [];
  for (let kind = 0; kind < 9; kind++) {
    const points = [], faces = [], sizes = [], tints = [], pairs = 15, bow = (roll() - 0.5) * 0.35;
    const stem = (t) => [bow * t * t, t, -0.22 * t * t];
    const scale = (p, along, side, size, tint) => {
      const k = points.length / 3;
      points.push(...p, ...g.add(g.add(p, along, size * 0.5), side, size * 0.24), ...g.add(p, along, size), ...g.add(g.add(p, along, size * 0.5), side, -size * 0.24), ...g.add(g.add(p, along, size * 0.5), [0, 0, 1], size * 0.12));
      faces.push(k, k + 4, k + 1, k + 1, k + 4, k + 2, k + 2, k + 4, k + 3, k + 3, k + 4, k); sizes.push(3, 3, 3, 3);
      for (let i = 0; i < 5; i++) tints.push(tint, tint, tint, 1);
    };
    const twig = (from, along, length, tint, fork) => {
      const side = g.unit(g.cross(along, [0, 0, 1])), n = Math.max(2, Math.round(length / 0.034));
      for (let i = 0; i < n; i++) {
        const t = i / n, p = g.add(g.add(from, along, length * t), [0, 0, -1], 0.25 * length * t * t), size = 0.066 * (1 - 0.35 * t);
        for (const s of [-1, 1]) scale(p, g.unit(g.add(along, side, s * 0.42)), side, size, Math.min(1, tint + 0.35 * t));
        if (fork && i > 1 && i % 2 === 0 && t < 0.75) twig(p, g.unit(g.add(along, side, (i % 4 ? 1 : -1) * 0.75)), length * 0.4 * (1 - t), tint + 0.1, false);
      }
      scale(g.add(from, along, length * 0.95), along, side, 0.06, Math.min(1, tint + 0.4));
    };
    for (let i = 1; i <= pairs; i++) for (const s of [-1, 1]) {
      const t = (i - (s > 0 ? 0.5 : 0)) / pairs, long1 = 0.42 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.8)) ** 0.8 * (0.75 + 0.45 * roll());
      twig(stem(t * 0.92), g.unit([s * 0.8, 0.85, (roll() - 0.5) * 0.35]), long1, 0.12 + 0.4 * t, true);
    }
    twig(stem(0.9), [0, 1, 0], 0.16, 0.6, false);
    sprays.push(await put(`Spray ${kind}`, { positions: new Float32Array(points), faces: new Int32Array(faces), sizes: new Int32Array(sizes) }, material, { smooth: false, colors: new Float32Array(tints), at: [0, 60, 0] }));
  }
  const count = Math.round(long * 190);
  for (let i = 0; i < count; i++) {
    const x = (roll() - 0.5) * (long + 0.8), top = hill(x), v = roll() ** 0.8, stray = v > 0.9 && roll() < 0.22;
    const ob = D.objects.new("Leaf", sprays[Math.floor(roll() * sprays.length)].data);
    C.scene.collection.objects.link(ob);
    ob.location = [x, -0.42 * Math.sin(Math.min(1, (1 - v) / 0.25) * Math.PI / 2) + 0.1 * roll(), top * v - 0.3];
    // The tip points up and out towards the front, more upright near the top, the flat side to the viewer.
    const lift = 38 + 34 * v + (roll() - 0.5) * 34, size = (0.5 + 0.32 * roll()) * (stray ? 1.35 : 1);
    ob.rotation_euler = [(180 - lift) * (Math.PI / 180), (roll() - 0.5) * 0.9, (roll() - 0.5) * (stray ? 1.2 : 2.0)];
    ob.rotation_mode = "XYZ"; ob.scale = [size, size, size];
  }
  const core = g.sweep(Array.from({ length: 80 }, (_, i) => { const x = (i / 79 - 0.5) * (long + 0.8); return [x, 0.16, hill(x) * 0.44]; }), 1, { up: [0, 1, 0], section: Array.from({ length: 20 }, (_, i) => [Math.cos((i / 10) * Math.PI) * high * 0.33, Math.sin((i / 10) * Math.PI) * 0.36]) });
  await put("Core", core, m.vinyl("#16260f", 0, 0));
}
