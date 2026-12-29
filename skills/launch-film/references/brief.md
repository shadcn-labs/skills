# The brief

Paths are relative to `brief.json`. Times are in beats unless noted.

```json
{
  "brand": {
    "name": "Orbit", "url": "orbit.example", "mark": "assets/mark.svg", "accent": "#1051c9",
    "backdrop": "dots", "fonts": { "display": "assets/Orbit-SemiBold.ttf" }
  },
  "music": { "bpm": 120, "key": "g", "mode": "minor", "chords": ["i", "VI", "III", "VII"], "groove": "four", "seed": 7 },
  "scenes": [
    { "type": "spring", "cards": [{ "kind": "text", "text": "Notes" }, { "kind": "chart" }] },
    { "type": "headline", "text": "Research, {swap}", "swap": ["saved", "sorted", "shared"] },
    { "type": "logo", "tagline": "A shared space for research" }
  ]
}
```

## brand

| Field | |
| --- | --- |
| `name`, `mark` | Required. The mark is a transparent SVG or PNG of the symbol alone, legible on `paper`. |
| `accent` | Words arrive in it and dry to `ink`. `#RRGGBB`, like every colour. |
| `paper`, `ink`, `second`, `onAccent` | Background, text, a second colour for gradients, and text on the accent. Derived if left out. |
| `dark` | `true` for a dark film. |
| `inverse` | The mark for scenes filled with the accent. Without it the mark is painted in `onAccent`. |
| `backdrop` | `dots`, `diamonds`, `pixels` (Conway's Life), `ribbons` (soft light), `cells` (a table being checked) or `plain`. |
| `fonts` | TTF, OTF or WOFF for `display`, `text`, `mono`, `serif`. Convert WOFF2 and variable fonts to static TTF first, and pick one that covers the script of your copy. Default: Geist. |
| `url` | Shown under the logo. |

## music

`bpm` 100 to 130; `key` such as `a` or `fs`; `mode` `minor`, `major` or `dorian`; `chords` as numerals, one a bar; `groove` `four`, `break` or `half`; `seed` picks the melody. `guitar` and `chimes` turn those parts on or off. `drop` is the beat on which the drums enter, by default where `spring` opens.

Top-level `"audio": false` makes a silent film. `"audio": "track.wav"` replaces the band and keeps the effects. `"fps"` defaults to 60.

## scenes

Every scene takes `beats` (a sensible default otherwise), `hush` (drums out), `fill: "accent"` (accent background) and `focus` (`in`, `out` or `both`: the cut happens out of focus).

| `type` | What happens | Fields |
| --- | --- | --- |
| `spring` | Name, mark, then the line springs apart and cards fly out | `left` ("Introducing"), `right` (the name), `cards` (4 to 8) |
| `headline` | Words on the half beat; `{swap}` runs through alternatives, `{mark}` is the mark | `text`, `swap`, `note` |
| `split` | Words on a tinted panel, one card beside them | `lines` (1 or 2), `card`, `flip` |
| `prompt` | Text is typed and sent, rows answer | `text`, `button`, `rows` (up to 4 of `{name, value, art}`), `title`, `typed` (share of the scene spent typing) |
| `prompt` + `terminal: true` | A command and its output; a row with `art` throws that art out of the window | the same, and `sign` (`$`) |
| `clip` | A prompt is typed and its result fills the screen | `prompt`, `frames` (folder of numbered images), `rate` (30), `text`, `credit` |
| `wall` | A tilted wall, lit from the middle outwards | one of `icons`, `pictures` (folder or list) or `cards`; `count: {to, prefix, suffix}`, `text`, `label`; `focus: "out"` ends inside a tile |
| `wheel` | A list turns past one line | `rows` (`{name, note}`, 5 to 20), `title` (`\n` breaks it), `every` (beats per row, 0.5) |
| `orbit` | Things it works with, round the mark | `items` (5 to 12 of `{art, tint}` or plain strings), `text`, `tag`, `wide` |
| `desk` | Three named pointers carry windows in | `windows` (3 of `{name, card}`), `text` |
| `cuts` | "Components for …": the last word and its card change | `text`, `items` (`{word, card}`), `every` (1) |
| `bars` | A race of real numbers | `text`, `rows` (up to 5 of `{name, value, art}`, largest first), `suffix`, `source` |
| `week` | Light runs along the days, stops, and that day opens | `text`, `day` (0 is Monday), `card` |
| `ring` | A line in brackets, signs turning round it | `text`, `signs` |
| `logo` | The mark makes itself, the name comes out. Always last, 9 beats | `reveal` (`rise`, `draw` for SVG marks, `pixels`), `tagline`, `url` |

## cards

`{ "kind": … }`, drawn in the brand's colours:

- from your material: `image` (`art`), `icon` (`art`, `label`), `text` (`text`), `stat` (`value`, `label`), `link` (`title`, `host`), `list` (`title`, `rows`), `folder` (`name`, `count`), `terminal` and `code` (`lines`; `$` is a prompt, `✓` a result, `›` accented, `#` a comment), `chat` (`lines`), `chart` (`title`, `values` from 0 to 1), `sound` (`art`, `label`)
- stand-ins for a kind of product: `email` (`subject`, `from`, `action`), `pdf` (`title`), `form` (`fields`, `action`), `editor` (`title`), `diagram` (`nodes`), `shader`, `video`

`art` is SVG, PNG, JPEG or WebP. In plain SVG `currentColor` follows the scene, and one CSS keyframe animation on the whole icon (`transform`, `opacity`) plays.

## Your own scene

Set `type` to a module, such as `"scenes/moves.mjs"`. All fields of the scene are passed to `setup`.

```js
import {span, spring} from '../renderer/motion.mjs'
import {ink} from '../renderer/parts.mjs'
import {fit} from '../renderer/stage.mjs'

export default {
  beats: 6,
  async setup({text, art}, kit) { return {text, art: await kit.art(art)} },
  draw(stage, state, t, kit) {
    kit.sky(stage, t)
    state.art.draw(stage, 960, 430, 420 * spring(t, 2, .55), {color: kit.theme.accent, play: t})
    ink(stage, kit.theme, state.text, 960, 880, {size: fit('display', state.text, 150, 1500), t, at: kit.beat})
  },
  rush: (state, t) => t < .2 ? 4 : 1,
  cues: (state, kit) => [['pok', .02], ['tap', kit.beat]]
}
```

- `t` is seconds since the cut. Draw from `t` alone: frames are painted out of order, in parallel. No clock, no `Math.random` (use `chance` from `motion.mjs`), no memory of earlier frames.
- The picture is 1920×1080 at every scale. `y` in `stage.text` and `ink` is the middle of the capitals.
- `rush` returns how many exposures to average for motion blur: 1, 4 or 8. Each one paints the scene again, so ask only while something is fast.
- `cues` are `[sound, seconds, dB]`: `pok`, `bup`, `tap` for words; `click`, `key`, `snap` for controls; `card`, `cards`, `drip`, `bead`, `tick`, `cog` for things; `flick`, `sweep`, `swoop`, `spring` for movement.
- Loading belongs in `setup`. For something large that changes with every frame, add `async prepare(state, t, kit)`.
- `renderer/scenes/` holds the library, written the same way. Copy the nearest one.
