import { randomUUID } from "node:crypto";
import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { afterFor, extraWords, hitWords, kindOf, ladderName, mainRoll, onceBarred, rollById, MAX_AFTER, MAX_DICE, ROLL_TEXT_MAX, type DiceDef, type PoolRollDef, type RollDef, type SumRollDef } from "../../shared/dice.ts";
import type { Hero, RollFace, RollStep, SheetValue, TableRoll } from "../../shared/protocol.ts";
import { ratingValues } from "../../shared/sheet.ts";
import { defaultRng, rollFate, rollHalved, rollPool, rollSum, type Rng, type RollResult, type SumSpec } from "./diceEngines.ts";

export type { Rng, RollResult } from "./diceEngines.ts";
export type RollSpec = SumSpec;
/** The sum engine under its old name. */
export const rollDice = rollSum;

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);

/** How many dice of a sum count: all of them, or the ones it keeps. */
const keptCount = (dice: SumRollDef["dice"]) => (dice.keep ? (dice.keepCount ?? 1) : dice.count);

/**
 * A sum's special result, where its pack names one: the sum of the dice that count when all of them show their
 * highest face ("highest") or all show 1 ("lowest"). For Lemuria's Task Roll: 12 or 2.
 */
export function naturalOf(def: RollDef | undefined, kept: number[], sides: number): number | undefined {
  if (!def || def.engine !== "sum" || !def.marks || def.dice.halved) return undefined;
  if (sides !== def.dice.sides || kept.length !== keptCount(def.dice)) return undefined;
  const when = kept.every((d) => d === sides) ? "highest" : kept.every((d) => d === 1) ? "lowest" : null;
  if (!when || !def.marks.some((m) => m.when === when)) return undefined;
  return kept.reduce((a, b) => a + b, 0);
}

const findOn = (list: SheetValue[] | undefined, name: string) => list?.find((v) => v.name.toLowerCase() === name.trim().toLowerCase());
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * "Strength + Melee" when the sheet values the player picked are on this character's sheet and the pack's roll lets
 * them be added (two values only as a pair the roll names, where it names pairs); null otherwise. The names come from
 * the sheet, never from the browser.
 */
export function sheetPair(hero: Hero | null | undefined, def: RollDef, use: unknown): string | null {
  if (!hero || !def.adds || !Array.isArray(use) || use.length < 1 || use.length > 2) return null;
  if (!use.every((u): u is string => typeof u === "string" && u.length <= 40)) return null;
  for (const add of def.adds) {
    if (add.from.length !== use.length) continue;
    const first = findOn(ratingValues(hero.ratings, add.from[0]), use[0]);
    if (!first) continue;
    if (use.length === 1) return first.name;
    const second = findOn(ratingValues(hero.ratings, add.from[1]), use[1]);
    if (!second) continue;
    // A value of a group with named pairs goes only with its partner, even if another group has the same name.
    if (add.pairs && !add.pairs.some((p) => same(p.first, first.name) && same(p.second, second.name))) return null;
    return `${first.name} + ${second.name}`;
  }
  return null;
}

/** A whole number the request must carry when the roll has that setting, and may only carry as 0 (or not at all) when it has none. */
function setting(value: unknown, range: { min: number; max: number } | undefined, what: string): number {
  if (!range) {
    if (value === undefined || value === 0) return 0;
    throw new RangeError(`this roll has no ${what}`);
  }
  if (!isInt(value) || value < range.min || value > range.max) throw new RangeError(`${what} must be a whole number from ${range.min} to ${range.max}`);
  return value;
}

/**
 * What the Table took from the sheet for a roll or a follow-up: "1 Edge", the newest point to go back to then, and
 * (a pool tracker) its maximum after the payment, for dice that roll the tracker's maximum.
 */
export interface RollPaid {
  text: string;
  since: string | null;
  max?: number;
}

/** Whether a pool request asks for an explode the pack makes the player pay for (Push the Limit before the roll). */
export function paidExplode(def: RollDef | undefined, req: unknown): def is PoolRollDef {
  return def?.engine === "pool" && !!def.explode?.pays && (req as { explode?: unknown } | null)?.explode === true;
}

/** "sixes", "10s": the dice that are rolled again. */
const highFaces = (sides: number) => (sides === 6 ? "sixes" : `${sides}s`);

/**
 * The sheet's penalties a roll takes (the pack's `modifier.penalties`), read off the character's sheet, never from
 * the browser: their sum and how the label names them ("wounds -1"). Waived by the player (damage resistance), they
 * add nothing and the label says so ("wounds waived"). Nothing when the sheet has no such penalty now.
 */
function sheetPenalty(def: RollDef, hero: Hero | null, waived: boolean): { value: number; words: string[] } {
  const named = def.modifier?.penalties ?? [];
  const pens = (hero?.penalties ?? []).filter((p) => named.includes(p.name) && p.value !== 0);
  if (pens.length === 0) return { value: 0, words: [] };
  if (waived) return { value: 0, words: [`${pens.map((p) => p.name.toLowerCase()).join(" and ")} waived`] };
  return { value: pens.reduce((a, p) => a + p.value, 0), words: pens.map((p) => `${p.name.toLowerCase()} ${p.value < 0 ? "-" : "+"}${Math.abs(p.value)}`) };
}

/**
 * A player's dice button, rolled by the Table: one of the rolls of the game's pack. Throws a RangeError on a request
 * it cannot roll. `hero`: the lane's character, for a roll from the sheet. `paid`: what the Table took from the
 * sheet for a roll the pack makes the player pay for (a paid explode); such a roll is refused without it.
 */
export function playerRoll(dice: DiceDef, req: unknown, who: string, laneId: number, rng: Rng = defaultRng, now: () => Date = () => new Date(), hero: Hero | null = null, paid?: RollPaid): TableRoll {
  const r = req as Record<string, unknown> | null;
  if (!r || typeof r !== "object") throw new RangeError("not a roll");
  const def = rollById(dice, r.roll);
  if (!def) throw new RangeError("not a roll");
  const base = { id: randomUUID(), laneId, who, at: now().toISOString(), kind: kindOf(def), roll: def.id };
  const pair = sheetPair(hero, def, r.use);

  // Only a sum has extra dice; only a pool has a size, a limit and dice rolled again.
  if (def.engine !== "sum") setting(r.extra, undefined, "extra dice");
  if (def.engine !== "pool" && (r.dice !== undefined || r.limit !== undefined || r.limitUse !== undefined || r.explode !== undefined)) throw new RangeError("this roll is no pool");
  // Only a roll the pack makes the player pay for comes with a payment, and such a roll never comes without one.
  if (paidExplode(def, r) !== (paid !== undefined)) throw new RangeError(paid ? "this roll is not paid for" : "this roll must be paid for first");
  // The sheet's penalties are added here, from the sheet; the request only says whether the player waives them.
  if (r.waived !== undefined && typeof r.waived !== "boolean") throw new RangeError("waived must be true or false");
  if (r.waived === true && !def.modifier?.penalties) throw new RangeError("this roll takes no penalties");
  const penalty = sheetPenalty(def, hero, r.waived === true);

  if (def.engine === "pool") {
    const count = setting(r.dice, { min: 1, max: def.dice.max }, "dice");
    if (!def.modifier && r.modifier !== undefined && r.modifier !== 0) throw new RangeError("a pool has no modifier: send the dice");
    // The player's own dice (a smartlink, cover); the sheet's penalties come on top of them.
    const modifier = def.modifier && r.modifier !== undefined ? setting(r.modifier, def.modifier, "modifier") : 0;
    if (r.limit !== undefined && r.limitUse !== undefined) throw new RangeError("one limit: set by hand or read from the sheet");
    let limit = r.limit === undefined ? undefined : setting(r.limit, def.limit ? { min: 0, max: def.limit.max } : undefined, "limit");
    // A limit read from the sheet: its number comes from the character's sheet, never from the browser.
    let limitName: string | undefined;
    if (r.limitUse !== undefined) {
      if (!def.limit?.from) throw new RangeError("this roll reads no limit from the sheet");
      const v = typeof r.limitUse === "string" && r.limitUse.length <= 40 ? findOn(ratingValues(hero?.ratings, def.limit.from), r.limitUse) : undefined;
      if (!v || v.value < 0 || v.value > 999) throw new RangeError("that limit is not on the character's sheet");
      limit = v.value;
      limitName = `${v.name} ${v.value}`;
    }
    if (r.explode !== undefined && typeof r.explode !== "boolean") throw new RangeError("explode must be true or false");
    if (r.explode === true && !def.explode) throw new RangeError("this roll cannot roll dice again");
    const explode = r.explode === true;
    const ex = def.explode;
    const noLimit = explode && !!ex?.noLimit;
    // Paid for (Push the Limit): the paying tracker's maximum in more dice, and the pool may have shrunk to nothing.
    const more = paid && ex?.dice === "trackerMax" ? Math.max(0, paid.max ?? 0) : 0;
    const own = Math.min(count + penalty.value + modifier, def.dice.max);
    const size = Math.min(MAX_DICE, Math.max(own, paid ? 0 : 1) + more);
    if (size < 1) throw new RangeError("no dice to roll");
    const capped = noLimit ? undefined : limit;
    const res = rollPool({ count: size, sides: def.dice.sides, hit: def.dice.hit, ...(capped !== undefined && def.limit ? { limit: capped } : {}), explode, glitch: def.dice.glitch === "ones", words: hitWords(def) }, rng);
    const exWords = !explode
      ? []
      : paid
        ? [`${ex!.name} (${[...(more > 0 ? [`+${more} ${more === 1 ? "die" : "dice"}`] : []), `${highFaces(def.dice.sides)} explode`, ...(noLimit ? ["no limit"] : [])].join(", ")})`]
        : [noLimit ? `${ex!.name} (no limit)` : ex!.name];
    const label = [pair ? `${def.name}: ${pair}` : def.name, ...penalty.words, ...(modifier !== 0 ? [`dice ${modifier < 0 ? "-" : "+"}${Math.abs(modifier)}`] : []), ...(limitName && capped !== undefined ? [`limit ${limitName}`] : []), ...exWords].join(", ");
    return { ...base, label, dice: res.dice, kept: res.kept, modifier: 0, total: res.total, engine: "pool", ...(res.limit !== undefined ? { limit: res.limit } : {}), ...(res.glitch ? { glitch: res.glitch } : {}), text: res.text, ...(paid ? { paid: paid.text, since: paid.since } : {}) };
  }

  // The player's own number; the sheet's penalties are added to it, inside the pack's range.
  const own = setting(r.modifier, def.modifier, "modifier");
  const modifier = penalty.value !== 0 && def.modifier ? Math.min(def.modifier.max, Math.max(def.modifier.min, own + penalty.value)) : own;
  const withPenalty = (label: string) => [label, ...penalty.words].join(", ");
  const named = (label: string) => (pair ? `${withPenalty(`${label}: ${pair}`)}, ${own < 0 ? "-" : "+"}${Math.abs(own)}` : withPenalty(label));

  if (def.engine === "fate") {
    const res = rollFate({ count: def.dice.count, modifier }, rng);
    const ladder = ladderName(dice, res.total);
    return { ...base, label: named(def.name), dice: res.dice, kept: res.kept, modifier, total: res.total, engine: "fate", ...(ladder ? { ladder } : {}), text: ladder ? `${res.text} (${ladder})` : res.text };
  }

  const extra = setting(r.extra, def.extra ? { min: -def.extra.max, max: def.extra.max } : undefined, "extra");
  const d = def.dice;
  if (d.halved) {
    const res = rollHalved(d.sides, modifier, rng);
    return { ...base, label: named(def.name), dice: res.dice, kept: res.kept, modifier, total: res.total, text: res.text };
  }
  const keep = keptCount(d);
  // Extra dice: more are rolled and as many count as before, the highest for a bonus, the lowest for a penalty.
  const spec: SumSpec =
    extra !== 0
      ? { count: d.count + Math.abs(extra), sides: d.sides, keep: extra > 0 ? "highest" : "lowest", keepCount: keep, modifier }
      : d.keep
        ? { count: d.count, sides: d.sides, keep: d.keep, keepCount: keep, modifier }
        : { count: d.count, sides: d.sides, modifier };
  const res = rollSum(spec, rng);
  const natural = naturalOf(def, res.kept, d.sides);
  const label = named(extra !== 0 ? `${def.name}, ${extraWords(extra, def.extra!)}` : def.name);
  return { ...base, label, dice: res.dice, kept: res.kept, modifier, total: res.total, ...(natural !== undefined ? { natural } : {}), text: res.text };
}

/** The steps a roll has had, newest first. */
export function stepsOf(roll: Pick<TableRoll, "after">): RollStep[] {
  const out: RollStep[] = [];
  for (let s = roll.after; s && typeof s === "object" && out.length < MAX_AFTER; s = s.before?.after) out.push(s);
  return out;
}

/** What a roll shows, without what never changes (who rolled, when, its label). */
function faceOf(r: TableRoll): RollFace {
  return {
    dice: r.dice, kept: r.kept, total: r.total,
    ...(r.natural !== undefined ? { natural: r.natural } : {}), ...(r.limit !== undefined ? { limit: r.limit } : {}), ...(r.glitch ? { glitch: r.glitch } : {}), ...(r.ladder ? { ladder: r.ladder } : {}),
    text: r.text, ...(r.after ? { after: r.after } : {}),
  };
}

/** A roll with one of its steps taken away again: as it stood before that step. */
export function before(r: TableRoll): TableRoll {
  if (!r.after) return r;
  const { natural: _n, limit: _l, glitch: _g, ladder: _d, after, ...rest } = r;
  // (A step without what was before it can only come from a file somebody edited: the roll stays as it shows.)
  if (!after.before || typeof after.before !== "object") return { ...r, after: undefined };
  return { ...rest, ...after.before };
}

/**
 * A follow-up on a roll that waits in a player's box (the pack's `dice.after`). The roll comes back changed, with the
 * step and how it stood before; nothing is paid here (`paid`, `since`: what the Table took from the sheet for it).
 * Throws a RangeError when this roll cannot have that follow-up.
 */
export function followUp(dice: DiceDef, roll: TableRoll, afterId: unknown, rng: Rng = defaultRng, paid?: RollPaid): TableRoll {
  const def = rollById(dice, roll.roll);
  const after = typeof afterId === "string" ? afterFor(dice, def?.id).find((a) => a.id === afterId) : undefined;
  if (!def || !after) throw new RangeError("not a follow-up of this roll");
  const steps = stepsOf(roll);
  if (steps.length >= MAX_AFTER || steps.filter((s) => s.id === after.id).length >= (after.times ?? 1)) throw new RangeError("this roll has had that already");
  // One payment from that tracker per roll, where the pack says so (one point of Edge per test).
  if (onceBarred(dice, roll, after)) throw new RangeError("this roll was paid for from that already");
  const step: RollStep = { id: after.id, name: after.name, ...(paid ? { paid: paid.text, since: paid.since } : {}), before: faceOf(roll) };
  const { natural: _n, limit: _l, glitch: _g, ladder: _d, ...base } = roll;
  const signed = (n: number) => (n < 0 ? `-${-n}` : `+${n}`);
  // Paid from something on the scene, the roll names it: Free invoke "Fog Thick as Wool" +2.
  const name = after.pays?.tag !== undefined && paid ? `${after.name} ${paid.text}` : after.name;
  let next: TableRoll;
  if (after.does === "add") {
    const total = roll.total + after.amount!;
    const fate = def.engine === "fate";
    const ladder = fate ? ladderName(dice, total) : undefined;
    const text = `${roll.text}, ${name} ${signed(after.amount!)} = ${fate ? signed(total) : total}${ladder ? ` (${ladder})` : ""}`;
    next = { ...base, total, ...(roll.natural !== undefined ? { natural: roll.natural } : {}), ...(ladder ? { ladder } : {}), text, after: step };
  } else if (after.does === "reroll" && def.engine === "fate") {
    // What was added to the roll before (an invoke) stays added.
    const added = steps.reduce((sum, s) => sum + (dice.after?.find((a) => a.id === s.id && a.does === "add")?.amount ?? 0), 0);
    const res = rollFate({ count: def.dice.count, modifier: roll.modifier }, rng);
    const total = res.total + added;
    const ladder = ladderName(dice, total);
    const text = `${roll.text}, ${name}: ${res.text}${added ? ` ${signed(added)} = ${signed(total)}` : ""}${ladder ? ` (${ladder})` : ""}`;
    next = { ...base, dice: res.dice, kept: res.kept, total, ...(ladder ? { ladder } : {}), text, after: step };
  } else if (after.does === "rerollMisses" && def.engine === "pool") {
    const hit = def.dice.hit;
    const misses = roll.dice.filter((d) => d < hit).length;
    if (misses === 0) throw new RangeError("every die is a hit already");
    const again = Array.from({ length: misses }, () => rng(def.dice.sides));
    const diceNow = [...roll.dice.filter((d) => d >= hit), ...again];
    const kept = diceNow.filter((d) => d >= hit);
    const total = roll.limit !== undefined ? Math.min(kept.length, roll.limit) : kept.length;
    const words = hitWords(def);
    const count = (n: number) => `${n} ${n === 1 ? words[0] : words[1]}`;
    // A glitch stays a glitch; a critical one is no longer critical once there is a hit.
    const glitch = roll.glitch === "critical" && kept.length > 0 ? "glitch" : roll.glitch;
    const text = `${roll.text}, ${after.name}: ${misses}d${def.dice.sides} (${again.join(",")}) = ${count(kept.length)}${roll.limit !== undefined && kept.length > roll.limit ? `, limit ${roll.limit} = ${count(total)}` : ""}${glitch !== roll.glitch ? ", no longer critical" : ""}`;
    next = { ...base, dice: diceNow, kept, total, ...(roll.limit !== undefined ? { limit: roll.limit } : {}), ...(glitch ? { glitch } : {}), text, after: step };
  } else if (after.does === "pushAfter" && def.engine === "pool") {
    // The paying tracker's maximum in more dice; only those roll their highest face again; the limit is lifted.
    const n = Math.max(0, paid?.max ?? 0);
    if (n < 1) throw new RangeError("there are no dice to add");
    const sides = def.dice.sides;
    const res = rollPool({ count: n, sides, hit: def.dice.hit, explode: true }, rng);
    const first = res.dice.slice(0, n);
    const more = res.dice.slice(n);
    const diceNow = [...roll.dice, ...res.dice];
    const kept = diceNow.filter((d) => d >= def.dice.hit);
    const words = hitWords(def);
    const count = (k: number) => `${k} ${k === 1 ? words[0] : words[1]}`;
    // A glitch of the first roll stays; a critical one is no longer critical once there is a hit.
    const glitch = roll.glitch === "critical" && kept.length > 0 ? "glitch" : roll.glitch;
    const text = `${roll.text}, ${name}: +${n}d${sides} (${first.join(",")})${more.length > 0 ? ` + ${more.length} more (${more.join(",")})` : ""} = ${count(kept.length)}${roll.limit !== undefined ? ", no limit" : ""}${glitch !== roll.glitch ? ", no longer critical" : ""}`;
    next = { ...base, dice: diceNow, kept, total: kept.length, ...(glitch ? { glitch } : {}), text, after: step };
  } else if (after.does === "closeCall" && def.engine === "pool") {
    // Only on a roll that glitched: a glitch is gone, a critical one becomes a plain one.
    if (!roll.glitch) throw new RangeError("this roll did not glitch");
    const glitch = roll.glitch === "critical" ? "glitch" : undefined;
    const text = `${roll.text}, ${name}: ${glitch ? "critical glitch now a plain glitch" : "glitch removed"}`;
    next = { ...base, ...(roll.limit !== undefined ? { limit: roll.limit } : {}), ...(glitch ? { glitch } : {}), text, after: step };
  } else {
    throw new RangeError("not a follow-up of this roll");
  }
  if (next.text.length > ROLL_TEXT_MAX || next.dice.length > MAX_DICE) throw new RangeError("this roll has grown too long");
  return next;
}

/** What the GM gave roll_dice. */
export interface GmRollArgs {
  /** "sum" when left out. */
  mode?: "sum" | "fate" | "pool";
  count?: number;
  sides?: number;
  keep?: "highest" | "lowest";
  keepCount?: number;
  modifier?: number;
  /** A pool: at most this many hits count. */
  limit?: number;
  /** A pool: every die showing its highest face is rolled again. */
  explode?: boolean;
  /** What the roll is for, shown to the players. */
  for?: string;
  /** The game's main roll (Lemuria: a Task Roll): only then is its special result marked (a natural 12 or 2). */
  task?: boolean;
  /** Only the GM may know the result: the players see just that the GM rolled. */
  secret?: boolean;
}

/** A roll the GM made, as the players see it. `dice`: the game's pack, for its special results and its ladder. */
export function gmRoll(result: RollResult, args: GmRollArgs, now: () => Date = () => new Date(), dice?: DiceDef): TableRoll {
  // A secret roll keeps nothing the players must not see: it is saved and shown like this everywhere.
  if (args.secret === true) {
    return { id: randomUUID(), laneId: null, who: "GM", kind: "gm", label: "", dice: [], kept: [], modifier: 0, total: 0, text: "", at: now().toISOString(), secret: true };
  }
  // A reaction or a random table on 2d6 is not a Task Roll, so 1+1 there is no "always fails".
  const natural = args.task === true && dice && !result.engine ? naturalOf(mainRoll(dice), result.kept, args.sides ?? 0) : undefined;
  const ladder = result.engine === "fate" ? ladderName(dice, result.total) : undefined;
  return {
    id: randomUUID(),
    laneId: null,
    who: "GM",
    kind: "gm",
    label: args.for?.trim() ?? "",
    dice: result.dice,
    kept: result.kept,
    modifier: result.engine === "pool" ? 0 : (args.modifier ?? 0),
    total: result.total,
    ...(natural !== undefined ? { natural } : {}),
    ...(result.engine ? { engine: result.engine } : {}),
    ...(result.limit !== undefined ? { limit: result.limit } : {}),
    ...(result.glitch ? { glitch: result.glitch } : {}),
    ...(ladder ? { ladder } : {}),
    text: ladder ? `${result.text} (${ladder})` : result.text,
    at: now().toISOString(),
  };
}

/** What the GM's dice roll for these arguments, by the game's pack. Throws a RangeError on arguments it cannot roll. */
export function rollForGm(args: GmRollArgs, dice: DiceDef | undefined, rng: Rng = defaultRng): RollResult {
  const mode = args.mode ?? "sum";
  if (mode === "sum") {
    if (args.count === undefined || args.sides === undefined) throw new RangeError("count and sides are needed");
    return rollSum({ count: args.count, sides: args.sides, keep: args.keep, keepCount: args.keepCount, modifier: args.modifier }, rng);
  }
  const def = dice?.rolls.find((r) => r.engine === mode);
  if (!def) throw new RangeError(`this game has no ${mode} dice`);
  // What the other kinds of dice do not have is refused, not dropped: the roll shown must be the roll asked for.
  if (args.keep !== undefined || args.keepCount !== undefined) throw new RangeError(`${mode} dice have no keep or keepCount`);
  if (def.engine === "fate") {
    if (args.sides !== undefined) throw new RangeError("fate dice have no sides: leave sides out");
    return rollFate({ count: args.count ?? def.dice.count, modifier: args.modifier }, rng);
  }
  if (def.engine === "pool") {
    if (args.count === undefined) throw new RangeError("count is needed: how many dice are in the pool");
    if (args.sides !== undefined && args.sides !== def.dice.sides) throw new RangeError(`this game's pool is of d${def.dice.sides}: leave sides out`);
    if (args.modifier !== undefined && args.modifier !== 0) throw new RangeError("a pool has no modifier: change count");
    return rollPool({ count: args.count, sides: def.dice.sides, hit: def.dice.hit, limit: args.limit, explode: args.explode === true, glitch: def.dice.glitch === "ones", words: hitWords(def) }, rng);
  }
  throw new RangeError("not a roll");
}

/**
 * The GM's dice tool. `onRoll` hears of every roll it makes (the Table shows it to the players). `dice`: the game's
 * pack; its examples go into the description, and its other kinds of dice (fate dice, a pool) are offered only when
 * it has them.
 */
export function makeRollDiceTool(onRoll?: (result: RollResult, args: GmRollArgs) => void, dice?: DiceDef) {
  const engines = new Set(dice?.rolls.map((r) => r.engine) ?? []);
  const others = (["fate", "pool"] as const).filter((e) => engines.has(e));
  const plain = others.length === 0;
  const count = z.number().int().min(1).max(plain ? 10 : MAX_DICE);
  const sides = z.number().int().min(2).max(100);
  const shape = {
    ...(plain ? {} : { mode: z.enum(["sum", ...others]).optional().describe(`Which dice: sum (add dice up; the default)${engines.has("fate") ? ", fate (dice of plus, minus and blank, added to modifier)" : ""}${engines.has("pool") ? ", pool (count the hits among count dice)" : ""}`) }),
    count: plain ? count.describe("How many dice to roll") : count.optional().describe("How many dice to roll (not needed for fate dice)"),
    sides: plain ? sides.describe("Sides per die, 6 for a d6") : sides.optional().describe("Sides per die, 6 for a d6 (sum only: leave it out for the other dice)"),
    keep: z.enum(["highest", "lowest"]).optional().describe(plain ? "Keep only the highest or lowest dice" : "Keep only the highest or lowest dice (sum only)"),
    keepCount: z.number().int().min(1).max(10).optional().describe(plain ? "How many dice to keep (default 1 when keep is set)" : "How many dice to keep (default 1 when keep is set; sum only)"),
    modifier: z.number().int().optional().describe(plain || !engines.has("pool") ? "Flat number added to the kept dice" : "Flat number added to the dice (not for a pool: change count instead)"),
    ...(engines.has("pool")
      ? {
          limit: z.number().int().min(0).max(99).optional().describe("Pool only: at most this many hits count"),
          explode: z.boolean().optional().describe("Pool only: every die showing its highest face is rolled again"),
        }
      : {}),
    for: z.string().max(80).optional().describe("What the roll is for, shown to the players with the dice, e.g. 'Chief attacks Bear'."),
    ...(dice?.gm.task ? { task: z.boolean().optional().describe(dice.gm.task) } : {}),
    secret: z.boolean().optional().describe("true for a roll the players must not see, e.g. a hidden trap check"),
  };
  return tool(
    "roll_dice",
    "The Game Master's dice. Use it for every roll you make yourself: NPC and creature attacks, damage, random tables. " +
      "Gives genuinely random results. " +
      (dice ? `${dice.gm.examples} ` : "") +
      "The players see every roll you make on their screen, with your `for` text. " +
      "For a roll they must not see (a hidden trap check, a lie noticed or not), add secret: true: you still get the whole result, they see only that you rolled. Never write a secret roll's dice, result or purpose in your reply.",
    shape as Record<string, z.ZodType>,
    async (args) => {
      let result: RollResult;
      try {
        result = rollForGm(args as GmRollArgs, dice);
      } catch (e) {
        return { content: [{ type: "text", text: `Could not roll: ${(e as Error).message}` }], isError: true };
      }
      try {
        onRoll?.(result, args as GmRollArgs);
      } catch (e) {
        console.error("Could not show the GM's roll:", e);
      }
      return { content: [{ type: "text", text: result.text }] };
    },
  );
}

/** The dice tool without anyone watching and without a game (kept for older callers). */
export const rollDiceTool = makeRollDiceTool();
