/** The film's brief: whose film it is, its words, and where its pictures are. One per process, set before any scene loads. */
import type { Words } from "./words.ts";

export interface MarkBrief {
  /** The mark, as SVG or PNG on nothing. */
  readonly art: string;
  /** Strokes that a brush makes to paint the mark, as SVG paths in the mark's own units, in their order; and how wide it is. */
  readonly strokes?: readonly string[];
  readonly brush?: number;
  /** Two colours down the mark, where it should not keep its own. */
  readonly light?: readonly [from: string, to: string];
  /** How much larger than usual it stands: a wide mark needs more room than a round one. */
  readonly size?: number;
}

/** The faces of a brand; `hand1` to `hand3` are the pens that the last word of the second scene tries on. */
export type BrandFont = "regular" | "medium" | "semibold" | "mono" | "hand1" | "hand2" | "hand3";

export interface Brief {
  readonly brand: {
    readonly name: string;
    readonly accent: string;
    /** Text on the accent. */
    readonly onAccent?: string;
    readonly mark: MarkBrief;
    readonly fonts?: Readonly<Partial<Record<BrandFont, string>>>;
  };
  /** Icons and logos by name; words name them. */
  readonly art: Readonly<Record<string, string>>;
  /** Where the two charms of the key ring hang from, in pixels of their pictures. */
  readonly keyring: { readonly cape: readonly [x: number, y: number]; readonly case: readonly [x: number, y: number] };
  /** The outline of the wall behind the face in `awake.mp4`, round the middle of the picture, which has a radius of 182. */
  readonly daydream?: { readonly wall?: ReadonlyArray<readonly [x: number, y: number]> };
  readonly words: Words;
}

let current: { brief: Brief; root: string } | undefined;

export const setBrief = (brief: Brief, root: string): void => {
  current = { brief, root };
};

export function brief(): Brief {
  if (!current) throw new Error("no brief: call loadProject() before the first scene");
  return current.brief;
}

export const projectRoot = (): string => {
  if (!current) throw new Error("no brief: call loadProject() before the first scene");
  return current.root;
};

export const words = (): Words => brief().words;
