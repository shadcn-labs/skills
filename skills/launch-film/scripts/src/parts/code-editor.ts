/** A code editor far out of focus: every word is a soft bar, and the lines grow while somebody types. */
import { tone } from "../brand/tone.ts";
import { clamp } from "../engine/ease.ts";
import type { Stage } from "../engine/stage.ts";
import { WIDTH } from "../engine/stage.ts";

/** From where to where a word runs, its colour, and the frames it comes and goes. */
type Word = readonly [left: number, right: number, color: string, comes?: number, goes?: number];

interface Line {
  y: number;
  words: readonly Word[];
  /** What the editor suggests while a line is being typed: words in a box as high as the line. */
  boxes?: readonly Word[];
}

const SOFT = 13.5;
/** Letters stand this far apart; some are taller than others, which is all that is left of them in the blur. */
const LETTER = { pitch: 31.6, width: 27, heights: [44, 58, 40, 52, 42, 40, 56, 44, 38, 50, 60] } as const;
const HIGH = { word: 45, box: 72 } as const;
/** How see-through the words are, and how many frames one takes to come or go. */
const PAPER = 0.64;
const FADE = 4;

const [NOTE, FAINT, HINT, FRESH] = [tone("#edeef3"), tone("#e6e8ef"), tone("#f0f5f5"), tone("#eff8f8")];
const [NAME, STRING, BRACE, HOOK] = [tone("#e7e5f3"), tone("#e4d6e8"), "#f0eeee", tone("#e5e0f3")];

/** The header of the window: open files, and the path of the one in front. */
const HEADER: readonly Line[] = [
  { y: -13, words: [[-98, 300, tone("#ececef")], [448, 486, tone("#e3ecf0")], [508, 1100, tone("#ececef")]] },
  {
    y: 98,
    words: [
      [18, 286, tone("#ebecf0")], [332, 414, tone("#ebecf0")], [467, 748, tone("#ebecf0")], [800, 916, tone("#ebecf0")], [946, 988, tone("#ebecf0")], [1017, 1042, tone("#ebecf0")],
      [1066, 1094, tone("#ebecf0")], [1118, 1237, tone("#ebecf0")], [1290, 1338, tone("#dad9e9")], [1338, 1382, tone("#e1e8f0")], [1410, 1800, tone("#ebecf0")], [1812, 1975, tone("#ebecf0")],
    ],
  },
];

const LINES: readonly Line[] = [
  {
    y: 173,
    words: [
      [126, 186, FAINT, 1852], [216, 404, NOTE, 1852], [433, 662, NOTE, 1895], [716, 784, NOTE, 1895], [812, 968, NOTE, 1901], [996, 1096, NOTE, 1901],
    ],
    boxes: [
      [104, 445, tone("#edf4f3"), 1800, 1852], [445, 704, tone("#f1f1f6"), 1800, 1852], [421, 672, HINT, 1852, 1895], [672, 808, HINT, 1852, 1895], [808, 1016, HINT, 1870, 1895],
      [796, 1112, HINT, 1895, 1901], [1110, 1448, HINT, 1901, 1924], [1448, 1782, HINT, 1917, 1924], [1110, 1290, NOTE, 1924], [1290, 1640, HINT, 1924], [1640, 1800, NOTE, 1924],
    ],
  },
  {
    y: 252,
    words: [
      [130, 186, FAINT, 1839], [217, 436, NOTE, 1839], [470, 594, NOTE, 1888], [627, 715, NOTE, 1919],
    ],
    boxes: [
      [104, 482, tone("#edf8f4"), 1800, 1840], [480, 714, tone("#e6e6ea"), 1800, 1840], [714, 822, tone("#dfdeea"), 1800, 1840], [462, 594, tone("#edf2f4"), 1840, 1888], [594, 812, tone("#f2f3f8"), 1840, 1861], [594, 812, FRESH, 1861, 1888],
      [610, 812, FRESH, 1888, 1919], [812, 932, FRESH, 1889, 1904], [812, 966, FRESH, 1904, 1919], [715, 1112, FRESH, 1919],
    ],
  },
  {
    y: 330,
    words: [
      [128, 306, tone("#ebf2f7"), 1800, 1860], [128, 306, tone("#e9f0f6"), 1860, 1901], [128, 306, tone("#e7eef4"), 1901], [362, 388, tone("#e8e9ec"), 1800, 1860], [418, 440, tone("#e8e9ec"), 1840, 1860],
      [342, 520, NAME, 1860], [564, 594, BRACE, 1860], [634, 668, BRACE, 1860], [668, 796, tone("#e6ecf2"), 1901, 1918], [668, 800, tone("#dfdeea"), 1918],
      [818, 954, tone("#e8eef4"), 1919, 1924], [820, 960, tone("#e4e8f0"), 1924], [990, 1220, STRING, 1919, 1924], [986, 1108, tone("#e4d6e6"), 1924], [1112, 1384, STRING, 1924],
    ],
  },
  {
    y: 408,
    words: [
      [126, 330, tone("#dfdfe9"), 1800, 1842], [128, 308, tone("#e8eff8"), 1842, 1901], [128, 308, tone("#e4eaf4"), 1901], [342, 402, NAME, 1860, 1890], [342, 438, NAME, 1890],
      [476, 632, tone("#d9dfe9"), 1890, 1907], [482, 628, tone("#e4ebf3"), 1907, 1918], [520, 660, tone("#e6edf4"), 1918], [830, 976, tone("#dbe2ec"), 1924],
    ],
  },
  {
    y: 487,
    words: [
      [128, 252, tone("#dff0f5"), 1800, 1843], [128, 282, tone("#e0f1f6"), 1843, 1859], [128, 312, tone("#e4f1f6"), 1859, 1901], [128, 312, tone("#e1ebf3"), 1901],
      [282, 330, tone("#dcdfe8"), 1800, 1843], [292, 334, tone("#e4e6ea"), 1843, 1859], [328, 366, "#e8eae9", 1859, 1890], [344, 380, "#ebeceb", 1890],
    ],
  },
  { y: 565, words: [[110, 240, tone("#d3d2e7"), 1800, 1858], [104, 262, HOOK, 1858, 1908], [262, 500, tone("#d5d5e9"), 1871, 1908], [214, 616, HOOK, 1908]] },
  {
    y: 628,
    words: [[4, 36, tone("#dfe8ec"), 1904], [68, 196, tone("#dee9f2"), 1920], [212, 302, tone("#d4dcea"), 1917], [318, 512, tone("#dacee8"), 1924]],
  },
  {
    y: 720,
    words: [
      [122, 284, tone("#e0ecf5"), 1800, 1901], [122, 284, tone("#dae4f2"), 1901], [306, 458, tone("#dbdee9"), 1800, 1842], [308, 446, tone("#f1f3f8"), 1842, 1901], [455, 608, tone("#d9dbe6"), 1889, 1901],
      [308, 443, tone("#ecedf4"), 1901], [460, 596, tone("#e9ecf4"), 1901], [612, 802, "#f0e6d4", 1901, 1907], [612, 722, tone("#dedce6"), 1907, 1920], [626, 692, tone("#f8f5fa"), 1920], [722, 904, "#f6eee4", 1907, 1924],
      [726, 890, "#e9e0dd", 1924], [932, 1110, "#dfd6d6", 1924],
    ],
  },
  {
    y: 797,
    words: [
      [122, 292, tone("#dbebf6"), 1800, 1903], [122, 284, tone("#d6e1f2"), 1903], [292, 458, tone("#d3dde8"), 1840, 1858], [306, 448, tone("#eff1f8"), 1858], [456, 656, tone("#d3d9e6"), 1889, 1903],
      [460, 590, tone("#dfebf5"), 1903], [598, 660, tone("#cdd6eb"), 1903, 1924], [674, 756, tone("#dbdcf2"), 1907, 1924], [762, 792, tone("#ccd6e4"), 1890, 1924], [598, 770, tone("#dcdeeb"), 1924], [786, 868, tone("#ced5e8"), 1924], [908, 1060, tone("#ccd3e4"), 1924],
    ],
  },
  {
    y: 880,
    words: [
      [118, 314, tone("#d9ebf5"), 1800, 1901], [118, 310, tone("#d5e4f3"), 1901], [314, 350, tone("#cbdae6"), 1800, 1888], [338, 564, tone("#dcebf6"), 1888], [594, 754, tone("#dadbf2"), 1902, 1924], [788, 818, tone("#c8d4e4"), 1902, 1924],
      [590, 850, tone("#d8e4ec"), 1924], [866, 1130, tone("#cbd6e4"), 1924],
    ],
  },
  { y: 957, words: [[76, 250, tone("#e6ebf5"), 1800, 1901], [216, 396, tone("#e6ebf5"), 1901], [438, 594, tone("#d6d9ed"), 1917]] },
  { y: 1040, words: [[104, 211, tone("#d6e6f3"), 1800], [211, 272, tone("#d1dfef"), 1800], [292, 612, tone("#ccd2e6"), 1924]] },
];

/** The numbers of the lines, right of the window's edge. */
const NUMBERS = { from: 0, right: 14, one: 30, two: 58, color: tone("#e0e3ee") } as const;

/** The line that is being typed lies on a lighter strip. */
const CURRENT = { y: 173, high: 74, comes: 1924, color: tone("#e4e4ee") } as const;

const shown = (frame: number, [, , , comes = -Infinity, goes = Infinity]: Word): number =>
  clamp((frame - comes) / FADE + 0.5) * clamp((goes - frame) / FADE + 0.5);

/** The letters of a word, over its bar. */
function drawLetters(stage: Stage, y: number, [left, right, color]: Word, alpha: number): void {
  if (alpha <= 0) return;
  const { pitch, width, heights } = LETTER;
  for (let i = 0; i < Math.round((right - left) / pitch); i++) {
    const high = heights[(i * 7 + Math.abs(left)) % heights.length]!;
    stage.pill(left + (i + 0.5) * pitch - width / 2, y + 24 - high, width, high, 4, color, alpha);
  }
}

/** In the size it has in the film at the frame where the window's zoom is 1. */
export function drawCodeEditor(stage: Stage, frame: number): void {
  stage.layer((on) => {
    const bar = (y: number, high: number, word: Word): void => {
      const [left, right, color] = word;
      const alpha = PAPER * shown(frame, word);
      if (alpha > 0) on.pill(left, y - high / 2, right - left, high, 4, color, alpha);
    };
    bar(CURRENT.y, CURRENT.high, [-400, WIDTH + 400, CURRENT.color, CURRENT.comes]);
    for (const { y, words, boxes = [] } of [...HEADER, ...LINES]) {
      for (const box of boxes) bar(y, HIGH.box, box);
      for (const word of words) {
        bar(y, HIGH.word, word);
        drawLetters(on, y, word, PAPER * shown(frame, word) * 0.5);
      }
    }
    LINES.forEach(({ y }, i) => bar(y, HIGH.word, [NUMBERS.right - (i < 9 ? NUMBERS.one : NUMBERS.two), NUMBERS.right, NUMBERS.color]));
  }, { blur: SOFT });
}
