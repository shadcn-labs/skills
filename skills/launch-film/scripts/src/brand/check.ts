/** Looks a brief over before anything is painted, and names all that is missing at once. */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { Brief } from "./brand.ts";
import { wordFaults } from "./words.ts";

/** The pictures that scenes ask for; what each shows is in references/props.md. */
const PICTURES = [
  "helper.webp", "helper-half.webp", "helper-closed.webp", "face.webp", "loop.webp", "charm-cape.webp", "charm-case.webp",
  "icons.webp", "toys.webp", "waving.webp", "gadget.webp", "hedge.webp",
] as const;
const COLOR = /^#[0-9a-f]{6}$/i;

export function checkBrief(brief: Brief, root: string): void {
  const { brand, art = {}, keyring, words } = brief;
  const faults: string[] = [];
  const expect = (fine: unknown, fault: string): void => {
    if (!fine) faults.push(fault);
  };
  const file = (path: string | undefined, whose: string): void => expect(path && existsSync(resolve(root, path)), `${whose}: there is no ${path ?? "file"}`);
  expect(brand?.name?.trim(), "brand.name needs a name");
  expect(COLOR.test(brand?.accent ?? ""), "brand.accent needs a colour such as #3b7ff4");
  for (const [name, color] of Object.entries({ onAccent: brand?.onAccent, light: brand?.mark?.light?.[0], "light, the second": brand?.mark?.light?.[1] })) {
    expect(color === undefined || COLOR.test(color), `brand: ${name} needs a colour such as #3b7ff4`);
  }
  file(brand?.mark?.art, "brand.mark.art");
  for (const [role, path] of Object.entries(brand?.fonts ?? {})) {
    file(path, `brand.fonts.${role}`);
    expect(!/\.woff2$/i.test(path), `brand.fonts.${role}: WOFF2 cannot be read; convert it to TTF, OTF or WOFF`);
  }
  for (const [name, path] of Object.entries(art)) file(path, `art.${name}`);
  for (const charm of ["cape", "case"] as const) expect(keyring?.[charm]?.length === 2, `keyring.${charm} needs the point that the charm hangs from, [x, y]`);
  for (const name of PICTURES) file(`pictures/${name}`, "pictures");
  faults.push(...wordFaults(words, new Set(Object.keys(art))));
  if (faults.length > 0) throw new Error(`${resolve(root, "brief.json")} is not ready:\n${faults.map((fault) => `  - ${fault}`).join("\n")}`);
}
