import { clamp } from "./ease.ts";
import type { Vec2 } from "./geometry.ts";
import { platform } from "./platform.ts";
import { onSheet } from "./sheets.ts";
import { glyph, kern, measure, type FontName } from "./type.ts";

export const WIDTH = 1920;
export const HEIGHT = 1080;

export interface TextStyle {
  font?: FontName;
  size: number;
  /** One colour, a gradient, or a colour for each letter. */
  color: string | Gradient | ((index: number) => string);
  /** Extra space per glyph, in em. */
  tracking?: number;
  align?: "left" | "center" | "right";
  alpha?: number | ((index: number) => number);
  /** Vertical and horizontal shift per glyph. */
  shift?: (index: number) => number;
  slide?: (index: number) => number;
  /** How far out of focus each letter is, as the standard deviation of a blur. */
  soft?: (index: number) => number;
}

export interface Gradient {
  from: Vec2;
  to: Vec2;
  stops: ReadonlyArray<readonly [offset: number, color: string]>;
}

export interface Shadow {
  dx?: number;
  dy?: number;
  blur: number;
  alpha: number;
  color?: string;
}

/** What happens to a layer when it is laid over the picture. */
export interface LayerEffects {
  /** Standard deviation of a Gaussian blur, in the units of the stage. */
  blur?: number;
  alpha?: number;
  blend?: GlobalCompositeOperation;
  /** Further CSS filters, such as `contrast(1.2)`. */
  filter?: string;
}

const paths = new Map<string, Path2D>();

function pathOf(data: string): Path2D {
  let path = paths.get(data);
  if (!path) paths.set(data, (path = platform().path(data)));
  return path;
}

/** A thin layer over Canvas 2D. Everything is in film pixels, 1920 by 1080, whatever the size of the output. */
export class Stage {
  readonly ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
    /** Pictures that are painted much smaller than they are stay smooth with this; "low" and "high" give jagged ones. */
    ctx.imageSmoothingQuality = "medium";
  }

  /** Canvas pixels per unit of this stage: 1 in a 1080p render, 2 in 4K, less inside something drawn small. */
  get scale(): number {
    const { a, b } = this.ctx.getTransform();
    return Math.hypot(a, b);
  }

  /** Run `draw` with the origin moved to (x, y), every unit `scale` times as large and the axes turned by `degrees`. */
  at(x: number, y: number, scale: number, draw: () => void, degrees = 0): void {
    this.ctx.save();
    this.ctx.translate(x, y);
    if (degrees) this.ctx.rotate((degrees * Math.PI) / 180);
    this.ctx.scale(scale, scale);
    draw();
    this.ctx.restore();
  }

  /** Paints on a transparent layer of its own, then lays that over the picture as one thing. */
  layer(draw: (stage: Stage) => void, { blur = 0, alpha = 1, blend = "source-over", filter = "" }: LayerEffects = {}): void {
    if (alpha <= 0) return;
    const { ctx } = this;
    onSheet(ctx.canvas.width, ctx.canvas.height, (above) => {
      above.setTransform(ctx.getTransform());
      draw(new Stage(above));
      ctx.save();
      ctx.globalAlpha *= clamp(alpha);
      ctx.globalCompositeOperation = blend;
      if (blur > 0 || filter) ctx.filter = `${filter} ${blur > 0 ? `blur(${blur * this.scale}px)` : ""}`.trim();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(above.canvas, 0, 0);
      ctx.restore();
    });
  }

  /** A rectangle with round corners. */
  pill(x: number, y: number, w: number, h: number, radius: number, color: string | CanvasGradient, alpha = 1): void {
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, w, h, radius);
    this.ctx.fillStyle = color;
    this.faded(alpha, () => this.ctx.fill());
  }

  /** The outline of a rectangle with round corners, drawn just inside its edge. */
  pillOutline(x: number, y: number, w: number, h: number, radius: number, thickness: number, color: string | CanvasGradient, alpha = 1): void {
    const t = thickness / 2;
    this.ctx.beginPath();
    this.ctx.roundRect(x + t, y + t, w - thickness, h - thickness, Math.max(0, radius - t));
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = thickness;
    this.faded(alpha, () => this.ctx.stroke());
  }

  disc(x: number, y: number, radius: number, color: string | CanvasGradient, alpha = 1): void {
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);
    this.ctx.fillStyle = color;
    this.faded(alpha, () => this.ctx.fill());
  }

  /** Fills a path given as SVG path data, in the units of the stage. */
  fillPath(data: string, color: string | CanvasGradient, rule: CanvasFillRule = "nonzero"): void {
    this.ctx.fillStyle = color;
    this.ctx.fill(pathOf(data), rule);
  }

  strokePath(data: string, thickness: number, color: string | CanvasGradient): void {
    this.ctx.lineWidth = thickness;
    this.ctx.lineCap = this.ctx.lineJoin = "round";
    this.ctx.strokeStyle = color;
    this.ctx.stroke(pathOf(data));
  }

  /** Run `draw` with everything outside of `shape` cut off. */
  within(shape: (ctx: CanvasRenderingContext2D) => void, draw: () => void): void {
    this.ctx.save();
    this.ctx.beginPath();
    shape(this.ctx);
    this.ctx.clip();
    draw();
    this.ctx.restore();
  }

  /**
   * The soft shadow of a shape, shifted by (dx, dy). `blur` is a standard deviation. The shape is blurred at full strength
   * and laid down faintly; the shadows of a canvas do it the other way round, and faint ones vanish in the rounding.
   */
  shadow({ dx = 0, dy = 0, blur, alpha, color = "#000000" }: Shadow, shape: (ctx: CanvasRenderingContext2D) => void): void {
    const { ctx } = this;
    ctx.save();
    ctx.filter = `blur(${blur * this.scale}px)`;
    ctx.globalAlpha *= alpha;
    ctx.translate(dx, dy);
    ctx.beginPath();
    shape(ctx);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  background(color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  /** Run `draw` at a fraction of the current opacity. */
  faded(alpha: number, draw: () => void): void {
    if (alpha <= 0) return;
    const before = this.ctx.globalAlpha;
    this.ctx.globalAlpha = before * clamp(alpha);
    draw();
    this.ctx.globalAlpha = before;
  }

  /** Draws one line of text with its baseline at `y`; returns its width. */
  text(text: string, x: number, y: number, style: TextStyle): number {
    const { font = "medium", size, tracking = 0, align = "left", alpha = 1, color, shift, slide, soft } = style;
    const width = measure(font, text, tracking) * size;
    if (typeof color !== "function") this.ctx.fillStyle = typeof color === "string" ? color : this.gradient(color);
    let pen = align === "left" ? x : align === "center" ? x - width / 2 : x - width;
    let previous = "";
    for (const [index, char] of [...text].entries()) {
      const { commands, advance } = glyph(font, char);
      pen += kern(font, previous, char) * size;
      previous = char;
      if (typeof color === "function") this.ctx.fillStyle = color(index);
      this.ctx.beginPath();
      this.trace(commands, pen + (slide?.(index) ?? 0), y + (shift?.(index) ?? 0), size);
      const blur = soft?.(index) ?? 0;
      if (blur > 0) this.ctx.filter = `blur(${blur * this.scale}px)`;
      this.faded(typeof alpha === "number" ? alpha : alpha(index), () => this.ctx.fill());
      if (blur > 0) this.ctx.filter = "none";
      pen += (advance + tracking) * size;
    }
    return width;
  }

  private gradient({ from, to, stops }: Gradient): CanvasGradient {
    const made = this.ctx.createLinearGradient(...from, ...to);
    for (const [offset, color] of stops) made.addColorStop(offset, color);
    return made;
  }

  /** Adds the outline of a letter to the current path. */
  private trace(commands: ReturnType<typeof glyph>["commands"], x: number, y: number, size: number): void {
    const { ctx } = this;
    const at = (dx: number, dy: number): Vec2 => [x + dx * size, y + dy * size];
    for (const c of commands) {
      switch (c[0]) {
        case "M": ctx.moveTo(...at(c[1], c[2])); break;
        case "L": ctx.lineTo(...at(c[1], c[2])); break;
        case "Q": ctx.quadraticCurveTo(...at(c[1], c[2]), ...at(c[3], c[4])); break;
        case "C": ctx.bezierCurveTo(...at(c[1], c[2]), ...at(c[3], c[4]), ...at(c[5], c[6])); break;
        case "Z": ctx.closePath(); break;
      }
    }
  }
}
