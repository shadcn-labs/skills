/**
 * Every word on the screen, scene by scene. Where there is a tuple, the choreography counts on that many pieces: each one
 * has an entrance, and a sound, of its own. A piece may hold more than one word.
 */

/** A list of any length between the two. */
const list = <const S>(of: S, from: number, to: number) => ({ list: of, from, to }) as const;
const TWO = ["text", "text"] as const;
const THREE = ["text", "text", "text"] as const;
const SIX_ART = ["art", "art", "art", "art", "art", "art"] as const;
/** Words with a small picture before them. */
const LABEL = { art: "art", text: "text" } as const;
/** Two rows of two pieces. */
const ROWS = [TWO, TWO] as const;

/** "text" is shown as it is, "art" is a name out of the brief's `art`, and "text?" may be left out. */
export const WORDS = {
  /** "Introducing", and the name in two pieces which arrive four frames apart; a space between them belongs to the second. */
  introducing: { first: "text", name: TWO },
  /** The cards that fly out of the opening. */
  cards: {
    organizing: "text",
    billboard: "text",
    /** Four bubbles: a question, a yes, a second yes, and a report. */
    chat: ["text", "text", "text", "text"],
    /** Seven apps round the logo or the mascot. */
    apps: list("art", 7, 7),
    wonder: { grid: "text", title: "text" },
    working: TWO,
    /** Two letters on the tail of the portrait. */
    tail: "text",
  },
  /** Five pieces; the last one tries on some handwriting. */
  doMore: ["text", "text", "text", "text", "text"],
  meet: { rows: ROWS, email: { label: LABEL, note: list("text", 2, 4) }, shopping: { label: LABEL, note: list("text", 2, 7) } },
  connections: { rows: ROWS, heading: "text", tiles: SIX_ART, more: TWO },
  orbit: { discs: ["art", "art", "art"], working: "text", ask: "text", answer: "text" },
  /** Three pieces pushed out of a dot. */
  done: THREE,
  train: { goal: "text", job: LABEL },
  /** Three pieces, the middle one of which the arrow lifts; then the two sides of the key ring. */
  breakDown: { line: THREE, into: "text", steps: "text" },
  /** Three name tags, the headline of a page, and the art on two glass tiles. */
  agents: { names: THREE, promise: "text", note: "art", tile: "art" },
  /** What is typed: a short word as large as the picture, the line it grows into, and the whole prompt. Each begins with the one before. */
  work: { word: "text", line: "text", prompt: "text", tiles: SIX_ART },
  browse: "text",
  /** Two words behind somebody at a desk, then the same two, a picture, and three more. */
  manage: { title: TWO, art: "art", rest: THREE },
  organizing: "text",
  schedule: { title: "text", choices: ["text", "text", "text", "text"] },
  /** The lower end of a range, and what the upper end runs through. */
  limit: { title: "text", low: "text", from: "number", to: "number", prefix: "text?", suffix: "text?", chips: THREE },
  /** Three pieces typed over a picture, and a small label above them. */
  trip: { line: THREE, label: "text" },
  /** Eleven things round the daydream, and the tag that points at them. */
  background: { discs: list("art", 11, 11), tag: "text" },
  safeguard: THREE,
  /** Three pieces in brackets; the middle one rises into the line. */
  control: THREE,
} as const;

type Shaped<S> = S extends "text" | "art" ? string
  : S extends "text?" ? string | undefined
  : S extends "number" ? number
  : S extends { readonly list: infer Item } ? readonly Shaped<Item>[]
  : S extends object ? { readonly [Key in keyof S]: Shaped<S[Key]> }
  : never;

export type Words = Shaped<typeof WORDS>;

/** What is wrong with a value that should have this shape, one line for each thing. */
function faults(shape: unknown, value: unknown, at: string, art: ReadonlySet<string>): string[] {
  if (shape === "text?" && value === undefined) return [];
  if (shape === "text" || shape === "text?") return typeof value === "string" && value.trim() ? [] : [`${at} needs words`];
  if (shape === "number") return typeof value === "number" && Number.isFinite(value) ? [] : [`${at} needs a number`];
  if (shape === "art") return typeof value === "string" && art.has(value) ? [] : [`${at} names the art ${JSON.stringify(value)}, which "art" does not hold`];
  if (Array.isArray(shape)) {
    if (!Array.isArray(value) || value.length !== shape.length) return [`${at} needs exactly ${shape.length} pieces`];
    return shape.flatMap((one, i) => faults(one, value[i], `${at}[${i}]`, art));
  }
  const { list: of, from, to, ...fields } = shape as { list?: unknown; from: number; to: number };
  if (of) {
    if (!Array.isArray(value) || value.length < from || value.length > to) return [`${at} needs ${from === to ? from : `${from} to ${to}`} entries`];
    return value.flatMap((one, i) => faults(of, one, `${at}[${i}]`, art));
  }
  if (typeof value !== "object" || value === null) return [`${at} is missing`];
  return Object.entries({ ...fields, ...(from !== undefined && { from, to }) }).flatMap(([key, one]) => faults(one, (value as Record<string, unknown>)[key], `${at}.${key}`, art));
}

/** Everything that keeps the film from being made with these words. */
export function wordFaults(words: unknown, art: ReadonlySet<string>): string[] {
  const found = faults(WORDS, words, "words", art);
  if (found.length > 0) return found;
  const { word, line, prompt } = (words as Words).work;
  if (!line.startsWith(`${word} `)) found.push(`words.work.line must begin with "${word} "`);
  if (!prompt.startsWith(`${line} `)) found.push(`words.work.prompt must begin with "${line} "`);
  return found;
}
