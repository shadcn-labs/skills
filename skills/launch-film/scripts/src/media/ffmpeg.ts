/** The film's media work through the ffmpeg and ffprobe on the PATH: what Linux uses, and every other system's spare. */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { run } from "./process.ts";
import { rateOf, type Library, type Probe, type Quality } from "./types.ts";

const QUIET = ["-hide_banner", "-v", "error", "-xerror", "-y"];

/** Full-range RGB to tagged, limited-range BT.709, the way players expect it. */
const BT709 =
  "scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p," +
  "setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv";

/**
 * Forgets the film's tags once the pixels are RGB. ffmpeg would write them into every PNG as a gamma, and whoever
 * opens it would "correct" the colours by it.
 */
const UNTAGGED = "setparams=colorspace=unknown:color_primaries=unknown:color_trc=unknown";

interface Setting {
  readonly fast: string;
  readonly best: string;
  /** Appended to the colour filter, for encoders that want the frame somewhere else. */
  readonly filter?: string;
  /** Goes in front of the input. */
  readonly device?: readonly string[];
}

const render = "/dev/dri";
/** The first graphics card. Its number is not always 128. */
const card = (): string => join(render, (existsSync(render) ? readdirSync(render) : []).filter((n) => n.startsWith("renderD")).sort()[0] ?? "renderD128");

/** Only libx264 and h264_videotoolbox were tuned by measuring; the others aim at the same quantiser. */
const SETTINGS: Readonly<Record<string, Setting>> = {
  libx264: { fast: "-preset veryfast -tune animation -crf 16", best: "-preset medium -tune animation -crf 14" },
  h264_videotoolbox: { fast: "-q:v 75", best: "-q:v 85" },
  h264_nvenc: { fast: "-preset p3 -rc vbr -cq 19 -b:v 0", best: "-preset p7 -tune hq -rc vbr -cq 15 -b:v 0 -spatial-aq 1" },
  h264_qsv: { fast: "-preset veryfast -global_quality 19", best: "-preset veryslow -global_quality 15", filter: ",format=nv12" },
  h264_amf: {
    fast: "-quality speed -rc cqp -qp_i 19 -qp_p 19 -qp_b 21",
    best: "-quality quality -rc cqp -qp_i 15 -qp_p 15 -qp_b 17",
    filter: ",format=nv12",
  },
  h264_mf: {
    fast: "-hw_encoding 1 -rate_control quality -quality 75",
    best: "-hw_encoding 1 -rate_control quality -quality 90",
    filter: ",format=nv12",
  },
  h264_vaapi: {
    fast: "-rc_mode CQP -qp 19",
    best: "-rc_mode CQP -qp 15",
    filter: ",format=nv12,hwupload",
    device: ["-vaapi_device", card()],
  },
};
const UNKNOWN: Setting = { fast: "-b:v 12M", best: "-b:v 24M" };

const HARDWARE: Readonly<Partial<Record<NodeJS.Platform, readonly string[]>>> = {
  darwin: ["h264_videotoolbox"],
  win32: ["h264_nvenc", "h264_qsv", "h264_amf", "h264_mf"],
  linux: ["h264_nvenc", "h264_vaapi", "h264_qsv"],
};

const settingOf = (encoder: string): Setting => SETTINGS[encoder] ?? UNKNOWN;

/** h264_mf has no profile option of its own and takes the general one, which only knows numbers. */
const encoding = (encoder: string, quality: Quality): string[] => [
  "-vf", BT709 + (settingOf(encoder).filter ?? ""),
  "-c:v", encoder, ...settingOf(encoder)[quality].split(" "),
  "-profile:v", encoder === "h264_mf" ? "100" : "high",
  "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
];

let installed: boolean | undefined;
export const hasFfmpeg = (): boolean =>
  (installed ??= ["ffmpeg", "ffprobe"].every((name) => spawnSync(name, ["-version"], { stdio: "ignore" }).status === 0));

/** Encodes one real frame. A driver can be listed and still not work. */
function works(encoder: string): boolean {
  const args = [
    ...QUIET, ...(settingOf(encoder).device ?? []), "-f", "lavfi", "-i", "color=gray:s=640x360:r=60",
    "-frames:v", "1", ...encoding(encoder, "best"), "-f", "null", "-",
  ];
  return spawnSync("ffmpeg", args, { stdio: "ignore" }).status === 0;
}

const chosen = new Map<Quality, string>();
/**
 * Hardware for drafts. For the film itself libx264 comes first: at the same measured quality its file is less than half
 * the size, and next to painting the frames its time hardly counts.
 */
function encoderFor(quality: Quality): string {
  const known = chosen.get(quality);
  if (known) return known;
  const wish = process.env.LAUNCH_FILM_ENCODER;
  const hardware = HARDWARE[process.platform] ?? [];
  const candidates = wish ? [wish] : quality === "best" ? ["libx264", ...hardware] : [...hardware, "libx264"];
  const found = candidates.find(works);
  if (!found) throw new Error(`This ffmpeg has no H.264 encoder that works here (tried ${candidates.join(", ")})`);
  chosen.set(quality, found);
  return found;
}

/**
 * An expression that is true for the wanted frames only. Neighbours that lie evenly apart share one term, which keeps a
 * long list within the length a command line may have.
 */
export function selection(frames: readonly number[]): string {
  const terms: string[] = [];
  for (let i = 0; i < frames.length; ) {
    const step = frames[i + 1] - frames[i];
    let last = i;
    while (last + 1 < frames.length && frames[last + 1] - frames[last] === step) last++;
    if (last - i < 2) {
      terms.push(`eq(n,${frames[i]})`);
      i++;
      continue;
    }
    terms.push(`between(n,${frames[i]},${frames[last]})${step > 1 ? `*not(mod(n-${frames[i]},${step}))` : ""}`);
    i = last + 1;
  }
  return terms.join("+");
}

interface ProbedStream {
  readonly codec_type: string;
  readonly width?: number;
  readonly height?: number;
  readonly avg_frame_rate: string;
  readonly nb_read_packets?: string;
  readonly color_space?: string;
  readonly side_data_list?: readonly { readonly rotation?: number }[];
}

async function inspect(file: string): Promise<Probe & { readonly tagged: boolean }> {
  const printed = await run("ffprobe", ["-v", "error", "-count_packets", "-show_streams", "-show_format", "-of", "json", file]);
  const { streams, format } = JSON.parse(printed.toString()) as {
    streams: readonly ProbedStream[];
    format: { duration?: string };
  };
  const film = streams.find((stream) => stream.codec_type === "video");
  const [over, under] = (film?.avg_frame_rate ?? "0/1").split("/").map(Number);
  const turned = film?.side_data_list?.some(({ rotation }) => rotation !== undefined && rotation % 180 !== 0);
  const [width, height] = [film?.width ?? 0, film?.height ?? 0];
  return {
    frames: Number(film?.nb_read_packets ?? 0),
    width: turned ? height : width,
    height: turned ? width : height,
    fps: under ? over / under : 0,
    seconds: Number(format.duration ?? 0),
    audio: streams.some((stream) => stream.codec_type === "audio"),
    tagged: film?.color_space !== undefined && film.color_space !== "unknown",
  };
}

export const ffmpeg: Library = {
  describe: (quality) => `ffmpeg ${encoderFor(quality)}`,

  encoder(file, { width, height, fps, quality }) {
    const name = encoderFor(quality);
    const { rate, scale } = rateOf(fps);
    return {
      name: `ffmpeg ${name}`,
      file: "ffmpeg",
      args: [
        ...QUIET, ...(settingOf(name).device ?? []),
        "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-framerate", `${rate}/${scale}`, "-i", "-",
        ...encoding(name, quality), "-g", String(Math.round(fps * 2)), "-movflags", "+faststart", file,
      ],
    };
  },

  async mux(picture, sound, out) {
    await run(
      "ffmpeg",
      [
        ...QUIET, "-i", picture, "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", "-", "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out,
      ],
      new Uint8Array(sound.buffer, sound.byteOffset, sound.byteLength),
    );
  },

  probe: inspect,

  async record(file) {
    const bytes = await run("ffmpeg", [...QUIET, "-i", file, "-map", "0:a:0", "-ac", "2", "-ar", "48000", "-f", "f32le", "-"]);
    return { rate: 48_000, channels: 2, samples: new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4) };
  },

  async extract(video, folder, frames, width, matte) {
    const film = await inspect(video);
    const height = width ? Math.max(1, Math.round((film.height * width) / film.width)) : film.height;
    const pick = frames ? `select='${selection(frames)}',` : "";
    // HD video without a tag is BT.709 to every player, but not to ffmpeg.
    const matrix = film.tagged || film.height < 720 ? "" : ":in_color_matrix=bt709";
    const toRgb = (from: string): string =>
      `${pick}scale=${width ?? film.width}:${height}${from}:out_range=pc:flags=lanczos+accurate_rnd+full_chroma_int,format=gbrp`;
    // The matte goes through RGB as well: taken straight from the video its white would be 235, and nothing quite solid.
    const inputs = matte
      ? [
          "-i", video, "-i", matte, "-filter_complex",
          `[0:v]${toRgb(matrix)}[film];[1:v]${toRgb("")},extractplanes=g[alpha];[film][alpha]alphamerge,format=rgba,${UNTAGGED}[out]`,
          "-map", "[out]",
        ]
      : ["-i", video, "-map", "0:v:0", "-vf", `${toRgb(matrix)},format=rgb24,${UNTAGGED}`];
    await run("ffmpeg", [
      ...QUIET, ...inputs, ...(frames ? ["-frames:v", String(frames.length)] : []),
      // Without this ffmpeg repeats or drops frames to even out their times.
      "-fps_mode", "passthrough", "-start_number", "0", join(folder, "%05d.png"),
    ]);
  },
};
