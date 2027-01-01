/** Runs the helper programs. Every failure throws with the program's own words in it. */
import { spawn, type ChildProcess } from "node:child_process";
import { basename } from "node:path";
import { finished } from "node:stream/promises";

/** Resolves when the program exits cleanly. Anything else rejects with what it said on stderr. */
function ending(child: ChildProcess, name: string): Promise<void> {
  const said: Buffer[] = [];
  child.stderr!.on("data", (chunk: Buffer) => said.push(chunk));
  return new Promise((resolve, reject) => {
    child.on("error", (error) => reject(new Error(`${name}: ${error.message}`)));
    child.on("close", (code, signal) => {
      if (code === 0) return resolve();
      const words = Buffer.concat(said).toString().trim();
      reject(new Error(`${name} ${signal ? `was stopped by ${signal}` : `failed (${code})`}${words ? `: ${words}` : ""}`));
    });
  });
}

/** Runs a program to its end and returns what it printed. */
export async function run(file: string, args: readonly string[], input: string | Uint8Array = ""): Promise<Buffer> {
  const child = spawn(file, args, { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  const printed: Buffer[] = [];
  child.stdout.on("data", (chunk: Buffer) => printed.push(chunk));
  // A program that quits early also breaks the pipe; its exit code tells the story better.
  child.stdin.on("error", () => {});
  child.stdin.end(input);
  await ending(child, basename(file));
  return Buffer.concat(printed);
}

export interface Feed {
  write(bytes: Uint8Array): Promise<void>;
  /** Closes stdin and waits for a clean exit. */
  end(): Promise<void>;
  /** Stops the program and waits until it is gone. */
  stop(): Promise<void>;
}

/** A program that is fed on stdin, no faster than it reads. */
export function feed(file: string, args: readonly string[]): Feed {
  const child = spawn(file, args, { stdio: ["pipe", "ignore", "pipe"], windowsHide: true });
  const over = ending(child, basename(file));
  // Both are looked at in `write` and `end`; without this Node would call an early exit an unhandled rejection.
  over.catch(() => {});
  child.stdin.on("error", () => {});
  return {
    async write(bytes) {
      const sent = await new Promise<boolean>((resolve) => {
        child.stdin.write(bytes, (error) => resolve(!error));
      });
      if (sent) return;
      await over;
      throw new Error(`${basename(file)} stopped before the last frame`);
    },
    async end() {
      child.stdin.end();
      await Promise.all([over, finished(child.stdin).catch(() => {})]);
    },
    async stop() {
      // ffmpeg puts a polite request off until its next frame, which will not come.
      child.kill("SIGKILL");
      await over.catch(() => {});
    },
  };
}
