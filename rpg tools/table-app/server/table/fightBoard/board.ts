// The fight board as a file: fight.json in the campaign folder, read strictly (also in the shape from before fights
// became scenes of the pack), saved, and cut down to what the players may see.
import fs from "node:fs";
import path from "node:path";
import { MAX_TICKED_BOXES, counterRange, kindOf, same, sameOn, tagKindOf, trackOf, type Board, type Fight, type Fighter, type SceneDef, type Tag, type TagKindDef, type TagOn } from "../../../shared/scene.ts";

export const FIGHT_FILE = "fight.json";

export type GmFightCall = { op: "start"; args: unknown } | { op: "update"; args: unknown } | { op: "end"; args: unknown };

export const MAX_FIGHTERS = 30;
export const MAX_NAME = 40;
export const MAX_ORDER = 20;
export const MAX_ZONE = 30;
export const MAX_TAGS = 200;

export const lower = (s: string) => s.toLowerCase();
/** "No fight is on screen; start one with start_fight." */
export const noFight = (s: SceneDef) => `No ${lower(s.words.title)} is on screen; start one with start_fight.`;

export function emptyBoard(scene?: SceneDef | null): Board {
  const counters: Record<string, number> = {};
  for (const c of scene?.counters ?? []) counters[c.id] = counterRange(c).start;
  return { format: 2, fight: null, tags: [], counters };
}

export const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;
export const str = (s: unknown, max: number): string | null => (typeof s === "string" && s.trim().length > 0 && s.trim().length <= max ? s.trim() : null);
export const clone = (b: Board): Board => structuredClone(b);
export const orList = (list: string[]) => (list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} or ${list.at(-1)}`);
export const hasCount = (s: SceneDef, kindId: string) => (kindOf(s, kindId)?.tracks ?? []).some((t) => trackOf(s, t)?.kind === "count");

export function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "foe"
  );
}

// ---------- reading and writing fight.json ----------

/** The texts of a list of tags as a new opponent gives them: each once, at most as many as one owner may carry. */
export function cleanTexts(raw: unknown, kind: TagKindDef): string[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return null;
  const out: string[] = [];
  for (const c of raw) {
    const s = str(c, kind.length);
    if (s === null) return null;
    if (!out.some((o) => same(o, s))) out.push(s);
  }
  return out.slice(0, kind.per);
}

/** A file from before the scene became general (Lemuria's): foes with a count or Lifeblood, and conditions as plain words. */
function fromOldBoard(raw: any, s: SceneDef): Board | null {
  const tagKind = s.tags.find((k) => k.owners.includes("fighter"));
  const b = emptyBoard(s);
  const texts = (list: unknown): string[] | null => (tagKind ? cleanTexts(list, tagKind) : list === undefined || Array.isArray(list) ? [] : null);
  const heroTags: Tag[] = [];
  if (raw.heroConditions !== undefined) {
    if (!raw.heroConditions || typeof raw.heroConditions !== "object" || Array.isArray(raw.heroConditions)) return null;
    for (const [name, list] of Object.entries(raw.heroConditions)) {
      const conditions = texts(list);
      if (!str(name, 80) || !conditions) return null;
      for (const text of conditions) heroTags.push({ kind: tagKind!.id, text, on: { hero: name } });
    }
  }
  if (raw.fight === null || raw.fight === undefined) return { ...b, tags: heroTags };
  const f = raw.fight;
  if (typeof f !== "object" || !isInt(f.round, 1, 999) || !Array.isArray(f.foes) || f.foes.length > MAX_FIGHTERS || !Array.isArray(f.order)) return null;
  const who: Fighter[] = [];
  const tags: Tag[] = [];
  for (const foe of f.foes) {
    if (!foe || typeof foe !== "object") return null;
    const id = str(foe.id, 60);
    const name = str(foe.name, MAX_NAME + 4);
    const kind = typeof foe.kind === "string" ? kindOf(s, foe.kind) : undefined;
    const conditions = texts(foe.conditions);
    if (!id || !name || !kind || !conditions || who.some((x) => x.id === id)) return null;
    const tracks: Fighter["tracks"] = {};
    for (const trackId of kind.tracks) {
      const def = trackOf(s, trackId)!;
      if (def.kind === "count") {
        if (!isInt(foe.start, 1, 99) || !isInt(foe.count, 0, foe.start)) return null;
        tracks[trackId] = { current: foe.count, max: foe.start };
      } else {
        const lb = foe.lifeblood;
        if (!lb || !isInt(lb.max, 1, 99) || !isInt(lb.current, 0, lb.max)) return null;
        tracks[trackId] = { current: lb.current, max: lb.max };
      }
    }
    who.push({ id, name, kind: kind.id, tracks });
    for (const text of conditions) tags.push({ kind: tagKind!.id, text, on: { fighter: id } });
  }
  const order = f.order.map((o: unknown) => str(o, MAX_NAME));
  if (order.some((o: string | null) => o === null) || order.length > MAX_ORDER) return null;
  const turn = f.turn === null || f.turn === undefined ? null : str(f.turn, MAX_NAME);
  if (f.turn && turn === null) return null;
  const fight: Fight = { round: f.round, turn, order, who };
  // An old file under a game whose order is by score: the order is given anew.
  if (s.order.kind === "score") Object.assign(fight, { order: [], scores: [], pass: 1, acted: [], first: null });
  return { ...b, fight, tags: [...tags, ...heroTags] };
}

function cleanOn(raw: any, fight: Fight | null): TagOn | undefined {
  if (raw === null) return null;
  if (!raw || typeof raw !== "object") return undefined;
  if (typeof raw.fighter === "string") return fight?.who.some((f) => f.id === raw.fighter) ? { fighter: raw.fighter } : undefined;
  const hero = str(raw.hero, 80);
  if (hero) return { hero };
  const zone = str(raw.zone, MAX_ZONE);
  return zone ? { zone } : undefined;
}

function cleanFight(f: any, s: SceneDef): Fight | null {
  if (!f || typeof f !== "object" || !isInt(f.round, 1, 999) || !Array.isArray(f.who) || f.who.length > MAX_FIGHTERS || !Array.isArray(f.order)) return null;
  const who: Fighter[] = [];
  for (const raw of f.who) {
    if (!raw || typeof raw !== "object") return null;
    const id = str(raw.id, 60);
    const name = str(raw.name, MAX_NAME + 4);
    const kind = typeof raw.kind === "string" ? kindOf(s, raw.kind) : undefined;
    if (!id || !name || !kind || !raw.tracks || typeof raw.tracks !== "object" || who.some((x) => x.id === id)) return null;
    const tracks: Fighter["tracks"] = {};
    for (const trackId of kind.tracks) {
      const v = raw.tracks[trackId];
      const ticked = trackOf(s, trackId)?.kind === "ticked";
      if (!v || !isInt(v.max, 1, ticked ? MAX_TICKED_BOXES : 99) || !isInt(v.current, 0, ticked ? 2 ** v.max - 1 : v.max)) return null;
      tracks[trackId] = { current: v.current, max: v.max };
    }
    const fighter: Fighter = { id, name, kind: kind.id, tracks };
    if (raw.side === "ally" || raw.side === "owned") fighter.side = raw.side;
    const owner = str(raw.owner, 80);
    if (fighter.side === "owned" && owner) fighter.owner = owner;
    const zone = str(raw.zone, MAX_ZONE);
    if (zone) fighter.zone = zone;
    who.push(fighter);
  }
  const order = f.order.map((o: unknown) => str(o, MAX_NAME));
  if (order.some((o: string | null) => o === null) || order.length > MAX_ORDER) return null;
  const turn = f.turn === null || f.turn === undefined ? null : str(f.turn, MAX_NAME);
  if (f.turn && turn === null) return null;
  const fight: Fight = { round: f.round, turn, order, who };
  if (s.order.kind === "score") {
    const max = s.order.max;
    const scores: { name: string; score: number }[] = [];
    for (const raw of Array.isArray(f.scores) ? f.scores : []) {
      const name = str(raw?.name, MAX_NAME);
      if (!name || !isInt(raw.score, 0, max) || scores.length >= MAX_FIGHTERS) return null;
      if (!scores.some((x) => same(x.name, name))) scores.push({ name, score: raw.score });
    }
    fight.scores = scores;
    fight.pass = isInt(f.pass, 1, 99) ? f.pass : 1;
    fight.acted = (Array.isArray(f.acted) ? f.acted : []).map((a: unknown) => str(a, MAX_NAME)).filter((a: string | null): a is string => a !== null).slice(0, MAX_FIGHTERS);
    fight.first = str(f.first, MAX_NAME);
    if (f.fresh === true) fight.fresh = true;
    fight.order = [];
  }
  if (s.zones && f.zones && typeof f.zones === "object" && !Array.isArray(f.zones)) {
    const zones: Record<string, string> = {};
    for (const [name, zone] of Object.entries(f.zones).slice(0, 40)) {
      const z = str(zone, MAX_ZONE);
      if (str(name, 80) && z) zones[name] = z;
    }
    if (Object.keys(zones).length) fight.zones = zones;
  }
  return fight;
}

/** A board read from a file anyone could have edited; null when it is not one. */
function cleanBoard(raw: any, s: SceneDef): Board | null {
  if (!raw || typeof raw !== "object") return null;
  if (raw.format === undefined) return fromOldBoard(raw, s);
  if (raw.format !== 2) return null;
  const b = emptyBoard(s);
  if (raw.fight !== null && raw.fight !== undefined) {
    b.fight = cleanFight(raw.fight, s);
    if (!b.fight) return null;
  }
  if (!Array.isArray(raw.tags) || raw.tags.length > MAX_TAGS) return null;
  for (const t of raw.tags) {
    const kind = typeof t?.kind === "string" ? tagKindOf(s, t.kind) : undefined;
    const text = kind ? str(t.text, kind.length) : null;
    const on = cleanOn(t?.on, b.fight);
    if (!kind || !text) return null;
    // A tag on a fighter who is gone, or doubled, is dropped; the rest of the board is still good.
    if (on === undefined) continue;
    // So is one that lies where its kind cannot lie.
    const place = on === null ? "scene" : "zone" in on ? "zone" : "fighter";
    if (!kind.owners.includes(place) || (place === "zone" && !s.zones)) continue;
    const tag: Tag = { kind: kind.id, text, on };
    if (kind.counts && isInt(t.count, 1, kind.counts.max)) tag.count = t.count;
    if (kind.hide && t.hidden === true) tag.hidden = true;
    // (A hidden one and one the players put there themselves may have the same words.)
    if (b.tags.some((x) => x.kind === kind.id && sameOn(x.on, on) && same(x.text, text) && !!x.hidden === !!tag.hidden)) continue;
    b.tags.push(tag);
  }
  if (raw.counters && typeof raw.counters === "object") {
    for (const c of s.counters ?? []) {
      const r = counterRange(c);
      if (isInt(raw.counters[c.id], r.min, r.max)) b.counters[c.id] = raw.counters[c.id];
    }
  }
  const revealed = (Array.isArray(raw.revealed) ? raw.revealed : []).filter((id: unknown) => (s.counters ?? []).some((c) => c.gmKept && c.id === id));
  if (revealed.length) b.revealed = [...new Set<string>(revealed)];
  return b;
}

/**
 * The board in the campaign folder. Never throws: a missing file is an empty board, a broken one is set aside.
 * A game without scenes has no board, and the file is left alone.
 */
export function loadBoard(campaignDir: string, scene: SceneDef | null | undefined): Board {
  if (!scene) return emptyBoard();
  const file = path.join(campaignDir, FIGHT_FILE);
  try {
    if (!fs.existsSync(file)) return emptyBoard(scene);
    // A real board is a few kilobytes; anything huge is not one.
    if (fs.statSync(file).size <= 256 * 1024) {
      const board = cleanBoard(JSON.parse(fs.readFileSync(file, "utf8")), scene);
      if (board) return board;
    }
  } catch {
    // Falls through: set aside below.
  }
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    fs.renameSync(file, path.join(campaignDir, `fight.broken-${stamp}.json`));
  } catch (e) {
    console.error("Could not set the broken fight.json aside:", e);
  }
  return emptyBoard(scene);
}

/** Writes fight.json: first fight.json.tmp, then renamed over it. Throws when that fails. */
export function saveBoard(campaignDir: string, board: Board): void {
  const file = path.join(campaignDir, FIGHT_FILE);
  const tmp = `${file}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(board, null, 2));
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}

/** The fight is over: it leaves the screen with the tags on its opponents. Everything else stays. */
export function withoutFight(board: Board): Board {
  return { ...board, fight: null, tags: board.tags.filter((t) => !(t.on && "fighter" in t.on)) };
}

/** True when anything is on the board: a fight, a tag, or a counter that is not where it starts. */
export function hasAnything(board: Board, scene: SceneDef | null | undefined): boolean {
  if (board.fight || board.tags.length) return true;
  return (scene?.counters ?? []).some((c) => (board.counters[c.id] ?? counterRange(c).start) !== counterRange(c).start);
}

/**
 * The board as the players may see it: without the tags the Game Master keeps from them and without the Game
 * Master's own counters, unless revealed. Everything sent to a window goes through here.
 */
export function forPlayers(board: Board, scene: SceneDef | null | undefined): Board {
  const counters: Record<string, number> = {};
  for (const c of scene?.counters ?? []) {
    if (c.gmKept && !board.revealed?.includes(c.id)) continue;
    if (board.counters[c.id] !== undefined) counters[c.id] = board.counters[c.id];
  }
  const out: Board = { format: 2, fight: board.fight, tags: board.tags.filter((t) => !t.hidden), counters };
  if (board.revealed?.length) out.revealed = board.revealed;
  return out;
}
