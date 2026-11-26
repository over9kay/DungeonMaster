// A map as the GM describes it: squares on a grid, x to the right and y downwards, from 0.
// Everything the GM sends goes through sanitizeMap, so the drawing code can trust its input.

export const TERRAINS = ["stone", "wood", "cave", "grass", "sand", "water", "dirt", "street"] as const;
export type Terrain = (typeof TERRAINS)[number];
/** Ground that is normally open country: no walls around it unless asked for. */
const OPEN_TERRAINS = new Set<Terrain>(["grass", "sand", "water", "dirt", "street"]);

export const FEATURE_KINDS = [
  "stairs", "table", "chest", "pillar", "barrel", "bed", "fire", "statue", "altar", "well", "tree", "rock", "throne", "other",
] as const;
export type FeatureKind = (typeof FEATURE_KINDS)[number];

export const DOOR_KINDS = ["door", "open", "locked", "secret"] as const;
export type DoorKind = (typeof DOOR_KINDS)[number];
export const SIDES = ["n", "e", "s", "w"] as const;
export type Side = (typeof SIDES)[number];
export const TOKEN_KINDS = ["hero", "ally", "foe", "neutral"] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];

export interface MapArea {
  /** Rectangles with the same id are one room. */
  id: string;
  name?: string;
  terrain: Terrain;
  walls: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface MapDoor {
  x: number;
  y: number;
  side: Side;
  kind: DoorKind;
}
export interface MapFeature {
  x: number;
  y: number;
  kind: FeatureKind;
  label?: string;
}
export interface MapToken {
  id: string;
  name: string;
  kind: TokenKind;
  x: number;
  y: number;
}
export interface MapData {
  title: string;
  width: number;
  height: number;
  areas: MapArea[];
  doors: MapDoor[];
  features: MapFeature[];
  tokens: MapToken[];
}

const MIN_SIZE = 3;
const MAX_SIZE = 40;
const LIMITS = { areas: 60, doors: 80, features: 120, tokens: 40 };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
const text = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max).trim() : "");
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  typeof v === "string" && (allowed as readonly string[]).includes(v.toLowerCase()) ? (v.toLowerCase() as T) : null;
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
const size = (v: unknown, fallback: number) => {
  const n = int(v);
  return n === null ? fallback : Math.min(MAX_SIZE, Math.max(MIN_SIZE, n));
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Collects what was left out, for one short report back to the GM. */
class Report {
  private readonly dropped = new Map<string, number>();
  readonly notes: string[] = [];
  drop(word: string) {
    this.dropped.set(word, (this.dropped.get(word) ?? 0) + 1);
  }
  get warnings(): string[] {
    const out = [...this.notes];
    for (const [word, n] of this.dropped) out.push(`${plural(n, word)} left out (outside the map or not understood).`);
    return out;
  }
}

function cleanArea(raw: unknown, width: number, height: number, index: number): MapArea | null {
  if (!isObject(raw)) return null;
  const x = int(raw.x);
  const y = int(raw.y);
  if (x === null || y === null) return null;
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(width, x + Math.max(1, int(raw.w) ?? 1));
  const y1 = Math.min(height, y + Math.max(1, int(raw.h) ?? 1));
  if (x1 <= x0 || y1 <= y0) return null;
  const terrain = oneOf(raw.terrain, TERRAINS) ?? "stone";
  const name = text(raw.name, 40);
  return {
    id: slug(text(raw.id, 60)) || slug(name) || `area-${index + 1}`,
    ...(name ? { name } : {}),
    terrain,
    walls: typeof raw.walls === "boolean" ? raw.walls : !OPEN_TERRAINS.has(terrain),
    x: x0,
    y: y0,
    w: x1 - x0,
    h: y1 - y0,
  };
}

const inside = (x: number | null, y: number | null, width: number, height: number): x is number =>
  x !== null && y !== null && x >= 0 && y >= 0 && x < width && y < height;

function cleanDoor(raw: unknown, width: number, height: number): MapDoor | null {
  if (!isObject(raw)) return null;
  const x = int(raw.x);
  const y = int(raw.y);
  const side = oneOf(raw.side, SIDES);
  if (!inside(x, y, width, height) || !side) return null;
  return { x, y: y as number, side, kind: oneOf(raw.kind, DOOR_KINDS) ?? "door" };
}

function cleanFeature(raw: unknown, width: number, height: number): MapFeature | null {
  if (!isObject(raw)) return null;
  const x = int(raw.x);
  const y = int(raw.y);
  if (!inside(x, y, width, height)) return null;
  const label = text(raw.label, 30);
  return { x, y: y as number, kind: oneOf(raw.kind, FEATURE_KINDS) ?? "other", ...(label ? { label } : {}) };
}

function cleanToken(raw: unknown, width: number, height: number): MapToken | null {
  if (!isObject(raw)) return null;
  const x = int(raw.x);
  const y = int(raw.y);
  const name = text(raw.name, 30) || text(raw.id, 30);
  if (!inside(x, y, width, height) || !name) return null;
  return { id: slug(text(raw.id, 60)) || slug(name) || "token", name, kind: oneOf(raw.kind, TOKEN_KINDS) ?? "neutral", x, y: y as number };
}

function uniqueTokenIds(tokens: MapToken[]): MapToken[] {
  const seen = new Set<string>();
  return tokens.map((t) => {
    let id = t.id;
    for (let n = 2; seen.has(id); n++) id = `${t.id}-${n}`;
    seen.add(id);
    return id === t.id ? t : { ...t, id };
  });
}

function cleanList<T>(raw: unknown, clean: (item: unknown, index: number) => T | null, limit: number, word: string, report: Report): T[] {
  const out: T[] = [];
  for (const [i, item] of list(raw).entries()) {
    const cleaned = clean(item, i);
    if (cleaned) out.push(cleaned);
    else report.drop(word);
  }
  if (out.length > limit) {
    report.notes.push(`Only the first ${limit} ${word}s fit on one map; ${out.length - limit} were left out.`);
    out.length = limit;
  }
  return out;
}

/** Turns whatever the GM sent into a map that is safe to draw, and says what had to be left out. */
export function sanitizeMap(raw: unknown): { map: MapData; warnings: string[] } {
  const src = isObject(raw) ? raw : {};
  const report = new Report();
  const width = size(src.width, 12);
  const height = size(src.height, 8);
  const map: MapData = {
    title: text(src.title, 60) || "Map",
    width,
    height,
    areas: cleanList(src.areas, (a, i) => cleanArea(a, width, height, i), LIMITS.areas, "area", report),
    doors: cleanList(src.doors, (d) => cleanDoor(d, width, height), LIMITS.doors, "door", report),
    features: cleanList(src.features, (f) => cleanFeature(f, width, height), LIMITS.features, "feature", report),
    tokens: uniqueTokenIds(cleanList(src.tokens, (t) => cleanToken(t, width, height), LIMITS.tokens, "token", report)),
  };
  return { map, warnings: report.warnings };
}

/**
 * Changes a map during play: moves, adds and removes tokens, and adds newly discovered areas,
 * doors and features. Returns a new map; the old one is left as it was.
 */
export function applyMapUpdate(current: MapData, raw: unknown): { map: MapData; warnings: string[] } {
  const src = isObject(raw) ? raw : {};
  const report = new Report();
  const width = src.width === undefined ? current.width : Math.max(current.width, size(src.width, current.width));
  const height = src.height === undefined ? current.height : Math.max(current.height, size(src.height, current.height));

  const tokens = current.tokens.map((t) => ({ ...t }));
  const find = (key: string) => {
    const wanted = key.trim().toLowerCase();
    return tokens.findIndex((t) => t.id === slug(wanted) || t.id === wanted || t.name.toLowerCase() === wanted);
  };

  for (const item of list(src.tokens)) {
    if (!isObject(item)) {
      report.drop("token");
      continue;
    }
    const key = text(item.id, 60) || text(item.name, 30);
    const at = key ? find(key) : -1;
    const x = int(item.x);
    const y = int(item.y);
    if (at === -1) {
      const fresh = cleanToken(item, width, height);
      if (fresh) tokens.push(fresh);
      else report.drop("token");
      continue;
    }
    if (!inside(x, y, width, height)) {
      report.notes.push(`${tokens[at].name} could not be moved off the map and stays in place.`);
      continue;
    }
    tokens[at] = { ...tokens[at], x, y: y as number, kind: oneOf(item.kind, TOKEN_KINDS) ?? tokens[at].kind };
  }

  for (const key of list(src.remove_tokens)) {
    const at = typeof key === "string" ? find(key) : -1;
    if (at === -1) report.notes.push(`There is no token called ${text(key, 30) || "that"} to remove.`);
    else tokens.splice(at, 1);
  }

  const add = <T>(have: T[], raw: unknown, clean: (item: unknown, index: number) => T | null, limit: number, word: string): T[] => {
    const fresh = cleanList(raw, clean, limit, word, report);
    const all = [...have, ...fresh];
    if (all.length > limit) {
      report.notes.push(`The map is full: only ${limit} ${word}s fit.`);
      all.length = limit;
    }
    return all;
  };

  const map: MapData = {
    title: text(src.title, 60) || current.title,
    width,
    height,
    areas: add(current.areas, src.add_areas, (a, i) => cleanArea(a, width, height, current.areas.length + i), LIMITS.areas, "area"),
    doors: add(current.doors, src.add_doors, (d) => cleanDoor(d, width, height), LIMITS.doors, "door"),
    features: add(current.features, src.add_features, (f) => cleanFeature(f, width, height), LIMITS.features, "feature"),
    tokens: uniqueTokenIds(tokens).slice(0, LIMITS.tokens),
  };
  return { map, warnings: report.warnings };
}
