/** What a brand does not say about itself. A mark and an accent are enough for a whole set of pictures. */
import { darker, lighter } from "./materials.js";

/** Later settings over earlier ones, objects into objects; lists and everything else are replaced. */
export const over = (a, b) => {
  if (!b || typeof b !== "object" || Array.isArray(b) || !a || typeof a !== "object" || Array.isArray(a)) return b === undefined ? a : b;
  const out = { ...a };
  for (const key of Object.keys(b)) out[key] = over(a[key], b[key]);
  return out;
};

/** A toy with a body, a face and headphones that sit where its eyes are. */
export function completeToy(toy, accent) {
  const body = over({ shape: "mark", mark: toy.mark, height: 2 }, toy.body), k = body.height / 2;
  const eyes = over({ kind: "bead", z: 1.16 * k, apart: 0.7 * k, size: toy.face?.eyes?.kind === "stitched" ? 0.165 : 0.08 }, toy.face?.eyes);
  const face = over({ mouth: { z: eyes.z - 0.15, width: 0.2 }, blush: { x: eyes.apart / 2 + 0.17, z: eyes.z - 0.19, size: 0.1, color: "#ff8fb0", strength: 0.7 } }, toy.face);
  return { fabric: "fleece", ...toy, color: toy.color ?? accent, body, face: { ...face, eyes }, headphones: { z: eyes.z - 0.04, ...toy.headphones } };
}

export function complete(brand) {
  const { accent } = brand, helper = completeToy(brand.helper, accent);
  return {
    ...brand, helper,
    companion: brand.companion ?? { color: lighter(accent, 0.6), arms: false, legs: false, wears: [] },
    icons: brand.icons ?? ["bell", "heart", "rocket", "envelope", "lock", "camera", "sparkles", "cog"],
    toys: brand.toys ?? [
      { x: 112, size: 0.5, color: lighter(accent, 0.6) },
      { x: 382, size: 0.76, wears: [{ kind: "cowboy" }] },
      { x: 742, size: 0.76, color: "#7cc8f5", fabric: "shaggy", wears: [{ kind: "bow", y: -0.2, lift: 0.14 }] },
    ],
    costume: brand.costume ?? { wears: [{ kind: "party" }, { kind: "tie", z: helper.face.eyes.z - 0.45 }] },
    pictures: over({ helper: { across: 2.75, target: [0.12, 0, 1.02], laptop: { at: [0.62, -2.05, -0.05], size: 0.9, open: 112 } }, cape: { cape: { color: darker(accent, 0.35), z: helper.face.eyes.z - 0.46 } } }, brand.pictures),
  };
}
