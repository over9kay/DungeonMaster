// An inventory sheet as the GM describes it: who carries what, each thing with a little
// drawing the GM makes itself out of basic shapes, a name and a few words of description.
// Everything goes through sanitizeInventory, so the drawing code can trust its input; the
// sheet is then drawn exactly, with real, readable writing.
import { escapeXml } from "./mapRender.ts";

export const SHAPES = ["rect", "ellipse", "line", "polygon"] as const;
export type ShapeKind = (typeof SHAPES)[number];

/** One basic shape on an item's 100 x 100 drawing square. */
export interface ItemShape {
  shape: ShapeKind;
  /** rect and ellipse: the box they fill. line: from (x, y) to (x2, y2). */
  x: number;
  y: number;
  w: number;
  h: number;
  x2: number;
  y2: number;
  /** polygon: its corners. */
  points: [number, number][];
  fill: string;
  stroke: string;
  width: number;
  /** Degrees, around the shape's own middle. */
  rotate: number;
}
export interface InventoryItem {
  name: string;
  note: string;
  count: number;
  /** Degrees the whole drawing is tilted, around its middle. */
  turn: number;
  shapes: ItemShape[];
}
export interface InventoryGroup {
  name: string;
  items: InventoryItem[];
}
export interface InventoryData {
  title: string;
  groups: InventoryGroup[];
}

const LIMITS = { groups: 8, items: 60, shapes: 16, points: 12 };
const INK = "#2a1f14";
const NO_COLOUR = "none";

/** A few colour words, so the GM does not have to remember numbers. */
export const COLOURS: Record<string, string> = {
  steel: "#b4bbc0", iron: "#7c858b", silver: "#d5dade", gold: "#e2c14a", bronze: "#b0793a", copper: "#b56a3c",
  wood: "#8a5a2b", darkwood: "#5a3d1e", leather: "#9a6a34", bone: "#efe9d8", parchment: "#eadfc4", stone: "#b9b1a0",
  cloth: "#c9b9a0", fur: "#8d7b63", red: "#a5301f", blue: "#2b6f8e", green: "#4c8748", purple: "#6a3d6e",
  yellow: "#e6c84f", orange: "#e8872a", brown: "#7a5530", black: "#2a1f14", white: "#fffaf0", grey: "#8f8777", gray: "#8f8777",
  glass: "#a9d3df", water: "#7fb0c4", flame: "#e8872a", ink: INK,
  // For whole scenes: skies, ground, skin and shadow.
  sky: "#8fbcd4", night: "#1b2238", dusk: "#c7765a", dawn: "#e9b98a", moon: "#f1ecd0", sun: "#f3d35a", cloud: "#e8e4d8",
  sand: "#d8c08a", grass: "#6a8f4a", jungle: "#2f5d3a", earth: "#6b4a2c", mud: "#5a4632", snow: "#eef2f4", sea: "#2f6f86", lava: "#d9481c",
  skin: "#c99a6b", paleskin: "#ecd0b0", darkskin: "#7a4f2e", shadow: "#1a1410", blood: "#8a1c14", rust: "#8c4a2a", marble: "#d9d4c7", darkstone: "#5c574d",
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() : "";
/** A number kept inside the drawing square (with a little room around it). */
const num = (v: unknown, fallback: number, min = -20, max = 120): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(max, Math.max(min, v)) * 10) / 10 : fallback;

export function colour(v: unknown, fallback: string): string {
  if (typeof v !== "string") return fallback;
  const c = v.trim().toLowerCase();
  if (c === "none" || c === "") return c === "none" ? NO_COLOUR : fallback;
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  if (/^#[0-9a-f]{3}$/.test(c)) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  return COLOURS[c.replace(/[\s_-]+/g, "")] ?? fallback;
}

function cleanShape(raw: unknown): ItemShape | null {
  if (!isObject(raw)) return null;
  const kind = typeof raw.shape === "string" ? raw.shape.toLowerCase() : "";
  const shape = kind === "circle" ? "ellipse" : (SHAPES as readonly string[]).includes(kind) ? (kind as ShapeKind) : null;
  if (!shape) return null;
  const points: [number, number][] = [];
  if (shape === "polygon") {
    for (const p of list(raw.points).slice(0, LIMITS.points)) {
      if (Array.isArray(p) && typeof p[0] === "number" && typeof p[1] === "number" && Number.isFinite(p[0]) && Number.isFinite(p[1])) {
        points.push([num(p[0], 0), num(p[1], 0)]);
      }
    }
    if (points.length < 3) return null;
  }
  const x = num(raw.x, 0);
  const y = num(raw.y, 0);
  return {
    shape,
    x,
    y,
    w: num(raw.w, 20, 0.5, 140),
    h: kind === "circle" ? num(raw.w, 20, 0.5, 140) : num(raw.h, 20, 0.5, 140),
    x2: num(raw.x2, x),
    y2: num(raw.y2, y),
    points,
    // A line has no inside; everything else is filled unless told otherwise.
    fill: shape === "line" ? NO_COLOUR : colour(raw.fill, COLOURS.stone),
    stroke: colour(raw.stroke, INK),
    width: num(raw.width, shape === "line" ? 4 : 2, 0, 20),
    rotate: num(raw.rotate, 0, -360, 360),
  };
}

function cleanItem(raw: unknown): InventoryItem | null {
  if (!isObject(raw)) return null;
  const name = text(raw.name, 40);
  if (!name) return null;
  const count = typeof raw.count === "number" && Number.isFinite(raw.count) ? Math.min(9999, Math.max(1, Math.round(raw.count))) : 1;
  const shapes = list(raw.shapes).map(cleanShape).filter((s): s is ItemShape => s !== null).slice(0, LIMITS.shapes);
  return { name, note: text(raw.note, 110), count, turn: num(raw.turn, 0, -360, 360), shapes };
}

/** Turns whatever the GM sent into a sheet that is safe to draw, and says what had to be left out. */
export function sanitizeInventory(raw: unknown): { sheet: InventoryData; warnings: string[] } {
  const src = isObject(raw) ? raw : {};
  const warnings: string[] = [];
  const groups: InventoryGroup[] = [];
  let items = 0;
  let dropped = 0;
  let undrawn = 0;
  for (const g of list(src.groups).slice(0, LIMITS.groups)) {
    if (!isObject(g)) continue;
    const group: InventoryGroup = { name: text(g.name, 40), items: [] };
    for (const rawItem of list(g.items)) {
      const item = cleanItem(rawItem);
      if (!item) dropped++;
      else if (items >= LIMITS.items) dropped++;
      else {
        if (item.shapes.length === 0) undrawn++;
        group.items.push(item);
        items++;
      }
    }
    if (group.items.length) groups.push(group);
  }
  if (dropped) warnings.push(`${dropped} item${dropped === 1 ? "" : "s"} left out (no name, or more than ${LIMITS.items} on one sheet).`);
  if (undrawn) warnings.push(`${undrawn} item${undrawn === 1 ? " has" : "s have"} no drawing and got a plain mark; give each item a few shapes.`);
  return { sheet: { title: text(src.title, 60) || "Inventory", groups }, warnings };
}

// ---------- drawing ----------

const PAD = 30;
const TITLE_H = 54;
const GROUP_H = 34;
const CARD_W = 300;
const CARD_H = 96;
const GAP = 12;
const BOX = 76;
const NOTE_CHARS = 31;

/** Breaks a note into lines of about equal length, at spaces. */
function wrap(note: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of note.split(" ")) {
    if (line && (line + " " + word).length > max) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  if (out.length > lines) {
    out.length = lines;
    out[lines - 1] = out[lines - 1].slice(0, max - 1).replace(/[\s,.;:]+$/, "") + "…";
  }
  return out.map((l) => (l.length > max + 6 ? l.slice(0, max + 5) + "…" : l));
}

function shapeSvg(s: ItemShape): string {
  const paint = `fill="${s.fill}" stroke="${s.width > 0 ? s.stroke : "none"}" stroke-width="${s.width}" stroke-linejoin="round" stroke-linecap="round"`;
  if (s.shape === "line") return `<line x1="${s.x}" y1="${s.y}" x2="${s.x2}" y2="${s.y2}" ${paint}/>`;
  if (s.shape === "polygon") return `<polygon points="${s.points.map((p) => p.join(",")).join(" ")}" ${paint}/>`;
  const turn = s.rotate ? ` transform="rotate(${s.rotate} ${s.x + s.w / 2} ${s.y + s.h / 2})"` : "";
  if (s.shape === "ellipse") return `<ellipse cx="${s.x + s.w / 2}" cy="${s.y + s.h / 2}" rx="${s.w / 2}" ry="${s.h / 2}" ${paint}${turn}/>`;
  return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${Math.min(s.w, s.h) > 12 ? 3 : 1}" ${paint}${turn}/>`;
}

const PLAIN_MARK = `<polygon points="50,18 82,50 50,82 18,50" fill="${COLOURS.gold}" stroke="${INK}" stroke-width="3"/><circle cx="50" cy="50" r="6" fill="${INK}"/>`;

/** Draws the sheet as an SVG picture. Pure: data in, text out. Expects data from sanitizeInventory. */
export function renderInventorySvg(sheet: InventoryData): string {
  const most = Math.max(1, ...sheet.groups.map((g) => g.items.length));
  const cols = most >= 3 ? 3 : most;
  const W = Math.max(PAD * 2 + cols * CARD_W + (cols - 1) * GAP, 560);
  const out: string[] = [];
  let y = PAD + TITLE_H;
  const body: string[] = [];
  let clip = 0;
  for (const group of sheet.groups) {
    if (group.name) {
      body.push(
        `<text x="${PAD}" y="${y + 20}" font-size="19" font-variant="small-caps" letter-spacing="1" fill="#5c1a12">${escapeXml(group.name)}</text>` +
          `<path d="M${PAD} ${y + 27}H${W - PAD}" stroke="${INK}" stroke-opacity="0.35" stroke-width="1.5"/>`,
      );
      y += GROUP_H;
    }
    group.items.forEach((item, i) => {
      const cx = PAD + (i % cols) * (CARD_W + GAP);
      const cy = y + Math.floor(i / cols) * (CARD_H + GAP);
      const id = `box-${clip++}`;
      const tx = cx + BOX + 22;
      const name = item.name.length > 25 ? item.name.slice(0, 24) + "…" : item.name;
      body.push(
        `<g class="item">` +
          `<rect x="${cx}" y="${cy}" width="${CARD_W}" height="${CARD_H}" rx="8" fill="#f4ecd6" stroke="${INK}" stroke-opacity="0.45" stroke-width="1.5"/>` +
          `<clipPath id="${id}"><rect x="${cx + 10}" y="${cy + 10}" width="${BOX}" height="${BOX}" rx="6"/></clipPath>` +
          `<rect x="${cx + 10}" y="${cy + 10}" width="${BOX}" height="${BOX}" rx="6" fill="#e3d7b8" stroke="${INK}" stroke-opacity="0.3"/>` +
          // The GM's drawing: a 100 x 100 square scaled into the box, and kept inside it.
          `<g clip-path="url(#${id})"><g class="drawing" transform="translate(${cx + 10},${cy + 10}) scale(${BOX / 100})${item.turn && item.shapes.length ? ` rotate(${item.turn} 50 50)` : ""}">${item.shapes.length ? item.shapes.map(shapeSvg).join("") : PLAIN_MARK}</g></g>` +
          `<text class="item-name" x="${tx}" y="${cy + 28}" font-size="15.5" font-weight="700" fill="${INK}">${escapeXml(name)}</text>` +
          (item.count > 1
            ? `<text class="item-count" x="${cx + CARD_W - 12}" y="${cy + 28}" text-anchor="end" font-size="14" font-weight="700" fill="#5c1a12">×${item.count}</text>`
            : "") +
          wrap(item.note, NOTE_CHARS, 3)
            .map((line, n) => `<text class="item-note" x="${tx}" y="${cy + 48 + n * 16}" font-size="12.5" font-style="italic" fill="${INK}" fill-opacity="0.85">${escapeXml(line)}</text>`)
            .join("") +
          `</g>`,
      );
    });
    y += Math.ceil(group.items.length / cols) * (CARD_H + GAP) + 10;
  }
  if (sheet.groups.length === 0) {
    body.push(`<text x="${W / 2}" y="${y + 24}" text-anchor="middle" font-size="15" font-style="italic" fill="${INK}">Nothing is carried.</text>`);
    y += 50;
  }
  const H = y + PAD - 10;
  const titleSize = Math.max(14, Math.min(26, Math.floor((W - 48) / Math.max(1, sheet.title.length * 0.6))));
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Georgia, 'Palatino Linotype', serif">`,
    `<title>${escapeXml(sheet.title)}</title>`,
    `<rect width="${W}" height="${H}" fill="#eadfc4"/>`,
    `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" fill="none" stroke="${INK}" stroke-opacity="0.35" stroke-width="2"/>`,
    `<text x="${W / 2}" y="${PAD + 26}" text-anchor="middle" font-size="${titleSize}" font-variant="small-caps" letter-spacing="1.2" fill="#5c1a12">${escapeXml(sheet.title)}</text>`,
    ...body,
    `</svg>`,
  );
  return out.join("");
}
