// The fight on the players' screen (fight.json in the campaign folder): the opponents and what is counted on them,
// the order of action, whose turn it is, and the short notes ("tags": conditions, aspects) on fighters, zones and
// the scene, with the scene's counters. What all of these are called and which there are comes from the game's
// pack (shared\scene.ts). The GM changes the board with start_fight / update_fight / end_fight, the players with
// clicks. The heroes' own numbers are not here: they stay in party.md.
import fs from "node:fs";
import path from "node:path";
import {
  amountArg,
  MAX_TICKED_BOXES,
  tickedText,
  withTick,
  awaitsScores,
  counterRange,
  isDown,
  kindOf,
  listWords,
  same,
  sameOn,
  scoreOrder,
  startArg,
  tagKindOf,
  trackOf,
  type Board,
  type Fight,
  type FightClick,
  type Fighter,
  type SceneDef,
  type Tag,
  type TagKindDef,
  type TagOn,
  type TrackDef,
} from "../../shared/scene.ts";
import type { Untold } from "./untold.ts";

export const FIGHT_FILE = "fight.json";

export type GmFightCall = { op: "start"; args: unknown } | { op: "update"; args: unknown } | { op: "end"; args: unknown };

const MAX_FIGHTERS = 30;
const MAX_NAME = 40;
const MAX_ORDER = 20;
const MAX_ZONE = 30;
const MAX_TAGS = 200;

const lower = (s: string) => s.toLowerCase();
/** "No fight is on screen; start one with start_fight." */
export const noFight = (s: SceneDef) => `No ${lower(s.words.title)} is on screen; start one with start_fight.`;

export function emptyBoard(scene?: SceneDef | null): Board {
  const counters: Record<string, number> = {};
  for (const c of scene?.counters ?? []) counters[c.id] = counterRange(c).start;
  return { format: 2, fight: null, tags: [], counters };
}

const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;
const str = (s: unknown, max: number): string | null => (typeof s === "string" && s.trim().length > 0 && s.trim().length <= max ? s.trim() : null);
const clone = (b: Board): Board => structuredClone(b);
const orList = (list: string[]) => (list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} or ${list.at(-1)}`);
const hasCount = (s: SceneDef, kindId: string) => (kindOf(s, kindId)?.tracks ?? []).some((t) => trackOf(s, t)?.kind === "count");

function slug(name: string): string {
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
function cleanTexts(raw: unknown, kind: TagKindDef): string[] | null {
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

// ---------- finding fighters ----------

function findFighter(fight: Fight, q: string): Fighter | undefined {
  return fight.who.find((f) => same(f.id, q)) ?? fight.who.find((f) => same(f.name, q));
}

function knownNames(fight: Fight | null, names: string[]): string {
  const all = [...(fight?.who.map((f) => f.name) ?? []), ...names];
  return all.length ? all.join(", ") : "nobody";
}

function unknownFighter(s: SceneDef, fight: Fight, q: string): string {
  return `No ${s.words.one} called "${q}" is in the ${lower(s.words.title)}. The ${s.words.many} are: ${fight.who.map((f) => f.name).join(", ") || "none"}.`;
}

/** A fighter by name: an opponent, or a hero or companion by the party's spelling. */
function findWho(board: Board, q: string, names: string[]): { on: TagOn & object; name: string } | null {
  const fighter = board.fight ? findFighter(board.fight, q) : undefined;
  if (fighter) return { on: { fighter: fighter.id }, name: fighter.name };
  const hero = names.find((n) => same(n, q)) ?? storedHero(board, q);
  return hero ? { on: { hero }, name: hero } : null;
}

/** A hero or companion who is no longer in the party but still has a tag: it can still be taken off. */
function storedHero(board: Board, q: string): string | undefined {
  for (const t of board.tags) if (t.on && "hero" in t.on && same(t.on.hero, q)) return t.on.hero;
  return undefined;
}

const ownerName = (board: Board, on: TagOn): string => {
  if (on === null) return "The scene";
  if ("fighter" in on) return board.fight?.who.find((f) => f.id === on.fighter)?.name ?? on.fighter;
  return "hero" in on ? on.hero : on.zone;
};

const aKind = (kind: TagKindDef) => `${/^[aeiou]/i.test(kind.name) ? "an" : "a"} ${lower(kind.name)}`;
const tagLength = (kind: TagKindDef) => `${/^[aeiou]/i.test(kind.name) ? "An" : "A"} ${lower(kind.name)} is ${kind.length <= 24 ? "a short word or two" : "a short phrase"} (at most ${kind.length} letters).`;

type TagChange = { error: string } | { changed: boolean; name: string; text: string; tag?: Tag };

/** Puts a tag on or takes it off. Returns the error, or whether anything changed. */
function setTag(board: Board, kind: TagKindDef, on: TagOn, raw: unknown, put: boolean, more: { count?: unknown; hidden?: unknown } = {}, player = false): TagChange {
  const text = str(raw, kind.length);
  if (!text) return { error: tagLength(kind) };
  const name = ownerName(board, on);
  // Hero tags are kept under the party's spelling.
  // For a player a hidden tag is not there: not found, not counted, not touched. One of the same words may lie beside it.
  const seen = (t: Tag) => t.kind === kind.id && sameOn(t.on, on) && !(player && t.hidden);
  const mine = (t: Tag) => seen(t) && same(t.text, text);
  const at = board.tags.findIndex(mine);
  const stored = at === -1 ? text : board.tags[at].text;
  let changed = false;
  if (put) {
    if (more.count !== undefined && !(kind.counts && isInt(more.count, 0, kind.counts.max))) return { error: kind.counts ? `count is a whole number from 0 to ${kind.counts.max}.` : `${kind.name}: these have no count.` };
    if (more.hidden !== undefined && !(kind.hide && typeof more.hidden === "boolean")) return { error: kind.hide ? "hidden is true or false." : `${kind.name}: these cannot be hidden.` };
    let tag: Tag;
    if (at === -1) {
      if (board.tags.filter(seen).length >= kind.per) return { error: `${name} already has ${kind.per} ${kind.plural}; take one off first.` };
      if (board.tags.length >= MAX_TAGS) return { error: `At most ${MAX_TAGS} ${kind.plural} fit on the screen.` };
      tag = { kind: kind.id, text, on };
      if (kind.counts?.start !== undefined && more.count === undefined) tag.count = kind.counts.start;
      board.tags.push(tag);
      changed = true;
    } else {
      tag = board.tags[at];
    }
    if (more.count !== undefined && (tag.count ?? 0) !== more.count) {
      if (more.count) tag.count = more.count as number;
      else delete tag.count;
      changed = true;
    }
    // One that is gone when used up cannot be put on already used up.
    if (kind.counts?.gone && !tag.count) return { error: `${kind.name}: one with no ${kind.counts.name} left is not there; take it off instead.` };
    if (more.hidden !== undefined && !!tag.hidden !== more.hidden) {
      if (more.hidden) tag.hidden = true;
      else delete tag.hidden;
      changed = true;
    }
    // Shown by the Game Master, it takes the place of one the players put beside it.
    if (!player && !tag.hidden) board.tags = board.tags.filter((t) => t === tag || !mine(t));
    return { changed, name, text: stored, tag };
  }
  if (at !== -1) {
    if (player) board.tags.splice(at, 1);
    else board.tags = board.tags.filter((t) => !mine(t));
    changed = true;
  }
  return { changed, name, text: stored };
}

// ---------- the GM's tools ----------

/**
 * What the game calls a player's character, one and several ("hero", "heroes"; Shadowrun: "runner"), for what the
 * Game Master reads. Lemuria's words when left out.
 */
export interface PartyWords {
  character: string;
  characters: string;
}
export const HERO_WORDS: PartyWords = { character: "hero", characters: "heroes" };
/** "a hero", "an investigator" */
const aWord = (w: string) => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`;
const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

function makeFighters(s: SceneDef, board: Board, args: unknown, names: string[], party: PartyWords = HERO_WORDS): { who: Fighter[]; tags: Tag[] } | { error: string } {
  const w = s.words;
  if (!Array.isArray(args)) return { error: `${w.many} must be a list.` };
  const existing = board.fight?.who ?? [];
  const out: Fighter[] = [];
  const tags: Tag[] = [];
  const taken = [...existing];
  for (const a of args as any[]) {
    const base = str(a?.name, MAX_NAME);
    if (!base) return { error: `Each ${w.one} needs a name of at most ${MAX_NAME} letters.` };
    const kind = typeof a.kind === "string" ? kindOf(s, a.kind) : undefined;
    if (!kind) return { error: `${base}: kind must be ${orList(s.kinds.map((k) => k.id))}.` };
    const starts: { kind: TagKindDef; texts: string[] }[] = [];
    for (const tk of s.tags) {
      if (!tk.start || !tk.owners.includes("fighter")) continue;
      const texts = cleanTexts(a[tk.start] ?? [], tk);
      if (!texts) return { error: `${base}: ${tk.start} must be ${tk.length <= 24 ? "short words" : "short"} (at most ${tk.length} letters each).` };
      starts.push({ kind: tk, texts });
    }
    let name = base;
    for (let n = 2; taken.some((f) => same(f.name, name)); n++) name = `${base} ${n}`;
    let id = slug(base);
    const stem = id;
    for (let n = 2; taken.some((f) => f.id === id); n++) id = `${stem}-${n}`;
    const tracks: Fighter["tracks"] = {};
    for (const trackId of kind.tracks) {
      const def = trackOf(s, trackId)!;
      const v = a[startArg(def)];
      if (!isInt(v, 1, def.max)) {
        if (def.kind === "count") return { error: `${base} are ${kind.id}: give ${startArg(def)}, how many of them there are (1 to ${def.max}).` };
        return { error: `${base} ${hasCount(s, kind.id) ? "are" : "is a"} ${kind.id}: give ${startArg(def)} (1 to ${def.max}).` };
      }
      tracks[trackId] = def.kind === "boxes" || def.kind === "ticked" ? { current: 0, max: v } : { current: v, max: v };
    }
    const fighter: Fighter = { id, name, kind: kind.id, tracks };
    if (s.sides && a.side !== undefined && a.side !== "opponent") {
      if (a.side !== "ally" && a.side !== "owned") return { error: `${base}: side must be opponent, ally or owned.` };
      fighter.side = a.side;
      if (a.side === "owned") {
        const owner = typeof a.owner === "string" ? names.find((n) => same(n, a.owner)) : undefined;
        if (!owner) return { error: `${base}: an owned ${w.one} needs owner, the name of ${aWord(party.character)} or companion (${names.join(", ") || "none are known"}).` };
        fighter.owner = owner;
      }
    }
    if (s.zones && a.zone !== undefined) {
      const zone = str(a.zone, MAX_ZONE);
      if (!zone) return { error: `${base}: zone is a name of at most ${MAX_ZONE} letters.` };
      fighter.zone = zone;
    }
    out.push(fighter);
    taken.push(fighter);
    for (const st of starts) for (const text of st.texts) tags.push({ kind: st.kind.id, text, on: { fighter: id }, ...(st.kind.counts?.start !== undefined ? { count: st.kind.counts.start } : {}) });
  }
  if (taken.length > MAX_FIGHTERS) return { error: `At most ${MAX_FIGHTERS} ${w.many} fit on the screen.` };
  return { who: out, tags };
}

function cleanOrder(raw: unknown): string[] | { error: string } {
  if (!Array.isArray(raw) || raw.length > MAX_ORDER) return { error: `order is a list of at most ${MAX_ORDER} names.` };
  const out: string[] = [];
  for (const o of raw) {
    const s = str(o, MAX_NAME);
    if (!s) return { error: `Each name in order has at most ${MAX_NAME} letters.` };
    out.push(s);
  }
  return out;
}

/** The next to act by score this pass: above zero and not yet acted; null when the pass is over. */
function nextByScore(fight: Fight): string | null {
  return scoreOrder(fight).find((x) => x.score > 0 && !x.acted)?.name ?? null;
}

const NO_ORDER = "There is no order of action to pass the turn along; give order.";
const NO_SCORES = "Nobody has a score to pass the turn along; give scores.";

function advanceTurn(s: SceneDef, fight: Fight): string | null {
  if (s.order.kind === "score") {
    if (!fight.scores?.length) return NO_SCORES;
    if (!awaitsScores(fight)) delete fight.fresh;
    if (fight.turn !== null && !(fight.acted ?? []).some((a) => same(a, fight.turn!))) fight.acted = [...(fight.acted ?? []), fight.turn];
    fight.turn = nextByScore(fight);
    return null;
  }
  if (!fight.order.length) return NO_ORDER;
  const at = fight.turn === null ? -1 : fight.order.findIndex((n) => same(n, fight.turn!));
  if (at === -1) {
    fight.turn = fight.order[0];
    return null;
  }
  if (at + 1 >= fight.order.length) {
    fight.turn = fight.order[0];
    fight.round = Math.min(999, fight.round + 1);
  } else {
    fight.turn = fight.order[at + 1];
  }
  return null;
}

/** The pass is over: everyone loses the pack's number, and those still above zero act again. */
function nextPass(s: SceneDef, fight: Fight): string | null {
  if (s.order.kind !== "score") return "This game has no passes.";
  if (!fight.scores?.length) return NO_SCORES;
  const drop = s.order.drop;
  fight.scores = fight.scores.map((x) => ({ name: x.name, score: Math.max(0, x.score - drop) }));
  fight.pass = Math.min(99, (fight.pass ?? 1) + 1);
  delete fight.fresh;
  fight.acted = [];
  fight.turn = nextByScore(fight);
  return null;
}

/** A new round by score: everyone is at zero and still listed, until new scores are given. */
function newRound(s: SceneDef, fight: Fight): string | null {
  if (s.order.kind !== "score") return "This game's rounds follow the order; use next_turn.";
  fight.round = Math.min(999, fight.round + 1);
  fight.pass = 1;
  fight.acted = [];
  fight.first = null;
  fight.scores = (fight.scores ?? []).map((x) => ({ name: x.name, score: 0 }));
  fight.turn = null;
  fight.fresh = true;
  return null;
}

/** Removed fighters leave the order; if it was one of their turns, it passes to the next one still in the order. */
function leaveOrder(s: SceneDef, fight: Fight, removed: Fighter[]): void {
  const gone = (n: string) => removed.some((f) => same(f.name, n) || same(f.id, n));
  if (s.order.kind === "score") {
    fight.scores = (fight.scores ?? []).filter((x) => !gone(x.name));
    fight.acted = (fight.acted ?? []).filter((n) => !gone(n));
    if (fight.first && gone(fight.first)) fight.first = null;
    if (fight.turn !== null && gone(fight.turn)) fight.turn = nextByScore(fight);
    return;
  }
  const old = fight.order;
  fight.order = old.filter((n) => !gone(n));
  if (fight.turn === null || !gone(fight.turn)) return;
  const at = old.findIndex((n) => same(n, fight.turn!));
  if (at === -1) {
    fight.turn = fight.order[0] ?? null;
    return;
  }
  for (let i = 1; i <= old.length; i++) {
    const next = old[(at + i) % old.length];
    if (!gone(next)) {
      // Coming round past the end of the order is a new round, as with next_turn.
      if (at + i >= old.length) fight.round = Math.min(999, fight.round + 1);
      fight.turn = next;
      return;
    }
  }
  fight.turn = null;
}

/** The settings of update_fight that need a fight on screen, in the order the tool lists them. */
function fightOnly(s: SceneDef): string[] {
  const l = listWords(s);
  const changes = s.tracks.flatMap((t) => t.changes.map((c) => c.arg));
  const score = s.order.kind === "score" ? ["scores", "score_changes", "first", "next_pass", "new_round"] : ["order"];
  return [l.add, ...changes, l.remove, ...score, "turn", "next_turn", "round", ...(s.zones ? ["zones"] : [])];
}

/** What can change without a fight on screen, in words: "conditions on heroes and companions". */
function quietWords(s: SceneDef, party: PartyWords = HERO_WORDS): string {
  const parts = s.tags.map((k) => (k.owners.length === 1 && k.owners[0] === "fighter" ? `${k.plural} on ${party.characters} and companions` : k.plural));
  if (s.counters?.length) parts.push("the scene's counters");
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

const TOO_MANY_TAGS = `That is more than fits on the screen (at most ${MAX_TAGS} texts on fighters and the scene together).`;

/** A GM tool call on the board. All or nothing: on any error nothing changes. */
export function applyGmFight(s: SceneDef, board: Board, call: GmFightCall, names: string[], party: PartyWords = HERO_WORDS): { ok: true; board: Board } | { ok: false; error: string } {
  let b = clone(board);
  const args: any = call?.args ?? {};
  const w = s.words;
  const l = listWords(s);
  const title = lower(w.title);
  const scored = s.order.kind === "score";
  if (call?.op === "end") {
    b = withoutFight(b);
    if (args[s.gm.clear] === true) b.tags = [];
    return { ok: true, board: b };
  }
  const errors: string[] = [];
  const list = (v: unknown) => (v === undefined ? [] : Array.isArray(v) ? v : (errors.push("Lists must be lists."), []));

  /** scores, score_changes and first, for start and update. */
  const scores = (fight: Fight) => {
    if (s.order.kind !== "score") return;
    const max = s.order.max;
    for (const x of list(args.scores)) {
      const asked = str(x?.who, MAX_NAME);
      // Only those in the scene have a score, under the name they are known by: a slip of the pen is not a new actor.
      const name = asked ? findWho(b, asked, names)?.name : undefined;
      if (!asked) errors.push(`Each score needs who, a name of at most ${MAX_NAME} letters.`);
      else if (!name) errors.push(`Nobody called "${asked}" is known. Known are: ${knownNames(b.fight, names)}.`);
      else if (!isInt(x.score, 0, max)) errors.push(`score is a whole number from 0 to ${max}.`);
      else {
        // Equal scores act as they were given: a score given again goes to the end.
        const rest = fight.scores!.filter((y) => !same(y.name, name));
        if (rest.length >= MAX_FIGHTERS) errors.push(`At most ${MAX_FIGHTERS} names fit in the order.`);
        else fight.scores = [...rest, { name, score: x.score }];
        delete fight.fresh;
      }
    }
    // Who has left the party is out of the order.
    fight.scores = fight.scores!.filter((y) => findWho(b, y.name, names));
    const known = (q: unknown) => (typeof q === "string" ? (findWho(b, q, names)?.name ?? q) : undefined);
    for (const x of list(args.score_changes)) {
      const who = known(x?.who);
      const entry = who ? fight.scores!.find((y) => same(y.name, who)) : undefined;
      if (entry && isInt(x.by, -max, max) && x.by !== 0) delete fight.fresh;
      if (!entry) errors.push(`"${String(x?.who ?? "")}" has no score yet; give it with scores.`);
      else if (!isInt(x.by, -max, max) || x.by === 0) errors.push(`by is a whole number from -${max} to ${max}, not 0.`);
      else entry.score = Math.max(0, Math.min(max, entry.score + x.by));
    }
    if (args.first !== undefined) {
      if (args.first === "" || args.first === null) fight.first = null;
      else {
        const who = known(args.first);
        const entry = who ? fight.scores!.find((y) => same(y.name, who)) : undefined;
        if (!entry) errors.push(`first: "${String(args.first)}" has no score yet; give it with scores.`);
        else fight.first = entry.name;
      }
    }
  };
  /** zones: where fighters stand. */
  const zones = (fight: Fight) => {
    if (!s.zones) return;
    for (const z of list(args.zones)) {
      const who = typeof z?.who === "string" ? findWho(b, z.who, names) : null;
      const zone = z?.zone === "" ? "" : str(z?.zone, MAX_ZONE);
      if (!who) errors.push(`Nobody called "${String(z?.who ?? "")}" is known. Known are: ${knownNames(b.fight, names)}.`);
      else if (zone === null) errors.push(`zone is a name of at most ${MAX_ZONE} letters, or "" for none.`);
      else if ("fighter" in who.on) {
        const f = fight.who.find((x) => x.id === (who.on as { fighter: string }).fighter)!;
        if (zone) f.zone = zone;
        else delete f.zone;
      } else {
        const all = { ...(fight.zones ?? {}) };
        for (const k of Object.keys(all)) if (same(k, who.name)) delete all[k];
        if (zone) all[who.name] = zone;
        if (Object.keys(all).length) fight.zones = all;
        else delete fight.zones;
      }
    }
  };
  const tags = () => {
    for (const kind of s.tags) {
      const onlyFighters = kind.owners.length === 1 && kind.owners[0] === "fighter";
      const target = (c: any): TagOn | undefined => {
        if (typeof c?.who === "string" && c.who.trim()) {
          const who = kind.owners.includes("fighter") ? findWho(b, c.who, names) : null;
          if (!who) errors.push(kind.owners.includes("fighter") ? `Nobody called "${c.who}" is known. Known are: ${knownNames(b.fight, names)}.` : `${kind.name}: these do not lie on a fighter.`);
          return who ? who.on : undefined;
        }
        if (onlyFighters) {
          errors.push(`Nobody called "${String(c?.who ?? "")}" is known. Known are: ${knownNames(b.fight, names)}.`);
          return undefined;
        }
        if (c?.zone !== undefined) {
          const zone = kind.owners.includes("zone") ? str(c.zone, MAX_ZONE) : null;
          if (!zone) errors.push(kind.owners.includes("zone") ? `zone is a name of at most ${MAX_ZONE} letters.` : `${kind.name}: these do not lie on a zone.`);
          return zone ? { zone } : undefined;
        }
        if (!kind.owners.includes("scene")) {
          errors.push(`${kind.name}: say who or which zone it is on.`);
          return undefined;
        }
        return null;
      };
      for (const [field, put] of [[kind.on, true], [kind.off, false]] as const) {
        for (const c of list(args[field])) {
          const on = target(c);
          if (on === undefined) continue;
          const r = setTag(b, kind, on, c?.[kind.text], put, put ? { count: c?.count, hidden: c?.hidden } : {});
          if ("error" in r) errors.push(r.error);
        }
      }
      if (!kind.counts) continue;
      for (const c of list(args[kind.counts.arg])) {
        const on = target(c);
        if (on === undefined) continue;
        const text = str(c?.[kind.text], kind.length);
        const tag = text ? b.tags.find((t) => t.kind === kind.id && sameOn(t.on, on) && same(t.text, text)) : undefined;
        if (!tag) errors.push(`${ownerName(b, on)} has no ${lower(kind.name)} "${String(c?.[kind.text] ?? "")}".`);
        else if (!isInt(c.by, -kind.counts.max, kind.counts.max) || c.by === 0) errors.push(`by is a whole number from -${kind.counts.max} to ${kind.counts.max}, not 0.`);
        else {
          const count = Math.max(0, Math.min(kind.counts.max, (tag.count ?? 0) + c.by));
          if (count) tag.count = count;
          else if (kind.counts.gone) b.tags = b.tags.filter((t) => t !== tag);
          else delete tag.count;
        }
      }
    }
  };
  const counters = () => {
    for (const c of list(args.counters)) {
      const all = s.counters ?? [];
      const def = all.find((d) => d.id === c?.counter) ?? (typeof c?.counter === "string" ? all.find((d) => same(d.name, c.counter)) : undefined);
      if (!def) {
        errors.push(`counter must be ${orList((s.counters ?? []).map((d) => d.id))}.`);
        continue;
      }
      const r = counterRange(def);
      const now = b.counters[def.id] ?? r.start;
      if (c.to !== undefined && c.by !== undefined) errors.push(`${def.name}: give by (a change) or to (a new number), not both.`);
      else if (c.to !== undefined) {
        if (!isInt(c.to, r.min, r.max)) errors.push(`${def.name}: to is a whole number from ${r.min} to ${r.max}.`);
        else b.counters[def.id] = c.to;
      } else if (c.by !== undefined) {
        if (!isInt(c.by, -999, 999) || c.by === 0) errors.push(`${def.name}: by is a whole number, not 0.`);
        else b.counters[def.id] = Math.max(r.min, Math.min(r.max, now + c.by));
      } else if (c.reveal === undefined) errors.push(`${def.name}: give by (a change) or to (a new number).`);
      if (c.reveal !== undefined) {
        if (!def.gmKept || typeof c.reveal !== "boolean") errors.push(def.gmKept ? "reveal is true or false." : `${def.name} is always shown.`);
        else {
          const shown = new Set(b.revealed ?? []);
          if (c.reveal) shown.add(def.id);
          else shown.delete(def.id);
          if (shown.size) b.revealed = [...shown];
          else delete b.revealed;
        }
      }
    }
  };
  const failed = () => ({ ok: false as const, error: `Nothing was changed. ${[...new Set(errors)].join(" ")}` });

  if (call?.op === "start") {
    const given = args[l.list];
    if (!Array.isArray(given) || given.length === 0) return { ok: false, error: `A ${title} needs at least one ${w.one}.` };
    // A new fight replaces the old one, with the tags on its opponents.
    b = withoutFight(b);
    const made = makeFighters(s, b, given, names, party);
    if ("error" in made) return { ok: false, error: made.error };
    const order = scored || args.order === undefined ? [] : cleanOrder(args.order);
    if ("error" in order) return { ok: false, error: order.error };
    const turn = args.turn === undefined ? (order[0] ?? null) : str(args.turn, MAX_NAME);
    if (args.turn !== undefined && turn === null) return { ok: false, error: `turn is a name of at most ${MAX_NAME} letters.` };
    const round = args.round === undefined ? 1 : args.round;
    if (!isInt(round, 1, 99)) return { ok: false, error: "round is a whole number from 1 to 99." };
    const fight: Fight = { round, turn, order, who: made.who };
    b.fight = fight;
    b.tags.push(...made.tags);
    if (b.tags.length > MAX_TAGS) return { ok: false, error: TOO_MANY_TAGS };
    if (scored) {
      fight.scores = [];
      fight.pass = 1;
      fight.acted = [];
      fight.first = null;
      scores(fight);
      if (args.turn === undefined) fight.turn = nextByScore(fight);
    }
    if (errors.length) return { ok: false, error: [...new Set(errors)].join(" ") };
    return { ok: true, board: b };
  }
  if (call?.op !== "update") return { ok: false, error: "Unknown fight change." };
  const fight = b.fight;
  if (!fight) {
    // Tags on heroes, zones and the scene, and the counters, outlast a fight, so they can change without one; nothing else can.
    const given = (k: string) => args[k] !== undefined && args[k] !== false && !(Array.isArray(args[k]) && args[k].length === 0);
    const needs = fightOnly(s).filter(given);
    const quietly = quietWords(s, party);
    if (needs.length) return { ok: false, error: `No ${title} is on screen${quietly ? `, so only ${quietly} can change now` : ""}. Start a ${title} with start_fight before you change: ${needs.join(", ")}.` };
    const quiet = [...s.tags.flatMap((k) => [k.on, k.off, ...(k.counts ? [k.counts.arg] : [])]), ...(s.counters?.length ? ["counters"] : [])];
    if (!quiet.some(given)) return { ok: false, error: noFight(s) };
    tags();
    counters();
    if (errors.length) return failed();
    return { ok: true, board: b };
  }

  if (args[l.add] !== undefined) {
    const made = makeFighters(s, b, args[l.add], names, party);
    if ("error" in made) errors.push(made.error);
    else {
      fight.who.push(...made.who);
      b.tags.push(...made.tags);
      if (b.tags.length > MAX_TAGS) errors.push(TOO_MANY_TAGS);
    }
  }
  for (const track of s.tracks) {
    for (const change of track.changes) {
      for (const d of list(args[change.arg])) {
        const amount = d?.[amountArg(track)];
        const f = typeof d?.[w.one] === "string" ? findFighter(fight, d[w.one]) : undefined;
        if (!f) errors.push(unknownFighter(s, fight, String(d?.[w.one] ?? "")));
        else if (!f.tracks[track.id]) errors.push(wrongTrack(s, f, track));
        else if (!isInt(amount, 1, track.max)) errors.push(`${change.arg} ${amountArg(track)} is a whole number from 1 to ${track.max}.`);
        else if (track.kind === "ticked") {
          // Which box, counted from 1: it is ticked or cleared, whatever it was.
          const v = f.tracks[track.id];
          if (amount > v.max) errors.push(`${f.name} has ${v.max === 1 ? "one box" : `${v.max} boxes`} of ${track.name}: ${change.arg} box is 1${v.max === 1 ? "" : ` to ${v.max}`}.`);
          else v.current = withTick(v, amount - 1, change.by === 1);
        } else {
          const v = f.tracks[track.id];
          // More can join a group counted by heads than it started with; a pool stays within its most.
          if (track.kind === "count" && change.by > 0) {
            v.current = Math.min(track.max, v.current + change.by * amount);
            v.max = Math.max(v.max, v.current);
          } else v.current = Math.max(0, Math.min(v.max, v.current + change.by * amount));
        }
      }
    }
  }
  tags();
  const removed: Fighter[] = [];
  for (const q of list(args[l.remove])) {
    const f = typeof q === "string" ? findFighter(fight, q) : undefined;
    if (!f) errors.push(unknownFighter(s, fight, String(q)));
    else {
      fight.who = fight.who.filter((x) => x !== f);
      b.tags = b.tags.filter((t) => !(t.on && "fighter" in t.on && t.on.fighter === f.id));
      removed.push(f);
    }
  }
  // By score, a step that already puts the turn on the next one (the turn-holder leaves, a new pass, a new round,
  // new scores) is not followed by next_turn in the same call: nobody loses a turn they did not have.
  let placed = false;
  const held = fight.turn;
  if (removed.length) leaveOrder(s, fight, removed);
  if (scored) {
    if (held !== fight.turn) placed = true;
    // A round the players have already begun is not begun again.
    if (args.new_round === true) {
      const err = awaitsScores(fight) ? null : newRound(s, fight);
      if (err) errors.push(err);
      placed = true;
    }
    if (args.next_pass === true) {
      const err = nextPass(s, fight);
      if (err) errors.push(err);
      placed = true;
    }
    const before = fight.turn;
    scores(fight);
    // New scores at the start of a pass: the highest of them acts.
    if (before === null && !(fight.acted ?? []).length && args.turn === undefined && (args.scores !== undefined || args.score_changes !== undefined || args.first !== undefined)) {
      fight.turn = nextByScore(fight);
      placed = true;
    }
  } else if (args.order !== undefined) {
    const order = cleanOrder(args.order);
    if ("error" in order) errors.push(order.error);
    else fight.order = order;
  }
  zones(fight);
  counters();
  if (args.turn !== undefined) {
    const turn = str(args.turn, MAX_NAME);
    if (!turn) errors.push(`turn is a name of at most ${MAX_NAME} letters.`);
    else fight.turn = turn;
  }
  if (args.next_turn === true && !placed) {
    const err = advanceTurn(s, fight);
    if (err) errors.push(err);
  }
  if (args.round !== undefined) {
    if (!isInt(args.round, 1, 99)) errors.push("round is a whole number from 1 to 99.");
    else fight.round = args.round;
  }
  if (errors.length) return failed();
  return { ok: true, board: b };
}

/** "Goblins are rabble, counted as a group: use fall for those taken out." / "Chief is a tough: use damage for their Lifeblood." */
function wrongTrack(s: SceneDef, f: Fighter, asked: TrackDef): string {
  const own = Object.keys(f.tracks).map((t) => trackOf(s, t)!);
  const count = own.find((t) => t.kind === "count");
  const arg = (t: TrackDef) => t.changes.find((c) => c.by === (t.kind === "boxes" || t.kind === "ticked" ? 1 : -1))?.arg ?? t.changes[0]?.arg;
  if (count && arg(count)) return `${f.name} are ${f.kind}, counted as a group: use ${arg(count)} for those taken out.`;
  const other = own.find((t) => arg(t));
  if (other) return `${f.name} is a ${f.kind}: use ${arg(other)} for their ${other.name}.`;
  return `${f.name} ${count ? "are" : "is a"} ${f.kind} and ${count ? "have" : "has"} no ${asked.name}.`;
}

// ---------- the players' clicks ----------

const NOT_A_CLICK = "Not a click.";

/** A click on the screen. Returns the new board and what to tell the GM, or why not. */
export function applyClick(s: SceneDef, board: Board, click: FightClick, names: string[]): { ok: true; board: Board; untold: Untold[] } | { ok: false; error: string } {
  const b = clone(board);
  const c: any = click;
  const bad = { ok: false as const, error: NOT_A_CLICK };
  if (!c || typeof c !== "object") return bad;
  if (c.op === "tag" || c.op === "tagCount") {
    const kind = typeof c.kind === "string" ? tagKindOf(s, c.kind) : undefined;
    const t = c.target;
    if (!kind || !t || typeof t !== "object") return bad;
    let on: TagOn | undefined;
    if (typeof t.fighter === "string") on = b.fight?.who.some((f) => f.id === t.fighter) && kind.owners.includes("fighter") ? { fighter: t.fighter } : undefined;
    else if (typeof t.hero === "string") {
      const hero = names.find((n) => same(n, t.hero)) ?? (c.op === "tag" && c.on === false ? storedHero(b, t.hero) : undefined);
      on = hero && kind.owners.includes("fighter") ? { hero } : undefined;
    } else if (typeof t.zone === "string") {
      const zone = str(t.zone, MAX_ZONE);
      if (!zone || !kind.owners.includes("zone")) return bad;
      on = { zone };
    } else if (t.scene === true) {
      if (!kind.owners.includes("scene")) return bad;
      on = null;
    } else return bad;
    if (on === undefined) return { ok: false, error: "That fighter is not on the screen." };
    const where = on === null ? "scene" : "zone" in on ? `zone ${on.zone}` : null;
    if (c.op === "tagCount") {
      if ((c.delta !== 1 && c.delta !== -1) || !kind.counts) return bad;
      if (c.delta === 1 && kind.gmGives) return { ok: false, error: `Only the Game Master gives ${aKind(kind)}.` };
      const text = str(c.text, kind.length);
      // A tag the players cannot see cannot be clicked.
      const tag = text ? b.tags.find((x) => x.kind === kind.id && !x.hidden && sameOn(x.on, on!) && same(x.text, text)) : undefined;
      if (!tag) return { ok: false, error: "That is not on the screen any more." };
      const from = tag.count ?? 0;
      const to = Math.max(0, Math.min(kind.counts.max, from + c.delta));
      if (to) tag.count = to;
      else if (kind.counts.gone) b.tags = b.tags.filter((x) => x !== tag);
      else delete tag.count;
      const label = `${tag.text} (${where ?? ownerName(b, on)}) ${kind.counts.name}`;
      return { ok: true, board: b, untold: from === to ? [] : [{ key: `tagcount:${kind.id}:${JSON.stringify(on)}:${lower(tag.text)}`, label, from: String(from), to: String(to), kind: "change" }] };
    }
    if (typeof c.on !== "boolean") return bad;
    if (c.on && kind.gmGives) return { ok: false, error: `Only the Game Master gives ${aKind(kind)}.` };
    // The players cannot touch what is kept from them, and nothing they do tells them it is there.
    const r = setTag(b, kind, on, c.text, c.on, {}, true);
    if ("error" in r) return { ok: false, error: r.error };
    if (!r.changed) return { ok: true, board: b, untold: [] };
    // A state of a fighter reads as "Bear is now stunned"; anything else is named with its kind.
    const plain = kind.owners.length === 1 && !kind.counts;
    const untold: Untold = plain
      ? { key: `cond:${r.name}:${lower(r.text)}`, label: r.name, from: c.on ? "off" : "on", to: c.on ? "on" : "off", kind: "condition" }
      : { key: `tag:${kind.id}:${JSON.stringify(on)}:${lower(r.text)}`, label: `${kind.name} "${r.text}" (${where ?? r.name})`, from: c.on ? "off" : "on", to: c.on ? "on" : "off", kind: "change" };
    return { ok: true, board: b, untold: [untold] };
  }
  if (c.op === "counter") {
    const def = (s.counters ?? []).find((d) => d.id === c.id);
    if (!def || def.gmKept || (c.delta !== 1 && c.delta !== -1)) return bad;
    const r = counterRange(def);
    const from = b.counters[def.id] ?? r.start;
    const to = Math.max(r.min, Math.min(r.max, from + c.delta));
    b.counters[def.id] = to;
    return { ok: true, board: b, untold: from === to ? [] : [{ key: `counter:${def.id}`, label: def.name, from: String(from), to: String(to), kind: "change" }] };
  }
  const fight = b.fight;
  const title = lower(s.words.title);
  // These are shown to the players, so they never name the GM's tools.
  if (!fight) return { ok: false, error: `There is no ${title} on screen.` };
  if (c.op === "nextTurn") {
    const before = { turn: fight.turn, round: fight.round };
    if (advanceTurn(s, fight)) return { ok: false, error: "The GM has not set an order of action yet." };
    const untold: Untold[] = [{ key: "turn", label: "Turn", from: before.turn ?? "nobody", to: fight.turn ?? "nobody", kind: "change" }];
    if (fight.round !== before.round) untold.push({ key: "round", label: "Round", from: String(before.round), to: String(fight.round), kind: "change" });
    return { ok: true, board: b, untold: untold.filter((u) => u.from !== u.to) };
  }
  if (c.op === "nextPass" || c.op === "newRound") {
    const before = { turn: fight.turn, round: fight.round, pass: fight.pass ?? 1 };
    if (s.order.kind !== "score") return bad;
    // A round that has just begun waits for its scores; it is not begun twice.
    if (c.op === "newRound" && awaitsScores(fight)) return { ok: false, error: `The GM has not given this round's ${s.order.name} yet.` };
    if (c.op === "nextPass" ? nextPass(s, fight) : newRound(s, fight)) return { ok: false, error: "The GM has not set an order of action yet." };
    const untold: Untold[] = [];
    if (fight.round !== before.round) untold.push({ key: "round", label: "Round", from: String(before.round), to: String(fight.round), kind: "change" });
    untold.push({ key: "pass", label: "Pass", from: String(before.pass), to: String(fight.pass ?? 1), kind: "change" });
    untold.push({ key: "turn", label: "Turn", from: before.turn ?? "nobody", to: fight.turn ?? "nobody", kind: "change" });
    return { ok: true, board: b, untold: untold.filter((u) => u.from !== u.to) };
  }
  if (c.op === "score") {
    if (s.order.kind !== "score" || (c.delta !== 1 && c.delta !== -1)) return bad;
    const entry = typeof c.name === "string" ? fight.scores?.find((x) => same(x.name, c.name)) : undefined;
    if (!entry) return { ok: false, error: "That name is not in the order any more." };
    const from = entry.score;
    entry.score = Math.max(0, Math.min(s.order.max, from + c.delta));
    return { ok: true, board: b, untold: from === entry.score ? [] : [{ key: `score:${lower(entry.name)}`, label: `${entry.name} ${s.order.name}`, from: String(from), to: String(entry.score), kind: "change" }] };
  }
  if (c.op === "track") {
    if (c.delta !== 1 && c.delta !== -1) return bad;
    const f = fight.who.find((x) => x.id === c.id);
    if (!f) return { ok: false, error: `That ${s.words.one} is not in the ${title} any more.` };
    const def = typeof c.track === "string" ? trackOf(s, c.track) : undefined;
    const v = def ? f.tracks[def.id] : undefined;
    if (!def || !v) return bad;
    if ((def.kind === "ticked") !== (c.box !== undefined)) return bad;
    if (def.kind === "ticked" && !isInt(c.box, 0, v.max - 1)) return bad;
    const show = (n: number) => (def.kind === "count" ? String(n) : def.kind === "ticked" ? tickedText(def, { current: n, max: v.max }) : `${n}/${v.max}`);
    const from = show(v.current);
    v.current = def.kind === "ticked" ? withTick(v, c.box!, c.delta === 1) : Math.max(0, Math.min(v.max, v.current + c.delta));
    const to = show(v.current);
    const label = def.kind === "count" ? `${f.name} standing` : `${f.name} ${def.name}`;
    return { ok: true, board: b, untold: from === to ? [] : [{ key: `foe:${f.id}:${def.id}`, label, from, to, kind: "change" }] };
  }
  return bad;
}

// ---------- telling the GM ----------

/** "Off Balance ×1"; where several kinds of tag can lie in the same place, all but the first are named: "Off Balance [boost] ×1". */
const tagTextOf = (s: SceneDef) => (t: Tag) => {
  const place = t.on === null ? "scene" : "zone" in t.on ? "zone" : "fighter";
  const first = s.tags.find((k) => k.owners.includes(place));
  const kind = first && first.id !== t.kind ? tagKindOf(s, t.kind) : undefined;
  return `${t.text}${kind ? ` [${lower(kind.name)}]` : ""}${t.count ? ` ×${t.count}` : ""}${t.hidden ? " (hidden)" : ""}`;
};

function fighterText(s: SceneDef, board: Board, f: Fighter): string {
  const tags = board.tags.filter((t) => t.on && "fighter" in t.on && t.on.fighter === f.id);
  const cond = tags.length ? ` (${tags.map(tagTextOf(s)).join(", ")})` : "";
  const notes = [f.side === "ally" ? "ally" : f.side === "owned" ? `${f.owner ?? "a player"}'s` : "", f.zone ? `in ${f.zone}` : ""].filter(Boolean);
  const name = notes.length ? `${f.name} [${notes.join(", ")}]` : f.name;
  if (isDown(s, f)) return `${name} down${cond}`;
  const tracks = Object.entries(f.tracks).map(([trackId, v]) => {
    const def = trackOf(s, trackId)!;
    if (def.kind === "ticked") return `${def.name} ${tickedText(def, v)}`;
    return def.kind === "count" ? `${v.current} of ${v.max} standing` : `${def.name} ${v.current}/${v.max}`;
  });
  return `${name}${tracks.length ? ` ${tracks.join(", ")}` : ""}${cond}`;
}

/** The heroes and companions with a tag or a zone: "Wolf Poisoned", "Bear [in Roof] Stunned, Prone". */
function heroParts(s: SceneDef, board: Board): string[] {
  const names: string[] = [];
  for (const t of board.tags) if (t.on && "hero" in t.on && !names.some((n) => same(n, (t.on as { hero: string }).hero))) names.push(t.on.hero);
  for (const n of Object.keys(board.fight?.zones ?? {})) if (!names.some((x) => same(x, n))) names.push(n);
  return names.map((name) => {
    const tags = board.tags.filter((t) => t.on && "hero" in t.on && same(t.on.hero, name));
    const zoneKey = Object.keys(board.fight?.zones ?? {}).find((k) => same(k, name));
    const zone = zoneKey ? ` [in ${board.fight!.zones![zoneKey]}]` : "";
    return `${name}${zone}${tags.length ? ` ${tags.map(tagTextOf(s)).join(", ")}` : ""}`;
  });
}

/** What lies on the scene and its zones, and the counters that are not where they start. */
function sceneParts(s: SceneDef, board: Board, all = true): string[] {
  const out: string[] = [];
  const scene = board.tags.filter((t) => t.on === null);
  const tagText = tagTextOf(s);
  if (scene.length) out.push(`Scene: ${scene.map(tagText).join(", ")}`);
  const zones: string[] = [];
  for (const t of board.tags) if (t.on && "zone" in t.on && !zones.some((z) => same(z, (t.on as { zone: string }).zone))) zones.push(t.on.zone);
  for (const zone of zones) out.push(`Zone ${zone}: ${board.tags.filter((t) => t.on && "zone" in t.on && same(t.on.zone, zone)).map(tagText).join(", ")}`);
  for (const c of s.counters ?? []) {
    const r = counterRange(c);
    const v = board.counters[c.id] ?? r.start;
    if (v === r.start && !(all && c.gmKept)) continue;
    out.push(`${c.name} ${v}${c.gmKept ? (board.revealed?.includes(c.id) ? " (shown to the players)" : " (kept from the players)") : ""}`);
  }
  return out;
}

/** What stays on screen outside a fight, "Wolf Poisoned; Bear Stunned, Prone"; null when there is nothing. */
export function describeStaying(s: SceneDef, board: Board): string | null {
  const quiet = { ...board, fight: null };
  const parts = [...heroParts(s, quiet), ...sceneParts(s, quiet, false)];
  return parts.length ? parts.join("; ") : null;
}

/** The whole board in a few plain sentences, for the GM. */
export function describeBoard(s: SceneDef, board: Board, party: PartyWords = HERO_WORDS): string {
  const heroes = heroParts(s, board);
  const heroText = heroes.length ? ` ${capital(party.characters)}: ${heroes.join("; ")}.` : "";
  const sceneText = sceneParts(s, board, !!board.fight)
    .map((p) => ` ${p}.`)
    .join("");
  const f = board.fight;
  const title = s.words.title;
  if (!f) return `No ${lower(title)} on screen.${heroText}${sceneText}`;
  const pass = s.order.kind === "score" ? `, pass ${f.pass ?? 1}` : "";
  const head = `${title}, round ${f.round}${pass}${f.turn ? `, turn: ${f.turn}` : ""}.`;
  let order = f.order.length ? ` Order: ${f.order.join(", ")}.` : "";
  if (s.order.kind === "score") {
    const drop = s.order.drop;
    const list = scoreOrder(f).map((x) => `${x.name} ${x.score}${x.first ? " (goes first)" : ""}${x.acted ? " (acted)" : ""}`);
    order = list.length ? ` ${s.order.name}: ${list.join(", ")}.` : ` No ${lower(s.order.name)} given yet.`;
    if (list.length && !f.turn) order += scoreOrder(f).some((x) => x.score > 0 && !x.acted) ? "" : awaitsScores(f) ? " A new round: give scores." : scoreOrder(f).some((x) => x.score > drop) ? " The pass is over: next_pass." : " The round is over: new_round, then scores.";
  }
  const who = f.who.length ? ` ${f.who.map((x) => fighterText(s, board, x)).join("; ")}.` : ` No ${s.words.many} left.`;
  return head + order + who + heroText + sceneText;
}
