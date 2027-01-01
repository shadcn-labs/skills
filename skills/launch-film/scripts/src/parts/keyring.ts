/** A metal ring held by the arrow, with two charms of the brand on it that swing. */
import { brief } from "../brand/brand.ts";
import { picture } from "../engine/pictures.ts";
import type { Stage } from "../engine/stage.ts";

const [LOOP, CHAIN, CASE] = ["loop.webp", "charm-chain.webp", "charm-case.webp"];
export const KEYRING = [LOOP, CHAIN, CASE] as const;

type Pair = readonly [x: number, y: number];

/** The metal ring does not swing: it hangs still, and everything else hangs from it. Its place is measured from the tip of the arrow. */
const HELD = { at: [-3, -19], middle: [130, 132], scale: 0.28 } as const;

/** Where a charm hangs, how long it is, and how it leans while it is at rest. */
interface Charm {
  readonly file: string;
  readonly hook: Pair;
  readonly length: number;
  readonly degrees: number;
}

const CHAINED: Charm = { file: CHAIN, hook: [-1, 12], length: 384, degrees: 13 };
const CASED: Charm = { file: CASE, hook: [16, 8], length: 372, degrees: -19 };

function hang(stage: Stage, { file, hook, length, degrees }: Charm, [x, y]: Pair, swing: number): void {
  const image = picture(file);
  stage.at(...hook, length / (image.height - y), () => stage.ctx.drawImage(image, -x, -y), degrees + swing);
}

/** From the tip of the arrow; `chain` and `charm` say how far the two have swung, in degrees. */
export function drawKeyring(stage: Stage, chain: number, charm: number): void {
  const { keyring } = brief();
  stage.at(...HELD.at, HELD.scale, () => stage.ctx.drawImage(picture(LOOP), -HELD.middle[0], -HELD.middle[1]));
  hang(stage, CHAINED, keyring.chain, chain);
  hang(stage, CASED, keyring.case, charm);
}
