/** On a train: the goal is typed into a phone, and the first job is there. Two glass rows between fine guide lines. */
import { nightA } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { drawArt } from "../brand/art.ts";
import { refit } from "../brand/fit.ts";
import trackData from "../tracks/train.json" with { type: "json" };
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { Tracks } from "../engine/track.ts";
import { blurAway } from "../parts/cut.ts";
import { drawView, pictureOf, type Clip, type View } from "../parts/footage.ts";

const tracks = new Tracks(trackData);
const END = 730;

const CLIP: Clip = { name: "train", start: 641, length: 36 };
const SHADE = nightA(0.6);

const WHITE = "#ffffff";
const LEFT = 579.05;
const RIGHT = 1336.53;
const LINE = 0.57;
/** Guide lines go on past the edges of the picture, for the end of the scene, where it all shrinks. */
const BEYOND = 80;
const GLASS = "rgba(255, 255, 255, 0.216)";
const PLUS = { length: 28, thickness: 3.6, down: 0.6 } as const;

/** Where the rows come to rest. */
const GOAL = { top: 382.27, height: 144.01 } as const;
const MAIL = { top: 560.2, height: 143.5, comes: 662 } as const;

const WRITING = { font: "medium", size: 70.35, tracking: 0.0033 } as const;
const GOAL_TEXT = refit(WRITING, { text: "Describe your goal", x: 656.22 }, words().train.goal, { most: 650 });
const JOB = words().train.job;
const JOB_TEXT = refit(WRITING, { text: "Reply mail", x: 824.87, size: 71.41, tracking: -0.0015 }, JOB.text, { hold: "left", most: 470 });

function drawRow(stage: Stage, y: number, { top, height }: { top: number; height: number }, corner: number): void {
  const [upper, lower] = [y + top, y + top + height];
  stage.pill(LEFT, upper, RIGHT - LEFT, height, 0, GLASS);
  for (const line of [upper, lower]) {
    stage.pill(-BEYOND, line - LINE / 2, WIDTH + 2 * BEYOND, LINE, 0, WHITE);
    const { length, thickness, down } = PLUS;
    stage.pill(corner - length / 2, line + down - thickness / 2, length, thickness, 0, WHITE);
    stage.pill(corner - thickness / 2, line + down - length / 2, thickness, length, 0, WHITE);
  }
}

export const pictures = (frame: number): readonly string[] => [pictureOf(CLIP, frame)];

/** The camera is held by hand: it moves back and up, and sways a little. */
function cameraAt(frame: number): View {
  const [x, y, size, lean] = ["x", "y", "size", "lean"].map((name) => tracks.at(`camera.${name}`, frame)) as [number, number, number, number];
  return { x, y, size, lean };
}

export function draw(stage: Stage, frame: number): void {
  stage.at(WIDTH / 2, HEIGHT / 2, tracks.at("zoom", frame), () => stage.at(-WIDTH / 2, -HEIGHT / 2, 1, () => {
    drawView(stage, CLIP, frame, cameraAt(frame));
    stage.pill(-BEYOND, -BEYOND, WIDTH + 2 * BEYOND, HEIGHT + 2 * BEYOND, 0, SHADE);
    for (const line of [LEFT, RIGHT]) stage.pill(line - LINE / 2, -BEYOND, LINE, HEIGHT + 2 * BEYOND, 0, WHITE);
    const goal = tracks.at("goal", frame);
    drawRow(stage, goal, GOAL, RIGHT);
    stage.text(words().train.goal, GOAL_TEXT.x, goal + 476.56, { ...WRITING, size: GOAL_TEXT.size, color: WHITE });
    if (frame < MAIL.comes) return;
    const mail = tracks.at("mail", frame);
    drawRow(stage, mail, MAIL, LEFT);
    stage.at(772.4, mail + 627.6, 1, () => drawArt(stage, JOB.art, 68, WHITE));
    stage.text(JOB.text, JOB_TEXT.x, mail + 650.52, { ...WRITING, size: JOB_TEXT.size, color: WHITE });
  }));
  blurAway(stage, frame, END);
}
