/** Meshes and fabrics put into the scene. */
import { wire } from "./nodes.js";
import { rgb, strands, skin } from "./materials.js";

/** A mesh with a material. `at`, `turn` (degrees) and `size` place it; `parent` carries it. */
export async function put(name, mesh, material, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, parent, smooth = true, colors, crease } = {}) {
  const data = D.meshes.new(name), ob = D.objects.new(name, data);
  C.scene.collection.objects.link(ob);
  await bulk.mesh_upload({ object: ob.name, positions: mesh.positions, face_vertices: mesh.faces, face_sizes: mesh.sizes, smooth, ...(colors && { colors, color_name: "tint", color_domain: "POINT" }) });
  if (material) ob.data.materials.append(material);
  ob.location = at; ob.rotation_euler = turn.map((d) => (d * Math.PI) / 180);
  ob.scale = typeof size === "number" ? [size, size, size] : size;
  if (parent) ob.parent = parent;
  if (crease) { const m = ob.modifiers.new("Crease", "EDGE_SPLIT"); m.split_angle = (crease * Math.PI) / 180; }
  return ob;
}
export function group(name, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, parent } = {}) {
  const ob = D.objects.new(name, null);
  C.scene.collection.objects.link(ob);
  ob.location = at; ob.rotation_euler = turn.map((d) => (d * Math.PI) / 180); ob.scale = [size, size, size];
  if (parent) ob.parent = parent;
  return ob;
}

/** Normals of a mesh, one per point. */
export function normals({ positions: p, faces, sizes }) {
  const out = new Float32Array(p.length);
  for (let f = 0, i = 0; f < sizes.length; i += sizes[f++]) {
    const [a, b, c, d] = [faces[i] * 3, faces[i + 1] * 3, faces[i + 2] * 3, faces[i + (sizes[f] > 3 ? 3 : 0)] * 3];
    const [ux, uy, uz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]], [vx, vy, vz] = [p[d] - p[b], p[d + 1] - p[b + 1], p[d + 2] - p[b + 2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let k = 0; k < sizes[f]; k++) for (let q = 0; q < 3; q++) out[faces[i + k] * 3 + q] += n[q];
  }
  for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; }
  return out;
}

/**
 * Light that bounces from strand to strand deepens a colour. This is what a pile of each albedo looks like under the lights
 * of the studio, measured on grey plush; the dye is the albedo whose lit side comes out as the colour that was asked for.
 */
const SEEN = [[0, 0], [0.012, 0.02], [0.029, 0.08], [0.071, 0.18], [0.13, 0.3], [0.215, 0.45], [0.32, 0.6], [0.451, 0.75], [0.603, 0.88], [0.728, 0.97]];
const dye = (v) => {
  const want = v * 0.79;
  let i = 1;
  while (i < SEEN.length - 1 && SEEN[i][0] < want) i++;
  const [[a, p], [b, q]] = [SEEN[i - 1], SEEN[i]];
  return Math.min(0.985, p + ((q - p) * (want - a)) / (b - a));
};

/** The pile of a fabric: `length` of its strands, `tuft` the width of the locks they gather in. */
export const FABRICS = {
  fleece: { length: 0.058, density: 34000, radius: 0.0018, tuft: 0.036, gather: 0.55, lean: 0.62, frizz: 0.019, points: 6 },
  plush: { length: 0.05, density: 42000, radius: 0.0017, tuft: 0.09, gather: 0.25, lean: 0.35, frizz: 0.01, points: 5 },
  velour: { length: 0.018, density: 60000, radius: 0.0016, tuft: 0.05, gather: 0.1, lean: 0.4, frizz: 0.004, points: 4 },
  shaggy: { length: 0.13, density: 26000, radius: 0.0019, tuft: 0.05, gather: 0.5, lean: 0.4, frizz: 0.018, points: 8, fall: 0.5 },
};

/**
 * A mesh covered in fabric. `paint(x, y, z, nx, ny, nz)` gives [hex or linear colour, length 0..1] for a point of the mesh
 * in its own space.
 */
export async function furry(name, mesh, { fabric = "fleece", paint, scale = 1, seed = 1, thin = 1, raw = false, ...place }) {
  const f = { ...FABRICS[typeof fabric === "string" ? fabric : fabric.base ?? "fleece"], ...(typeof fabric === "object" ? fabric : {}) };
  const p = mesh.positions, n = normals(mesh), colors = new Float32Array((p.length / 3) * 4), known = {};
  for (let i = 0, k = 0; i < p.length; i += 3, k += 4) {
    const [color, length] = paint(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]);
    const c = (typeof color === "string" ? (known[color] ??= rgb(color)) : color).map(raw ? (v) => v : dye);
    colors[k] = c[0]; colors[k + 1] = c[1]; colors[k + 2] = c[2]; colors[k + 3] = length;
  }
  const ob = await put(name, mesh, skin(), { ...place, colors });
  // The strands are an object of their own: Cycles draws curves only from there.
  const hairs = D.hair_curves.new(`${name} pile`), pile = D.objects.new(`${name} pile`, hairs);
  C.scene.collection.objects.link(pile);
  hairs.materials.append(strands());
  pile.parent = ob;
  const tree = D.node_groups.new(`${name} pile`, "GeometryNodeTree");
  tree.interface.new_socket({ name: "Geometry", in_out: "INPUT", socket_type: "NodeSocketGeometry" });
  tree.interface.new_socket({ name: "Geometry", in_out: "OUTPUT", socket_type: "NodeSocketGeometry" });
  const w = wire(tree), G = "GeometryNode", { math, vec } = w;
  const input = w.add(`${G}ObjectInfo`, { transform_space: "ORIGINAL" }, { Object: ob }, "Geometry"), s = scale;
  const named = (attribute, type) => w.add(`${G}InputNamedAttribute`, { data_type: type }, { Name: attribute }, "Attribute");
  const keep = (geometry, attribute, type, value) => w.add(`${G}StoreNamedAttribute`, { data_type: type, domain: "POINT" }, { Geometry: geometry, Name: attribute, Value: value });
  const amount = w.add("FunctionNodeSeparateColor", {}, { Color: named("tint", "FLOAT_COLOR") }, "Alpha");
  const spots = w.add(`${G}DistributePointsOnFaces`, { distribute_method: "RANDOM" }, { Mesh: input, Density: (f.density / (s * s)) * thin, Seed: seed }, "Points");
  const position = w.add(`${G}InputPosition`);
  const uneven = w.add("FunctionNodeRandomValue", { data_type: "FLOAT" }, { Min: 0.72, Max: 1.08, Seed: seed + 5 }, "Value");
  let points = keep(spots, "root", "FLOAT_VECTOR", position);
  points = keep(points, "out", "FLOAT_VECTOR", spots.get("Normal"));
  points = keep(points, "long", "FLOAT", math("MULTIPLY", math("MULTIPLY", amount, f.length * s), uneven));
  points = w.add(`${G}DeleteGeometry`, { domain: "POINT" }, { Geometry: points, Selection: w.add("FunctionNodeCompare", { data_type: "FLOAT", operation: "LESS_THAN" }, { A: amount, B: 0.03 }) });
  const line = w.add(`${G}ResampleCurve`, {}, { Curve: w.add(`${G}CurvePrimitiveLine`, {}, { End: [0, 0, 1] }), Count: f.points });
  let hair = w.add(`${G}RealizeInstances`, {}, { Geometry: w.add(`${G}InstanceOnPoints`, {}, { Points: points, Instance: line }) });
  const t = w.add(`${G}SplineParameter`, {}, {}, "Factor");
  hair = keep(hair, "along", "FLOAT", t);
  const [root, out, long] = [named("root", "FLOAT_VECTOR"), named("out", "FLOAT_VECTOR"), named("long", "FLOAT")];
  const across = (v) => vec("SUBTRACT", v, vec("SCALE", out, vec("DOT_PRODUCT", v, out)));
  const lock = w.add("ShaderNodeTexVoronoi", { voronoi_dimensions: "3D", feature: "F1" }, { Vector: root, Scale: 1 / (f.tuft * s) }, "Position");
  const part = math("DIVIDE", long, f.length * s), t2 = math("MULTIPLY", t, t);
  const gather = vec("SCALE", across(vec("SUBTRACT", lock, root)), math("MULTIPLY", math("MULTIPLY", t, f.gather), part));
  const whim = vec("SUBTRACT", lock.get("Color"), [0.5, 0.5, 0.5]);
  const lean = vec("SCALE", across(vec("ADD", vec("SCALE", whim, 2), [0, 0, -(f.fall ?? 0.35)])), math("MULTIPLY", math("MULTIPLY", t2, long), f.lean));
  const jitter = w.add("ShaderNodeTexNoise", {}, { Vector: vec("ADD", vec("SCALE", root, 37 / s), vec("SCALE", out, math("MULTIPLY", t, 1.6))), Scale: 3, Detail: 1 }, "Color");
  const frizz = vec("SCALE", vec("SUBTRACT", jitter, [0.5, 0.5, 0.5]), math("MULTIPLY", math("MULTIPLY", t, 2 * f.frizz * s), part));
  const up = vec("SCALE", out, math("MULTIPLY", long, math("SUBTRACT", t, math("MULTIPLY", t2, 0.18))));
  hair = w.add(`${G}SetPosition`, {}, { Geometry: hair, Position: vec("ADD", vec("ADD", root, up), vec("ADD", vec("ADD", gather, lean), frizz)) });
  hair = w.add(`${G}SetCurveRadius`, {}, { Curve: hair, Radius: math("MULTIPLY", f.radius * s, w.range(t, 0.3, 1, 1, 0.45)) });
  hair = w.add(`${G}SetMaterial`, {}, { Geometry: hair, Material: strands() });
  w.link(hair, w.add("NodeGroupOutput").node);
  pile.modifiers.new("Pile", "NODES").node_group = tree;
  return ob;
}
