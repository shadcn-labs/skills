/** Everything the toys are made of. Colours are sRGB hex. */
import { wire } from "./nodes.js";

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const rgb = (hex) => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
export const rgba = (hex, a = 1) => [...rgb(hex), a];
export const toHex = (c) => "#" + c.map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("");
/** Two colours mixed as light. */
export const blend = (a, b, t) => { const [p, q] = [rgb(a), rgb(b)]; return toHex(p.map((v, i) => v + (q[i] - v) * t)); };
export const lighter = (hex, t) => blend(hex, "#ffffff", t);
export const darker = (hex, t) => blend(hex, "#000000", t);

const made = {};
export function forget() { for (const key of Object.keys(made)) delete made[key]; }

function material(key, build) {
  if (made[key]) return made[key];
  const m = D.materials.new(key.slice(0, 50));
  const tree = m.node_tree;
  tree.nodes.clear();
  const n = wire(tree), out = tree.nodes.new("ShaderNodeOutputMaterial");
  n.link(build(n), out, "Surface");
  return (made[key] = m);
}
const surface = (n, inputs) => n.add("ShaderNodeBsdfPrincipled", {}, inputs);
const here = (n) => n.add("ShaderNodeTexCoord", {}, {}, "Object");
const bump = (n, height, strength, distance) => n.add("ShaderNodeBump", {}, { Height: height, Strength: strength, Distance: distance }, "Normal");

/** The strands of a fabric. Their colour comes from the skin below, a little different from strand to strand. */
export const strands = ({ sheen = 0.35, deep = 0.78, pale = 0.06 } = {}) => material(`strands ${sheen} ${deep} ${pale}`, (n) => {
  const color = n.add("ShaderNodeAttribute", { attribute_name: "tint" }, {}, "Color");
  const hair = n.add("ShaderNodeHairInfo", {}, {}, "Random");
  const along = n.add("ShaderNodeAttribute", { attribute_name: "along" }, {}, "Factor");
  const shade = n.math("MULTIPLY", n.range(along, 0, 0.75, deep, 1), n.range(hair, 0, 1, 0.9, 1.1));
  const base = n.mix(1, color, n.add("ShaderNodeCombineColor", {}, { 0: shade, 1: shade, 2: shade }), "MULTIPLY");
  // Light that bounces from strand to strand takes on more and more of the colour: a little white keeps the accent true.
  const tone = n.mix(n.range(along, 0.2, 1, pale * 0.4, pale), base, [1, 1, 1, 1]);
  const body = surface(n, { "Base Color": tone, Roughness: 0.75, "Specular IOR Level": 0.2, "Sheen Weight": sheen, "Sheen Roughness": 0.45, "Sheen Tint": [1, 1, 1, 1] });
  const through = n.add("ShaderNodeBsdfTranslucent", {}, { Color: tone });
  return n.add("ShaderNodeMixShader", {}, { 0: 0.32, 1: body, 2: through });
});
/** The cloth that the strands stand on. */
export const skin = () => material("skin", (n) => surface(n, { "Base Color": n.mix(1, n.add("ShaderNodeAttribute", { attribute_name: "tint" }, {}, "Color"), [0.72, 0.72, 0.72, 1], "MULTIPLY"), Roughness: 0.95, "Specular IOR Level": 0.1 }));

/** Woven cloth with visible threads, `scale` threads to a unit. */
export const cloth = (hex, { scale = 90, sheen = 0.5, depth = 0.004, rough = 0.85 } = {}) => material(`cloth ${hex} ${scale} ${sheen} ${depth}`, (n) => {
  const at = here(n), wave = (direction) => n.add("ShaderNodeTexWave", { wave_type: "BANDS", bands_direction: direction }, { Vector: at, Scale: scale / 6, Distortion: 0.6, "Detail Scale": 2 }, "Factor");
  const weave = n.math("MULTIPLY", n.math("ADD", wave("DIAGONAL"), wave("X")), 0.5);
  const fuzz = n.add("ShaderNodeTexNoise", {}, { Vector: at, Scale: scale * 1.7, Detail: 4 }, 0);
  return surface(n, { "Base Color": n.mix(n.range(fuzz, 0.3, 0.7, 0, 0.35), rgba(hex), rgba(darker(hex, 0.35))), Roughness: rough, "Specular IOR Level": 0.25, "Sheen Weight": sheen, "Sheen Roughness": 0.35, "Sheen Tint": rgba(lighter(hex, 0.6)), Normal: bump(n, n.math("ADD", weave, fuzz), 0.55, depth) });
});
/** Satin stitches: fine parallel threads with a silky light on them. */
export const embroidery = (hex, { scale = 60, angle = 0.5 } = {}) => material(`embroidery ${hex} ${scale} ${angle}`, (n) => {
  const turned = n.add("ShaderNodeVectorRotate", { rotation_type: "Y_AXIS" }, { Vector: here(n), Angle: angle });
  const wave = n.add("ShaderNodeTexWave", { bands_direction: "X", wave_type: "BANDS" }, { Vector: turned, Scale: scale / 6, Distortion: 0.5, Detail: 2, "Detail Scale": 3 }, "Factor");
  return surface(n, { "Base Color": n.mix(n.range(wave, 0, 0.5, 0.3, 0), rgba(hex), rgba(darker(hex, 0.4))), Roughness: 0.45, "Specular IOR Level": 0.45, Anisotropic: 0.5, "Sheen Weight": 0.3, Normal: bump(n, wave, 0.7, 0.005) });
});
/** Shiny ribbon. */
export const satin = (hex) => material(`satin ${hex}`, (n) => {
  const threads = n.add("ShaderNodeTexNoise", {}, { Vector: n.vec("MULTIPLY", here(n), [160, 160, 9]), Scale: 1, Detail: 2 }, 0);
  return surface(n, { "Base Color": rgba(hex), Roughness: 0.36, "Specular IOR Level": 0.38, Anisotropic: 0.65, "Sheen Weight": 0.12, "Sheen Tint": rgba(hex), Normal: bump(n, threads, 0.18, 0.004) });
});
export const thread = (hex) => material(`thread ${hex}`, (n) => surface(n, { "Base Color": rgba(hex), Roughness: 0.6, "Specular IOR Level": 0.35, "Sheen Weight": 0.4 }));
/** Soft-touch vinyl, or lacquered plastic with `gloss` near 1. */
export const vinyl = (hex, gloss = 0.5, glow = 0.08) => material(`vinyl ${hex} ${gloss} ${glow}`, (n) =>
  surface(n, { "Base Color": rgba(hex), Roughness: 0.55 - 0.42 * gloss, "Specular IOR Level": 0.5, "Coat Weight": gloss * 0.8, "Coat Roughness": 0.08, "Subsurface Weight": glow, "Subsurface Radius": [0.6, 0.4, 0.35], "Subsurface Scale": 0.12 }));
export const beads = (hex = "#0a0809") => material(`beads ${hex}`, (n) => surface(n, { "Base Color": rgba(hex), Roughness: 0.06, "Specular IOR Level": 0.7, "Coat Weight": 1, "Coat Roughness": 0.02 }));
/** Dark glass of a display. */
export const screen = () => material("screen", (n) => surface(n, { "Base Color": rgba("#050507"), Roughness: 0.05, "Specular IOR Level": 0.22 }));
export const metal = (hex = "#d9dade", rough = 0.18, scratch = 0.15) => material(`metal ${hex} ${rough} ${scratch}`, (n) => {
  const grain = n.add("ShaderNodeTexNoise", {}, { Vector: here(n), Scale: 38, Detail: 5 }, 0);
  return surface(n, { "Base Color": rgba(hex), Metallic: 1, Roughness: n.range(grain, 0.35, 0.7, rough * (1 - scratch), rough * (1 + scratch * 2)), Normal: bump(n, grain, 0.03, 0.002) });
});
/** Blasted aluminium with the finest grain. */
export const aluminium = (hex = "#8f8f94") => material(`aluminium ${hex}`, (n) => {
  const grain = n.add("ShaderNodeTexNoise", {}, { Vector: here(n), Scale: 420, Detail: 2 }, 0);
  return surface(n, { "Base Color": rgba(hex), Metallic: 0.9, Roughness: 0.42, Normal: bump(n, grain, 0.12, 0.001) });
});
export const clear = (hex = "#ffffff", ior = 1.12) => material(`clear ${hex} ${ior}`, (n) => {
  // Seen through rather than bent, so that what is inside stays readable, with a hard gloss on top.
  const facing = n.add("ShaderNodeLayerWeight", {}, { Blend: 0.35 }, "Facing");
  const gleam = n.add("ShaderNodeBsdfAnisotropic", {}, { Color: rgba(hex), Roughness: 0.03 });
  return n.add("ShaderNodeMixShader", {}, { 0: n.range(facing, 0.2, 1, 0.045, 0.6), 1: n.add("ShaderNodeBsdfTransparent", {}, { Color: [0.99, 0.993, 1, 1] }), 2: gleam });
});
export const glass = (hex = "#ffffff", ior = 1.45) => material(`glass ${hex} ${ior}`, (n) => surface(n, { "Base Color": rgba(hex), Roughness: 0.02, "Transmission Weight": 1, IOR: ior }));
export const paper = (hex = "#fbfaf6") => material(`paper ${hex}`, (n) => surface(n, { "Base Color": rgba(hex), Roughness: 0.7, "Specular IOR Level": 0.3, "Subsurface Weight": 0.05, "Subsurface Scale": 0.05 }));
/** Colours that run into each other along x and z of the object, for the shader ball. */
export const gradient = (hexes, { gloss = 0.8, scale = 1.1 } = {}) => material(`gradient ${hexes}`, (n) => {
  const swirl = n.add("ShaderNodeTexNoise", {}, { Vector: here(n), Scale: scale, Detail: 1.2, Distortion: 1.6 }, 0);
  const ramp = n.add("ShaderNodeValToRGB", {}, { Factor: n.range(swirl, 0.3, 0.7, 0, 1) }, "Color"), stops = ramp.node.color_ramp;
  hexes.forEach((hex, i) => { const at = i / (hexes.length - 1); const stop = i === 0 ? stops.elements[0] : i === hexes.length - 1 ? stops.elements[stops.elements.length - 1] : stops.elements.new(at); stop.position = at; stop.color = rgba(hex); });
  return surface(n, { "Base Color": ramp, Roughness: 0.14, "Coat Weight": gloss, "Subsurface Weight": 0.05 });
});
/** Leaves: the light comes through them. */
export const leaves = (dark, light) => material(`leaves ${dark} ${light}`, (n) => {
  // Every spray has a shade of its own, and its tips are younger.
  const young = n.add("ShaderNodeAttribute", { attribute_name: "tint" }, {}, "Color"), own = n.add("ShaderNodeObjectInfo", {}, {}, "Random");
  const tone = n.mix(n.math("MULTIPLY", young, n.range(own, 0, 1, 0.25, 1.15)), rgba(dark), rgba(light));
  return n.add("ShaderNodeMixShader", {}, { 0: 0.4, 1: surface(n, { "Base Color": tone, Roughness: 0.42, "Specular IOR Level": 0.4 }), 2: n.add("ShaderNodeBsdfTranslucent", {}, { Color: n.mix(0.4, tone, rgba("#a9c43c")) }) });
});
