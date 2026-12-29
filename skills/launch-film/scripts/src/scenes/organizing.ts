/** Where it all begins: a label over somebody at a desk while the camera moves back. The whole shot runs at eighteen pictures a second. */
import { words } from "../brand/brand.ts";
import { refit } from "../brand/fit.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { hold } from "../engine/track.ts";
import { clearUp } from "../parts/cut.ts";
import { drawView, pictureOf, type Clip } from "../parts/footage.ts";

const START = 1320;
const CLIP: Clip = { name: "organizing", start: START, length: 17 };
/** What stands still from each of these frames on: the zoom of the picture, the size of the label and how far it is drawn out. */
const POSES: ReadonlyArray<readonly [number, readonly [number, number, number]]> = [
  [1320, [1.2265, 1.305, 1]], [1324, [1.1435, 1.1884, 1]], [1327, [1.0998, 1.135, 1]], [1330, [1.0687, 1.0921, 1]], [1334, [1.0444, 1.0598, 1]], [1337, [1.0261, 1.0347, 1]],
  [1340, [1.0115, 1.015, 1]], [1344, [1, 1, 1.002]], [1347, [0.9907, 0.9889, 1.0075]], [1350, [0.9835, 0.9804, 1.018]], [1354, [0.9783, 0.9734, 1.035]], [1357, [0.9745, 0.9685, 1.065]], [1360, [0.9726, 0.9641, 1.12]],
];

const FILM = { font: "medium", text: "From organizing", x: 806.5, size: 40.18, tracking: 0.0124 } as const;
const LAID = refit(FILM, FILM, words().organizing);
/** The label is as much wider as its words are. */
const LABEL = { width: 378 + LAID.grown, height: 82.1, radius: 11.5, color: "#fefefe" } as const;
const TEXT = { ...FILM, text: words().organizing, x: LAID.x, y: 553.49, color: "#000000" } as const;

export const pictures = (frame: number): readonly string[] => [pictureOf(CLIP, frame)];

export function draw(stage: Stage, frame: number): void {
  const [zoom, size, wide] = hold(POSES, frame);
  drawView(stage, CLIP, frame, { x: WIDTH / 2, y: HEIGHT / 2, size: zoom });
  stage.at(WIDTH / 2, HEIGHT / 2, size, () => {
    const width = LABEL.width * wide;
    stage.pill(-width / 2, -LABEL.height / 2, width, LABEL.height, LABEL.radius, LABEL.color);
    stage.text(TEXT.text, TEXT.x - WIDTH / 2, TEXT.y - HEIGHT / 2, TEXT);
  });
  clearUp(stage, frame, START + 0.6);
}
