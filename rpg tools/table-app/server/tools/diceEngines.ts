import { randomInt } from "node:crypto";
import { MAX_DICE } from "../../shared/dice.ts";

// The three kinds of dice the Table can roll. Each is a small pure function: dice in, what they show out.
// None compares a roll with a target or an opposing roll; that is the Game Master's reading.

/** A die roller: a whole number from 1 to `sides`. */
export type Rng = (sides: number) => number;
export const defaultRng: Rng = (s) => randomInt(1, s + 1);

export interface RollResult {
  /** Every die rolled, in the order rolled (a pool: with the dice rolled again after them). */
  dice: number[];
  /** The dice that count. */
  kept: number[];
  total: number;
  text: string;
  /** Fate dice or a pool; left out for a sum. */
  engine?: "fate" | "pool";
  /** A pool: the limit that was set. */
  limit?: number;
  /** A pool: more than half of its dice showed 1; "critical" when there was no hit either. */
  glitch?: "glitch" | "critical";
}

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);
/** " +2 = 9" after a sum of 7; nothing for a modifier of 0. */
export const plusText = (sum: number, modifier: number) => (modifier !== 0 ? ` ${modifier > 0 ? "+" : "-"}${Math.abs(modifier)} = ${sum + modifier}` : "");
const signed = (n: number) => (n < 0 ? `-${-n}` : `+${n}`);

// ---- sum ----
export interface SumSpec {
  count: number;
  sides: number;
  keep?: "highest" | "lowest";
  keepCount?: number;
  modifier?: number;
}

/** Adds dice up: all of them, or only the highest or lowest. */
export function rollSum(spec: SumSpec, rng: Rng = defaultRng): RollResult {
  const { count, sides, keep } = spec;
  if (!isInt(count) || count < 1 || count > 10) throw new RangeError("count must be a whole number from 1 to 10");
  if (!isInt(sides) || sides < 2 || sides > 100) throw new RangeError("sides must be a whole number from 2 to 100");
  const keepCount = spec.keepCount ?? (keep ? 1 : count);
  if (!isInt(keepCount) || keepCount < 1 || keepCount > count) {
    throw new RangeError("keepCount must be a whole number from 1 to count");
  }
  const modifier = spec.modifier ?? 0;
  if (!isInt(modifier)) throw new RangeError("modifier must be a whole number");

  const dice = Array.from({ length: count }, () => rng(sides));
  let kept = dice;
  if (keepCount < count) {
    const sorted = [...dice].sort((a, b) => a - b);
    kept = keep === "lowest" ? sorted.slice(0, keepCount) : sorted.slice(count - keepCount);
  }
  const sum = kept.reduce((a, b) => a + b, 0);
  const total = sum + modifier;

  let text = `${count}d${sides} (${dice.join(",")})`;
  if (keepCount < count) text += ` keep ${keep === "lowest" ? "lowest" : "highest"} ${keepCount}`;
  text += ` = ${sum}`;
  if (modifier !== 0) text += ` ${modifier > 0 ? "+" : "-"}${Math.abs(modifier)} = ${total}`;
  return { dice, kept, total, text };
}

/** One die whose half, rounded up, counts: a d3 from a d6. */
export function rollHalved(sides: number, modifier: number, rng: Rng = defaultRng): RollResult {
  const d = rng(sides);
  const k = Math.ceil(d / 2);
  return { dice: [d], kept: [k], total: k + modifier, text: `d${Math.ceil(sides / 2)} (${d}→${k}) = ${k}${plusText(k, modifier)}` };
}

// ---- fate ----
/** Dice of minus, blank and plus (-1, 0, 1), added up with a number: "4dF (+,-,0,+) = +1 +3 = +4". */
export function rollFate(spec: { count: number; modifier?: number }, rng: Rng = defaultRng): RollResult {
  const { count } = spec;
  if (!isInt(count) || count < 1 || count > 10) throw new RangeError("count must be a whole number from 1 to 10");
  const modifier = spec.modifier ?? 0;
  if (!isInt(modifier)) throw new RangeError("modifier must be a whole number");
  const dice = Array.from({ length: count }, () => rng(3) - 2);
  const sum = dice.reduce((a, b) => a + b, 0);
  const total = sum + modifier;
  const faces = dice.map((d) => (d > 0 ? "+" : d < 0 ? "-" : "0")).join(",");
  let text = `${count}dF (${faces}) = ${signed(sum)}`;
  if (modifier !== 0) text += ` ${modifier > 0 ? "+" : "-"}${Math.abs(modifier)} = ${signed(total)}`;
  return { dice, kept: dice, total, text, engine: "fate" };
}

// ---- pool ----
export interface PoolSpec {
  count: number;
  sides: number;
  /** A die showing this or more is a hit. */
  hit: number;
  /** At most this many hits count. */
  limit?: number;
  /** Every die showing its highest face is rolled again, and so on. */
  explode?: boolean;
  /** Flag a glitch: more than half of the dice first rolled show 1. */
  glitch?: boolean;
  /** ["hit", "hits"] */
  words?: readonly [string, string];
}

/** Many dice, hits counted: "9d6 (6,5,5,3,2,1,1,4,2) = 3 hits", with a limit ", limit 2 = 2 hits", then ", glitch". */
export function rollPool(spec: PoolSpec, rng: Rng = defaultRng): RollResult {
  const { count, sides, hit } = spec;
  if (!isInt(count) || count < 1 || count > MAX_DICE) throw new RangeError(`count must be a whole number from 1 to ${MAX_DICE}`);
  if (!isInt(sides) || sides < 2 || sides > 100) throw new RangeError("sides must be a whole number from 2 to 100");
  if (!isInt(hit) || hit < 2 || hit > sides) throw new RangeError("hit must be a whole number from 2 to sides");
  if (spec.limit !== undefined && (!isInt(spec.limit) || spec.limit < 0 || spec.limit > 999)) throw new RangeError("limit must be a whole number from 0 to 999");
  const words = spec.words ?? ["hit", "hits"];
  const count_ = (n: number) => `${n} ${n === 1 ? words[0] : words[1]}`;

  const first = Array.from({ length: count }, () => rng(sides));
  const more: number[] = [];
  if (spec.explode) {
    let again = first.filter((d) => d === sides).length;
    while (again > 0 && first.length + more.length < MAX_DICE) {
      const d = rng(sides);
      more.push(d);
      again += d === sides ? 0 : -1;
    }
  }
  const dice = [...first, ...more];
  const kept = dice.filter((d) => d >= hit);
  const hits = kept.length;
  const total = spec.limit !== undefined ? Math.min(hits, spec.limit) : hits;
  const glitch = spec.glitch && first.filter((d) => d === 1).length * 2 > first.length ? (hits === 0 ? "critical" : "glitch") : undefined;

  let text = `${count}d${sides} (${first.join(",")})`;
  if (more.length > 0) text += ` + ${more.length} more (${more.join(",")})`;
  text += ` = ${count_(hits)}`;
  if (spec.limit !== undefined && hits > spec.limit) text += `, limit ${spec.limit} = ${count_(total)}`;
  if (glitch) text += glitch === "critical" ? ", critical glitch" : ", glitch";
  return { dice, kept, total, text, engine: "pool", ...(spec.limit !== undefined ? { limit: spec.limit } : {}), ...(glitch ? { glitch } : {}) };
}
