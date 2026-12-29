/** The mark of the brand as a thing: every shape of its SVG a slab of glossy enamel, every line a tube, one in front of the other. */
import * as g from "./geo.js";
import { put, group } from "./things.js";
import * as m from "./materials.js";

const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`))?.[1];
const circlePath = (x, y, r) => `M${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}Z`;
const NAMES = { "#fff": "#ffffff", "#000": "#000000", white: "#ffffff", black: "#000000", currentColor: "#111114" };

/** The shapes of an SVG from the back to the front: their lines, their colour, and how thick their stroke is if they have no fill. */
function shapesOf(file) {
  const xml = fs.read(file), top = xml.match(/<svg[^>]*>/)[0], shapes = [];
  /** A slope of colours becomes its first one: a slab is lit by the studio. */
  const colorOf = (value) => { const id = value?.match(/url\(["']?#([^"')]+)/)?.[1], found = id ? attribute(xml.match(new RegExp(`id="${id}"[\\s\\S]*?(<stop[^>]*>)`))[1], "stop-color") : value; return NAMES[found] ?? found; };
  for (const [tag, kind] of xml.replace(/<defs>[\s\S]*?<\/defs>/g, "").matchAll(/<(path|circle)\b[^>]*>/g)) {
    const read = (name) => attribute(tag, name) ?? attribute(top, name), n = (name) => +attribute(tag, name);
    const d = kind === "circle" ? circlePath(n("cx"), n("cy"), n("r")) : attribute(tag, "d"), fill = read("fill") ?? "#111114";
    shapes.push(fill === "none" ? { lines: g.pathLines(d, 10), color: colorOf(read("stroke")), stroke: +read("stroke-width") } : { lines: g.pathLines(d, 10), color: colorOf(fill), round: read("fill-rule") !== "evenodd" });
  }
  return shapes;
}

/**
 * Stands on z = 0 round x = 0, `height` high or `width` wide. `color` is for all of it; without that every shape keeps its
 * own. Returns its box, and `top(x)`, the height of its upper edge there.
 */
export async function logo({ file, color, height, width, depth = 0.34, edge = 0.05, soft = 0 }, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, parent } = {}) {
  const root = group("Logo", { at, turn, size, parent }), shapes = shapesOf(file);
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { lines, stroke = 0 } of shapes) for (const line of lines) for (const [x, y] of line) { x0 = Math.min(x0, x - stroke / 2); y0 = Math.min(y0, y - stroke / 2); x1 = Math.max(x1, x + stroke / 2); y1 = Math.max(y1, y + stroke / 2); }
  const k = width ? width / (x1 - x0) : height / (y1 - y0), high = (y1 - y0) * k, wide = (x1 - x0) * k, fields = [];
  for (const [i, shape] of shapes.entries()) {
    const lines = g.place(shape.lines, { height: high, at: [0, high / 2], box: [x0, y0, x1, y1] }), material = m.vinyl(color ?? shape.color, 0.95), behind = -0.02 * i - (i ? 0.02 : 0);
    if (shape.stroke) {
      const r = (shape.stroke * k) / 2;
      for (const line of lines) await put("Line", g.sweep(line.map(([x, z]) => [x, behind, z]), r, { round: true, around: 40 }), material, { parent: root });
      fields.push((x) => Math.max(-Infinity, ...lines.flat().filter(([a]) => Math.abs(a - x) < r).map(([, z]) => z + r)));
      continue;
    }
    // What lies inside the first shape is inlaid: thinner, and just proud of it.
    const inlaid = i > 0 && lines.flat().every(([x, z]) => fields[0].inside?.(x, z)), deep = inlaid ? 0.06 : depth, out = inlaid ? -depth / 2 - 0.012 * i : behind;
    const plan = g.outline(lines, { soft, cells: 260, winding: shape.round }), [a, b, c, d] = plan.box, e = 0.04, rim = Math.min(edge, deep / 2.2);
    const mesh = g.solid(g.pillow(plan, { depth: deep, edge: rim, lift: rim }), { min: [a - e, -deep / 2 - e, b - e], max: [c + e, deep / 2 + e, d + e], cells: Math.max(60, Math.round((190 * Math.max(c - a, d - b)) / Math.max(high, wide))), relax: 2 });
    await put("Slab", mesh, material, { at: [0, out, 0], parent: root });
    fields.push(Object.assign((x) => { for (let z = d; z > b; z -= 0.004) if (plan.at(x, z) > 0) return z; return -Infinity; }, { inside: (x, z) => plan.at(x, z) > 0 }));
  }
  return { root, box: [-wide / 2, 0, wide / 2, high], top: (x) => Math.max(...fields.map((f) => f(x))) };
}

/** The logo as the icon of an app: a thick tile with round corners, the mark on it. Its middle is at the origin. */
export async function tile({ ground, size = 1.5, depth = 0.26, mark }, { at = [0, 0, 0], turn = [0, 0, 0], parent } = {}) {
  const root = group("Tile", { at, turn, parent });
  await put("Ground", g.plate(size, size, depth, size * 0.24, 0.045, 16), m.vinyl(ground, 0.9), { parent: root });
  const width = size * (mark.share ?? 0.64), { box, root: sign } = await logo({ depth: 0.09, edge: 0.03, ...mark, width }, { parent: root });
  sign.location = [0, -depth / 2 - 0.02, -box[3] / 2];
  return { root, box: [-size / 2, -size / 2, size / 2, size / 2] };
}
