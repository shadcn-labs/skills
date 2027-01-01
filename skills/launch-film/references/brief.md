# The brief

`brief.json` in the project folder. Paths are relative to it. Start from [brief.example.json](brief.example.json).

## brand

| Field | |
| --- | --- |
| `name` | As the brand spells it. |
| `accent` | `#rrggbb`, the site's primary colour: buttons, bars, sliders, wet ink. |
| `onAccent` | Text on the accent. White if left out, dark on a light accent. |
| `theme.paper` | The page: the top of the sky, and plain backgrounds. |
| `theme.sky` | What the sky deepens to: the strongest large tint of the site. Be bold: a yellow brand has a yellow sky. |
| `theme.panel` | The coloured half of the two split pictures. |
| `theme.ink` | Text. |
| `theme.second` | The colour beside the accent, for tags, a tile and some discs. |
| `theme.night` | The darkest colour, for note cards and as the shade over footage. |
| `badge` | The logo as an app icon: `ground`, two colours from top to bottom, and `mark`, one colour for the logo if it does not keep its own. `size` 1.2 suits a wide mark. |
| `mascot` | `true` only if the brand really has one. Its pictures then stand where the badge would. |
| `mark.art` | The symbol alone, SVG or PNG, on nothing. |
| `mark.strokes`, `mark.brush` | SVG paths that a round brush follows to paint the mark in the last scene, in the mark's own units, and how wide the brush is. All strokes together must cover the mark. Left out, a zigzag sweeps across it. |
| `mark.light` | Two colours from top to bottom, instead of its own. |
| `mark.size` | 1 suits a square mark; a wide one needs 1.2 to 1.4. |
| `fonts` | `regular`, `medium`, `semibold`, `mono`: static TTF, OTF or WOFF. `medium` sets nearly everything. Left out: Inter. `hand1` to `hand3` replace the three pens. |

## art

Names for SVG or PNG files, used by the words below. App logos keep their colours. Icons on the dark bars, the coloured tiles and discs and the labels are painted in one colour, so use solid shapes there: no logo that is a filled square with the sign on it.

## keyring

`chain` and `case`: the pixel in `charm-chain.webp` and `charm-case.webp` that hangs from the metal ring.

`props` writes this for you.

## daydream

`wall`, optional: the outline of the wall behind the face in `awake.mp4`, as points round the middle of the round picture (radius 182, y down). A loader turns on that wall; without the outline it may cross the face.

## words

Numbers are characters that fit at full size; longer lines are set smaller. Pieces of a line arrive one by one.

| Scene | Frames | Words | Room |
| --- | --- | --- | --- |
| `introducing` | 0–174 | `first`, and `name` in two pieces. A space between them belongs to the second: `["Shadcn", " Labs"]`, `["Motion", "Video"]` | name 18 |
| `cards` | 84–174 | Small print on cards that fly past: `organizing` a job in progress, `billboard` a claim, `chat` a question, two answers and a report, `apps` 7 art, `wonder` one word as a pattern and a title, `working` who and what, `tail` 2 letters | |
| `doMore` | 175–308 | The promise in 5 pieces. It must read well after 2, 3 and 5 of them. The last piece tries on handwriting: make it the word that counts | 32 |
| `meet` | 309–423 | `rows` of 2 × 2 pieces. `email` and `shopping` are two notes about the product, each a label and lines of up to 40 characters; the first shows its last lines | 14 a row |
| `connections` | 424–504 | `rows` of 2 × 2, a `heading`, 6 `tiles`, and `more` in two pieces | 14 a row |
| `orbit` | 505–567 | 3 `discs`; `working` is what it is doing, `ask` a wish, `answer` a happy reply | 18, 16, 22 |
| `done` | 568–640 | A sentence of 3 pieces with a full stop | 20 |
| `train` | 641–729 | `goal`, as somebody would type it, and the `job` it turns into | 18, 12 |
| `breakDown` | 730–850 | `line` in 3 pieces, of which the arrow lifts the middle one. Then `into` and `steps`, with the key ring between them | 30; 16, 10 |
| `agents` | 851–943 | 3 `names` on pointers, a page headline (`promise`), art on two tiles | 12 each |
| `work` | 944–1118 | `word` (4 letters are ideal) grows into `line` and that into `prompt`; each begins with the one before. 6 `tiles` | 4, 16, 28 |
| `browse` | 1119–1199 | An invitation | 18 |
| `manage` | 1200–1319 | `title`: two pieces behind a person. Then a line: the same two, a picture, and `rest` in 3 pieces. The person's head covers what stands in the middle, so put the picture there, or a gap | 16; 32 |
| `organizing` | 1320–1360 | Where it starts, on a label | 18 |
| `schedule` | 1361–1443 | A question and 4 `choices`; the first gets pressed, so make it the right one | 32; 13 |
| `limit` | 1444–1526 | `title`; a range from `low` to a number that runs `from`–`to`, with `prefix` or `suffix`; 3 `chips`, the last one short | 24 |
| `trip` | 1527–1620 | `line` in 3 pieces and a `label` | 26 |
| `background` | 1621–1831 | 11 `discs` round a daydreamer, and a `tag` | 28 |
| `safeguard` | 1832–1925 | 3 pieces that put people at ease | 20 |
| `control` | 1926–1990 | The closing line in 3 pieces, in brackets | 26 |
| `logo` | 1991–2063 | No words. The brush paints the mark | |

Write them so that the scenes follow from each other. Say *you*. Do not repeat a noun in two scenes in a row. No exclamation marks except in `orbit.ask`.
