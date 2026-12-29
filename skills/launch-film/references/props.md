# Props and clips

These two sets make the film look filmed. Everything else is type and shapes.

## The character

One helper, made out of the brand's mark, so that people recognise whose it is: a shield with eyes becomes a plush shield, two folders become a plush folder. If the mark is only letters, use the product's own mascot, or a simple rounded creature with the mark embroidered on it.

Make it as a photograph of a toy: short fleece with visible fibres, seams, bead or felt eyes with a catch light, a trace of blush, one big soft light from the upper left. Nothing around it: transparent pictures.

## Pictures

In `project/pictures/`, WebP with alpha. Sizes and anchor points are fixed, because the scenes place them by the pixel.

| File | Size | What it shows |
| --- | --- | --- |
| `helper.webp` | 1000 × 1000 | The helper with headphones at an open laptop, three-quarter view, running off the bottom. It is shown in a circle: keep the corners unimportant, and both eyes clear of the laptop. |
| `helper-half.webp`, `helper-closed.webp` | the same | The same picture with the eyes half and quite shut. Nothing else may differ by a pixel. |
| `face.webp` | 900 × 735 | The helper from the front, running off the bottom. The point between its eyes is at (448.5, 295), and the eyes are 227 px apart. |
| `loop.webp` | 260 × 272 | A plain steel key ring, its middle at (130, 132). |
| `charm-cape.webp` | about 900 × 1500 | The helper as a charm in a little cape, on a chain. |
| `charm-case.webp` | about 700 × 1300 | A second charm in a clear case, on a clasp. |
| `icons.webp` | 640 × 640 | Nine cells of 213.33 px, the middle one empty: eight small objects from the product's world. |
| `toys.webp` | 920 × 560 | Three of the family. Two within x 0 to 560, the third within 560 to 920. |
| `waving.webp` | 640 × 320 | Two halves of 320 px: the helper waves, then waves in a costume. |
| `gadget.webp` | 666 × 957 | A small device with a black screen facing the camera, the middle of the screen at (305, 347), about 222 × 242 px. |
| `hedge.webp` | 1072 × 196 | A dense hedge with an uneven top. |

If you make them another way than below, put the pixel that each charm hangs from into `keyring` in the brief.

## The kit

`node engine/src/cli.ts props project` renders all of it out of `project/props.json`: about ten minutes on an Apple M3, after a first run that compiles shaders for as long again or longer. `--draft` gives a quick look in `project/draft-pictures`, and `--only helper,face` makes single pictures. It also writes `keyring` into the brief.

Setting up Baku in the project folder keeps it out of the user's home:

```bash
curl -fsSL https://anoma.ly/release/baku/cli/stable/install -o baku-install.sh
BAKU_PREFIX=$PWD/.baku/app BAKU_INSTALL=$PWD/.baku/bin sh baku-install.sh
export PATH=$PWD/.baku/bin:$PATH BAKU_RUNTIME_DIR=$PWD/.baku/run
```

This is enough for a whole set. The mark's outline becomes the body; `paths` picks single paths of the SVG, counted from 0:

```json
{
  "accent": "#16a34a",
  "helper": { "mark": { "file": "art/mark.svg", "paths": [0] } }
}
```

Look at `helper` and `face` first. Units: a helper is 2 high and stands on z = 0, x runs to its left and right.

| Field | |
| --- | --- |
| `accent`, `palette` | `palette.pale`, `deep`, `spark` colour the small objects. |
| `helper.color` | Its cloth; the accent if left out. |
| `helper.fabric` | `fleece`, `velour`, `shaggy`, or `{ "base": "fleece", "length": 0.05 }`. |
| `helper.body.shape` | `mark` (from `helper.mark`), `path` (`d`), `box` (`width`, `corner`), `pixels` (`rows` of `#` and `.`), `egg` (`profile`: `[z, radius]` pairs from the bottom up). |
| `helper.body` | `height` 2, `depth` 1.2 (stuffing from front to back), `soft` 0.07 (round corners), `edge` 0.8 and `lift` 0.6 (how it bulges). |
| `helper.face.eyes` | `kind`: `bead`, or `stitched` with `white` and `pupil: { "off": [x, y], "size" }`. `z` height, `apart`, `size`. |
| `helper.face` | `mouth` (`z`, `width`, `tooth`), `blush` (`x`, `z`, `size`, `color`, `strength`), `patch` (a lighter face: `z`, `rx`, `rz`, `color`). |
| `helper.arms`, `helper.legs` | `z` or `x`, `radius`, `length`; `false` for none. |
| `helper.applique` | Sewn onto the front, a list: `kind` `stitch` (filled) or `piping` (lines, with `radius`), `mark`, `color`, `at`, `width` or `height`. |
| `helper.wears`, `costume.wears`, `toys[].wears` | Lists of `{ "kind": … }`: `crest`, `goggles`, `glasses`, `cape`, `scarf`, `tie`, `bow`, `cowboy`, `party`, `wizard`, `beanie`, `wings`, `antennae`, `spikes`, `horns`, `ears`. Most take `color`, `size`, `z`. |
| `helper.headphones` | `shell`, `pad`, `z`. |
| `companion` | The charm in the case: changes to the helper, a `body` of its own, or `icon` with a `face`. |
| `icons` | Eight of: bell, heart, rocket, envelope, lock, camera, sparkles, cog, clapperboard, reel, playhead, play, keyframe, speaker, lens, waveform, terminal, page, sphere, field, chat, plug, cube, newspaper, coffee, calendar, bookmark, link, magnifier, folder, chart, coins, database, badge, megaphone. |
| `toys` | Three, each with `x` in pixels (about 112, 382, 742), `size`, `color` and changes to the helper. |
| `pictures` | Camera and staging of single pictures, for example `helper: { "across": 2.75, "target": [0.12, 0, 1.02], "laptop": { "at": [0.62, -2.05, -0.05] } }`. |

When it looks wrong: eyes lost in the fur, raise `size`. A flat body needs more `depth` and `lift`. Legs beside the body, bring `legs.x` in to where the outline still has a lower edge. A laptop in front of the eyes, move `laptop.at` to the right. A helper too small in its circle, lower `across`.

## Clips

In `project/clips/`: H.264, 24 pictures a second, no sound. Words lie on top of them, so the middle has to be calm.

| File | Pictures | Size | What it shows |
| --- | --- | --- | --- |
| `train.mp4` | 36 | 1920 × 1080 | Close and dark: somebody with a phone or tablet, face turned away, at the right. |
| `desk.mp4`, `desk.matte.mp4` | 48 | 1920 × 1080 | Somebody at a desk, facing us, cut out of the background. Head in the upper middle, desk along the bottom edge. |
| `organizing.mp4` | 17 | 1920 × 1080 | Hands at work on a table, bright, shallow focus. |
| `trip.mp4` | 38 | 1920 × 1204 | Somebody reading or writing by a window, at the right. The camera pans down over the extra height. |
| `doze.mp4` | 73 | 960 × 960 | Somebody lost in thought. It is shown in a circle. |
| `awake.mp4` | 73 | 960 × 960 | The same person, closer, looking up. Face at the left half, looking right. |

The matte is grey: white is what stays. `cut-out` makes it on a Mac. It finds people, not furniture: add the desk to the matte yourself, or crop it so that the person ends at the lower edge.

Cut a clip to length with any tool, for example:

```bash
ffmpeg -ss 3.2 -i source.mp4 -frames:v 36 -r 24 -vf "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080" -an -c:v libx264 -crf 14 -pix_fmt yuv420p project/clips/train.mp4
```
