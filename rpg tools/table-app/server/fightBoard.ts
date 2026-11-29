// The fight on the players' screen (fight.json in the campaign folder): the foes and their
// wounds, the order of action, whose turn it is, and conditions on foes and heroes. The GM
// changes it with start_fight / update_fight / end_fight, the players with clicks. The heroes'
// Lifeblood and Hero Points are not here: they stay in party.md.
import fs from "node:fs";
import path from "node:path";
import type { Board, Fight, FightClick, Foe, FoeKind } from "../shared/protocol.ts";
import type { Untold } from "./untold.ts";

export const FIGHT_FILE = "fight.json";

export interface FoeArgs {
  name: string;
  kind: FoeKind;
  count?: number;
  lifeblood?: number;
  conditions?: string[];
}
export interface StartFightArgs {
  foes: FoeArgs[];
  order?: string[];
  turn?: string;
  round?: number;
}
export interface UpdateFightArgs {
  add_foes?: FoeArgs[];
  damage?: { foe: string; amount: number }[];
  heal?: { foe: string; amount: number }[];
  fall?: { foe: string; count: number }[];
  remove_foes?: string[];
  conditions_on?: { who: string; condition: string }[];
  conditions_off?: { who: string; condition: string }[];
  order?: string[];
  turn?: string;
  next_turn?: boolean;
  round?: number;
}
export interface EndFightArgs {
  clear_hero_conditions?: boolean;
}
export type GmFightCall = { op: "start"; args: StartFightArgs } | { op: "update"; args: UpdateFightArgs } | { op: "end"; args: EndFightArgs };

const MAX_FOES = 30;
const MAX_CONDITIONS = 6;
const MAX_CONDITION_LENGTH = 24;
const MAX_NAME = 40;
const MAX_ORDER = 20;
const KINDS: readonly FoeKind[] = ["rabble", "tough", "villain"];
export const NO_FIGHT = "No fight is on screen; start one with start_fight.";

export function emptyBoard(): Board {
  return { fight: null, heroConditions: {} };
}

const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;
const str = (s: unknown, max: number): string | null => (typeof s === "string" && s.trim().length > 0 && s.trim().length <= max ? s.trim() : null);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const clone = (b: Board): Board => structuredClone(b);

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

function cleanConditions(raw: unknown): string[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return null;
  const out: string[] = [];
  for (const c of raw) {
    const s = str(c, MAX_CONDITION_LENGTH);
    if (s === null) return null;
    if (!out.some((o) => same(o, s))) out.push(s);
  }
  return out.slice(0, MAX_CONDITIONS);
}

function cleanFoe(raw: any): Foe | null {
  if (!raw || typeof raw !== "object") return null;
  const id = str(raw.id, 60);
  const name = str(raw.name, MAX_NAME + 4);
  const conditions = cleanConditions(raw.conditions);
  if (!id || !name || !KINDS.includes(raw.kind) || !conditions) return null;
  if (raw.kind === "rabble") {
    if (!isInt(raw.start, 1, 60) || !isInt(raw.count, 0, raw.start)) return null;
    return { id, name, kind: "rabble", count: raw.count, start: raw.start, conditions };
  }
  const lb = raw.lifeblood;
  if (!lb || !isInt(lb.max, 1, 99) || !isInt(lb.current, 0, lb.max)) return null;
  return { id, name, kind: raw.kind, lifeblood: { current: lb.current, max: lb.max }, conditions };
}

/** A board read from a file anyone could have edited; null when it is not one. */
function cleanBoard(raw: any): Board | null {
  if (!raw || typeof raw !== "object") return null;
  const heroConditions: Record<string, string[]> = {};
  if (raw.heroConditions !== undefined) {
    if (!raw.heroConditions || typeof raw.heroConditions !== "object" || Array.isArray(raw.heroConditions)) return null;
    for (const [name, list] of Object.entries(raw.heroConditions)) {
      const conditions = cleanConditions(list);
      if (!str(name, 80) || !conditions) return null;
      if (conditions.length) heroConditions[name] = conditions;
    }
  }
  if (raw.fight === null || raw.fight === undefined) return { fight: null, heroConditions };
  const f = raw.fight;
  if (typeof f !== "object" || !isInt(f.round, 1, 999) || !Array.isArray(f.foes) || f.foes.length > MAX_FOES || !Array.isArray(f.order)) return null;
  const foes = f.foes.map(cleanFoe);
  if (foes.some((x: Foe | null) => x === null)) return null;
  const order = f.order.map((o: unknown) => str(o, MAX_NAME));
  if (order.some((o: string | null) => o === null) || order.length > MAX_ORDER) return null;
  const turn = f.turn === null || f.turn === undefined ? null : str(f.turn, MAX_NAME);
  if (f.turn && turn === null) return null;
  return { fight: { round: f.round, turn, order, foes }, heroConditions };
}

/** The board in the campaign folder. Never throws: a missing file is an empty board, a broken one is set aside. */
export function loadBoard(campaignDir: string): Board {
  const file = path.join(campaignDir, FIGHT_FILE);
  try {
    if (!fs.existsSync(file)) return emptyBoard();
    // A real board is a few kilobytes; anything huge is not one.
    if (fs.statSync(file).size <= 256 * 1024) {
      const board = cleanBoard(JSON.parse(fs.readFileSync(file, "utf8")));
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
  return emptyBoard();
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

// ---------- finding fighters ----------

function findFoe(fight: Fight, q: string): Foe | undefined {
  return fight.foes.find((f) => same(f.id, q)) ?? fight.foes.find((f) => same(f.name, q));
}

function knownNames(fight: Fight | null, names: string[]): string {
  const all = [...(fight?.foes.map((f) => f.name) ?? []), ...names];
  return all.length ? all.join(", ") : "nobody";
}

function unknownFoe(fight: Fight, q: string): string {
  return `No foe called "${q}" is in the fight. The foes are: ${fight.foes.map((f) => f.name).join(", ") || "none"}.`;
}

/** A fighter for a condition: a foe, or a hero or companion by the party's spelling. */
type Who = { foe: Foe } | { hero: string };

function findWho(board: Board, q: string, names: string[]): Who | null {
  const foe = board.fight ? findFoe(board.fight, q) : undefined;
  if (foe) return { foe };
  const hero = names.find((n) => same(n, q));
  return hero ? { hero } : null;
}

function heroList(board: Board, hero: string): string[] {
  const key = Object.keys(board.heroConditions).find((k) => same(k, hero));
  const list = key ? board.heroConditions[key] : [];
  if (key && key !== hero) delete board.heroConditions[key];
  board.heroConditions[hero] = list;
  return list;
}

/** Sets a condition on or off. Returns the error, or whether anything changed. */
function setCondition(board: Board, who: Who, raw: unknown, on: boolean): { error: string } | { changed: boolean; name: string; condition: string } {
  const condition = str(raw, MAX_CONDITION_LENGTH);
  if (!condition) return { error: `A condition is a short word or two (at most ${MAX_CONDITION_LENGTH} letters).` };
  const name = "foe" in who ? who.foe.name : who.hero;
  const list = "foe" in who ? who.foe.conditions : heroList(board, who.hero);
  const at = list.findIndex((c) => same(c, condition));
  const stored = at === -1 ? condition : list[at];
  let changed = false;
  if (on && at === -1) {
    if (list.length >= MAX_CONDITIONS) return { error: `${name} already has ${MAX_CONDITIONS} conditions; take one off first.` };
    list.push(condition);
    changed = true;
  } else if (!on && at !== -1) {
    list.splice(at, 1);
    changed = true;
  }
  if ("hero" in who && list.length === 0) delete board.heroConditions[who.hero];
  return { changed, name, condition: stored };
}

// ---------- the GM's tools ----------

function makeFoes(existing: Foe[], args: unknown): { foes: Foe[] } | { error: string } {
  if (!Array.isArray(args)) return { error: "foes must be a list." };
  const out: Foe[] = [];
  const taken = [...existing];
  for (const a of args as any[]) {
    const base = str(a?.name, MAX_NAME);
    if (!base) return { error: `Each foe needs a name of at most ${MAX_NAME} letters.` };
    if (!KINDS.includes(a.kind)) return { error: `${base}: kind must be rabble, tough or villain.` };
    const conditions = cleanConditions(a.conditions ?? []);
    if (!conditions) return { error: `${base}: conditions must be short words (at most ${MAX_CONDITION_LENGTH} letters each).` };
    let name = base;
    for (let n = 2; taken.some((f) => same(f.name, name)); n++) name = `${base} ${n}`;
    let id = slug(base);
    const stem = id;
    for (let n = 2; taken.some((f) => f.id === id); n++) id = `${stem}-${n}`;
    let foe: Foe;
    if (a.kind === "rabble") {
      if (!isInt(a.count, 1, 60)) return { error: `${base} are rabble: give count, how many of them there are (1 to 60).` };
      foe = { id, name, kind: "rabble", count: a.count, start: a.count, conditions };
    } else {
      if (!isInt(a.lifeblood, 1, 99)) return { error: `${base} is a ${a.kind}: give lifeblood (1 to 99).` };
      foe = { id, name, kind: a.kind, lifeblood: { current: a.lifeblood, max: a.lifeblood }, conditions };
    }
    out.push(foe);
    taken.push(foe);
  }
  if (taken.length > MAX_FOES) return { error: `At most ${MAX_FOES} foes fit on the screen.` };
  return { foes: out };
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

function advanceTurn(fight: Fight): string | null {
  if (!fight.order.length) return "There is no order of action to pass the turn along; give order.";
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

/** The update_fight fields that need a fight on screen. */
const FIGHT_ONLY = ["add_foes", "damage", "heal", "fall", "remove_foes", "order", "turn", "next_turn", "round"] as const;

/** Removed foes leave the order; if it was one of their turns, it passes to the next one still in the order. */
function leaveOrder(fight: Fight, removed: Foe[]): void {
  const gone = (n: string) => removed.some((f) => same(f.name, n) || same(f.id, n));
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

/** A GM tool call on the board. All or nothing: on any error nothing changes. */
export function applyGmFight(board: Board, call: GmFightCall, names: string[]): { ok: true; board: Board } | { ok: false; error: string } {
  const b = clone(board);
  const args: any = call?.args ?? {};
  if (call?.op === "end") {
    b.fight = null;
    if (args.clear_hero_conditions === true) b.heroConditions = {};
    return { ok: true, board: b };
  }
  if (call?.op === "start") {
    if (!Array.isArray(args.foes) || args.foes.length === 0) return { ok: false, error: "A fight needs at least one foe." };
    const made = makeFoes([], args.foes);
    if ("error" in made) return { ok: false, error: made.error };
    const order = args.order === undefined ? [] : cleanOrder(args.order);
    if ("error" in order) return { ok: false, error: order.error };
    const turn = args.turn === undefined ? (order[0] ?? null) : str(args.turn, MAX_NAME);
    if (args.turn !== undefined && turn === null) return { ok: false, error: `turn is a name of at most ${MAX_NAME} letters.` };
    const round = args.round === undefined ? 1 : args.round;
    if (!isInt(round, 1, 99)) return { ok: false, error: "round is a whole number from 1 to 99." };
    b.fight = { round, turn, order, foes: made.foes };
    return { ok: true, board: b };
  }
  if (call?.op !== "update") return { ok: false, error: "Unknown fight change." };
  const errors: string[] = [];
  const list = (v: unknown) => (v === undefined ? [] : Array.isArray(v) ? v : (errors.push("Lists must be lists."), []));
  const conditions = () => {
    for (const [field, on] of [["conditions_on", true], ["conditions_off", false]] as const) {
      for (const c of list(args[field])) {
        const who = typeof c?.who === "string" ? findWho(b, c.who, names) : null;
        if (!who) {
          errors.push(`Nobody called "${String(c?.who ?? "")}" is known. Known are: ${knownNames(b.fight, names)}.`);
          continue;
        }
        const r = setCondition(b, who, c.condition, on);
        if ("error" in r) errors.push(r.error);
      }
    }
  };
  const fight = b.fight;
  if (!fight) {
    // Hero and companion conditions outlast a fight, so they can change without one; nothing else can.
    const given = (k: string) => args[k] !== undefined && args[k] !== false && !(Array.isArray(args[k]) && args[k].length === 0);
    const fightOnly = FIGHT_ONLY.filter(given);
    if (fightOnly.length) return { ok: false, error: `No fight is on screen, so only conditions on heroes and companions can change now. Start a fight with start_fight before you change: ${fightOnly.join(", ")}.` };
    if (!given("conditions_on") && !given("conditions_off")) return { ok: false, error: NO_FIGHT };
    conditions();
    if (errors.length) return { ok: false, error: `Nothing was changed. ${[...new Set(errors)].join(" ")}` };
    return { ok: true, board: b };
  }

  if (args.add_foes !== undefined) {
    const made = makeFoes(fight.foes, args.add_foes);
    if ("error" in made) errors.push(made.error);
    else fight.foes.push(...made.foes);
  }
  for (const [field, sign] of [["damage", -1], ["heal", 1]] as const) {
    for (const d of list(args[field])) {
      const foe = typeof d?.foe === "string" ? findFoe(fight, d.foe) : undefined;
      if (!foe) errors.push(unknownFoe(fight, String(d?.foe ?? "")));
      else if (!foe.lifeblood) errors.push(`${foe.name} are rabble, counted as a group: use fall for those taken out.`);
      else if (!isInt(d.amount, 1, 99)) errors.push(`${field} amount is a whole number from 1 to 99.`);
      else foe.lifeblood.current = Math.max(0, Math.min(foe.lifeblood.max, foe.lifeblood.current + sign * d.amount));
    }
  }
  for (const d of list(args.fall)) {
    const foe = typeof d?.foe === "string" ? findFoe(fight, d.foe) : undefined;
    if (!foe) errors.push(unknownFoe(fight, String(d?.foe ?? "")));
    else if (foe.kind !== "rabble") errors.push(`${foe.name} is a ${foe.kind}: use damage for their Lifeblood.`);
    else if (!isInt(d.count, 1, 60)) errors.push("fall count is a whole number from 1 to 60.");
    else foe.count = Math.max(0, (foe.count ?? 0) - d.count);
  }
  conditions();
  const removed: Foe[] = [];
  for (const q of list(args.remove_foes)) {
    const foe = typeof q === "string" ? findFoe(fight, q) : undefined;
    if (!foe) errors.push(unknownFoe(fight, String(q)));
    else {
      fight.foes = fight.foes.filter((f) => f !== foe);
      removed.push(foe);
    }
  }
  if (removed.length) leaveOrder(fight, removed);
  if (args.order !== undefined) {
    const order = cleanOrder(args.order);
    if ("error" in order) errors.push(order.error);
    else fight.order = order;
  }
  if (args.turn !== undefined) {
    const turn = str(args.turn, MAX_NAME);
    if (!turn) errors.push(`turn is a name of at most ${MAX_NAME} letters.`);
    else fight.turn = turn;
  }
  if (args.next_turn === true) {
    const err = advanceTurn(fight);
    if (err) errors.push(err);
  }
  if (args.round !== undefined) {
    if (!isInt(args.round, 1, 99)) errors.push("round is a whole number from 1 to 99.");
    else fight.round = args.round;
  }
  if (errors.length) return { ok: false, error: `Nothing was changed. ${[...new Set(errors)].join(" ")}` };
  return { ok: true, board: b };
}

// ---------- the players' clicks ----------

/** A click on the screen. Returns the new board and what to tell the GM, or why not. */
export function applyClick(board: Board, click: FightClick, names: string[]): { ok: true; board: Board; untold: Untold[] } | { ok: false; error: string } {
  const b = clone(board);
  const c: any = click;
  if (!c || typeof c !== "object") return { ok: false, error: "Not a click." };
  if (c.op === "condition") {
    const t = c.target;
    if (typeof c.on !== "boolean" || !t || typeof t !== "object") return { ok: false, error: "Not a click." };
    let who: Who | null = null;
    if (typeof t.foeId === "string") {
      const foe = b.fight?.foes.find((f) => f.id === t.foeId);
      who = foe ? { foe } : null;
    } else if (typeof t.hero === "string") {
      const hero = names.find((n) => same(n, t.hero));
      who = hero ? { hero } : null;
    }
    if (!who) return { ok: false, error: "That fighter is not on the screen." };
    const r = setCondition(b, who, c.condition, c.on);
    if ("error" in r) return { ok: false, error: r.error };
    const untold: Untold[] = r.changed ? [{ key: `cond:${r.name}:${r.condition.toLowerCase()}`, label: r.name, from: c.on ? "off" : "on", to: c.on ? "on" : "off", kind: "condition" }] : [];
    return { ok: true, board: b, untold };
  }
  const fight = b.fight;
  // These are shown to the players, so they never name the GM's tools.
  if (!fight) return { ok: false, error: "There is no fight on screen." };
  if (c.op === "nextTurn") {
    const before = { turn: fight.turn, round: fight.round };
    if (advanceTurn(fight)) return { ok: false, error: "The GM has not set an order of action yet." };
    const untold: Untold[] = [{ key: "turn", label: "Turn", from: before.turn ?? "nobody", to: fight.turn ?? "nobody", kind: "change" }];
    if (fight.round !== before.round) untold.push({ key: "round", label: "Round", from: String(before.round), to: String(fight.round), kind: "change" });
    return { ok: true, board: b, untold };
  }
  if (c.op === "foeLifeblood" || c.op === "rabble") {
    if (c.delta !== 1 && c.delta !== -1) return { ok: false, error: "Not a click." };
    const foe = fight.foes.find((f) => f.id === c.foeId);
    if (!foe) return { ok: false, error: "That foe is not in the fight any more." };
    if (c.op === "foeLifeblood") {
      if (!foe.lifeblood) return { ok: false, error: `${foe.name} are counted, not wounded.` };
      const from = `${foe.lifeblood.current}/${foe.lifeblood.max}`;
      foe.lifeblood.current = Math.max(0, Math.min(foe.lifeblood.max, foe.lifeblood.current + c.delta));
      const to = `${foe.lifeblood.current}/${foe.lifeblood.max}`;
      return { ok: true, board: b, untold: from === to ? [] : [{ key: `foe:${foe.id}:lb`, label: `${foe.name} Lifeblood`, from, to, kind: "change" }] };
    }
    if (foe.kind !== "rabble") return { ok: false, error: `${foe.name} has Lifeblood, not a count.` };
    const from = foe.count ?? 0;
    foe.count = Math.max(0, Math.min(foe.start ?? from, from + c.delta));
    return { ok: true, board: b, untold: from === foe.count ? [] : [{ key: `foe:${foe.id}:count`, label: `${foe.name} standing`, from: String(from), to: String(foe.count), kind: "change" }] };
  }
  return { ok: false, error: "Not a click." };
}

// ---------- telling the GM ----------

const isDown = (f: Foe) => (f.kind === "rabble" ? (f.count ?? 0) <= 0 : (f.lifeblood?.current ?? 0) <= 0);

function foeText(f: Foe): string {
  const cond = f.conditions.length ? ` (${f.conditions.join(", ")})` : "";
  if (isDown(f)) return `${f.name} down${cond}`;
  if (f.kind === "rabble") return `${f.name} ${f.count} of ${f.start} standing${cond}`;
  return `${f.name} Lifeblood ${f.lifeblood!.current}/${f.lifeblood!.max}${cond}`;
}

/** The conditions on heroes and companions, "Wolf Poisoned; Bear Stunned, Prone"; null when there are none. */
export function describeHeroConditions(board: Board): string | null {
  const heroes = Object.entries(board.heroConditions)
    .filter(([, list]) => list.length)
    .map(([name, list]) => `${name} ${list.join(", ")}`);
  return heroes.length ? heroes.join("; ") : null;
}

/** The whole board in a few plain sentences, for the GM. */
export function describeBoard(board: Board): string {
  const heroes = describeHeroConditions(board);
  const heroText = heroes ? ` Heroes: ${heroes}.` : "";
  const f = board.fight;
  if (!f) return `No fight on screen.${heroText}`;
  const head = `Fight, round ${f.round}${f.turn ? `, turn: ${f.turn}` : ""}.`;
  const order = f.order.length ? ` Order: ${f.order.join(", ")}.` : "";
  const foes = f.foes.length ? ` ${f.foes.map(foeText).join("; ")}.` : " No foes left.";
  return head + order + foes + heroText;
}
