/** A plush toy made from a brand's own mark: body, limbs, sewn face, and what it wears on its head and body. */
import * as g from "./geo.js";
import { put, furry, group, normals } from "./things.js";
import * as m from "./materials.js";

/** The lines of a mark: `file` is an SVG below the project, `d` a path; `paths` picks some of its paths. */
export function markLines({ file, d, paths, lines }) {
  if (lines) return lines.map((line) => Object.assign(line.map((p) => [...p]), { closed: false }));
  const all = d ? [d] : [...fs.read(file).matchAll(/\sd="([^"]+)"/g)].map((match) => match[1]);
  return (paths ? paths.map((i) => all[i]) : all).flatMap((path) => g.pathLines(path));
}

/** The body as a field and a mesh, with everything that has to be measured on it. */
export function bodyOf(spec) {
  const { shape, height = 2, depth = 1.2, soft = 0.07, edge = 0.8, lift = 0.6, cells = 100 } = spec;
  let field, box;
  if (shape === "egg") {
    const profile = spec.profile;
    field = g.turned(profile, spec.flat ?? 0.85);
    const r = Math.max(...profile.map((p) => p[1]));
    box = [-r, profile[0][0], r, profile[profile.length - 1][0]];
  } else if (shape === "pixels") {
    const px = height / spec.rows.length, wide = spec.rows[0].length * px;
    const shapeOf = g.outline(g.pixelLines(spec.rows, px, [-wide / 2, 0]), { winding: true, soft: px * (spec.melt ?? 0.3), cells: 170 });
    const deep = g.pillow(shapeOf, { depth: depth - 2 * px, edge: px * 0.5 });
    const inner = { at: (x, y) => shapeOf.at(x, y) - px };
    field = g.melt(px * 0.35, deep, g.pillow(inner, { depth, edge: px * 0.5 }));
    box = [-wide / 2, 0, wide / 2, height];
  } else {
    const lines = shape === "mark" ? g.place(markLines(spec.mark), { height, at: [0, height / 2] })
      : shape === "path" ? g.place(g.pathLines(spec.d), { height, at: [0, height / 2] })
        : roundBox(spec.width, height, spec.corner ?? 0.3);
    const shapeOf = g.outline(lines, { soft, winding: spec.winding });
    field = g.pillow(shapeOf, { depth, edge, lift });
    box = shapeOf.box;
  }
  if (spec.belly) {
    // A little more stuffing low in the middle.
    const { z = 0.7, size = 0.7, push = 0.15 } = spec.belly, base = field;
    field = (x, y, z1) => base(x, y / (1 + push * g.bell(z1 - z, size)), z1);
  }
  const deepest = depth * 0.75, mesh = () => g.solid(field, { min: [box[0] - 0.12, -deepest, box[1] - 0.12], max: [box[2] + 0.12, deepest, box[3] + 0.12], cells });
  const front = (x, z) => g.meet(field, [x, -3, z], [0, 1, 0]);
  return { field, mesh, box, front, side: (s, z, y = 0) => g.meet(field, [s * 4, y, z], [-s, 0, 0]), top: (x = 0, y = 0) => g.meet(field, [x, y, 6], [0, 0, -1]), under: (x, y = 0) => g.meet(field, [x, y, -4], [0, 0, 1]) };
}
function roundBox(w, h, r) {
  const line = [];
  for (const [cx, cy, from] of [[w / 2 - r, h - r, 0], [r - w / 2, h - r, 1], [r - w / 2, r, 2], [w / 2 - r, r, 3]])
    for (let i = 0; i <= 8; i++) { const a = ((from + i / 8) * Math.PI) / 2; line.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  line.closed = true;
  return [line];
}

/** A line of [x, z] points laid on the front of a body. */
export const onFront = (body, line, lift = 0.01) => line.map(([x, z]) => { const { p, n } = body.front(x, z); return g.add(p, n, lift); });
/** A closed line round a body at a height. */
export const girdle = (body, z, lift = 0.02, n = 72, tip = 0) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 2 * Math.PI, [c, s] = [Math.sin(a), -Math.cos(a)], h = z + tip * Math.cos(a);
  const { p } = g.meet(body.field, [c * 4, s * 4, h], [-c, -s, 0]);
  return [p[0] + c * lift, p[1] + s * lift, h];
});

/** A soft cap over a round spot of the front: `cut(u)` in -1..1 is where it ends below. `dome` is how far it stands off. */
function cap(body, [cx, cz], [rx, rz], dome, cut = () => -1, base = 0, square = 2) {
  const nu = 26, nv = 16, points = [], faces = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = Math.sin(((i / nu) * 2 - 1) * Math.PI / 2) * 0.999, high = (1 - Math.abs(u) ** square) ** (1 / square), v = high + (Math.max(-high, cut(u)) - high) * (j / nv);
    const { p, n } = body.front(cx + u * rx, cz + v * rz), h = base + dome * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** square - Math.abs(v) ** square));
    points.push(...g.add(p, n, h));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; faces.push(a, a + nu + 1, a + nu + 2, a + 1); }
  return { positions: new Float32Array(points), faces: new Int32Array(faces), sizes: new Int32Array(nu * nv).fill(4) };
}
/** An eye socket of the front moved to its surface: x to the right, y into the body, z up. */
function seat(body, x, z) {
  const { p, n } = body.front(x, z), into = n.map((v) => -v), right = g.unit(g.cross(into, [0, 0, 1])), up = g.cross(right, into);
  return (mesh, out = 0) => g.bend(mesh, (a, b, c) => [0, 1, 2].map((i) => p[i] + right[i] * a + into[i] * (b - out) + up[i] * c));
}

/** What the face is made of: how the pile is painted and cut round it. */
function painter(spec, body) {
  const { face, color } = spec, { eyes, mouth, blush, patch } = face, side = eyes.apart / 2;
  const suit = spec.suit, ground = suit?.color ?? color, seam = spec.seam ?? 0.7;
  const [skinTone, cheek] = [m.rgb(patch?.color ?? color), m.rgb(blush?.color ?? "#ff8fb0")], cloth = m.rgb(ground), belly = spec.bellyColor && m.rgb(spec.bellyColor);
  const curve = mouth && smile(mouth), straps = (spec.wears ?? []).filter((item) => item.kind === "goggles").map((item) => [item.z, 0.075]);
  return (x, y, z, nx, ny) => {
    let c = cloth, length = 1;
    length *= 1 - seam * g.bell(y - (spec.seamAt ?? 0), 0.022);
    if (spec.middle !== false && ny < 0) length *= 1 - 0.45 * g.bell(x, 0.018) * (1 - g.step(0.2, 0.5, Math.abs(z - (mouth?.z ?? eyes.z)) < 0.45 ? 1 : 0));
    for (const [at, half] of straps) length *= 1 - 0.75 * g.bell(z - at, half);
    if (spec.bands) { const { color: dark, from, to, count } = spec.bands, t = ((z - from) / (to - from)) * (count * 2 - 1); if (t > 0 && t < count * 2 - 1) { const k = g.step(-0.06, 0.06, Math.sin(t * Math.PI)); c = c.map((v, i) => v + (m.rgb(dark)[i] - v) * k); } }
    if (spec.topColor && z > spec.topColor.z) c = m.rgb(spec.topColor.color);
    if (ny < 0.15) {
      const open = suit?.opening ?? patch;
      if (open) {
        const d = Math.hypot((x - (open.x ?? 0)) / open.rx, (z - open.z) / open.rz), inside = 1 - g.step(0.985, 1.015, d);
        if (inside > 0) { c = c.map((v, i) => v + (skinTone[i] - v) * inside); if (patch) length = length * (1 - inside) + (patch.pile ?? 0.22) * inside; }
        length *= 1 - 0.85 * g.bell(d - 1, 0.03);
      } else if (belly && spec.bellyAt) {
        const d = Math.hypot(x / spec.bellyAt.rx, (z - spec.bellyAt.z) / spec.bellyAt.rz), inside = 1 - g.step(0.98, 1.02, d);
        c = c.map((v, i) => v + (belly[i] - v) * inside);
      }
      for (const s of [-1, 1]) {
        const k = eyes.square ?? 2, d = (Math.abs((x - s * side) / (eyes.wide ?? 1)) ** k + Math.abs((z - eyes.z) / (eyes.tall ?? 1)) ** k) ** (1 / k) / eyes.size;
        length *= g.step(0.9, eyes.kind === "bead" ? 1.5 : 1.32, d) * 0.92 + 0.08 * (d > 1 ? 1 : 0);
        if (blush) { const k = (open && suit ? 1 - g.step(0.93, 1, Math.hypot((x - (open.x ?? 0)) / open.rx, (z - open.z) / open.rz)) : 1) * (blush.strength ?? 0.6) * g.bell(Math.hypot((x - s * blush.x) / 1.25, z - blush.z), blush.size); c = c.map((v, i) => v + (cheek[i] - v) * k); }
      }
      if (curve) { let d = 9; for (const [a, b] of curve) d = Math.min(d, Math.hypot(x - a, z - b)); length *= g.step(0.012, 0.07, d) * 0.9 + 0.1; }
      if (spec.trim) length *= spec.trim(x, z);
    }
    return [c, length];
  };
}
const smile = ({ z, width, sag = 0.3 }) => Array.from({ length: 17 }, (_, i) => { const u = (i / 16) * 2 - 1; return [(u * width) / 2, z + width * sag * (u * u - 1)]; });

/**
 * Puts the toy into the scene. `pose` says what its arms and legs do; `lid` is 0 for open eyes and 1 for closed ones.
 * Returns the body, its group and the middles of the eyes.
 */
export async function toy(spec, { pose = {}, lid = 0, at = [0, 0, 0], turn = [0, 0, 0], size = 1, thin = 1, name = "Toy", parent } = {}) {
  const root = group(name, { at, turn, size, parent }), body = bodyOf(spec.body), { face, color } = spec, { eyes, mouth } = face;
  const fabric = spec.fabric ?? "fleece", skinTone = face.patch?.color ?? color, outer = spec.suit?.color ?? color;
  const marks = spec.applique ? await applique(spec, body, root) : null;
  const paint = painter({ ...spec, trim: marks?.trim }, body);
  await furry(`${name} body`, body.mesh(), { fabric, paint, seed: spec.seed ?? 1, thin, parent: root });
  const sew = (label, mesh, material, extra) => put(`${name} ${label}`, mesh, material, { parent: root, ...extra });

  // Limbs: soft tubes that start inside the body.
  const limb = async (label, line, radius, tone, seed, pad) => {
    const sole = g.unit(g.add(line[line.length - 1], line[line.length - 2], -1));
    const mesh = g.sweep(g.through(line, 9), (t) => radius * (0.86 + 0.3 * g.step(0.25, 0.95, t)), { around: 28, round: true });
    await furry(`${name} ${label}`, mesh, { fabric: { base: typeof fabric === "string" ? fabric : fabric.base, ...(typeof fabric === "object" && fabric) }, paint: pad ? (x, y, z, nx, ny, nz) => { const d = Math.acos(Math.min(1, Math.max(-1, nx * sole[0] + ny * sole[1] + nz * sole[2]))) / 0.78, inside = 1 - g.step(0.93, 1.03, d), c = m.rgb(tone); return [m.rgb(pad).map((v, i) => c[i] + (v - c[i]) * inside), 1 - 0.7 * inside - 0.6 * g.bell(d - 1, 0.07)]; } : () => [tone, 1], seed, thin, parent: root });
  };
  const arms = spec.arms ?? {}, { z: armZ = 0.95, radius: armR = 0.15, reach = 1 } = arms;
  if (arms !== false && pose.arms !== "none") for (const s of [-1, 1]) {
    const way = (Array.isArray(pose.arms) ? pose.arms[s < 0 ? 0 : 1] : pose.arms) ?? "down";
    const { p } = body.side(s, armZ, -0.05), offsets = typeof way === "string" ? ARMS[way] : way;
    await limb(s < 0 ? "arm L" : "arm R", offsets.map(([x, y, z]) => [p[0] + s * (x * reach - 0.07), p[1] + y * reach, armZ + z * reach]), armR, spec.armColor ?? outer, s + 11);
  }
  const legs = spec.legs ?? {}, { x: legX = 0.33, radius: legR = 0.19, length: legL = 0.42 } = legs;
  if (spec.legs !== false && pose.legs !== "none") for (const s of [-1, 1]) {
    const top = body.under(s * legX).p[2] + 0.16, sit = pose.legs === "sit";
    const line = sit ? [[s * legX, -0.05, top + 0.05], [s * (legX + 0.3), -0.42, top - 0.06], [s * (legX + 0.55), -0.72, top - 0.04]] : [[s * legX, 0, top], [s * (legX + 0.015), -0.01, top - legL * 0.55], [s * (legX + 0.02), -0.06, top - legL]];
    await limb(s < 0 ? "leg L" : "leg R", line, legR, spec.legColor ?? outer, s + 21, sit && spec.pads !== false ? spec.padColor ?? m.lighter(outer, 0.55) : undefined);
    if (!sit && spec.boots) await boot(sew, line, legR, spec.boots, s);
  }

  // The face.
  const seats = [];
  for (const s of [-1, 1]) {
    const x = (s * eyes.apart) / 2, z = eyes.z, r = eyes.size, spot = body.front(x, z);
    if (eyes.kind === "bead") {
      const place = seat(body, x, z);
      await sew("eye", place(g.bend(g.sphere(r, 40), (a, b, c) => [a, b * 0.8, c * (eyes.tall ?? 1.06)]), r * 0.28), m.beads(eyes.color));
      seats.push(g.add(spot.p, spot.n, r * 0.6));
    } else {
      const white = eyes.white ?? "#fbfaf8", tall = eyes.tall ?? 1, wide = eyes.wide ?? 1;
      await sew("eye", cap(body, [x, z], [r * wide, r * tall], 0.045, undefined, 0.012, eyes.square), m.embroidery(white, { angle: 0.35 * s }));
      const rim = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * 2 * Math.PI, k = eyes.square ?? 2, c = Math.cos(a), q = Math.sin(a); return [x + r * wide * 0.985 * Math.sign(c) * Math.abs(c) ** (2 / k), z + r * tall * 0.985 * Math.sign(q) * Math.abs(q) ** (2 / k)]; });
      await sew("eye rim", g.sweep(onFront(body, rim, 0.017), 0.016, { closed: true, around: 10 }), m.embroidery(m.darker(white, 0.04), { angle: 1.2 }));
      if (eyes.pupil) {
        const [px, pz] = eyes.pupil.off ?? [0, 0], pr = r * (eyes.pupil.size ?? 0.42), place = seat(body, x - s * px * r, z + pz * r);
        await sew("pupil", place(g.bend(g.sphere(pr, 36), (a, b, c) => [a, b * 0.62, c]), 0.05), m.beads());
      }
      seats.push(g.add(spot.p, spot.n, 0.04));
    }
    if (lid > 0) {
      const bead = eyes.kind === "bead", w = (eyes.wide ?? 1) * r * (bead ? 1.22 : eyes.square ? 1.34 : 1.1), h = (eyes.tall ?? 1) * r * (bead ? 1.22 : 1.1), dome = bead ? r * 1.2 : 0.052 + (eyes.pupil ? r * 0.36 : 0.03);
      // Half closed, the lid droops a little to the outside, which looks sleepy; level or the other way round it looks cross.
      const low = lid >= 1 ? undefined : (u) => 0.3 * Math.sqrt(1 - u * u) - 0.22 - 0.2 * u * s, sleep = (u) => -0.05 - 0.42 * Math.sqrt(Math.max(0, 1 - u * u));
      const tone = m.lighter(face.patch ? skinTone : color, 0.015);
      await furry(`${name} lid`, cap(body, [x, z], [w, h], dome, low, 0.012, eyes.square), { fabric: { base: "velour", length: 0.03 }, paint: (px, py, pz) => [tone, lid >= 1 ? 1 - 0.95 * g.bell((pz - z) / h - sleep((px - x) / w), 0.2) : 1], seed: 31 + s, thin, parent: root });
      const line = Array.from({ length: 19 }, (_, i) => {
        const u = ((i / 18) * 2 - 1) * 0.9, v = lid >= 1 ? sleep(u) : low(u), q = body.front(x + u * w, z + v * h);
        return g.add(q.p, q.n, 0.018 + dome * Math.sqrt(Math.max(0, 1 - u * u - v * v)));
      });
      await sew("lash", g.sweep(line, (t) => (lid >= 1 ? 0.019 : 0.011) * (0.55 + 0.45 * Math.sin(Math.PI * t)), { round: true, around: 10 }), m.thread(lid >= 1 ? eyes.lash ?? "#1d1420" : m.darker(face.patch ? skinTone : color, 0.35)));
    }
  }
  if (mouth) {
    const line = onFront(body, smile(mouth), 0.02);
    await sew("mouth", g.sweep(line, (t) => 0.0165 * (0.7 + 0.3 * Math.sin(Math.PI * t)), { round: true, around: 10 }), m.thread(mouth.color ?? "#2a1a2e"));
    if (mouth.tooth) await sew("tooth", g.bend(g.sphere(0.034, 20), (a, b, c) => { const { p, n } = body.front(mouth.width * 0.24, mouth.z - mouth.width * 0.27); return [p[0] + a * 0.9, p[1] + n[1] * 0.02 + b * 0.5, p[2] - 0.028 + c]; }), m.vinyl("#ffffff", 0.7));
  }
  const open = spec.suit?.opening ?? face.patch;
  if (open) {
    const ring = Array.from({ length: 90 }, (_, i) => { const a = (i / 90) * 2 * Math.PI; return [(open.x ?? 0) + open.rx * Math.cos(a), open.z + open.rz * Math.sin(a)]; });
    await sew("face seam", g.sweep(onFront(body, ring, 0.012), (t) => 0.013 * (1 + 0.35 * Math.sin(t * 2 * Math.PI * 70)), { closed: true, around: 8 }), m.thread(spec.suit ? m.darker(outer, 0.25) : m.darker(skinTone, 0.22)));
  }
  await dress(spec, body, { root, name, sew, thin });
  return { root, body, eyes: seats, sew };
}

/** Arms from the shoulder, x away from the body, y forwards is negative. */
const ARMS = {
  down: [[0, 0, 0], [0.12, -0.06, -0.12], [0.19, -0.14, -0.38]],
  out: [[0, 0, 0], [0.2, -0.06, -0.06], [0.42, -0.12, -0.2]],
  wave: [[0, 0, 0], [0.22, -0.08, 0.06], [0.36, -0.16, 0.4]],
  type: [[-0.02, 0, 0], [0.1, -0.34, -0.2], [-0.02, -0.72, -0.36], [-0.2, -1.02, -0.42]],
  hug: [[0, 0, 0], [0.08, -0.36, -0.12], [-0.26, -0.7, -0.1]],
};

async function boot(sew, line, r, hex, s) {
  const [x, y, z] = line[2];
  const shaft = g.lathe(g.rounded([[0, -0.02], [r * 1.18, -0.02], [r * 1.28, 0.26], [r * 1.12, 0.28], [0, 0.24]], 0.03), 40);
  const out = 1.32;
  await sew("boot", shaft, m.vinyl(hex, 0.75), { at: [x, y, z - r * 0.8], size: out });
  await sew("toe", g.bend(g.sphere(r * 1.18, 40), (a, b, c) => [a, b * 1.45 - 0.09, Math.max(-0.1, c * 0.75)]), m.vinyl(hex, 0.75), { at: [x, y, z - r * 0.85], size: out });
  await sew("sole", g.bend(g.drum(r * 1.24, 0.05, 0.02), (a, b, c) => [a, b * 1.42 - 0.09, c]), m.vinyl("#2a1d18", 0.3), { at: [x, y, z - r * 0.85 - 0.13], size: out });
}

/** Marks sewn onto the front: filled shapes in padded satin stitch, or lines as piping. */
async function applique(spec, body, root) {
  const masks = [];
  for (const a of spec.applique) {
    const lines = g.place(markLines(a.mark ?? spec.mark), { width: a.width, height: a.height, at: a.at, box: a.box });
    if (a.kind === "piping") {
      const drawn = lines.map((line) => { const out = []; line.forEach((p, i) => { const q = line[i + 1]; if (q) for (let k = 0; k < 14; k++) out.push(g.between(p, q, k / 14)); else out.push(p); }); return out; });
      for (const line of drawn) {
        const laid = onFront(body, line, a.radius * 0.35);
        for (let r = 0; r < 3; r++) for (let i = 1; i < laid.length - 1; i++) laid[i] = laid[i].map((v, k) => v * 0.5 + (laid[i - 1][k] + laid[i + 1][k]) * 0.25);
        await furry("Piping", g.sweep(laid, a.radius, { round: true, around: 22 }), { fabric: { base: "velour" }, paint: () => [a.color, 1], parent: root });
      }
      masks.push((x, z) => { let d = 9; for (const line of drawn) for (const [u, v] of line) d = Math.min(d, Math.hypot(x - u, z - v)); return g.step(a.radius * 0.7, a.radius * 1.9, d); });
    } else {
      const shape = g.outline(lines, { soft: 0.006, winding: a.winding, cells: 170 }), [x0, z0, x1, z1] = shape.box, t = a.thick ?? 0.05;
      const mesh = g.solid(g.pillow(shape, { depth: t, edge: t * 0.5 }), { min: [x0 - 0.03, -t, z0 - 0.03], max: [x1 + 0.03, t, z1 + 0.03], cells: 170, relax: 1 });
      await put("Applique", g.bend(mesh, (x, y, z) => { const { p, n } = body.front(x, z); return g.add(p, n, 0.025 - y); }), m.embroidery(a.color, { angle: 0.6 }), { parent: root });
      masks.push((x, z) => 1 - 0.92 * g.step(-0.05, 0, shape.at(x, z)));
    }
  }
  return { trim: (x, z) => masks.reduce((v, mask) => v * mask(x, z), 1) };
}

// ---------------------------------------------------------------- things to wear

export async function dress(spec, body, { root, name, sew, thin }) {
  for (const item of spec.wears ?? []) await WEAR[item.kind](item, { spec, body, root, name, sew, thin });
}

const crown = (body, item) => { const { p } = body.top(item.x ?? 0, item.y ?? 0); return [p[0], p[1], p[2] + (item.lift ?? -0.04)]; };
const WEAR = {
  /** The brand's ribbon mark standing on the head, or anywhere on the front, as a stuffed satin shape. */
  async crest(item, { spec, body, sew }) {
    const lines = g.place(markLines(item.mark ?? spec.mark), { width: item.width ?? 0.9, at: [0, 0] });
    const shape = g.outline(lines, { soft: 0.012, winding: true, cells: 200 }), [x0, z0, x1, z1] = shape.box, t = item.thick ?? 0.2;
    const crownZ = (x) => body.top(x, item.y ?? 0).p[2], peak = crownZ(0);
    // It follows the round of the head, so that all of it sits on the fur.
    const mesh = g.bend(g.solid(g.pillow(shape, { depth: t, edge: item.edge ?? 0.06, lift: t * 0.42 }), { min: [x0 - 0.04, -t, z0 - 0.04], max: [x1 + 0.04, t, z1 + 0.04], cells: 170 }), (x, y, z) => [x, y, z + (crownZ(x) - peak) * (item.hug ?? 0.9)]);
    await sew("crest", mesh, m.satin(item.color ?? spec.color), { at: [item.x ?? 0, item.y ?? 0, body.top(0, item.y ?? 0).p[2] - z0 + (item.lift ?? -0.05)], turn: item.turn ?? [0, 0, 0] });
  },
  async goggles(item, { body, sew }) {
    const { z, size: r = 0.2, apart = 0.46, frame = "#f7f7f5", lens = "#ff9dbd", strap = "#20202a" } = item;
    const line = girdle(body, z, 0.055, 90, 0);
    await sew("strap", g.sweep(line, 1, { closed: true, up: [0, 0, 1], section: g.rounded([[-0.012, -0.06], [0.014, -0.06], [0.014, 0.06], [-0.012, 0.06]], 0.008).map(([a, b]) => [a, b]) }), m.cloth(strap, { scale: 140, sheen: 0.2 }));
    for (const s of [-1, 1]) {
      const place = seat(body, (s * apart) / 2, z), out = 0.1;
      const cup = g.bend(g.lathe(g.rounded([[r * 0.8, -0.1], [r * 1.02, -0.1], [r * 1.06, 0.07], [r * 0.93, 0.1], [r * 0.82, 0.08], [r * 0.8, -0.1]], 0.025), 56), (a, b, c) => [a, -c, b]);
      await sew("goggle", place(cup, out), m.vinyl(frame, 0.8));
      const pane = g.bend(g.lathe([[0, 0.045], ...Array.from({ length: 8 }, (_, i) => { const t = (i + 1) / 8; return [r * 0.86 * t, 0.045 * (1 - t * t)]; })], 56), (a, b, c) => [a, -c, b]);
      await sew("lens", place(pane, out + 0.07), m.vinyl(lens, 1, 0.2));
      await sew("lens ring", place(g.torus(r * 0.88, 0.018), out + 0.085), m.metal("#d5d6db", 0.2));
    }
    const { p, n } = body.front(0, z);
    await sew("bridge", g.sweep(g.through([[-apart / 2 + r * 0.95, p[1] + n[1] * 0.13, z], [0, p[1] + n[1] * 0.17, z + 0.03], [apart / 2 - r * 0.95, p[1] + n[1] * 0.13, z]], 8), 0.028, {}), m.vinyl(frame, 0.8));
  },
  async headphones(item, { body, root, sew }) {
    const z = item.z ?? 1.15, y = item.y ?? 0.02, { shell = "#e9e6ee", pad = "#8a8494", band = shell, r = 0.27 } = item;
    const a = body.side(1, z, y).p[0], b = body.top(0, y).p[2], wide = a + (item.gap ?? 0.1), high = b + (item.above ?? 0.05) - z;
    let k = 2;
    const arc = (grow = 0) => Array.from({ length: 65 }, (_, i) => { const t = 0.1 + (i / 64) * (Math.PI - 0.2), c = Math.cos(t), s = Math.sin(t); return [(wide + grow) * Math.sign(c) * Math.abs(c) ** (2 / k), y, z + (high + grow) * s ** (2 / k)]; });
    while (k < 6 && arc().some((p) => body.field(...p) > -0.035)) k += 0.2;
    const across = [0, 1, 0], strip = (w, t, e) => g.rounded([[0, -t], [w, -t], [w, t], [-w, t], [-w, -t], [0, -t]], e, 4).slice(0, -1).map(([u, v]) => [v, u]);
    const line = arc(0.015), n = line.length;
    await sew("band", g.sweep(line.slice(7, n - 7), 1, { up: across, section: strip(0.085, 0.032, 0.03) }), m.vinyl(band, 0.25, 0));
    await sew("band pad", g.sweep(arc(-0.012).slice(12, n - 12), 1, { up: across, section: strip(0.07, 0.03, 0.028) }), m.cloth(pad, { scale: 120, sheen: 0.3 }));
    for (const s of [-1, 1]) {
      const ear = s > 0 ? line.slice(0, 11) : line.slice(n - 11);
      await sew("slider", g.sweep(ear, 1, { up: across, section: strip(0.05, 0.016, 0.014) }), m.metal("#d8d8de", 0.25));
      await sew("clamp", g.sweep((s > 0 ? line.slice(6, 11) : line.slice(n - 11, n - 6)), 1, { up: across, section: strip(0.098, 0.044, 0.03) }), m.vinyl(shell, 0.55, 0));
      const { n: out } = body.side(s, z, y), tilt = Math.atan2(out[2], Math.abs(out[0])) * 57.3 * 0.5;
      const cup = group("cup", { at: [s * a, y, z], turn: [0, (s > 0 ? 90 : -90) - s * tilt, 0], parent: root });
      const on = (label, mesh, material, extra) => sew(label, mesh, material, { ...extra, parent: cup });
      const oval = (mesh) => g.bend(mesh, (u, v, w) => [u * 1.12, v, w]);
      await on("cushion", oval(g.lathe(g.rounded([[r * 0.5, -0.03], [r * 1.02, -0.03], [r * 1.06, 0.1], [r * 0.9, 0.12], [r * 0.5, 0.12]], 0.05, 8), 64)), m.cloth(pad, { scale: 60, sheen: 0.15, depth: 0.001, rough: 0.55 }));
      await on("shell", oval(g.lathe(g.rounded([[r * 0.6, 0.1], [r * 0.95, 0.1], [r * 1.0, 0.2], [r * 0.82, 0.245], [0, 0.245]], 0.035, 8), 64)), m.vinyl(shell, 0.45, 0));
      await on("ring", g.bend(g.hoop(r * 0.955, 0.012), (u, v, w) => [u * 1.12, v, w + 0.118]), m.metal("#e2e2e8", 0.2));
      await on("badge", oval(g.lathe(g.rounded([[0, 0.24], [r * 0.7, 0.24], [r * 0.7, 0.254], [0, 0.254]], 0.006), 64)), m.aluminium(m.lighter(shell, 0.2)));
      await on("yoke", g.sweep(g.through([[-s * r * 1.34, 0, 0.05], [-s * r * 1.2, 0, 0.17], [-s * r * 0.8, 0, 0.235]], 6), 0.026, { round: true }), m.metal("#d8d8de", 0.25));
    }
  },
  async cape(item, { body, sew, root, thin }) {
    const { z = 0.98, color = "#6d28d9", lining, long = 1.3, wide = 1.6, rise = 0.3, tie = "star", tieColor = "#ffb020" } = item;
    const collar = girdle(body, z, 0.05, 96, -(item.dip ?? 0.05));
    await furry("Collar", g.sweep(collar, (t) => 0.098 * (1 + 0.1 * Math.sin(t * 2 * Math.PI * 7) + 0.06 * Math.sin(t * 2 * Math.PI * 13 + 1)), { closed: true, around: 26 }), { fabric: { base: "velour", length: 0.026 }, paint: () => [color, 1], thin, parent: root });
    const nu = 110, nv = 46, points = [], faces = [], neck = body.side(1, z).p[0], back = 0.12;
    for (const face of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1, v = j / nv, spread = neck * 0.92 + (wide - neck * 0.92) * v ** 0.55;
      const hem = 1 - 0.2 * (1 - Math.abs(Math.sin(u * 2.5 * Math.PI))) - 0.18 * Math.abs(u) ** 2.2;
      const fold = Math.sin(u * 11 + 0.6) * 0.085 * v + Math.sin(u * 23) * 0.022 * v;
      points.push(u * spread, back + 0.26 * v - 0.2 * Math.abs(u) ** 2 * (1 - 0.6 * v) + fold + face * 0.035 * Math.sin(Math.PI * Math.min(1, 1.02 - Math.max(Math.abs(u), v) + 0.02)) ** 0.3 , z + rise * (0.4 + 0.6 * Math.abs(u)) - v * long * hem + 0.1 * Math.abs(u) ** 3 * v);
    }
    const row = nu + 1, sheet = row * (nv + 1), sizes = [];
    const quad = (...q) => { faces.push(...q); sizes.push(4); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * row + i; quad(a, a + row, a + row + 1, a + 1); quad(sheet + a, sheet + a + 1, sheet + a + row + 1, sheet + a + row); }
    for (let i = 0; i < nu; i++) { quad(i, i + 1, sheet + i + 1, sheet + i); const a = nv * row + i; quad(a, sheet + a, sheet + a + 1, a + 1); }
    for (let j = 0; j < nv; j++) { const a = j * row; quad(a, sheet + a, sheet + a + row, a + row); const b = a + nu; quad(b, b + row, sheet + b + row, sheet + b); }
    await furry("Cape", { positions: new Float32Array(points), faces: new Int32Array(faces), sizes: new Int32Array(sizes) }, { fabric: { base: "velour", length: 0.026 }, paint: (x, y, zz, nx, ny) => [lining && ny < 0 ? lining : color, 1], thin, parent: root });
    const front = body.front(0, z - 0.05), charm = tieShape(tie);
    await sew("tie", g.bend(charm, (a, b, c) => [a, b + front.p[1] - 0.22, c + z - 0.07]), m.vinyl(tieColor, 0.95));
  },
  async scarf(item, { body, sew, root, thin }) {
    const { z = 0.9, color = "#ffffff", radius = 0.1 } = item, loop = girdle(body, z, 0.05, 96, -0.05);
    await furry("Scarf", g.sweep(loop, (t) => radius * (1 + 0.09 * Math.sin(t * 2 * Math.PI * 9)), { closed: true, around: 24 }), { fabric: { base: "velour", length: 0.03 }, paint: () => [color, 1], thin, parent: root });
    for (const [x, long, lean] of [[0.2, 0.5, 0.06], [0.33, 0.4, 0.16]]) {
      const line = g.through([[x, body.front(x, z).p[1] - 0.1, z], [x + lean * 0.5, body.front(x, z - 0.2).p[1] - 0.09, z - long * 0.5], [x + lean, body.front(x, Math.max(0.45, z - long)).p[1] - 0.07, z - long]], 10);
      await furry("Scarf end", g.sweep(line, radius * 1.05, { round: true, up: [0, 1, 0], section: Array.from({ length: 24 }, (_, i) => [Math.cos(i / 12 * Math.PI) * 0.4, Math.sin(i / 12 * Math.PI)]) }), { fabric: { base: "velour", length: 0.03 }, paint: () => [color, 1], thin, parent: root });
    }
  },
  async cowboy(item, { body, sew, root, thin }) {
    const { color = "#d8232f", size = 1 } = item, at = crown(body, item);
    const felt = { base: "velour", length: 0.012 };
    const brim = g.bend(g.lathe(g.rounded([[0.28, 0], [0.95, 0], [0.95, 0.045], [0.28, 0.045]], 0.02), 96), (x, y, z) => { const r = Math.hypot(x, y), k = Math.max(0, r - 0.45) / 0.5; return [x * 1.08, y * 0.82, z + 0.42 * k * k * (Math.abs(x) / r) ** 2 - 0.13 * k * k * (Math.abs(y) / r) ** 2]; });
    const top = g.bend(g.lathe(g.rounded([[0.5, 0], [0.47, 0.35], [0.38, 0.62], [0, 0.6]], 0.12, 10), 72), (x, y, z) => { const k = g.step(0.2, 0.6, z); return [x * (1 - 0.2 * k * g.bell(y + 0.3, 0.25)), y * 0.86, z - 0.16 * k * g.bell(x, 0.13) + 0.05 * k * Math.abs(x)]; });
    for (const mesh of [brim, top]) await furry("Hat", mesh, { fabric: felt, paint: () => [color, 1], thin, at, size, turn: item.turn ?? [4, 0, 0], parent: root });
    await sew("hat band", g.bend(g.hoop(0.505, 0.03), (x, y, z) => [x, y * 0.86, z + 0.07]), m.cloth(item.band ?? "#e6c08a", { scale: 130 }), { at, size, turn: item.turn ?? [4, 0, 0] });
  },
  async party(item, { body, root, sew }) {
    const { color = "#ff5fa2", stripe = "#ffffff", size = 1 } = item, at = crown(body, item), turn = item.turn ?? [0, 12, 0];
    await sew("hat", g.lathe(g.rounded([[0.3, 0], [0.31, 0.02], [0.02, 0.72], [0, 0.72]], 0.02), 64), m.vinyl(color, 0.6), { at, turn, size });
    const spiral = Array.from({ length: 120 }, (_, i) => { const t = i / 119, a = t * 7 * Math.PI, r = 0.318 - 0.293 * t; return [r * Math.cos(a), r * Math.sin(a), 0.02 + 0.7 * t]; });
    await sew("stripe", g.sweep(spiral, (t) => 0.026 * (1 - 0.6 * t)), m.vinyl(stripe, 0.6), { at, turn, size });
    await pom("Pom", [0, 0, 0.74], 0.1, item.pom ?? "#ffffff", { at, turn, size, parent: root });
  },
  async wizard(item, { body, root, sew, thin }) {
    const { color = "#3b2a8c", star = "#ffc53d", size = 1 } = item, at = crown(body, item), turn = item.turn ?? [0, -6, 0];
    const cone = g.bend(g.lathe(g.rounded([[0.86, 0], [0.88, 0.035], [0.5, 0.07], [0.42, 0.3], [0.25, 0.75], [0.06, 1.2], [0, 1.23]], 0.05, 6), 80), (x, y, z) => [x + 0.24 * g.step(0.35, 1.3, z) ** 1.5 + 0.02 * Math.sin(z * 22) * g.step(0.1, 0.4, z), y * 0.9, z + 0.05 * Math.sin(Math.atan2(y, x) * 3) * g.step(0.5, 0.85, Math.hypot(x, y))]);
    await furry("Hat", cone, { fabric: { base: "velour", length: 0.022 }, paint: () => [color, 1], thin, at, turn, size, parent: root });
    await sew("hat band", g.bend(g.hoop(0.475, 0.035), (x, y, z) => [x, y * 0.9, z + 0.11]), m.satin(star), { at, turn, size });
    for (const [x, z, s, y] of [[-0.12, 0.42, 1, -0.36], [0.16, 0.66, 0.7, -0.24], [0.02, 0.86, 0.5, -0.17]]) await sew("hat star", g.bend(tieShape("star"), (a, b, c) => [a * 0.55 * s + x, b * 0.3 + y, c * 0.55 * s + z]), m.satin(star), { at, turn, size });
  },
  async beanie(item, { body, root, sew, thin }) {
    const { color = "#ff7a59", cuff = m.lighter(color, 0.25), size = 1 } = item, at = crown(body, item), turn = item.turn ?? [4, 0, 0];
    const ribs = (mesh, k) => g.bend(mesh, (x, y, z) => { const r = 1 + k * Math.cos(Math.atan2(y, x) * 34); return [x * r, y * r * 0.9, z]; });
    await sew("beanie", ribs(g.lathe([[0.56, -0.1], ...Array.from({ length: 16 }, (_, i) => { const a = (i / 15) * Math.PI / 2; return [0.56 * Math.cos(a), 0.44 * Math.sin(a)]; })], 272), 0.018), m.cloth(color, { scale: 60, sheen: 0.7, depth: 0.008 }), { at, turn, size });
    await sew("cuff", ribs(g.lathe(g.rounded([[0.55, -0.16], [0.63, -0.16], [0.63, 0.04], [0.55, 0.04]], 0.035, 6), 272), 0.022), m.cloth(cuff, { scale: 60, sheen: 0.7, depth: 0.008 }), { at, turn, size });
    await pom("Pom", [0, 0, 0.5], 0.16, item.pom ?? cuff, { at, turn, size, parent: root });
  },
  /** Gauzy wings on the back, for a bee. */
  async wings(item, { sew }) {
    for (const s of [-1, 1]) for (const [x, z, w, h, tilt] of [[0.92, 1.28, 0.36, 0.5, 38], [0.98, 0.78, 0.27, 0.36, 72]]) {
      const wing = g.bend(g.sphere(1, 48), (a, b, c) => [a * w * (0.75 + 0.25 * c), b * 0.03, c * h]);
      await sew("wing", wing, m.vinyl("#eaf6ff", 0.9, 0.2), { at: [s * x, 0.42, z], turn: [0, s * tilt, 0] });
      await sew("wing rim", g.sweep(g.circle(1, 64).map(([a, , c]) => [a * w * (0.75 + 0.25 * c), 0, c * h]), 0.018, { closed: true }), m.thread("#9fc4dd"), { at: [s * x, 0.42, z], turn: [0, s * tilt, 0] });
    }
  },
  async bow(item, { body, sew }) {
    const { color = "#ff9ac1", size = 1 } = item, at = item.at ?? crown(body, item), turn = item.turn ?? [0, 0, 0];
    for (const s of [-1, 1]) {
      const loop = g.bend(g.sphere(0.2, 48), (x, y, z) => { const t = (x + 0.2) / 0.4, w = 0.25 + 1.0 * g.step(0, 0.75, t); return [s * (x + 0.23) * 1.15, y * 0.5 * w + 0.02 * Math.sin(z * 30) * t, z * w * 0.95 + 0.02]; });
      if (s < 0) flip(loop);
      await sew("bow", loop, m.satin(color), { at, turn, size });
      const tail = g.sweep(g.through([[s * 0.03, -0.02, 0], [s * 0.13, -0.05, -0.13], [s * 0.2, -0.04, -0.27]], 8), (t) => 0.05 + 0.03 * t, { up: [0, 1, 0], section: g.rounded([[0, -1], [0.2, -1], [0.2, 1], [-0.2, 1], [-0.2, -1], [0, -1]], 0.1).slice(0, -1) });
      await sew("bow tail", tail, m.satin(color), { at, turn, size });
    }
    await sew("bow knot", g.bend(g.sphere(0.075), (x, y, z) => [x, y * 0.9 - 0.04, z * 1.15]), m.satin(m.darker(color, 0.08)), { at, turn, size });
  },
  async antennae(item, { body, root, sew }) {
    const { color = "#26222b", tip = "#ffc62b" } = item;
    for (const s of [-1, 1]) {
      const { p } = body.top(s * 0.3, 0), line = g.through([[p[0], 0, p[2] - 0.05], [p[0] + s * 0.05, -0.03, p[2] + 0.16], [p[0] + s * 0.19, -0.08, p[2] + 0.28]], 8);
      await sew("feeler", g.sweep(line, 0.022, { round: true }), m.vinyl(color, 0.5));
      await pom("Feeler tip", line[line.length - 1], 0.085, tip, { parent: root });
    }
  },
  /** Soft spikes over the top and down the sides of the head, as on a dinosaur suit. */
  async spikes(item, { body, root, thin }) {
    const { color = "#2f9e44", count = 5, size = 0.2 } = item;
    for (let i = 0; i < count; i++) {
      const x = item.x ? item.x * (i / (count - 1) - 0.5) * 2 : 0, y = item.x ? 0.05 : -0.1 + (i / (count - 1)) * 0.5, { p, n } = body.top(x, y);
      const s = size * (1 - 0.35 * Math.abs(i / (count - 1) - 0.35)), turn = Math.atan2(n[0], n[2]) * 57.3;
      await furry("Spike", g.bend(g.lathe(g.rounded([[0, -0.3], [0.75, -0.3], [0.62, 0.25], [0, 1.25]], 0.3, 8), 32), (a, b, c) => [a * s, b * s * 0.55, c * s]), { fabric: { base: "velour", length: 0.024 }, paint: () => [color, 1], thin, at: p, turn: [0, turn, 0], parent: root });
    }
  },
  async horns(item, { body, sew }) {
    for (const s of [-1, 1]) {
      const { p } = body.top(s * (item.x ?? 0.42), 0), line = g.through([[p[0] - s * 0.02, 0, p[2] - 0.08], [p[0] + s * 0.05, -0.02, p[2] + 0.1], [p[0] + s * 0.02, -0.05, p[2] + 0.26]], 8);
      await sew("horn", g.sweep(line, (t) => (item.size ?? 0.1) * (1 - 0.72 * t), { round: true, around: 24 }), m.cloth(item.color ?? "#fff1d6", { scale: 150, depth: 0.002 }));
    }
  },
  /** Round ears or a tuft: soft balls on the head. */
  async ears(item, { body, root, spec, thin }) {
    for (const s of [-1, 1]) {
      const { p, n } = body.top(s * (item.x ?? 0.5), 0), r = item.size ?? 0.2;
      await furry("Ear", g.bend(g.sphere(r, 40), (a, b, c) => [a, b * 0.6, c]), { fabric: spec.fabric ?? "fleece", paint: (a, b, c, nx, ny) => [ny < -0.6 && Math.hypot(a, c) < r * 0.55 ? item.inner ?? m.lighter(spec.color, 0.5) : spec.color, 1], thin, at: g.add(p, n, r * 0.45), parent: root });
    }
  },
  async tie(item, { body, sew }) {
    const { z = 0.7, color = "#e11d48" } = item, { p } = body.front(0, z);
    for (const s of [-1, 1]) { const wing = g.bend(g.sphere(0.15, 40), (x, y, c) => { const t = (x + 0.15) / 0.3; return [s * (x + 0.17), y * 0.5, c * (0.35 + 0.9 * t)]; }); if (s < 0) flip(wing); await sew("tie", wing, m.satin(color), { at: [0, p[1] - 0.06, z] }); }
    await sew("tie knot", g.sphere(0.06), m.satin(m.darker(color, 0.12)), { at: [0, p[1] - 0.09, z] });
  },
  async glasses(item, { spec, body, sew }) {
    const { z = spec.face.eyes.z, size: r = 0.2, color = "#1c1a22" } = item, apart = item.apart ?? spec.face.eyes.apart, y = body.front(0, z).p[1] - (item.off ?? 0.13);
    for (const s of [-1, 1]) {
      await sew("glasses", g.torus(r, 0.022), m.vinyl(color, 0.95), { at: [(s * apart) / 2, y, z] });
      await sew("temple", g.sweep([[(s * apart) / 2 + s * r, y, z + 0.02], [s * (body.side(s, z).p[0] * s - 0.06), 0, z + 0.03]], 0.016, { round: true }), m.vinyl(color, 0.95));
    }
    await sew("glasses bridge", g.sweep(g.through([[-(apart / 2 - r), y, z + 0.02], [0, y - 0.02, z + 0.06], [apart / 2 - r, y, z + 0.02]], 8), 0.02, {}), m.vinyl(color, 0.95));
  },
};
const flip = (mesh) => { for (let i = 0; i < mesh.faces.length; i += 4) { const f = mesh.faces, [a, b, c, d] = [f[i], f[i + 1], f[i + 2], f[i + 3]]; f[i] = d; f[i + 1] = c; f[i + 2] = b; f[i + 3] = a; } return mesh; };

export async function pom(name, [x, y, z], r, color, { at = [0, 0, 0], ...place } = {}) {
  const ball = g.bend(g.sphere(r * 0.7, 32), (a, b, c) => [a + x, b + y, c + z]);
  await furry(name, ball, { fabric: { base: "shaggy", length: r * 0.55, density: 26000, tuft: 0.05, fall: 0.1 }, paint: () => [color, 1], at, ...place });
}

const starPath = (points, inner, r = 1) => Array.from({ length: points * 2 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / points, k = i % 2 ? inner * r : r; return [k * Math.cos(a), k * Math.sin(a)]; });
/** Small padded shapes for clasps, hats and charms, about 0.34 across. */
export function tieShape(kind) {
  const lines = kind === "star" ? [starPath(5, 0.5, 0.19)] : kind === "spark" ? [starPath(4, 0.4, 0.2)] : kind === "drop" ? [starPath(24, 0.98, 0.13)]
    : g.place(g.pathLines("M12 21C5 15.5 2 12 2 8.2 2 5.3 4.3 3 7.2 3c1.9 0 3.700 1 4.800 2.600C13.100 4 14.900 3 16.800 3 19.700 3 22 5.300 22 8.200c0 3.800-3 7.300-10 12.800z"), { width: 0.34, at: [0, 0] });
  const shape = g.outline(lines, { soft: 0.012, cells: 90 });
  return g.solid(g.pillow(shape, { depth: 0.12, edge: 0.08, lift: 0.055 }), { min: [-0.23, -0.09, -0.23], max: [0.23, 0.09, 0.23], cells: 80 });
}
export { ARMS, seat, cap, starPath, flip };
