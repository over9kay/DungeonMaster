// A map as the GM describes it: squares on a grid, x to the right and y downwards, from 0.
// Everything the GM sends goes through sanitizeMap, so the drawing code can trust its input.

export const TERRAINS = ["stone", "wood", "cave", "grass", "sand", "water", "dirt", "street"] as const;
export type Terrain = (typeof TERRAINS)[number];
/** Ground that is normally open country: no walls around it unless asked for. */
const OPEN_TERRAINS = new Set<Terrain>(["grass", "sand", "water", "dirt", "street"]);

export const FEATURE_KINDS = [
  "stairs", "table", "chest", "pillar", "barrel", "bed", "fire", "statue", "altar", "well", "tree", "rock", "throne",
  "crate", "bookshelf", "coffin", "cauldron", "treasure", "bones", "tent", "boat", "cart", "cage", "fountain", "lever", "other",
] as const;
export type FeatureKind = (typeof FEATURE_KINDS)[number];

export const DOOR_KINDS = ["door", "open", "locked", "secret"] as const;
export type DoorKind = (typeof DOOR_KINDS)[number];
export const SIDES = ["n", "e", "s", "w"] as const;
export type Side = (typeof SIDES)[number];
export const TOKEN_KINDS = ["hero", "ally", "foe", "neutral"] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];
/** The little figure a token is drawn as. */
export const FIGURES = [
  "person", "warrior", "guard", "archer", "rogue", "sorcerer", "priest", "noble", "brute", "undead", "demon",
  "beast", "mount", "flyer", "serpent", "insect",
] as const;
export type Figure = (typeof FIGURES)[number];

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
  figure: Figure;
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
/** Plain text of limited length: control characters out, whitespace collapsed. */
const text = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() : "";
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  typeof v === "string" && (allowed as readonly string[]).includes(v.toLowerCase()) ? (v.toLowerCase() as T) : null;
/** An id in a tidy form. Letters of every alphabet are kept, so "Raum Ä" and "Raum Ö" stay different. */
const slug = (v: string) =>
  v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const size = (v: unknown, fallback: number) => {
  const n = int(v);
  return n === null ? fallback : Math.min(MAX_SIZE, Math.max(MIN_SIZE, n));
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Collects what was left out or changed, for one short report back to the GM. */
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

function cleanArea(raw: unknown, width: number, height: number, index: number, report: Report): MapArea | null {
  if (!isObject(raw)) return null;
  const x = int(raw.x);
  const y = int(raw.y);
  if (x === null || y === null) return null;
  const w = Math.max(1, int(raw.w) ?? 1);
  const h = Math.max(1, int(raw.h) ?? 1);
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(width, x + w);
  const y1 = Math.min(height, y + h);
  if (x1 <= x0 || y1 <= y0) return null;
  const terrain = oneOf(raw.terrain, TERRAINS) ?? "stone";
  const name = text(raw.name, 40);
  const id = slug(text(raw.id, 60)) || slug(name) || `area-${index + 1}`;
  if (x0 !== x || y0 !== y || x1 !== x + w || y1 !== y + h) {
    report.notes.push(`${name || id} did not fit and was cut off at the map's edge; make the map bigger or the room smaller.`);
  }
  return {
    id,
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
  return {
    id: slug(text(raw.id, 60)) || slug(name) || "token",
    name,
    kind: oneOf(raw.kind, TOKEN_KINDS) ?? "neutral",
    figure: oneOf(raw.figure, FIGURES) ?? "person",
    x,
    y: y as number,
  };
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

// ---------- walls and doors ----------

/** The side of a square as a wall position that is the same from either side of the wall. */
export function edgeOf(d: Pick<MapDoor, "x" | "y" | "side">): string {
  return d.side === "n" ? `h,${d.x},${d.y}` : d.side === "s" ? `h,${d.x},${d.y + 1}` : d.side === "w" ? `v,${d.x},${d.y}` : `v,${d.x + 1},${d.y}`;
}

/**
 * Every place where a wall belongs, before doors are cut in: each side of a walled room's
 * square that faces nothing or a different walled room. Open ground (a pool in a hall, a
 * meadow around a hut) neither has walls of its own nor interrupts the room it lies on.
 */
export function wallEdges(map: Pick<MapData, "width" | "height" | "areas">): Set<string> {
  const room: (MapArea | null)[][] = Array.from({ length: map.height }, () => Array<MapArea | null>(map.width).fill(null));
  for (const a of map.areas) {
    if (!a.walls) continue;
    for (let y = a.y; y < Math.min(map.height, a.y + a.h); y++) for (let x = a.x; x < Math.min(map.width, a.x + a.w); x++) room[y][x] = a;
  }
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < map.width && y < map.height ? room[y][x] : null);
  const edges = new Set<string>();
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const a = room[y][x];
      if (!a) continue;
      for (const side of SIDES) {
        const b = side === "n" ? at(x, y - 1) : side === "s" ? at(x, y + 1) : side === "w" ? at(x - 1, y) : at(x + 1, y);
        if (!b || b.id !== a.id) edges.add(edgeOf({ x, y, side }));
      }
    }
  }
  return edges;
}

/** One door per wall position (the last one given wins), and only where there is a wall. */
function settleDoors(doors: MapDoor[], map: Pick<MapData, "width" | "height" | "areas">, report: Report): MapDoor[] {
  const walls = wallEdges(map);
  const byEdge = new Map<string, MapDoor>();
  let stray = 0;
  for (const door of doors) {
    const edge = edgeOf(door);
    if (!walls.has(edge)) {
      stray++;
      continue;
    }
    // Re-inserting keeps the newest door and its place in the order.
    byEdge.delete(edge);
    byEdge.set(edge, door);
  }
  if (stray) {
    report.notes.push(`${plural(stray, "door")} left out: not on a wall. A door goes on the side of a room's square that has a wall, towards another room or the outside.`);
  }
  return [...byEdge.values()];
}

/** Turns whatever the GM sent into a map that is safe to draw, and says what had to be left out. */
export function sanitizeMap(raw: unknown): { map: MapData; warnings: string[] } {
  const src = isObject(raw) ? raw : {};
  const report = new Report();
  const width = size(src.width, 12);
  const height = size(src.height, 8);
  const areas = cleanList(src.areas, (a, i) => cleanArea(a, width, height, i, report), LIMITS.areas, "area", report);
  const map: MapData = {
    title: text(src.title, 60) || "Map",
    width,
    height,
    areas,
    doors: settleDoors(cleanList(src.doors, (d) => cleanDoor(d, width, height), LIMITS.doors, "door", report), { width, height, areas }, report),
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
  /**
   * Finds one token. An id is exact. A name works only while it is not shared: with two
   * guards called "Guard" the GM has to say which, by id.
   */
  const find = (key: string, byName: boolean): number | "unclear" => {
    const wanted = key.trim().toLowerCase();
    const idMatch = tokens.findIndex((t) => t.id === slug(wanted) || t.id === wanted);
    const nameMatches = tokens.flatMap((t, i) => (t.name.toLowerCase() === wanted ? [i] : []));
    if (!byName && idMatch !== -1) return idMatch;
    if (nameMatches.length === 1) return nameMatches[0];
    if (nameMatches.length > 1) {
      report.notes.push(`Several tokens are called ${key} (ids: ${nameMatches.map((i) => tokens[i].id).join(", ")}). Nothing was changed for that name; use the id.`);
      return "unclear";
    }
    return idMatch;
  };

  // Removals first, so "take the old guard off, put a new guard on" in one call works.
  for (const key of list(src.remove_tokens)) {
    const label = text(key, 30);
    const at = label ? find(label, false) : -1;
    if (at === "unclear") continue;
    if (at === -1) report.notes.push(`There is no token called ${label || "that"} to remove.`);
    else tokens.splice(at, 1);
  }

  for (const item of list(src.tokens)) {
    if (!isObject(item)) {
      report.drop("token");
      continue;
    }
    const id = text(item.id, 60);
    const key = id || text(item.name, 30);
    const at = key ? find(key, !id) : -1;
    if (at === "unclear") continue;
    const x = int(item.x);
    const y = int(item.y);
    if (at === -1) {
      const fresh = cleanToken(item, width, height);
      if (fresh) tokens.push(fresh);
      else report.drop("token");
      continue;
    }
    // A token may change what it is without moving (the stranger throws off his cloak).
    const changed = { ...tokens[at], kind: oneOf(item.kind, TOKEN_KINDS) ?? tokens[at].kind, figure: oneOf(item.figure, FIGURES) ?? tokens[at].figure };
    if (x === null && y === null) {
      tokens[at] = changed;
      continue;
    }
    if (!inside(x, y, width, height)) {
      report.notes.push(`${tokens[at].name} could not be moved off the map and stays in place.`);
      continue;
    }
    tokens[at] = { ...changed, x, y: y as number };
  }
  if (tokens.length > LIMITS.tokens) {
    report.notes.push(`The map is full: only ${LIMITS.tokens} tokens fit, ${tokens.length - LIMITS.tokens} were left out.`);
    tokens.length = LIMITS.tokens;
  }

  const add = <T>(have: T[], extra: unknown, clean: (item: unknown, index: number) => T | null, limit: number, word: string): T[] => {
    const all = [...have, ...cleanList(extra, clean, limit, word, report)];
    if (all.length > limit) {
      report.notes.push(`The map is full: only ${limit} ${word}s fit.`);
      all.length = limit;
    }
    return all;
  };

  const areas = add(current.areas, src.add_areas, (a, i) => cleanArea(a, width, height, current.areas.length + i, report), LIMITS.areas, "area");
  const map: MapData = {
    title: text(src.title, 60) || current.title,
    width,
    height,
    areas,
    // A new door on an existing doorway replaces it (a lock picked, a secret door found).
    doors: settleDoors(add(current.doors, src.add_doors, (d) => cleanDoor(d, width, height), LIMITS.doors * 2, "door"), { width, height, areas }, report).slice(0, LIMITS.doors),
    features: add(current.features, src.add_features, (f) => cleanFeature(f, width, height), LIMITS.features, "feature"),
    tokens: uniqueTokenIds(tokens),
  };
  return { map, warnings: report.warnings };
}
