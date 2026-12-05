// A picture the GM draws itself: a scene built from basic shapes, back to front, on a small
// canvas of whole numbers. Everything goes through sanitizeDrawing, so only numbers, known
// colours and plain words ever reach the SVG; the GM never writes SVG itself.
import { COLOURS, colour } from "./inventory.ts";
import { escapeXml } from "./mapRender.ts";

export const DRAW_SHAPES = ["rect", "ellipse", "line", "polygon", "curve", "blob"] as const;
export type DrawShapeKind = (typeof DRAW_SHAPES)[number];
export const FORMATS = { wide: [160, 100], square: [100, 100], tall: [100, 140] } as const;
export type DrawFormat = keyof typeof FORMATS;

export interface DrawShape {
  shape: DrawShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  x2: number;
  y2: number;
  points: [number, number][];
  fill: string;
  stroke: string;
  width: number;
  rotate: number;
  opacity: number;
}
export interface DrawLabel {
  x: number;
  y: number;
  text: string;
  size: number;
  colour: string;
}
export interface DrawingData {
  title: string;
  format: DrawFormat;
  background: { top: string; bottom: string };
  shapes: DrawShape[];
  labels: DrawLabel[];
}

const LIMITS = { shapes: 160, points: 40, labels: 10 };
const INK = "#2a1f14";
const PAPER = "#eadfc4";

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const words = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() : "";
const num = (v: unknown, fallback: number, min: number, max: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(max, Math.max(min, v)) * 10) / 10 : fallback;

function cleanShape(raw: unknown, W: number, H: number): DrawShape | null {
  if (!isObject(raw)) return null;
  const kind = typeof raw.shape === "string" ? raw.shape.toLowerCase() : "";
  const shape = kind === "circle" ? "ellipse" : (DRAW_SHAPES as readonly string[]).includes(kind) ? (kind as DrawShapeKind) : null;
  if (!shape) return null;
  // Shapes may reach a little past the edge (a hill that runs off the picture); the frame cuts them.
  const px = (v: unknown, fallback: number) => num(v, fallback, -W, W * 2);
  const py = (v: unknown, fallback: number) => num(v, fallback, -H, H * 2);
  const points: [number, number][] = [];
  if (shape === "polygon" || shape === "curve" || shape === "blob") {
    for (const p of list(raw.points).slice(0, LIMITS.points)) {
      if (Array.isArray(p) && typeof p[0] === "number" && typeof p[1] === "number" && Number.isFinite(p[0]) && Number.isFinite(p[1])) {
        points.push([px(p[0], 0), py(p[1], 0)]);
      }
    }
    if (points.length < (shape === "curve" ? 2 : 3)) return null;
  }
  const open = shape === "line" || shape === "curve";
  const x = px(raw.x, 0);
  const y = py(raw.y, 0);
  const w = num(raw.w, 20, 0.2, W * 3);
  return {
    shape,
    x,
    y,
    w,
    h: kind === "circle" ? w : num(raw.h, 20, 0.2, H * 3),
    x2: px(raw.x2, x),
    y2: py(raw.y2, y),
    points,
    fill: open ? "none" : colour(raw.fill, COLOURS.stone),
    stroke: colour(raw.stroke, INK),
    width: num(raw.width, open ? 1.5 : 0.6, 0, 20),
    rotate: num(raw.rotate, 0, -360, 360),
    opacity: num(raw.opacity, 1, 0.05, 1),
  };
}

/** Turns whatever the GM sent into a drawing that is safe to draw, and says what had to be left out. */
export function sanitizeDrawing(raw: unknown): { drawing: DrawingData; warnings: string[] } {
  const src = isObject(raw) ? raw : {};
  const format: DrawFormat = src.format === "square" || src.format === "tall" ? src.format : "wide";
  const [W, H] = FORMATS[format];
  const all = list(src.shapes);
  const shapes = all.map((s) => cleanShape(s, W, H)).filter((s): s is DrawShape => s !== null);
  const warnings: string[] = [];
  const bad = all.length - shapes.length;
  if (bad) warnings.push(`${bad} shape${bad === 1 ? " was" : "s were"} left out (unknown kind, or too few points).`);
  if (shapes.length > LIMITS.shapes) warnings.push(`Only the first ${LIMITS.shapes} shapes were drawn.`);
  const labels: DrawLabel[] = [];
  for (const l of list(src.labels).slice(0, LIMITS.labels)) {
    if (!isObject(l)) continue;
    const text = words(l.text, 40);
    if (text) labels.push({ x: num(l.x, W / 2, 0, W), y: num(l.y, H / 2, 0, H), text, size: num(l.size, 4, 2.5, 9), colour: colour(l.colour, INK).replace("none", INK) });
  }
  const bg = isObject(src.background) ? src.background : {};
  const top = colour(bg.top, PAPER);
  return {
    drawing: { title: words(src.title, 80) || "Drawing", format, background: { top, bottom: colour(bg.bottom, top) }, shapes: shapes.slice(0, LIMITS.shapes), labels },
    warnings,
  };
}

// ---------- drawing ----------

const r = (n: number) => Math.round(n * 100) / 100;
/** Light writing gets a dark edge and dark writing a light one, so it reads on anything. */
const edgeFor = (hex: string) => (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11 > 140 ? INK : PAPER);

/** A soft line through the points (and back to the start when closed), as SVG path data. */
function smoothPath(points: [number, number][], closed: boolean): string {
  const n = points.length;
  const at = (i: number) => (closed ? points[((i % n) + n) % n] : points[Math.min(n - 1, Math.max(0, i))]);
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${r(p1[0] + (p2[0] - p0[0]) / 6)} ${r(p1[1] + (p2[1] - p0[1]) / 6)} ${r(p2[0] - (p3[0] - p1[0]) / 6)} ${r(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]} ${p2[1]}`;
  }
  return closed ? `${d}Z` : d;
}

function shapeSvg(s: DrawShape): string {
  const paint =
    `fill="${s.fill}" stroke="${s.width > 0 ? s.stroke : "none"}" stroke-width="${s.width}" stroke-linejoin="round" stroke-linecap="round"` +
    (s.opacity < 1 ? ` opacity="${s.opacity}"` : "");
  if (s.shape === "line") return `<line x1="${s.x}" y1="${s.y}" x2="${s.x2}" y2="${s.y2}" ${paint}/>`;
  if (s.shape === "polygon") return `<polygon points="${s.points.map((p) => p.join(",")).join(" ")}" ${paint}/>`;
  if (s.shape === "curve") return `<path d="${smoothPath(s.points, false)}" ${paint}/>`;
  if (s.shape === "blob") return `<path d="${smoothPath(s.points, true)}" ${paint}/>`;
  const turn = s.rotate ? ` transform="rotate(${s.rotate} ${r(s.x + s.w / 2)} ${r(s.y + s.h / 2)})"` : "";
  if (s.shape === "ellipse") return `<ellipse cx="${r(s.x + s.w / 2)}" cy="${r(s.y + s.h / 2)}" rx="${r(s.w / 2)}" ry="${r(s.h / 2)}" ${paint}${turn}/>`;
  return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" ${paint}${turn}/>`;
}

const SCALE = 8;
const EDGE = 3;
const CAPTION = 9;

/** Draws the scene as an SVG picture with its title beneath. Pure: data in, text out. Expects data from sanitizeDrawing. */
export function renderDrawingSvg(d: DrawingData): string {
  const [W, H] = FORMATS[d.format];
  const fullW = W + EDGE * 2;
  const fullH = H + EDGE * 2 + CAPTION;
  const titleSize = Math.max(2.6, Math.min(5, (W - 4) / Math.max(1, d.title.length * 0.55)));
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fullW} ${fullH}" width="${fullW * SCALE}" height="${fullH * SCALE}" font-family="Georgia, 'Palatino Linotype', serif">`,
    `<title>${escapeXml(d.title)}</title>`,
    `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${d.background.top}"/><stop offset="1" stop-color="${d.background.bottom}"/></linearGradient>` +
      `<clipPath id="frame"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>`,
    `<rect width="${fullW}" height="${fullH}" fill="${PAPER}"/>`,
    `<g transform="translate(${EDGE},${EDGE})">`,
    `<g class="scene" clip-path="url(#frame)"><rect width="${W}" height="${H}" fill="url(#bg)"/>${d.shapes.map(shapeSvg).join("")}`,
    // Real, readable writing: what the painters cannot do.
    d.labels
      .map(
        (l) =>
          `<text class="label" x="${l.x}" y="${l.y}" text-anchor="middle" font-size="${l.size}" font-style="italic" fill="${l.colour}" stroke="${edgeFor(l.colour)}" stroke-width="${r(l.size / 6)}" stroke-opacity="0.75" paint-order="stroke">${escapeXml(l.text)}</text>`,
      )
      .join(""),
    `</g>`,
    `<rect width="${W}" height="${H}" fill="none" stroke="${INK}" stroke-width="0.6"/>`,
    `<text class="caption" x="${W / 2}" y="${H + CAPTION - 2.4}" text-anchor="middle" font-size="${r(titleSize)}" font-variant="small-caps" letter-spacing="0.2" fill="#5c1a12">${escapeXml(d.title)}</text>`,
    `</g></svg>`,
  ].join("");
}
