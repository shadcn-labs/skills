/** Small glossy objects, each about one unit across and facing -y. `c` holds the colours of the brand: main, pale, deep, spark. */
import * as g from "./geo.js";
import { put, group } from "./things.js";
import * as m from "./materials.js";
import { starPath } from "./character.js";

const upright = (mesh) => g.bend(mesh, (x, y, z) => [x, z, -y]);
const facing = (mesh) => g.bend(mesh, (x, y, z) => [x, -z, y]);
const puff = (lines, depth, edge, soft = 0.008, winding = true) => {
  const shape = g.outline(lines, { soft, cells: 120, winding }), [x0, z0, x1, z1] = shape.box, e = 0.05;
  return g.solid(g.pillow(shape, { depth, edge, lift: Math.min(edge, depth / 2) }), { min: [x0 - e, -depth / 2 - e, z0 - e], max: [x1 + e, depth / 2 + e, z1 + e], cells: 100, relax: 3 });
};
const box = (x, z, w, h, r = 0.04) => { const out = []; for (const [cx, cz, q] of [[x + w / 2 - r, z + h / 2 - r, 0], [x - w / 2 + r, z + h / 2 - r, 1], [x - w / 2 + r, z - h / 2 + r, 2], [x + w / 2 - r, z - h / 2 + r, 3]]) for (let i = 0; i <= 8; i++) { const a = ((q + i / 8) * Math.PI) / 2; out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } return out; };
const tube = (points, r, o) => g.sweep(points, r, { round: true, ...o });
const gloss = (hex) => m.vinyl(hex, 0.95);

export const ICONS = {
  async bell(k, c) {
    await k(g.lathe(g.rounded([[0, 0.4], [0.12, 0.4], [0.24, 0.26], [0.27, 0], [0.38, -0.2], [0.38, -0.27], [0, -0.27]], 0.1, 8)), gloss(c.main));
    await k(tube(g.circle(0.075, 32, [0, 0, 0.44]), 0.03, { closed: true, round: false }), gloss(c.deep));
    await k(g.hoop(0.365, 0.035), gloss(c.pale), { at: [0, 0, -0.235] });
    await k(g.sphere(0.1), gloss(c.spark), { at: [0, 0, -0.33] });
  },
  async heart(k, c) { await k(puff(g.place(g.pathLines("M12 21C5 15.5 2 12 2 8.2 2 5.3 4.3 3 7.2 3c1.9 0 3.7 1 4.800 2.600C13.100 4 14.900 3 16.800 3 19.700 3 22 5.300 22 8.200c0 3.800-3 7.300-10 12.800z"), { width: 0.84, at: [0, 0] }), 0.42, 0.24, 0.025), gloss(c.heart ?? "#ff5c8a")); },
  async rocket(k, c) {
    await k(g.lathe([[0, 0.52], ...Array.from({ length: 18 }, (_, i) => { const t = i / 17; return [0.205 * Math.sin(Math.min(1, 0.12 + t * 1.05) * Math.PI * 0.62) ** 0.9, 0.51 - t * 0.7]; }), [0.14, -0.22], [0, -0.22]]), gloss("#fbfafc"));
    await k(g.lathe([[0, 0.525], ...Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * 0.32; return [0.207 * Math.sin(Math.min(1, 0.12 + t * 1.05) * Math.PI * 0.62) ** 0.9 + 0.004, 0.515 - t * 0.7]; }), [0, 0.27]]), gloss(c.main));
    await k(g.torus(0.085, 0.024), gloss(c.deep), { at: [0, -0.19, 0.1] });
    await k(g.bend(g.sphere(0.08), (x, y, z) => [x, y * 0.4, z]), gloss("#9fd8ff"), { at: [0, -0.185, 0.1] });
    for (const a of [0, 120, 240]) await k(g.bend(puff([[[0.13, 0.02], [0.33, -0.17], [0.34, -0.36], [0.12, -0.2]]], 0.09, 0.05, 0.012), (x, y, z) => [x, y, z]), gloss(c.main), { turn: [0, 0, a - 60] });
    await k(g.lathe(g.rounded([[0, -0.2], [0.1, -0.2], [0.12, -0.27], [0, -0.27]], 0.02)), m.metal("#b9b9c4", 0.2));
    await k(g.lathe([[0, -0.24], [0.09, -0.3], [0.07, -0.4], [0, -0.54]]), m.vinyl("#ff9b2f", 0.6, 0.5));
    await k(g.lathe([[0, -0.24], [0.05, -0.29], [0.04, -0.36], [0, -0.45]]), m.vinyl("#ffe27a", 0.6, 0.5), { at: [0, -0.05, 0.0] });
  },
  async envelope(k, c) {
    await k(g.plate(0.9, 0.62, 0.17, 0.11, 0.07), gloss(c.pale));
    await k(tube(g.through([[-0.4, -0.092, 0.25], [-0.2, -0.105, 0.07], [0, -0.11, -0.06], [0.2, -0.105, 0.07], [0.4, -0.092, 0.25]], 8), 0.034), gloss(c.main));
    for (const s of [-1, 1]) await k(tube([[s * 0.4, -0.085, -0.25], [s * 0.17, -0.098, -0.03]], 0.02), gloss(m.blend(c.pale, c.main, 0.45)));
    await k(g.bend(g.sphere(0.085), (x, y, z) => [x, y * 0.5, z]), gloss(c.spark), { at: [0, -0.125, -0.07] });
  },
  async lock(k, c) {
    await k(tube([...Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (1 - i / 24); return [0.19 * Math.cos(a), 0, 0.2 + 0.19 * Math.sin(a)]; })].reduce((o, p, i, all) => (i === 0 ? [[-0.19, 0, -0.05], p] : i === all.length - 1 ? [...o, p, [0.19, 0, -0.05]] : [...o, p]), []), 0.055), m.metal("#dfe0e6", 0.15));
    await k(g.plate(0.66, 0.54, 0.3, 0.14, 0.09), gloss(c.main), { at: [0, 0, -0.2] });
    await k(facing(g.drum(0.065, 0.03, 0.012)), m.vinyl(c.deep, 0.9), { at: [0, -0.155, -0.15] });
    await k(g.plate(0.05, 0.16, 0.03, 0.02, 0.01), m.vinyl(c.deep, 0.9), { at: [0, -0.155, -0.24] });
  },
  async camera(k, c) {
    await k(g.plate(0.9, 0.58, 0.3, 0.13, 0.08), gloss(c.pale), { at: [0, 0, -0.04] });
    await k(g.plate(0.36, 0.2, 0.24, 0.07, 0.05), gloss(c.main), { at: [0, 0, 0.27] });
    await k(facing(g.lathe(g.rounded([[0, -0.1], [0.235, -0.1], [0.235, 0.12], [0.17, 0.14], [0, 0.1]], 0.03))), gloss(c.main), { at: [0, -0.16, -0.04] });
    await k(facing(g.lathe([[0, 0.05], [0.06, 0.045], [0.12, 0.03], [0.165, 0]])), m.beads("#15122b"), { at: [0, -0.262, -0.04] });
    await k(g.sphere(0.03), gloss("#cfd6ff"), { at: [-0.055, -0.3, 0.02] });
    await k(facing(g.drum(0.04, 0.03, 0.01)), gloss(c.spark), { at: [0.34, -0.15, 0.15] });
    await k(g.drum(0.065, 0.07, 0.02), gloss(c.spark), { at: [-0.3, 0, 0.27] });
  },
  async sparkles(k, c) { for (const [x, z, s, hex] of [[-0.08, -0.06, 0.43, c.spark], [0.3, 0.29, 0.21, c.main], [0.33, -0.3, 0.14, c.pale]]) await k(puff(g.place(g.pathLines(SPARK), { width: 2 * s, at: [0, 0] }), 0.3 * (0.4 + s), 0.26 * (0.2 + s * 1.6), 0.012), gloss(hex), { at: [x, 0, z] }); },
  async cog(k, c) {
    const line = [];
    for (let i = 0; i < 8; i++) for (const [t, r] of [[-0.31, 0.325], [-0.21, 0.45], [0.21, 0.45], [0.31, 0.325]]) { const a = ((i + t) / 8) * 2 * Math.PI; line.push([r * Math.cos(a), r * Math.sin(a)]); }
    await k(puff([line, starPath(24, 0.99, 0.15)], 0.24, 0.05, 0.012, false), gloss(c.main));
    await k(g.torus(0.165, 0.035), gloss(c.pale), { at: [0, -0.1, 0] });
  },
  async clapperboard(k, c) {
    await k(g.plate(0.86, 0.52, 0.12, 0.06, 0.03), gloss("#26252b"), { at: [0, 0, -0.13] });
    await stripes(k, [0, 0, 0.19], 0, c); await stripes(k, [-0.4, 0, 0.27], 17, c, 0.4);
    if (!c.plain) for (const z of [-0.08, -0.22]) await k(g.plate(0.7, 0.018, 0.02, 0.008, 0.004), m.paper("#ffffff"), { at: [0, -0.062, z] });
    if (!c.plain) await k(g.plate(0.018, 0.13, 0.02, 0.008, 0.004), m.paper("#ffffff"), { at: [0.08, -0.062, -0.29] });
    await k(facing(g.drum(0.035, 0.04, 0.01)), m.metal(), { at: [-0.38, -0.07, 0.2] });
  },
  async reel(k, c) {
    const holes = [starPath(30, 0.995, 0.44), starPath(16, 0.99, 0.055), ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * 2 * Math.PI + 0.3; return starPath(18, 0.99, 0.105).map(([x, z]) => [x + 0.255 * Math.cos(a), z + 0.255 * Math.sin(a)]); })];
    for (const y of [-0.1, 0.1]) await k(puff(holes, 0.05, 0.02, 0.004, false), gloss(c.main), { at: [0, y, 0] });
    await k(facing(g.drum(0.3, 0.17, 0.01)), m.vinyl("#2a2320", 0.9), {});
    await k(g.sweep(g.through([[0.29, 0, -0.08], [0.4, 0, -0.33], [0.2, 0.03, -0.44], [0.48, 0.02, -0.5]], 8), 1, { up: [0, 1, 0], section: [[-0.006, -0.075], [0.006, -0.075], [0.006, 0.075], [-0.006, 0.075]] }), m.vinyl("#2a2320", 0.9));
  },
  async playhead(k, c) {
    await k(g.plate(0.95, 0.17, 0.12, 0.05, 0.03), gloss("#33323a"), { at: [0, 0.03, -0.13] });
    await k(g.plate(0.42, 0.17, 0.13, 0.05, 0.035), gloss(c.pale), { at: [-0.2, 0.0, -0.13] });
    await k(g.plate(0.95, 0.13, 0.12, 0.05, 0.03), gloss("#4a4853"), { at: [0, 0.03, -0.32] });
    await k(g.plate(0.3, 0.13, 0.13, 0.05, 0.035), gloss(c.spark), { at: [0.24, 0.0, -0.32] });
    await k(puff([[[-0.14, 0.44], [0.14, 0.44], [0.14, 0.26], [0, 0.1], [-0.14, 0.26]]], 0.18, 0.07, 0.015), gloss(c.main), { at: [0.06, -0.06, 0] });
    await k(tube([[0.06, -0.06, 0.15], [0.06, -0.06, -0.44]], 0.024), gloss(c.main));
  },
  async play(k, c) {
    await k(facing(g.drum(0.44, 0.2, 0.08)), gloss(c.main));
    await k(puff([[[-0.13, 0.2], [0.21, 0], [-0.13, -0.2]]], 0.14, 0.06, 0.02), gloss("#ffffff"), { at: [0.01, -0.1, 0] });
  },
  async keyframe(k, c) {
    await k(g.plate(0.56, 0.56, 0.24, 0.1, 0.1), gloss(c.main), { turn: [0, 45, 0] });
    for (const s of [-1, 1]) await k(g.plate(0.2, 0.2, 0.14, 0.04, 0.05), gloss(c.pale), { at: [s * 0.4, 0.06, -0.3], turn: [0, 45, 0] });
    await k(tube([[-0.4, 0.06, -0.3], [0.4, 0.06, -0.3]], 0.018), gloss("#4a4853"));
  },
  async speaker(k, c) {
    await k(puff([[[-0.4, 0.13], [-0.24, 0.13], [0.0, 0.33], [0.0, -0.33], [-0.24, -0.13], [-0.4, -0.13]]], 0.3, 0.1, 0.02), gloss(c.main));
    for (const [r, hex] of [[0.17, c.pale], [0.33, c.pale]]) await k(tube(Array.from({ length: 20 }, (_, i) => { const a = -0.85 + (1.7 * i) / 19; return [0.05 + r * Math.cos(a), 0, r * Math.sin(a)]; }), 0.045), gloss(hex));
  },
  async lens(k, c) {
    const ring = (r0, r1, z, h, mat) => k(facing(g.lathe(g.rounded([[r0, z], [r1, z], [r1, z + h], [r0, z + h], [r0, z]], 0.018), 80)), mat);
    await ring(0.3, 0.4, -0.3, 0.24, m.vinyl("#2a2930", 0.6)); await ring(0.3, 0.43, -0.05, 0.16, m.vinyl("#1d1c22", 0.5)); await ring(0.3, 0.42, 0.12, 0.05, gloss(c.main)); await ring(0.31, 0.44, 0.18, 0.14, m.vinyl("#2a2930", 0.7));
    await k(g.join(...Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * 2 * Math.PI; return g.bend(g.plate(0.03, 0.12, 0.03, 0.008, 0.006, 3), (x, y, z) => [(0.43 + y) * Math.cos(a) - x * Math.sin(a), -0.03 - z, (0.43 + y) * Math.sin(a) + x * Math.cos(a)]); })), m.vinyl("#35343c", 0.4));
    await k(facing(g.lathe([[0, 0.24], [0.1, 0.23], [0.2, 0.19], [0.31, 0.11]], 64)), m.beads("#101a3c"));
    await k(g.torus(0.2, 0.01), m.vinyl("#8a5cff", 1), { at: [0, -0.2, 0] });
    await k(g.bend(g.sphere(0.05), (x, y, z) => [x * 1.4, y * 0.3, z]), m.vinyl("#e9f3ff", 1, 0.4), { at: [-0.1, -0.235, 0.12], turn: [0, 40, 0] });
  },
  async waveform(k, c) { const tall = [0.2, 0.42, 0.72, 0.5, 0.86, 0.6, 0.34, 0.16]; for (const [i, h] of tall.entries()) await k(g.bend(g.plate(0.085, h, 0.12, 0.042, 0.04), (x, y, z) => [x, y, z]), gloss(i % 3 === 1 ? c.pale : c.main), { at: [-0.42 + i * 0.12, 0, 0] }); },
  async terminal(k, c) {
    await k(g.plate(0.92, 0.7, 0.14, 0.1, 0.05), gloss("#25242b"));
    await k(g.plate(0.92, 0.7, 0.05, 0.1, 0.02), gloss("#3b3a44"), { at: [0, 0.075, 0] });
    for (const [i, hex] of ["#ff6159", "#ffbd2e", "#28c941"].entries()) await k(g.bend(g.sphere(0.032), (x, y, z) => [x, y * 0.5, z]), gloss(hex), { at: [-0.36 + i * 0.095, -0.072, 0.26] });
    await k(tube([[-0.31, -0.085, 0.1], [-0.17, -0.085, -0.02], [-0.31, -0.085, -0.14]], 0.036), gloss(c.main));
    await k(tube([[-0.06, -0.085, -0.15], [0.18, -0.085, -0.15]], 0.034), gloss("#ffffff"));
  },
  async page(k, c) {
    await k(puff([[[-0.33, 0.45], [0.13, 0.45], [0.33, 0.25], [0.33, -0.45], [-0.33, -0.45]]], 0.1, 0.045, 0.012), gloss("#ffffff"));
    await k(puff([[[0.12, 0.44], [0.12, 0.24], [0.32, 0.24]]], 0.07, 0.03, 0.01), gloss(c.pale), { at: [0.005, -0.045, 0] });
    await k(g.plate(0.42, 0.2, 0.04, 0.03, 0.015), gloss(c.main), { at: [-0.05, -0.055, 0.1] });
    for (const [z, w] of [[-0.09, 0.46], [-0.19, 0.46], [-0.29, 0.28]]) await k(g.plate(w, 0.045, 0.03, 0.02, 0.01), gloss("#d9d6de"), { at: [(w - 0.5) / 2 + 0.01, -0.053, z] });
  },
  async sphere(k, c) { await k(g.sphere(0.43, 80), m.gradient(c.shader ?? [c.main, "#ffd1a6", c.spark, "#7ea6ff", c.pale], { scale: 1.7 })); },
  async field(k, c) {
    await k(g.plate(0.96, 0.3, 0.13, 0.1, 0.05), gloss("#ffffff"), { at: [0, 0, -0.04] });
    await k(g.sweep(box(0, 0, 0.97, 0.31, 0.105).map(([x, z]) => [x, -0.02, z - 0.04]), 0.018, { closed: true }), gloss(c.main));
    await k(g.plate(0.36, 0.055, 0.03, 0.025, 0.01), gloss("#cbc7d1"), { at: [-0.2, -0.068, -0.04] });
    await k(tube([[0.05, -0.08, 0.05], [0.05, -0.08, -0.13]], 0.013), gloss("#25242b"));
    await k(facing(g.drum(0.09, 0.06, 0.02)), gloss("#38c172"), { at: [0.35, -0.06, -0.04] });
    await k(tube([[0.31, -0.1, -0.04], [0.34, -0.1, -0.075], [0.395, -0.1, 0.0]], 0.014), gloss("#ffffff"));
  },
  async chat(k, c) {
    await k(puff([[...box(0, 0.06, 0.9, 0.62, 0.24)], [[-0.33, -0.44], [-0.06, -0.2], [-0.34, -0.05]]], 0.32, 0.17, 0.02), gloss(c.main));
    for (const x of [-0.2, 0, 0.2]) await k(g.bend(g.sphere(0.06), (a, b, d) => [a, b * 0.6, d]), gloss("#ffffff"), { at: [x, -0.165, 0.06] });
  },
  async plug(k, c) {
    const lie = { turn: [0, 38, 0] }, sew = (mesh, mat) => k(mesh, mat, lie);
    await sew(g.lathe(g.rounded([[0, -0.2], [0.13, -0.2], [0.24, -0.05], [0.25, 0.16], [0, 0.16]], 0.05, 8)), gloss(c.main));
    await sew(g.lathe(g.rounded([[0, -0.32], [0.075, -0.32], [0.09, -0.15], [0, -0.15]], 0.02)), gloss(c.deep));
    for (const s of [-1, 1]) await sew(g.bend(g.plate(0.07, 0.26, 0.045, 0.03, 0.012), (x, y, z) => [x + s * 0.11, y, z + 0.26]), m.metal("#e4d3a4", 0.15));
    await sew(tube(g.through([[0, 0, -0.3], [0, 0, -0.42], [-0.12, 0, -0.52], [-0.28, 0.0, -0.44]], 10), 0.042), gloss("#34323c"));
  },
  async cube(k, c) {
    const turn = [28, 0, 38];
    await k(g.plate(0.56, 0.56, 0.56, 0.08, 0.075), gloss(c.main), { turn });
    const [e, r] = [0.285, 0.02];
    for (const s of [-1, 1]) await k(g.plate(0.28, 0.28, 0.02, 0.05, 0.01), gloss(c.pale), { at: [0, 0, 0], turn, pivot: s < 0 ? [0, -e, 0] : [-e, 0, 0], spin: s < 0 ? 0 : 90 });
  },
  async newspaper(k, c) {
    await k(g.plate(0.68, 0.86, 0.13, 0.03, 0.02), m.paper("#fdfcf8"), {});
    await k(g.bend(g.plate(0.2, 0.7, 0.1, 0.03, 0.03), (x, y, z) => [x + 0.38, y + 0.04, z - 0.08]), m.paper("#e8e6df"));
    await k(g.plate(0.54, 0.12, 0.02, 0.012, 0.006), gloss(c.deep), { at: [0, -0.07, 0.31] });
    await k(g.plate(0.25, 0.25, 0.025, 0.015, 0.008), gloss(c.main), { at: [-0.145, -0.07, 0.07] });
    for (const [x, z, w] of [[0.15, 0.16, 0.23], [0.15, 0.09, 0.23], [0.15, 0.02, 0.23], [0.12, -0.05, 0.17], [0, -0.15, 0.54], [0, -0.22, 0.54], [-0.06, -0.29, 0.42]]) await k(g.plate(w, 0.028, 0.014, 0.01, 0.004), m.vinyl("#8c929c", 0.2, 0), { at: [x, -0.068, z] });
  },
  async coffee(k, c) {
    await k(g.lathe(g.rounded([[0, -0.36], [0.215, -0.36], [0.3, 0.27], [0.27, 0.27], [0.2, -0.3], [0, -0.3]], 0.02)), gloss("#ffffff"), { at: [-0.06, 0, 0] });
    await k(g.lathe([[0, 0.2], [0.27, 0.2]]), m.beads("#4a2512"), { at: [-0.06, 0, 0] });
    await k(g.lathe(g.rounded([[0.232, -0.2], [0.247, -0.2], [0.279, 0.08], [0.264, 0.08], [0.232, -0.2]], 0.004)), gloss(c.main), { at: [-0.06, 0, 0] });
    await k(tube(g.through([[0.2, 0, 0.17], [0.36, 0, 0.18], [0.4, 0, 0.02], [0.32, 0, -0.13], [0.16, 0, -0.16]], 8), 0.036), gloss("#ffffff"));
    for (const [x, d] of [[-0.14, 0], [0.02, 0.05]]) await k(tube(g.through([[x, 0, 0.3 + d], [x + 0.035, 0, 0.36 + d], [x - 0.02, 0, 0.42 + d], [x + 0.02, 0, 0.49 + d]], 8), (t) => 0.02 * Math.sin(Math.PI * (0.15 + 0.7 * t))), m.vinyl("#e9f1fb", 0.6, 0.5));
  },
  async calendar(k, c) {
    await k(g.plate(0.76, 0.74, 0.15, 0.09, 0.04), gloss("#ffffff"), { at: [0, 0, -0.05] });
    await k(g.plate(0.77, 0.21, 0.165, 0.08, 0.045), gloss(c.main), { at: [0, 0, 0.23] });
    for (const s of [-1, 1]) await k(g.sweep(g.circle(0.075, 32, [s * 0.2, -0.0, 0.34], [[0, 1, 0], [0, 0, 1]]), 0.022, { closed: true }), m.metal());
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) await k(g.plate(0.1, 0.1, 0.03, 0.03, 0.012), gloss(i === 2 && j === 1 ? c.spark : m.blend("#ffffff", c.main, 0.25)), { at: [-0.225 + i * 0.15, -0.08, 0.03 - j * 0.145] });
  },
  async bookmark(k, c) { await k(puff([[[-0.27, 0.45], [0.27, 0.45], [0.27, -0.45], [0, -0.23], [-0.27, -0.45]]], 0.2, 0.09, 0.02), gloss(c.main)); await k(puff([starPath(5, 0.5, 0.15)], 0.07, 0.03, 0.01), gloss("#ffffff"), { at: [0, -0.1, 0.13] }); },
  async link(k, c) {
    const loop = (cx, cz, way) => { const out = [], r = 0.135, l = 0.12; for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI; out.push([cx + l + r * Math.cos(a), 0, cz + r * Math.sin(a)]); } for (let i = 0; i <= 16; i++) { const a = Math.PI / 2 + (i / 16) * Math.PI; out.push([cx - l + r * Math.cos(a), 0, cz + r * Math.sin(a)]); } return out.map(([x, , z]) => [x, way * 0.05 * Math.sin((x - cx) * 9), z]); };
    await k(g.sweep(loop(-0.165, 0, 1), 0.062, { closed: true }), gloss(c.main), { turn: [0, -38, 0] });
    await k(g.sweep(loop(0.165, 0, 1), 0.062, { closed: true }), gloss(c.pale), { turn: [0, -38, 0] });
  },
  async magnifier(k, c) {
    await k(g.torus(0.27, 0.055), gloss(c.main), { at: [-0.09, 0, 0.1] });
    await k(g.bend(g.sphere(0.265, 64), (x, y, z) => [x, y * 0.22, z]), m.clear("#dff0ff"), { at: [-0.09, 0, 0.1] });
    await k(tube([[0.12, 0, -0.11], [0.18, 0, -0.17]], 0.035), m.metal());
    await k(tube([[0.18, 0, -0.17], [0.38, 0, -0.37]], 0.068), gloss(c.deep));
  },
  async folder(k, c) {
    await k(puff([[[-0.44, 0.3], [-0.12, 0.3], [-0.04, 0.2], [0.44, 0.2], [0.44, -0.3], [-0.44, -0.3]]], 0.16, 0.06, 0.018), gloss(c.main), { at: [0, 0.05, 0.02] });
    await k(g.plate(0.72, 0.4, 0.04, 0.03, 0.01), m.paper("#ffffff"), { at: [0.02, -0.03, 0.03] });
    await k(g.plate(0.9, 0.44, 0.09, 0.07, 0.035), gloss(c.pale), { at: [0.0, -0.1, -0.09], turn: [10, 0, 0] });
  },
  async chart(k, c) {
    await k(g.plate(0.92, 0.09, 0.32, 0.04, 0.035), gloss("#ffffff"), { at: [0, 0, -0.38] });
    for (const [i, h] of [0.26, 0.44, 0.7].entries()) await k(g.plate(0.2, h, 0.2, 0.05, 0.045), gloss([c.pale, c.main, c.spark][i]), { at: [-0.27 + i * 0.27, 0, -0.33 + h / 2] });
  },
  async coins(k, c) {
    const one = async (x, y, z, turn) => { await k(g.drum(0.25, 0.085, 0.022), m.metal("#f6b93b", 0.2), { at: [x, y, z], turn }); await k(g.hoop(0.185, 0.012), m.metal("#ffd778", 0.2), { at: [x, y, z + 0.042], turn }); };
    for (let i = 0; i < 5; i++) await one(-0.16 + 0.012 * Math.sin(i * 2.3), 0.01 * Math.cos(i * 3), -0.34 + i * 0.09);
    for (let i = 0; i < 3; i++) await one(0.24 + 0.012 * Math.cos(i * 2.3), -0.14, -0.34 + i * 0.09);
    await k(facing(g.drum(0.2, 0.08, 0.022)), m.metal("#f6b93b", 0.2), { at: [0.2, -0.1, 0.24], turn: [0, 0, 18] });
    await k(puff([starPath(5, 0.5, 0.1)], 0.05, 0.02, 0.006), m.metal("#ffe19a", 0.2), { at: [0.19, -0.145, 0.24], turn: [0, 0, 18] });
  },
  async database(k, c) {
    for (const [i, hex] of [c.main, c.pale, c.main].entries()) await k(g.drum(0.36, 0.235, 0.05, 80), gloss(hex), { at: [0, 0, 0.27 - i * 0.265] });
    for (let i = 0; i < 3; i++) await k(g.sphere(0.028), gloss(i === 1 ? "#ffffff" : c.spark), { at: [0.17, -0.315, 0.27 - i * 0.265] });
  },
  async badge(k, c) {
    await k(puff([curvy(10, 0.86, 0.45)], 0.22, 0.1, 0.012), gloss(c.main));
    await k(tube([[-0.17, -0.12, 0.0], [-0.04, -0.13, -0.13], [0.19, -0.12, 0.13]], 0.05), gloss("#ffffff"));
  },
  async megaphone(k, c) {
    const lie = { turn: [0, 78, 0] };
    await k(g.lathe(g.rounded([[0, -0.26], [0.12, -0.26], [0.15, -0.05], [0.34, 0.36], [0.31, 0.37], [0.12, 0.0], [0, 0.0]], 0.02)), gloss(c.main), lie);
    await k(g.hoop(0.325, 0.036), gloss(c.pale), { ...lie, pivot: [0, 0, 0.365] });
    await k(g.lathe(g.rounded([[0, -0.37], [0.13, -0.37], [0.13, -0.24], [0, -0.24]], 0.03)), gloss(c.spark), lie);
    await k(tube([[-0.12, 0, -0.1], [-0.06, 0, -0.4]], 0.055), gloss(c.deep));
  },
};
const SPARK = "M12 0C13.4 6.5 17.500 10.600 24 12 17.500 13.400 13.400 17.500 12 24 10.600 17.500 6.500 13.400 0 12 6.500 10.600 10.600 6.500 12 0Z";
function curvy(points, inner, r) {
  const n = 160;
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, k = inner + (1 - inner) * (0.5 + 0.5 * Math.cos(a * points)); return [r * k * Math.sin(a), r * k * Math.cos(a)]; });
}
async function stripes(k, at, tilt, c, from = 0) {
  const w = 0.86, h = 0.13, place = { at, turn: [0, -tilt, 0] };
  await k(g.bend(g.plate(w, h, 0.12, 0.035, 0.025), (x, y, z) => [x + from, y, z]), gloss("#ffffff"), place);
  for (let i = 0; i < 4; i++) { const x = -0.33 + i * 0.215; await k(g.bend(puff([[[x - 0.07, -h / 2 + 0.004], [x + 0.03, -h / 2 + 0.004], [x + 0.09, h / 2 - 0.004], [x - 0.01, h / 2 - 0.004]]], 0.13, 0.012, 0.002), (a, b, d) => [a + from, b, d]), gloss(c.main), place); }
}

/** One object in a cell round `at`; `size` is how wide one unit becomes. */
export async function icon(kind, c, { at, size = 1, turn = [14, 0, -24], parent }) {
  const root = group(kind, { at, size, turn, parent });
  await ICONS[kind](async (mesh, material, { pivot, spin = 0, ...place } = {}) => {
    if (pivot) g.bend(mesh, (x, y, z) => (spin ? [y + pivot[0], x + pivot[1], z + pivot[2]] : [x + pivot[0], y + pivot[1], z + pivot[2]]));
    return put(kind, mesh, material, { ...place, parent: root });
  }, c);
  return root;
}
