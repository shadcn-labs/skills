/**
 * The film's media work through the operating system: AVFoundation, VideoToolbox and Vision on a Mac, Media Foundation
 * on Windows. A small helper in `native/` does it. It is compiled the first time it is needed, with the compiler that
 * comes with Xcode's command line tools or with Windows itself, and kept in the user's cache folder.
 */
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join as path } from "node:path";
import { fileURLToPath } from "node:url";
import { checkWhole, join, silenceBefore } from "./mp4.ts";
import { run } from "./process.ts";
import { rateOf, type Library, type Probe } from "./types.ts";

interface Recipe {
  readonly source: string;
  readonly binary: string;
  readonly cache: string;
  /** Why it cannot be compiled here, or nothing. */
  missing(): string | undefined;
  compile(source: string, binary: string): readonly [string, readonly string[]];
}

const windows = process.env.windir ?? "C:\\Windows";
const csc = ["FrameworkArm64", "Framework64", "Framework"]
  .map((folder) => path(windows, "Microsoft.NET", folder, "v4.0.30319", "csc.exe"))
  .find((file) => existsSync(file));

const RECIPES: Readonly<Partial<Record<NodeJS.Platform, Recipe>>> = {
  darwin: {
    source: "macos/media.swift",
    binary: "media",
    cache: path(homedir(), "Library/Caches"),
    // /usr/bin/swiftc is always there. Without the tools behind it, it opens a window and asks to install them.
    missing: () =>
      spawnSync("/usr/bin/xcode-select", ["-p"]).status === 0 && spawnSync("/usr/bin/xcrun", ["--find", "swiftc"]).status === 0
        ? undefined
        : "there is no Swift compiler (`xcode-select --install` brings one)",
    compile: (source, binary) => [
      "/usr/bin/xcrun",
      ["swiftc", "-O", "-parse-as-library", "-suppress-warnings", source, "-o", binary],
    ],
  },
  win32: {
    source: "windows/Media.cs",
    binary: "media.exe",
    cache: process.env.LOCALAPPDATA ?? path(homedir(), "AppData", "Local"),
    missing: () => (csc ? undefined : "there is no C# compiler (it comes with .NET Framework 4)"),
    compile: (source, binary) => [
      csc!,
      ["/nologo", "/optimize+", "/unsafe+", "/warn:0", "/platform:anycpu", `/out:${binary}`, source],
    ],
  },
};

type Helper = { readonly file: string; readonly name: string } | { readonly reason: string };

function prepare(): Helper {
  const recipe = RECIPES[process.platform];
  if (!recipe) return { reason: `there is no media helper for ${process.platform}` };
  const source = fileURLToPath(new URL(`../../native/${recipe.source}`, import.meta.url));
  const key = createHash("sha256").update(readFileSync(source)).update(process.arch).digest("hex").slice(0, 16);
  const folder = path(recipe.cache, "launch-film", key);
  const file = path(folder, recipe.binary);
  if (!existsSync(file)) {
    const reason = recipe.missing();
    if (reason) return { reason };
    console.error("Compiling the media helper, once ...");
    mkdirSync(folder, { recursive: true });
    // Built next door and moved into place, so that two runs at once never see half a program.
    const workshop = mkdtempSync(path(folder, "build-"));
    try {
      const built = path(workshop, recipe.binary);
      const { status, stdout, stderr, error } = spawnSync(...recipe.compile(source, built), { encoding: "utf8", windowsHide: true });
      if (status !== 0) return { reason: `the media helper did not compile: ${error?.message ?? `${stdout}${stderr}`.trim()}` };
      if (!existsSync(file)) renameSync(built, file);
    } finally {
      rmSync(workshop, { recursive: true, force: true });
    }
  }
  const { status, stdout, stderr, error } = spawnSync(file, ["describe"], { encoding: "utf8", windowsHide: true });
  if (status !== 0) return { reason: `the media helper does not work here: ${error?.message ?? stderr.trim()}` };
  return { file, name: stdout.trim() };
}

let helper: Helper | undefined;

/** Why the system's own media library cannot be used, or nothing when it can. */
export function obstacle(): string | undefined {
  helper ??= prepare();
  return "reason" in helper ? helper.reason : undefined;
}

function ready(): { readonly file: string; readonly name: string } {
  const reason = obstacle();
  if (reason) throw new Error(`The system's media library cannot be used: ${reason}`);
  return helper as { file: string; name: string };
}

const call = (command: string, args: readonly string[], input?: string | Uint8Array): Promise<Buffer> =>
  run(ready().file, [command, ...args], input);

export const native: Library = {
  describe: () => ready().name,

  encoder(file, { width, height, fps, quality }) {
    const { rate, scale } = rateOf(fps);
    return {
      name: ready().name,
      file: ready().file,
      args: ["encode", file, ...[width, height, rate, scale].map(String), quality],
    };
  },

  async mux(picture, sound, out) {
    const bytes = new Uint8Array(sound.buffer, sound.byteOffset, sound.byteLength);
    if (process.platform !== "win32") return void (await call("mux", [picture, out], bytes));
    const voice = `${out}.sound.mp4`;
    try {
      await call("sound", [voice], bytes);
      await join(picture, out, { file: voice, length: sound.length / 2 });
    } finally {
      rmSync(voice, { force: true });
    }
  },

  async polish(file) {
    if (process.platform === "win32") await join(file, file);
  },

  async probe(file) {
    if (process.platform === "win32") await checkWhole(file);
    return JSON.parse((await call("probe", [file])).toString()) as Probe;
  },

  async record(file) {
    if (process.platform === "win32") await checkWhole(file);
    const bytes = await call("audio", [file]);
    const floats = new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.length / 4));
    const [rate, channels] = floats;
    const skipped = process.platform === "win32" ? Math.round((await silenceBefore(file)) * rate) * channels : 0;
    return { rate, channels, samples: floats.subarray(2 + skipped) };
  },

  async extract(video, folder, frames, width, matte) {
    if (process.platform === "win32") for (const file of matte ? [video, matte] : [video]) await checkWhole(file);
    // The list goes in on stdin: a command line on Windows ends at 32,767 characters.
    await call("frames", [video, folder, String(width ?? 0), matte ?? "-", frames ? "listed" : "all"], frames?.join(" "));
  },
};

/** Vision's person segmentation, one state for the whole film. */
export async function cutOut(video: string, matte: string): Promise<void> {
  await call("cutout", [video, matte]);
}
