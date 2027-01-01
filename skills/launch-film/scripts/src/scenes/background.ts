/** It works while you do not: apps turn round a daydreamer like a wheel seen from above, then drift apart. */
import { NIGHT, onAccent, onSecond, SECOND, tone } from "../brand/tone.ts";
import { words } from "../brand/brand.ts";
import { drawArt } from "../brand/art.ts";
import trackData from "../tracks/background.json" with { type: "json" };
import type { Vec3 } from "../engine/geometry.ts";
import { filmed } from "../engine/shutter.ts";
import { HEIGHT, WIDTH, type Stage } from "../engine/stage.ts";
import { Tracks } from "../engine/track.ts";
import { drawSky } from "../parts/backdrop.ts";
import { DAYDREAM_RADIUS, daydreamPictures, drawDaydream } from "../parts/daydream.ts";
import { drawDots } from "../parts/dots.ts";
import { drawPointer, drawTag, tagWidth } from "../parts/label.ts";
import { drawBadge, HELPER, PORTRAIT_RADIUS } from "../parts/mascot.ts";

const tracks = new Tracks(trackData);
const START = 1621;
/** From here on the apps leave the wheel, and each has tracks of its own. */
const SCATTER = 1759;
/** The middle of the picture, and of everything in it. */
const [CX, CY] = [WIDTH / 2, HEIGHT / 2];

/** The places round the wheel, by the names of their tracks. The logo or the mascot has the second one, and the brand's art the others. */
const PLACES = ["asana", "mascot", "cube", "heart", "notion", "sheet", "slides", "phone", "gmail", "cart", "slack", "dropbox"] as const;
const ART = PLACES.map((_, i) => (i === 1 ? undefined : words().background.discs[i ? i - 1 : 0]));
/** How large the art is, in radii of its disc. */
const SHARE = 1.02;

/** The camera: an object of size one at distance `FOCAL` is one pixel large. A disc has a radius of one. */
const FOCAL = 2666.05;
const WHEEL = { x: -0.0013, y: -0.537 } as const;
const degrees = (angle: number): readonly [cos: number, sin: number] => [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];

/** Where an app sits on the wheel: from the middle to the right, down and away from the camera. */
function onWheel(frame: number, index: number): Vec3 {
  const radius = tracks.at("ring.radius", frame);
  const [level, steep] = degrees(tracks.at("ring.tilt", frame));
  const [ahead, aside] = degrees(tracks.at("ring.turn", frame));
  const [along, across] = degrees(tracks.at("ring.spin", frame) + index * 30);
  return [
    WHEEL.x + radius * (along * ahead - across * steep * aside),
    WHEEL.y + radius * across * level,
    tracks.at("ring.distance", frame) - radius * (along * aside + across * steep * ahead),
  ];
}

interface Disc {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

function placed(frame: number, index: number): Disc {
  if (frame >= SCATTER) {
    const name = PLACES[index];
    return { x: tracks.at(`${name}.x`, frame), y: tracks.at(`${name}.y`, frame), radius: tracks.at(`${name}.r`, frame) };
  }
  const [x, y, z] = onWheel(frame, index);
  return { x: CX + (x * FOCAL) / z, y: CY + (y * FOCAL) / z, radius: FOCAL / z };
}

/** How the camera moves in at the start and out again at the end; 1 when it rests. */
const REST = 181.55;
const zoomOf = (frame: number): number => (frame < SCATTER ? 29.756 / tracks.at("ring.distance", frame) : tracks.at("middle", frame) / REST);

const DOTS = { pitch: 13.516, column: 60.316, row: 26.95, length: 115 } as const;

/** Every app hangs on a line that leaves the middle and arrives level. */
const LINE = { bend: 0.45, thickness: 1.7, color: "rgba(92, 94, 104, 0.5)" } as const;
const lineTo = ({ x, y }: Disc): string => {
  const reach = (x - CX) * LINE.bend;
  return `M${CX} ${CY}C${CX + reach} ${CY} ${x - reach} ${y} ${x} ${y}`;
};

const EDGE = { outside: 0.012, inside: 0.0205, color: tone("#3b67c6") } as const;
/** Light from the upper left: blue below the apps, black below the daydream. All of it in radii of what throws it. */
const BLUE_SHADE = { dx: 0.175, dy: 0.18, blur: 0.275, alpha: 0.6, color: tone("#4b7edf") } as const;
const BLACK_SHADE = { dx: 0.527, dy: 0.555, blur: 0.405, alpha: 0.315, color: "#000000" } as const;

type Shade = { readonly [key in keyof typeof BLUE_SHADE]: (typeof BLUE_SHADE)[key] | (typeof BLACK_SHADE)[key] };
const shade = (stage: Stage, { dx, dy, blur, alpha, color }: Shade, { x, y, radius }: Disc): void =>
  stage.shadow({ dx: dx * radius, dy: dy * radius, blur: blur * radius, alpha, color }, (ctx) => ctx.arc(x, y, radius, 0, Math.PI * 2));

/** The badge blinks, or gleams, twice. */
const blinked = (frame: number): number => frame - (frame < 1743 ? 1653 : 1743);

/** The discs take turns in the colours of the brand, most of them on paper. The others have their art in one colour. */
const [ON_PAPER, FULL, BESIDE, DARK]: ReadonlyArray<readonly [ground: string, art?: string]> = [["#ffffff"], [tone("#3b7ff4"), onAccent()], [SECOND, onSecond()], [NIGHT, "#ffffff"]];
const COLORS = [ON_PAPER, ON_PAPER, FULL, ON_PAPER, DARK, ON_PAPER, FULL, ON_PAPER, BESIDE, ON_PAPER, FULL, ON_PAPER] as const;

function drawApp(stage: Stage, frame: number, index: number, disc: Disc): void {
  const art = ART[index];
  const { x, y, radius } = disc;
  shade(stage, BLUE_SHADE, disc);
  if (!art) {
    stage.disc(x, y, radius * 1.014, EDGE.color);
    stage.at(x, y, (radius * 0.994) / PORTRAIT_RADIUS, () => drawBadge(stage, blinked(frame)));
    return;
  }
  const [ground, ink] = COLORS[index];
  stage.disc(x, y, radius * (1 + EDGE.outside), ink ? ground : EDGE.color);
  stage.disc(x, y, radius * (1 - EDGE.inside), ground);
  stage.at(x, y, 1, () => drawArt(stage, art, SHARE * radius, ink));
}

const TAG = words().background.tag;
/** Its left end stays by the pointer. */
const TAG_SHIFT = (tagWidth(TAG) - 537.5) / 2;
const TAG_SHOWS = [1658, 1832] as const;
const TAG_AWAY = 420;
const zoomOut = (frame: number): number => (frame > 1808 ? zoomOf(frame) : 1);
const tagTravel = tracks.travel(["label.x", "label.y"]);

/** The pointer and its tag; of all things here only they are blurred when they move. */
const drawPointing = (stage: Stage, frame: number): void =>
  filmed(stage, frame, (from, to) => tagTravel(from, to) + TAG_AWAY * Math.abs(zoomOut(to) - zoomOut(from)), (on, time) =>
    on.at(CX, CY, zoomOut(time), () => {
      on.at(tracks.at("label.x", time) - 5.35 + TAG_SHIFT - CX, tracks.at("label.y", time) + 0.3 - CY, 1, () => drawTag(on, TAG));
      on.at(tracks.at("pointer.x", time) - CX, tracks.at("pointer.y", time) - CY, 1, () => drawPointer(on), tracks.at("pointer.turn", time));
    }), TAG_SHOWS);

export const pictures = (frame: number): readonly string[] => [...HELPER, ...daydreamPictures(frame)];

export function draw(stage: Stage, frame: number): void {
  const zoom = zoomOf(frame);
  drawSky(stage, frame);
  drawDots(stage, (frame - START) % DOTS.length, { pitch: DOTS.pitch * zoom, column: DOTS.column, row: DOTS.row });

  const discs = PLACES.map((_, index) => placed(frame, index));
  for (const disc of discs) stage.strokePath(lineTo(disc), LINE.thickness, LINE.color);

  // Nearer things are larger: painted from the smallest to the largest, with the daydream among them.
  const middle: Disc = { x: CX, y: CY, radius: (tracks.at("middle", frame) * DAYDREAM_RADIUS) / 181.6 };
  const depth = (FOCAL / 29.756) * zoom;
  const layers = discs.map((disc, index) => ({ near: disc.radius, paint: () => drawApp(stage, frame, index, disc) }));
  layers.push({
    near: depth,
    paint: () => {
      shade(stage, BLACK_SHADE, middle);
      stage.at(middle.x, middle.y, middle.radius / DAYDREAM_RADIUS, () => drawDaydream(stage, frame));
    },
  });
  for (const { paint } of layers.sort((a, b) => a.near - b.near)) paint();

  if (frame >= TAG_SHOWS[0]) drawPointing(stage, frame);
}
