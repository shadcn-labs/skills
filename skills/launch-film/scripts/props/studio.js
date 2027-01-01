/** The scene, the lights of a product photograph, the camera and the picture. */
import { Vector } from "mathutils";
import { forget } from "./materials.js";
import { wire } from "./nodes.js";

export async function open({ width, height, samples, percentage = 100, device = "CPU", light = 0 }) {
  await ba.session.reset({ width, height, fps: 24 });
  forget();
  const { scene } = C;
  scene.render.engine = "CYCLES";
  const { cycles } = scene;
  cycles.device = device; cycles.samples = samples; cycles.use_denoising = true; cycles.denoiser = "OPENIMAGEDENOISE";
  cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"; cycles.denoising_prefilter = "ACCURATE";
  cycles.use_adaptive_sampling = true; cycles.adaptive_threshold = 0.012;
  cycles.max_bounces = 10; cycles.diffuse_bounces = 4; cycles.glossy_bounces = 4; cycles.transmission_bounces = 8; cycles.transparent_max_bounces = 24;
  cycles.sample_clamp_indirect = 6; cycles.caustics_reflective = false; cycles.caustics_refractive = false; cycles.seed = 7;
  scene.render.film_transparent = true; scene.render.resolution_percentage = percentage;
  scene.render.image_settings.file_format = "PNG"; scene.render.image_settings.color_mode = "RGBA"; scene.render.image_settings.color_depth = "8";
  scene.view_settings.view_transform = "Khronos PBR Neutral"; scene.view_settings.exposure = 0.24 + light;
  scene.cycles_curves && (scene.cycles_curves.shape = "RIBBONS");
}

const aim = (ob, target) => { ob.rotation_euler = Vector(target).sub(Vector(ob.location)).to_track_quat("-Z", "Y").to_euler(); };

/** A softbox: `from` is its place relative to what it lights, all measured in `size`. */
function softbox(name, { at, size, from, wide, tall, power, color = [1, 1, 1] }) {
  const data = D.lights.new(name, "AREA");
  data.shape = "RECTANGLE"; data.size = wide * size; data.size_y = tall * size; data.energy = power * size * size; data.color = color;
  const ob = D.objects.new(name, data);
  C.scene.collection.objects.link(ob);
  ob.location = at.map((v, i) => v + from[i] * size);
  aim(ob, at);
  return ob;
}

/** Key from the upper left, a large fill, a gentle rim and light from below, as over a white table. */
export function lights({ at = [0, 0, 1], size = 2, key = 1, fill = 1, rim = 1, sky = 1, below = 1 } = {}) {
  softbox("Key", { at, size, from: [-1.5, -1.7, 1.7], wide: 1.5, tall: 1.5, power: 92 * key, color: [1, 0.975, 0.945] });
  softbox("Fill", { at, size, from: [2.1, -2.2, 0.5], wide: 2.6, tall: 2.6, power: 44 * fill, color: [0.96, 0.98, 1] });
  softbox("Rim", { at, size, from: [1.5, 2.0, 1.6], wide: 1.4, tall: 1.4, power: 46 * rim });
  softbox("Rim left", { at, size, from: [-2.2, 1.5, 0.6], wide: 1.2, tall: 2, power: 26 * rim });
  softbox("Table", { at, size, from: [0, -0.7, -1.9], wide: 3, tall: 3, power: 34 * below, color: [1, 0.99, 0.98] });
  const world = D.worlds.new("Studio");
  C.scene.world = world;
  // What metal and glass mirror is a studio of white cards and dark gaps; everything else is lit by an even sky.
  const tree = world.node_tree;
  tree.nodes.clear();
  const n = wire(tree), way = n.add("ShaderNodeTexCoord", {}, {}, "Generated"), split = n.add("ShaderNodeSeparateXYZ", {}, { Vector: way }, "Z");
  const cards = n.add("ShaderNodeValToRGB", {}, { Factor: n.range(n.math("ADD", split, n.math("MULTIPLY", split.get("X"), 0.55)), -1.2, 1.2, 0, 1) }, "Color"), { elements } = cards.node.color_ramp;
  const tones = [[0, 0.75], [0.2, 0.95], [0.3, 0.12], [0.4, 0.2], [0.47, 1.05], [0.56, 0.8], [0.6, 0.16], [0.68, 0.3], [0.76, 1.35], [1, 1.1]];
  tones.forEach(([at, tone], i) => { const v = tone * 0.8; const stop = i === 0 ? elements[0] : i === tones.length - 1 ? elements[elements.length - 1] : elements.new(at); stop.position = at; stop.color = [v, v, v * 1.02, 1]; });
  const mirrored = n.add("ShaderNodeLightPath", {}, {}, "Is Glossy Ray");
  const light = n.add("ShaderNodeBackground", {}, { Color: n.mix(mirrored, [0.93 * 0.55 * sky, 0.95 * 0.55 * sky, 0.55 * sky, 1], cards), Strength: 1 });
  n.link(light, tree.nodes.new("ShaderNodeOutputWorld"), "Surface");
}

/** A camera that looks from `from` at `target`; `across` is the width it sees at the distance of the target. */
export function camera({ from, target, across, ortho = false, shift = [0, 0] }) {
  const data = D.cameras.new("Camera"), ob = D.objects.new("Camera", data);
  C.scene.collection.objects.link(ob);
  C.scene.camera = ob;
  ob.location = from; aim(ob, target);
  const distance = Vector(target).sub(Vector(from)).length;
  data.sensor_fit = "HORIZONTAL"; data.sensor_width = 36;
  if (ortho) { data.type = "ORTHO"; data.ortho_scale = across; } else data.lens = (36 * distance) / across;
  data.shift_x = shift[0]; data.shift_y = shift[1];
  data.clip_end = 1000;
  C.view_layer.update();
  return ob;
}

/** Where points of the scene fall on the picture, in pixels from the top left. */
export function pixels(points) {
  const { scene } = C, cam = scene.camera, data = cam.data, { resolution_x: w, resolution_y: h } = scene.render;
  C.view_layer.update();
  const back = cam.matrix_world.inverted();
  return points.map((p) => {
    const q = back.matmul(Vector(p)), k = data.type === "ORTHO" ? 1 / data.ortho_scale : data.lens / data.sensor_width / -q.z;
    return [(0.5 + q.x * k - data.shift_x) * w, h / 2 - (q.y * k - data.shift_y) * w];
  });
}
export async function shoot(path) { return await ba.render.frame({ path, attach: "none" }); }
