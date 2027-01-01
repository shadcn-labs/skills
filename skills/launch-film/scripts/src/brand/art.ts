/**
 * Pictures of the brand: its mark, icons and logos of what it works with. Plain SVG stays a drawing, so that it can be
 * painted in one colour or brushed on stroke by stroke. SVG with masks or filters, and photographs, become pictures.
 */
import { createCanvas, loadImage, type Canvas, type Image } from "@napi-rs/canvas";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { platform } from "../engine/platform.ts";
import type { Stage } from "../engine/stage.ts";
import { brief, projectRoot } from "./brand.ts";

type Element = DefaultTreeAdapterTypes.Element;
type Node = DefaultTreeAdapterTypes.ChildNode;
type Style = Readonly<Record<string, string>>;

interface Shape {
  readonly path: Path2D;
  readonly style: Style;
  readonly turns: readonly string[];
}

interface Slope {
  readonly user: boolean;
  readonly line: readonly number[];
  readonly stops: ReadonlyArray<readonly [number, string]>;
}

export interface Art {
  /** Width over height. */
  readonly ratio: number;
  /** Left, top, width and height of its own units. */
  readonly box: readonly [number, number, number, number];
  /** Paints it round the origin, inside a square of `size`. With `only`, all of it in that colour. */
  readonly draw: (stage: Stage, size: number, only?: string | CanvasGradient) => void;
}

const numbers = (text: string): number[] => text.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi)?.map(Number) ?? [];

const OUTLINES: Readonly<Record<string, (a: Style) => string>> = {
  path: (a) => a.d,
  rect: (a) => {
    const [x, y, w, h] = [a.x ?? 0, a.y ?? 0, a.width, a.height].map(Number);
    const r = Math.min(Number(a.rx ?? a.ry ?? 0), w / 2, h / 2);
    if (!r) return `M${x} ${y}h${w}v${h}h${-w}Z`;
    const turn = (dx: number, dy: number): string => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
    return `M${x + r} ${y}h${w - 2 * r}${turn(r, r)}v${h - 2 * r}${turn(-r, r)}h${2 * r - w}${turn(-r, -r)}v${2 * r - h}${turn(r, -r)}Z`;
  },
  circle: (a) => {
    const [x, y, r] = [a.cx ?? 0, a.cy ?? 0, a.r].map(Number);
    return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  },
  ellipse: (a) => {
    const [x, y, rx, ry] = [a.cx ?? 0, a.cy ?? 0, a.rx ?? a.ry, a.ry ?? a.rx].map(Number);
    return `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
  },
  line: (a) => `M${a.x1 ?? 0} ${a.y1 ?? 0}L${a.x2 ?? 0} ${a.y2 ?? 0}`,
  polyline: (a) => `M${numbers(a.points).join(" ")}`,
  polygon: (a) => `M${numbers(a.points).join(" ")}Z`,
};
const KEPT = ["fill", "stroke", "stroke-width", "fill-rule", "stroke-linecap", "stroke-linejoin"];

const childrenOf = (node: Node | Element): readonly Node[] => ("childNodes" in node ? node.childNodes : []);
/** `fill:#fff;stroke:none` as pairs. */
const declarations = (css: string): Style =>
  Object.fromEntries(css.split(";").map((one) => one.split(":").map((part) => part.trim())).filter((pair) => pair.length === 2));

/** The rules of a style sheet that are for one class, which is all that drawing programs write into SVG. */
function rulesOf(xml: string): ReadonlyMap<string, Style> {
  const rules = new Map<string, Style>();
  for (const [, sheet] of xml.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const [, selectors, css] of sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const [, name] of selectors.matchAll(/(?:^|,)\s*\.([\w-]+)\s*(?=,|$)/g)) rules.set(name, { ...rules.get(name), ...declarations(css) });
    }
  }
  return rules;
}

/** What is said about an element by its attributes, then by its classes, then by its own style. */
function attributesOf(node: Node, rules: ReadonlyMap<string, Style>): Style {
  const own: Style = "attrs" in node ? Object.fromEntries(node.attrs.map(({ name, value }) => [name, value])) : {};
  const classes = (own.class ?? "").split(/\s+/).map((name) => rules.get(name) ?? {});
  return Object.assign({}, own, ...classes, own.style ? declarations(own.style) : {}) as Style;
}

function turn(ctx: CanvasRenderingContext2D, list: string): void {
  for (const [, name, values] of list.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a = 0, b, c, d, e, f] = numbers(values);
    if (name === "translate") ctx.translate(a, b ?? 0);
    else if (name === "scale") ctx.scale(a, b ?? a);
    else if (name === "matrix") ctx.transform(a, b, c, d, e, f);
    else if (name === "rotate") {
      ctx.translate(b ?? 0, c ?? 0);
      ctx.rotate((a * Math.PI) / 180);
      ctx.translate(-(b ?? 0), -(c ?? 0));
    }
  }
}

/** What `currentColor` stands for. */
const INK = "#111114";

function drawing(xml: string): Art {
  const root = parseFragment(xml).childNodes.find((n) => n.nodeName === "svg") as Element;
  const rules = rulesOf(xml);
  const top = attributesOf(root, rules);
  const box = (top.viewBox ? numbers(top.viewBox) : [0, 0, parseFloat(top.width), parseFloat(top.height)]) as unknown as Art["box"];
  const shapes: Shape[] = [];
  const slopes = new Map<string, Slope>();
  const walk = (node: Node, style: Style, turns: readonly string[]): void => {
    const own = attributesOf(node, rules);
    if (node.nodeName === "linearGradient") {
      const stops = childrenOf(node).filter((n) => n.nodeName === "stop").map((n) => attributesOf(n, rules));
      slopes.set(own.id, {
        user: own.gradientunits === "userSpaceOnUse" || own.gradientUnits === "userSpaceOnUse",
        line: [own.x1 ?? "0", own.y1 ?? "0", own.x2 ?? "1", own.y2 ?? "0"].map(parseFloat),
        stops: stops.map((s, i) => [s.offset ? parseFloat(s.offset) / (s.offset.includes("%") ? 100 : 1) : i / Math.max(1, stops.length - 1), s["stop-color"] ?? "#000000"]),
      });
      return;
    }
    if (["style", "title", "desc"].includes(node.nodeName)) return;
    const next = { ...style, ...Object.fromEntries(KEPT.filter((k) => own[k]).map((k) => [k, own[k]])) };
    if (own.opacity) next.opacity = String(Number(style.opacity ?? 1) * Number(own.opacity));
    const all = own.transform ? [...turns, own.transform] : turns;
    const outline = OUTLINES[node.nodeName]?.(own);
    if (outline) shapes.push({ path: platform().path(outline), style: next, turns: all });
    for (const child of childrenOf(node)) walk(child, next, all);
  };
  walk(root, { fill: INK }, []);
  const [left, upper, width, height] = box;
  const paint = (ctx: CanvasRenderingContext2D, value: string): string | CanvasGradient => {
    if (value === "currentColor") return INK;
    const slope = slopes.get(value.match(/url\(["']?#([^"')]+)/)?.[1] ?? "");
    if (!slope) return value;
    const [x1, y1, x2, y2] = slope.line;
    const made = slope.user ? ctx.createLinearGradient(x1, y1, x2, y2) : ctx.createLinearGradient(left + x1 * width, upper + y1 * height, left + x2 * width, upper + y2 * height);
    for (const [at, color] of slope.stops) made.addColorStop(at, color);
    return made;
  };
  return {
    ratio: width / height,
    box,
    draw: (stage, size, only) =>
      stage.at(0, 0, size / Math.max(width, height), () => {
        const { ctx } = stage;
        ctx.translate(-left - width / 2, -upper - height / 2);
        for (const { path, style, turns } of shapes) {
          ctx.save();
          for (const one of turns) turn(ctx, one);
          stage.faded(Number(style.opacity ?? 1), () => {
            if (style.fill !== "none") {
              ctx.fillStyle = only ?? paint(ctx, style.fill);
              ctx.fill(path, (style["fill-rule"] as CanvasFillRule) ?? "nonzero");
            }
            if (style.stroke && style.stroke !== "none") {
              // Style sheets write it with a unit: 2px.
              ctx.lineWidth = parseFloat(style["stroke-width"] ?? "1");
              ctx.lineCap = (style["stroke-linecap"] as CanvasLineCap) ?? "butt";
              ctx.lineJoin = (style["stroke-linejoin"] as CanvasLineJoin) ?? "miter";
              ctx.strokeStyle = only ?? paint(ctx, style.stroke);
              ctx.stroke(path);
            }
          });
          ctx.restore();
        }
      }),
  };
}

function pictured(image: Image | Canvas): Art {
  const { width, height } = image;
  const inked = new Map<string, Canvas>();
  const inOne = (color: string): Canvas => {
    let made = inked.get(color);
    if (!made) {
      made = createCanvas(width, height);
      const ctx = made.getContext("2d");
      ctx.drawImage(image, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, height);
      inked.set(color, made);
    }
    return made;
  };
  return {
    ratio: width / height,
    box: [0, 0, width, height],
    draw: (stage, size, only) => {
      const k = size / Math.max(width, height);
      const source = typeof only === "string" ? inOne(only) : image;
      stage.ctx.drawImage(source as unknown as CanvasImageSource, (-width * k) / 2, (-height * k) / 2, width * k, height * k);
    },
  };
}

const NEEDS_A_PICTURE = new RegExp(
  [
    String.raw`<(?:mask|filter|clipPath|image|text|use|pattern|foreignObject|radialGradient)\b`,
    // What a drawing here would paint solid, whole or at all.
    String.raw`(?:fill|stroke|stop)-opacity\s*[:=]\s*["']?\s*(?!1(?:\.0*)?\s*["';}])`,
    String.raw`stroke-dasharray\s*[:=]\s*["']?\s*(?!none)`,
    String.raw`display\s*[:=]\s*["']?\s*none`,
    String.raw`visibility\s*[:=]\s*["']?\s*hidden`,
  ].join("|"),
  "i",
);

async function load(file: string): Promise<Art> {
  const bytes = readFileSync(resolve(projectRoot(), file));
  if (!/\.svg$/i.test(file)) return pictured(await loadImage(bytes));
  const xml = bytes.toString();
  if (!NEEDS_A_PICTURE.test(xml)) return drawing(xml);
  const sizes = (name: string): number => Number.parseFloat(xml.match(new RegExp(`<svg[^>]*\\s${name}\\s*=\\s*["']([\\d.]+)`, "i"))?.[1] ?? "300");
  const box = xml.match(/viewBox\s*=\s*["']([^"']+)/)?.[1] ?? `0 0 ${sizes("width")} ${sizes("height")}`;
  const [, , w, h] = numbers(box);
  const k = 768 / Math.max(w, h);
  const sized = xml.replaceAll("currentColor", INK).replace(/<svg\b([^>]*)>/i, (_, rest: string) =>
    `<svg width="${w * k}" height="${h * k}" viewBox="${box}"${rest.replace(/\s(?:width|height|viewBox)\s*=\s*(["']).*?\1/gi, "")}>`);
  return pictured(await loadImage(Buffer.from(sized)));
}

const shelf = new Map<string, Art>();

export async function loadArt(): Promise<void> {
  const { art, brand } = brief();
  await Promise.all(Object.entries({ ...art, mark: brand.mark.art }).map(async ([name, file]) => {
    shelf.set(name, await load(file).catch((cause: unknown) => {
      throw new Error(`cannot read the art "${name}" (${file})`, { cause });
    }));
  }));
}

export function art(name: string): Art {
  const found = shelf.get(name);
  if (!found) throw new Error(`the words name the art "${name}", but the brief has none of that name`);
  return found;
}

/** Paints a piece of art round the origin, inside a square of `size`. */
export const drawArt = (stage: Stage, name: string, size: number, only?: string): void => art(name).draw(stage, size, only);
