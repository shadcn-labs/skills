/** Shapes as plain typed arrays: outlines from SVG paths, soft solids from distance fields, sweeps, lathes and boxes. */

// ---------------------------------------------------------------- outlines

const COUNT = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

function arcPoints(x0, y0, rx, ry, turn, large, sweep, x, y, steps, out) {
  const phi = (turn * Math.PI) / 180, [c, s] = [Math.cos(phi), Math.sin(phi)];
  const [dx, dy] = [(x0 - x) / 2, (y0 - y) / 2];
  const [px, py] = [c * dx + s * dy, c * dy - s * dx];
  const grow = Math.max(1, Math.sqrt((px * px) / (rx * rx) + (py * py) / (ry * ry)));
  rx *= grow; ry *= grow;
  const under = rx * rx * py * py + ry * ry * px * px;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - under) / under));
  const [cx1, cy1] = [(k * rx * py) / ry, (-k * ry * px) / rx];
  const [cx, cy] = [c * cx1 - s * cy1 + (x0 + x) / 2, s * cx1 + c * cy1 + (y0 + y) / 2];
  const a0 = Math.atan2((py - cy1) / ry, (px - cx1) / rx);
  let da = Math.atan2((-py - cy1) / ry, (-px - cx1) / rx) - a0;
  if (sweep && da < 0) da += 2 * Math.PI;
  if (!sweep && da > 0) da -= 2 * Math.PI;
  for (let i = 1; i <= steps * 2; i++) {
    const a = a0 + (da * i) / (steps * 2);
    out.push([cx + rx * Math.cos(a) * c - ry * Math.sin(a) * s, cy + rx * Math.cos(a) * s + ry * Math.sin(a) * c]);
  }
}

/** The polylines of an SVG path, curves cut into `steps` pieces. */
export function pathLines(d, steps = 6) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi);
  const lines = [];
  let line = null, x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, command = "", before = "", i = 0;
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++];
    const kind = command.toUpperCase(), relative = command !== kind;
    let v = [];
    if (kind === "A") {
      // Flags may be written without a space after them.
      for (let k = 0; k < 7; k++) {
        if ((k === 3 || k === 4) && tokens[i].length > 1 && /^[01]/.test(tokens[i])) { v.push(+tokens[i][0]); tokens[i] = tokens[i].slice(1); } else v.push(+tokens[i++]);
      }
    } else for (let k = 0; k < COUNT[kind]; k++) v.push(+tokens[i++]);
    if (relative) v = v.map((n, k) => kind === "H" ? n + x : kind === "V" ? n + y : kind === "A" ? (k === 5 ? n + x : k === 6 ? n + y : n) : n + (k % 2 ? y : x));
    if (kind === "Z") { line.closed = true; x = sx; y = sy; command = ""; before = "Z"; continue; }
    if (kind === "M") { line = [v]; line.closed = false; lines.push(line); [x, y] = v; [sx, sy] = v; command = relative ? "l" : "L"; before = "M"; continue; }
    if (before === "Z") { line = [[x, y]]; line.closed = false; lines.push(line); }
    if (kind === "L") line.push(v);
    else if (kind === "H") line.push([v[0], y]);
    else if (kind === "V") line.push([x, v[0]]);
    else if (kind === "A") arcPoints(x, y, v[0], v[1], v[2], v[3], v[4], v[5], v[6], steps, line);
    else {
      const smooth = kind === "S" ? /[CS]/.test(before) : /[QT]/.test(before);
      const mirrored = smooth ? [2 * x - cx, 2 * y - cy] : [x, y];
      const p = kind === "C" ? v : kind === "S" ? [...mirrored, ...v] : kind === "Q" ? v : [...mirrored, ...v];
      const cubic = p.length === 6, end = p.slice(-2);
      for (let k = 1; k <= steps; k++) {
        const t = k / steps, u = 1 - t;
        line.push(cubic
          ? [u * u * u * x + 3 * u * u * t * p[0] + 3 * u * t * t * p[2] + t * t * t * p[4], u * u * u * y + 3 * u * u * t * p[1] + 3 * u * t * t * p[3] + t * t * t * p[5]]
          : [u * u * x + 2 * u * t * p[0] + t * t * p[2], u * u * y + 2 * u * t * p[1] + t * t * p[3]]);
      }
      [cx, cy] = p.slice(-4, -2);
      v = end;
    }
    [x, y] = kind === "H" ? [v[0], y] : kind === "V" ? [x, v[0]] : v.slice(-2);
    before = kind;
  }
  return lines;
}

/** Lines from a picture (y down) into the plane of a toy (y up), its box put round `at` with the given height or width. */
export function place(lines, { height, width, at = [0, 0], box }) {
  let [x0, y0, x1, y1] = box ?? [Infinity, Infinity, -Infinity, -Infinity];
  if (!box) for (const line of lines) for (const [x, y] of line) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const k = height ? height / (y1 - y0) : width / (x1 - x0);
  const to = ([x, y]) => [at[0] + (x - (x0 + x1) / 2) * k, at[1] - (y - (y0 + y1) / 2) * k];
  const placed = lines.map((line) => Object.assign(line.map(to), { closed: line.closed }));
  return Object.assign(placed, { k, to });
}

/** The filled lines as a distance to the edge, positive inside. `soft` rounds corners by blurring. */
export function outline(lines, { cells = 150, pad = 0.12, soft = 0, winding = false } = {}) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const edges = [];
  for (const line of lines) line.forEach(([x, y], i) => {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    const [u, v] = line[(i + 1) % line.length];
    if (u !== x || v !== y) edges.push(x, y, u, v);
  });
  const h = Math.max(x1 - x0, y1 - y0) / cells, margin = pad * Math.max(x1 - x0, y1 - y0);
  const [ox, oy] = [x0 - margin, y0 - margin];
  const nx = Math.ceil((x1 - x0 + 2 * margin) / h) + 1, ny = Math.ceil((y1 - y0 + 2 * margin) / h) + 1;
  let field = new Float32Array(nx * ny);
  const e = new Float64Array(edges), count = e.length;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const px = ox + i * h, py = oy + j * h;
    let best = 1e9, turns = 0;
    for (let k = 0; k < count; k += 4) {
      const ax = e[k], ay = e[k + 1], bx = e[k + 2] - ax, by = e[k + 3] - ay, qx = px - ax, qy = py - ay;
      let t = (qx * bx + qy * by) / (bx * bx + by * by);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = qx - t * bx, dy = qy - t * by, d = dx * dx + dy * dy;
      if (d < best) best = d;
      if (qy >= 0 !== (qy - by) >= 0) { const side = bx * qy - by * qx; if (by > 0 ? side < 0 === false && side > 0 : side < 0) turns += by > 0 ? 1 : -1; }
    }
    const inside = winding ? turns !== 0 : turns & 1;
    field[j * nx + i] = inside ? Math.sqrt(best) : -Math.sqrt(best);
  }
  if (soft > 0) field = blur2(field, nx, ny, soft / h);
  const at = (x, y) => {
    let u = (x - ox) / h, v = (y - oy) / h, out = 0;
    if (u < 0) { out -= u * h; u = 0; } if (v < 0) { out -= v * h; v = 0; }
    if (u > nx - 1.001) { out += (u - nx + 1.001) * h; u = nx - 1.001; } if (v > ny - 1.001) { out += (v - ny + 1.001) * h; v = ny - 1.001; }
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i;
    return (field[k] * (1 - a) + field[k + 1] * a) * (1 - b) + (field[k + nx] * (1 - a) + field[k + nx + 1] * a) * b - out;
  };
  return { at, box: [x0, y0, x1, y1] };
}

function blur2(field, nx, ny, sigma) {
  const reach = Math.ceil(sigma * 2.5), weights = [];
  let sum = 0;
  for (let i = -reach; i <= reach; i++) { const w = Math.exp((-i * i) / (2 * sigma * sigma)); weights.push(w); sum += w; }
  const pass = (from, stepX) => {
    const to = new Float32Array(from.length);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let v = 0;
      for (let k = -reach; k <= reach; k++) {
        const a = stepX ? Math.min(nx - 1, Math.max(0, i + k)) : i, b = stepX ? j : Math.min(ny - 1, Math.max(0, j + k));
        v += from[b * nx + a] * weights[k + reach];
      }
      to[j * nx + i] = v / sum;
    }
    return to;
  };
  return pass(pass(field, true), false);
}

export const rectLines = (x0, y0, x1, y1) => Object.assign([Object.assign([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { closed: true })], {});

/** The outline of a pixel picture ("." is empty), traced round all pixels that touch: no line runs between two of them. */
export function pixelLines(rows, size, [left, bottom]) {
  const full = (i, j) => j >= 0 && j < rows.length && i >= 0 && i < rows[j].length && rows[j][i] !== "." && rows[j][i] !== " ";
  /** The sides that have a pixel on their right and nothing on their left, by the corner they start from. */
  const sides = new Map(), side = (a, b) => { const key = a.join(); sides.set(key, [...(sides.get(key) ?? []), b]); };
  rows.forEach((row, j) => [...row].forEach((_, i) => {
    if (!full(i, j)) return;
    if (!full(i, j - 1)) side([i, j], [i + 1, j]);
    if (!full(i + 1, j)) side([i + 1, j], [i + 1, j + 1]);
    if (!full(i, j + 1)) side([i + 1, j + 1], [i, j + 1]);
    if (!full(i - 1, j)) side([i, j + 1], [i, j]);
  }));
  const lines = [];
  while (sides.size > 0) {
    const line = [];
    for (let at = [...sides.keys()][0].split(",").map(Number); sides.has(at.join());) {
      const key = at.join(), ways = sides.get(key), next = ways.pop();
      if (ways.length === 0) sides.delete(key);
      line.push([left + at[0] * size, bottom + (rows.length - at[1]) * size]);
      at = next;
    }
    lines.push(Object.assign(line, { closed: true }));
  }
  return lines;
}

// ---------------------------------------------------------------- distance fields, positive inside

/** An outline in x and z with thickness `depth` in y, rounded over `edge` in the plane and `lift` across it. */
export function pillow(shape, { depth, edge, lift = edge }) {
  const flat = depth / 2 - lift, k = edge / lift;
  return (x, y, z) => {
    const a = edge - shape.at(x, z), b = (Math.abs(y) - flat) * k;
    return a > 0 && b > 0 ? edge - Math.sqrt(a * a + b * b) : edge - (a > b ? a : b);
  };
}
export const ball = ([cx, cy, cz], [rx, ry, rz]) => (x, y, z) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
  return (1 - Math.sqrt(a * a + b * b + c * c)) * Math.min(rx, ry, rz);
};
/** Fields melted into each other over `k`. */
export const melt = (k, ...fields) => (x, y, z) => {
  let v = fields[0](x, y, z);
  for (let i = 1; i < fields.length; i++) {
    const w = fields[i](x, y, z), h = Math.max(0, k - Math.abs(v - w)) / k;
    v = Math.max(v, w) + h * h * k * 0.25;
  }
  return v;
};
/** A body turned round the upright axis: [height, radius] pairs, `flat` squeezes it from front to back. */
export function turned(profile, flat = 1) {
  const n = profile.length;
  const slope = profile.map((_, i) => (profile[Math.min(n - 1, i + 1)][1] - profile[Math.max(0, i - 1)][1]) / (profile[Math.min(n - 1, i + 1)][0] - profile[Math.max(0, i - 1)][0]));
  const [low, high] = [profile[0][0], profile[n - 1][0]];
  return (x, y, z) => {
    const r = Math.sqrt(x * x + (y / flat) * (y / flat));
    if (z <= low) return Math.min(profile[0][1] - r, z - low);
    if (z >= high) return Math.min(profile[n - 1][1] - r, high - z);
    let i = 0;
    while (profile[i + 1][0] < z) i++;
    const w = profile[i + 1][0] - profile[i][0], t = (z - profile[i][0]) / w, t2 = t * t, t3 = t2 * t;
    const R = (2 * t3 - 3 * t2 + 1) * profile[i][1] + (t3 - 2 * t2 + t) * w * slope[i] + (3 * t2 - 2 * t3) * profile[i + 1][1] + (t3 - t2) * w * slope[i + 1];
    return R - r;
  };
}

/** The surface where a field is zero, as smooth quads (surface nets), relaxed `relax` times. */
export function solid(field, { min, max, cells = 90, relax = 2 }) {
  const size = [0, 1, 2].map((i) => max[i] - min[i]), h = Math.max(...size) / cells;
  const [nx, ny, nz] = size.map((s) => Math.ceil(s / h) + 1);
  const v = new Float32Array(nx * ny * nz), sy = nx, sz = nx * ny;
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) v[q] = field(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  const corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
  const pairs = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const id = new Int32Array(v.length).fill(-1), points = [], quads = [];
  let n = 0;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = k * sz + j * sy + i;
    let inside = 0;
    for (let c = 0; c < 8; c++) if (v[q + corner[c]] > 0) inside++;
    if (inside === 0 || inside === 8) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of pairs) {
      const va = v[q + corner[a]], vb = v[q + corner[b]];
      if (va > 0 === vb > 0) continue;
      const t = va / (va - vb);
      x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2));
      m++;
    }
    points.push(min[0] + (i + x / m) * h, min[1] + (j + y / m) * h, min[2] + (k + z / m) * h);
    id[q] = n++;
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = k * sz + j * sy + i, here = v[q] > 0;
    if (here !== v[q + 1] > 0) { const f = [id[q - sy - sz], id[q - sz], id[q], id[q - sy]]; here ? quads.push(...f) : quads.push(f[3], f[2], f[1], f[0]); }
    if (here !== v[q + sy] > 0) { const f = [id[q - 1 - sz], id[q - 1], id[q], id[q - sz]]; here ? quads.push(...f) : quads.push(f[3], f[2], f[1], f[0]); }
    if (here !== v[q + sz] > 0) { const f = [id[q - 1 - sy], id[q - sy], id[q], id[q - 1]]; here ? quads.push(...f) : quads.push(f[3], f[2], f[1], f[0]); }
  }
  const mesh = { positions: new Float32Array(points), faces: new Int32Array(quads), sizes: new Int32Array(quads.length / 4).fill(4) };
  for (let r = 0; r < relax; r++) { smooth(mesh, 0.55); smooth(mesh, -0.57); }
  return mesh;
}

function smooth({ positions: p, faces }, amount) {
  const sum = new Float32Array(p.length), count = new Uint8Array(p.length / 3);
  for (let i = 0; i < faces.length; i += 4) for (let k = 0; k < 4; k++) {
    const a = faces[i + k], b = faces[i + ((k + 1) % 4)];
    for (let c = 0; c < 3; c++) { sum[a * 3 + c] += p[b * 3 + c]; sum[b * 3 + c] += p[a * 3 + c]; }
    count[a]++; count[b]++;
  }
  for (let i = 0; i < p.length; i++) p[i] += amount * (sum[i] / count[(i / 3) | 0] - p[i]);
}

/** The first point of a field met by a ray, and the direction the surface faces there. */
export function meet(field, from, along) {
  const at = (t) => field(from[0] + along[0] * t, from[1] + along[1] * t, from[2] + along[2] * t);
  let t = 0;
  while (at(t) <= 0) { t += 0.01; if (t > 12) return null; }
  let [a, b] = [t - 0.01, t];
  for (let i = 0; i < 20; i++) { const m = (a + b) / 2; at(m) > 0 ? (b = m) : (a = m); }
  const p = from.map((v, i) => v + along[i] * b), e = 0.02;
  const n = unit([0, 1, 2].map((i) => { const q = [...p], r = [...p]; q[i] += e; r[i] -= e; return field(...r) - field(...q); }));
  return { p, n };
}

// ---------------------------------------------------------------- vectors

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const bell = (d, w) => Math.exp((-d * d) / (w * w));
export const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The same numbers on every run. */
export function dice(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A smooth line through points, `per` pieces between two. */
export function through(points, per = 8, closed = false) {
  const n = points.length, out = [], get = (i) => points[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < per; k++) {
    const t = k / per, [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    out.push(b.map((v, q) => 0.5 * (2 * v + (c[q] - a[q]) * t + (2 * a[q] - 5 * v + 4 * c[q] - d[q]) * t * t + (3 * v - a[q] - 3 * c[q] + d[q]) * t * t * t)));
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}
export const circle = (r, n = 64, at = [0, 0, 0], [u, v] = [[1, 0, 0], [0, 0, 1]], from = 0, turn = 2 * Math.PI) =>
  Array.from({ length: Math.abs(turn) > 6.28 ? n : n + 1 }, (_, i) => { const a = from + (turn * i) / n; return add(add(at, u, r * Math.cos(a)), v, r * Math.sin(a)); });

// ---------------------------------------------------------------- meshes

/** A section swept along a line. `radius` is a number or a function of 0..1; `section` is a ring of [across, up] points; `up` fixes the roll. */
export function sweep(line, radius, { closed = false, around = 14, section, up, round = false, twist = 0 } = {}) {
  const ring = section ?? Array.from({ length: around }, (_, i) => [Math.cos((i / around) * 2 * Math.PI), Math.sin((i / around) * 2 * Math.PI)]);
  const m = ring.length, n = line.length, points = [], faces = [], sizes = [];
  let side = null;
  const frames = line.map((p, i) => {
    const a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const along = unit(add(b, a, -1));
    let s = up ? cross(along, typeof up === "function" ? up(i / (n - 1), p) : up) : side ? add(side, along, -dot(side, along)) : cross(along, Math.abs(along[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
    side = unit(s);
    return { p, along, side, top: cross(side, along) };
  });
  // The roll that a closed line has gathered is given back evenly.
  let slip = 0;
  if (closed && !up) { const f = frames[0], l = frames[n - 1]; const s = unit(add(l.side, f.along, -dot(l.side, f.along))); slip = Math.atan2(dot(s, f.top), dot(s, f.side)); }
  const size = typeof radius === "function" ? radius : () => radius;
  const put = ({ p, side: s, top }, r, roll, push = 0, along) => ring.forEach(([a, b]) => {
    const [c, d] = [Math.cos(roll), Math.sin(roll)], [u, v] = [(a * c - b * d) * r, (a * d + b * c) * r];
    points.push(p[0] + s[0] * u + top[0] * v + (along?.[0] ?? 0) * push, p[1] + s[1] * u + top[1] * v + (along?.[1] ?? 0) * push, p[2] + s[2] * u + top[2] * v + (along?.[2] ?? 0) * push);
  });
  const caps = round && !closed ? 5 : 0;
  const rows = [];
  for (let k = 0; k < caps; k++) { const a = ((k + 0.35) / caps) * (Math.PI / 2), r = size(0); rows.push([frames[0], r * Math.sin(a), 0, -r * Math.cos(a)]); }
  frames.forEach((f, i) => rows.push([f, size(closed ? i / n : i / (n - 1)), (twist - slip) * (i / n), 0]));
  for (let k = caps - 1; k >= 0; k--) { const a = ((k + 0.35) / caps) * (Math.PI / 2), r = size(1); rows.push([frames[n - 1], r * Math.sin(a), twist, r * Math.cos(a)]); }
  rows.forEach(([f, r, roll, push]) => put(f, r, roll, push, f.along));
  const total = rows.length;
  for (let i = 0; i < (closed ? total : total - 1); i++) for (let k = 0; k < m; k++) {
    const [a, b] = [i * m + k, i * m + ((k + 1) % m)], j = ((i + 1) % total) * m;
    faces.push(a, j + k, j + ((k + 1) % m), b); sizes.push(4);
  }
  if (!closed) { faces.push(...Array.from({ length: m }, (_, k) => k)); sizes.push(m); faces.push(...Array.from({ length: m }, (_, k) => total * m - 1 - k)); sizes.push(m); }
  return { positions: new Float32Array(points), faces: new Int32Array(faces), sizes: new Int32Array(sizes) };
}

/** [radius, height] pairs turned round the z axis. */
export function lathe(profile, around = 64) {
  const points = [], faces = [], sizes = [], n = profile.length;
  for (const [r, z] of profile) for (let k = 0; k < around; k++) { const a = (k / around) * 2 * Math.PI; points.push(Math.max(r, 1e-5) * Math.cos(a), Math.max(r, 1e-5) * Math.sin(a), z); }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < around; k++) { const q = (k + 1) % around; faces.push(i * around + k, i * around + q, (i + 1) * around + q, (i + 1) * around + k); sizes.push(4); }
  return { positions: new Float32Array(points), faces: new Int32Array(faces), sizes: new Int32Array(sizes) };
}
/** A profile for `lathe` with its corners rounded. */
export function rounded(profile, r, per = 5) {
  const out = [profile[0]];
  for (let i = 1; i < profile.length - 1; i++) {
    const [a, b, c] = [profile[i - 1], profile[i], profile[i + 1]];
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, la * 0.49, lc * 0.49);
    const p = [b[0] + ((a[0] - b[0]) / la) * k, b[1] + ((a[1] - b[1]) / la) * k], q = [b[0] + ((c[0] - b[0]) / lc) * k, b[1] + ((c[1] - b[1]) / lc) * k];
    for (let s = 0; s <= per; s++) { const t = s / per, u = 1 - t; out.push([u * u * p[0] + 2 * u * t * b[0] + t * t * q[0], u * u * p[1] + 2 * u * t * b[1] + t * t * q[1]]); }
  }
  out.push(profile[profile.length - 1]);
  return out;
}
/** A disc or a drum with round edges, its axis along z. */
export const drum = (r, height, edge = 0.02, around = 64) => lathe(rounded([[0, -height / 2], [r, -height / 2], [r, height / 2], [0, height / 2]], edge), around);
export const sphere = (r, around = 48) => lathe(Array.from({ length: 25 }, (_, i) => { const a = (i / 24 - 0.5) * Math.PI; return [r * Math.cos(a), r * Math.sin(a)]; }), around);
/** A ring that faces -y; `hoop` is one that lies flat, round the z axis. */
export const torus = (R, r, around = 72) => sweep(circle(R, around), r, { closed: true, around: 18 });

export const hoop = (R, r, around = 72) => sweep(circle(R, around, [0, 0, 0], [[1, 0, 0], [0, 1, 0]]), r, { closed: true, around: 18 });

/** A plate: a rounded rectangle in x and z, `depth` thick in y, all its edges bevelled. */
export function plate(width, height, depth, corner = 0.05, edge = 0.01, per = 8) {
  const ring = (inset) => {
    const [w, h] = [width / 2 - inset, height / 2 - inset], r = Math.max(corner - inset, 1e-4), out = [];
    for (const [cx, cz, from] of [[w - r, h - r, 0], [r - w, h - r, 1], [r - w, r - h, 2], [w - r, r - h, 3]])
      for (let i = 0; i <= per; i++) { const a = ((from + i / per) * Math.PI) / 2; out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
    return out;
  };
  const rows = [], bevel = 4, e = Math.min(edge, depth / 2);
  for (let i = 0; i <= bevel; i++) { const a = ((i / bevel) * Math.PI) / 2; rows.push([ring(e * (1 - Math.sin(a))), -depth / 2 + e * (1 - Math.cos(a))]); }
  for (let i = bevel; i >= 0; i--) { const a = ((i / bevel) * Math.PI) / 2; rows.push([ring(e * (1 - Math.sin(a))), depth / 2 - e * (1 - Math.cos(a))]); }
  const points = [], faces = [], sizes = [], m = rows[0][0].length;
  for (const [line, y] of rows) for (const [x, z] of line) points.push(x, y, z);
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < m; k++) { const q = (k + 1) % m; faces.push(i * m + k, (i + 1) * m + k, (i + 1) * m + q, i * m + q); sizes.push(4); }
  faces.push(...Array.from({ length: m }, (_, k) => k)); sizes.push(m);
  faces.push(...Array.from({ length: m }, (_, k) => rows.length * m - 1 - k)); sizes.push(m);
  return { positions: new Float32Array(points), faces: new Int32Array(faces), sizes: new Int32Array(sizes) };
}

/** Points moved by a function, in place. */
export function bend(mesh, f) {
  const p = mesh.positions;
  for (let i = 0; i < p.length; i += 3) { const q = f(p[i], p[i + 1], p[i + 2]); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; }
  return mesh;
}
/** Several meshes as one. */
export function join(...meshes) {
  const total = (key) => meshes.reduce((s, m) => s + m[key].length, 0);
  const out = { positions: new Float32Array(total("positions")), faces: new Int32Array(total("faces")), sizes: new Int32Array(total("sizes")) };
  let [p, f, s] = [0, 0, 0];
  for (const m of meshes) { out.positions.set(m.positions, p); for (let i = 0; i < m.faces.length; i++) out.faces[f + i] = m.faces[i] + p / 3; out.sizes.set(m.sizes, s); p += m.positions.length; f += m.faces.length; s += m.sizes.length; }
  return out;
}
