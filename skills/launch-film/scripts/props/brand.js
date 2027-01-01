/** What a brand does not say about itself. A mark and an accent are enough for a whole set of pictures; `helper` is only for a mascot that the brand really has. */

/** Later settings over earlier ones, objects into objects; lists and everything else are replaced. */
export const over = (a, b) => {
  if (!b || typeof b !== "object" || Array.isArray(b) || !a || typeof a !== "object" || Array.isArray(a)) return b === undefined ? a : b;
  const out = { ...a };
  for (const key of Object.keys(b)) out[key] = over(a[key], b[key]);
  return out;
};

/** A mascot with a body and eyes, and everything else about it that the brand names. */
export function completeToy(toy, accent) {
  const body = over({ shape: "mark", mark: toy.mark, height: 2 }, toy.body), k = body.height / 2;
  const eyes = over({ kind: "bead", z: 1.16 * k, apart: 0.7 * k, size: toy.face?.eyes?.kind === "stitched" ? 0.165 : 0.08 }, toy.face?.eyes);
  // A mouth, blush and headphones only for a mascot that has them, in the usual place unless it says where.
  const some = (given, usual) => given && over(usual, given);
  const mouth = some(toy.face?.mouth, { z: eyes.z - 0.15, width: 0.2 }), blush = some(toy.face?.blush, { x: eyes.apart / 2 + 0.17, z: eyes.z - 0.19, size: 0.1, color: "#ff8fb0", strength: 0.7 });
  return { fabric: "fleece", ...toy, color: toy.color ?? accent, body, face: { ...toy.face, eyes, mouth, blush }, headphones: some(toy.headphones, { z: eyes.z - 0.04 }) };
}

export function complete(brand) {
  const { accent } = brand, helper = brand.helper && completeToy(brand.helper, accent);
  return {
    ...brand, helper,
    tile: over({ ground: accent, mark: { file: brand.mark.file, color: "#ffffff" } }, brand.tile),
    icons: brand.icons ?? ["bell", "heart", "rocket", "envelope", "lock", "camera", "sparkles", "cog"],
    toys: brand.toys ?? [{ x: 112, size: 0.5 }, { x: 378, size: 0.76 }, { x: 742, size: 0.76 }],
    pictures: over({ helper: { across: 2.75, target: [0.12, 0, 1.02], laptop: { at: [0.62, -2.05, -0.05], size: 0.9, open: 112 } } }, brand.pictures),
  };
}
