/**
 * Has Baku, a headless Blender, make the pictures of the logo or the mascot and its world out of the project's `props.json`. The
 * scenes are built by the scripts in `props/`; this side starts them, and puts the results where the film looks for them.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { createCanvas, loadImage, type Canvas } from "@napi-rs/canvas";

const run = promisify(execFile);
const KIT = fileURLToPath(new URL("../../props/", import.meta.url));

/** The size of every picture, and how many samples it takes to be clean. */
const PICTURES = {
  helper: [1000, 1000, 80], "helper-half": [1000, 1000, 80], "helper-closed": [1000, 1000, 80], face: [900, 735, 80], loop: [260, 272, 200],
  "charm-chain": [900, 1500, 64], "charm-case": [700, 1300, 80], icons: [640, 640, 160], toys: [920, 560, 128], waving: [640, 320, 192],
  gadget: [666, 957, 80], hedge: [1072, 196, 128],
} as const satisfies Readonly<Record<string, readonly [width: number, height: number, samples: number]>>;
type Name = keyof typeof PICTURES;
/** What only a brand with a mascot needs. */
const OF_MASCOT: readonly Name[] = ["helper", "helper-half", "helper-closed", "face", "toys", "waving"];

/** What a script measured in its picture. */
interface Measured {
  /** Where a charm hangs from. */
  readonly hang?: readonly [number, number];
  /** Where the eyes are, and how large the place is that changes when they close; for a picture 1000 wide. */
  readonly eyes?: ReadonlyArray<readonly [number, number]>;
  readonly radius?: number;
}

interface Reply {
  readonly result?: { readonly result?: Measured } & Measured;
  readonly error?: { readonly message: string; readonly details?: { readonly stack?: string } };
}

export interface PropsOptions {
  readonly only?: readonly string[];
  /** Half the size and few samples, for a look at the character. The film cannot be made with these. */
  readonly draft: boolean;
}

async function ba(session: string, ...args: readonly string[]): Promise<Measured> {
  let text: string;
  try {
    text = (await run("ba", ["--session", session, ...args], { maxBuffer: 2 ** 28 })).stdout;
  } catch (error) {
    const { code, stdout, message } = error as { code?: string; stdout?: string; message: string };
    if (code === "ENOENT") throw new Error("Baku is not installed: there is no `ba` on the PATH. See https://github.com/anomalyco/baku");
    text = stdout || message;
  }
  let reply: Reply;
  try {
    reply = JSON.parse(text) as Reply;
  } catch {
    throw new Error(`Baku said: ${text.slice(0, 2000)}`);
  }
  if (reply.error) throw new Error([reply.error.message, reply.error.details?.stack].filter(Boolean).join("\n"));
  return reply.result?.result ?? reply.result ?? {};
}

async function opened(file: string): Promise<Canvas> {
  const image = await loadImage(file);
  const canvas = createCanvas(image.width, image.height);
  canvas.getContext("2d").drawImage(image, 0, 0);
  return canvas;
}

/** A blink: the open picture with nothing but the surroundings of the eyes from the other one, so that nothing else can differ. */
async function onlyEyes(open: Canvas, file: string, { eyes = [], radius = 1 }: Measured): Promise<Canvas> {
  const [width, height] = [open.width, open.height];
  const k = width / 1000;
  const [from, to] = [open, await opened(file)].map((canvas) => canvas.getContext("2d").getImageData(0, 0, width, height));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const away = Math.min(...eyes.map(([ex, ey]) => Math.hypot(x / k - ex, y / k - ey))) / radius;
      const share = Math.min(1, Math.max(0, (1.75 - away) / 0.35));
      if (share === 0) continue;
      for (let i = (y * width + x) * 4, end = i + 4; i < end; i++) from.data[i] += (to.data[i] - from.data[i]) * share;
    }
  }
  const canvas = createCanvas(width, height);
  canvas.getContext("2d").putImageData(from, 0, 0);
  return canvas;
}

export async function makeProps(project: string, { only, draft }: PropsOptions): Promise<void> {
  const file = join(project, "props.json");
  if (!existsSync(file)) throw new Error(`${file} is missing; it says what the logo or the mascot looks like as a thing`);
  const brand = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  const NAMES = (Object.keys(PICTURES) as Name[]).filter((name) => brand.helper || !OF_MASCOT.includes(name));
  const unknown = only?.filter((name) => !NAMES.includes(name as Name)) ?? [];
  if (unknown.length > 0) throw new Error(`there is no picture called ${unknown.join(", ")}; there are ${NAMES.join(", ")}`);
  const [pictures, work] = [join(project, draft ? "draft-pictures" : "pictures"), join(project, ".cache/props")];
  for (const folder of [pictures, work]) mkdirSync(folder, { recursive: true });
  const session = `launch-film-${process.pid}`;
  // The blink is cut out of the open picture, so that one is needed for the other two.
  const wanted = NAMES.filter((name) => !only || only.includes(name) || (name === "helper" && only.some((one) => one.startsWith("helper-"))));
  const hangs = new Map<string, readonly [number, number]>();
  let open: { readonly canvas: Canvas; readonly measured: Measured } | undefined;
  try {
    for (const name of wanted) {
      const started = performance.now();
      const [width, height, samples] = PICTURES[name];
      const out = join(work, `${name}.png`);
      const params = { brand, picture: name, out, device: "GPU", samples: draft ? 24 : samples, percentage: draft ? 50 : 100, thin: 0.7 };
      const measured = await ba(session, "script", join(KIT, "main.js"), "--root", project, "--module_paths", KIT, "--timeout_ms", "7200000", "--params", JSON.stringify(params));
      let canvas = await opened(out);
      if (!draft && (canvas.width !== width || canvas.height !== height)) throw new Error(`${name} came out ${canvas.width} x ${canvas.height}, not ${width} x ${height}`);
      if (name === "helper") open = { canvas, measured };
      else if (open && name.startsWith("helper-")) canvas = await onlyEyes(open.canvas, out, open.measured);
      // The three pictures of the helper are laid over each other, so they are written without loss.
      writeFileSync(join(pictures, `${name}.webp`), await canvas.encode("webp", name.startsWith("helper") ? 100 : 92));
      if (measured.hang) hangs.set(name, measured.hang);
      console.log(`${name}: ${((performance.now() - started) / 1000).toFixed(0)} s`);
    }
  } finally {
    await run("ba", ["--session", session, "session.shutdown"]).catch(() => {});
  }
  rmSync(work, { recursive: true, force: true });
  const [chain, inCase] = [hangs.get("charm-chain"), hangs.get("charm-case")];
  const brief = join(project, "brief.json");
  if (draft || !existsSync(brief) || (!chain && !inCase)) return;
  const written = JSON.parse(readFileSync(brief, "utf8")) as { keyring?: object };
  written.keyring = { ...written.keyring, ...(chain && { chain }), ...(inCase && { case: inCase }) };
  writeFileSync(brief, `${JSON.stringify(written, null, 2)}\n`);
  console.log("brief.json now says where the charms hang from");
}
