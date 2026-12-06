import { randomInt, randomUUID } from "node:crypto";
import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { COMBAT_ROLLS, type DamageDie, type Hero, type RollRequest, type SheetValue, type TableRoll } from "../../shared/protocol.ts";
import { ratingValues } from "../../shared/sheet.ts";

export interface RollSpec {
  count: number;
  sides: number;
  keep?: "highest" | "lowest";
  keepCount?: number;
  modifier?: number;
}

export interface RollResult {
  dice: number[];
  kept: number[];
  total: number;
  text: string;
}

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);

export function rollDice(spec: RollSpec, rng: (sides: number) => number = (s) => randomInt(1, s + 1)): RollResult {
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

/** A die roller: a whole number from 1 to `sides`. */
export type Rng = (sides: number) => number;

const defaultRng: Rng = (s) => randomInt(1, s + 1);

/** 12 or 2 when exactly two d6 are kept and they are 6+6 or 1+1. */
export function naturalOf(kept: number[], sides: number): 12 | 2 | undefined {
  if (sides !== 6 || kept.length !== 2) return undefined;
  if (kept[0] === 6 && kept[1] === 6) return 12;
  if (kept[0] === 1 && kept[1] === 1) return 2;
  return undefined;
}

const DAMAGE_DICE: readonly DamageDie[] = ["d3", "d6", "d6H", "d6L"];
const okModifier = (n: unknown): n is number => isInt(n) && n >= -10 && n <= 15;
const signedText = (sum: number, modifier: number) => (modifier !== 0 ? ` ${modifier > 0 ? "+" : "-"}${Math.abs(modifier)} = ${sum + modifier}` : "");

function extraLabel(extra: number): string {
  if (extra === 0) return "Task Roll";
  const n = Math.abs(extra);
  return `Task Roll, ${n} ${extra > 0 ? "bonus" : "penalty"} ${n === 1 ? "die" : "dice"}`;
}

const findOn = (list: SheetValue[] | undefined, name: string) => list?.find((v) => v.name.toLowerCase() === name.trim().toLowerCase());

/**
 * "Strength + Melee" when the attribute and the combat ability or career the player picked are on this hero's sheet
 * (a combat ability only with the attribute the rules pair it with, see COMBAT_ROLLS); null otherwise. The names come
 * from the sheet, never from the browser.
 */
export function sheetPair(hero: Hero | null | undefined, sheet: unknown): string | null {
  if (!hero || !sheet || typeof sheet !== "object") return null;
  const { attribute, with: other } = sheet as Record<string, unknown>;
  if (typeof attribute !== "string" || typeof other !== "string" || attribute.length > 40 || other.length > 40) return null;
  const attr = findOn(ratingValues(hero.ratings, "attributes"), attribute);
  if (!attr) return null;
  const combat = findOn(ratingValues(hero.ratings, "combat"), other);
  if (combat) {
    const ok = COMBAT_ROLLS.some((c) => c.attribute.toLowerCase() === attr.name.toLowerCase() && c.ability.toLowerCase() === combat.name.toLowerCase());
    return ok ? `${attr.name} + ${combat.name}` : null;
  }
  const career = findOn(ratingValues(hero.ratings, "careers"), other);
  return career ? `${attr.name} + ${career.name}` : null;
}

/** A player's dice button, rolled by the Table. Throws a RangeError on a request it cannot roll. `hero`: the lane's hero, for a roll from the sheet. */
export function playerRoll(req: RollRequest, who: string, laneId: number, rng: Rng = defaultRng, now: () => Date = () => new Date(), hero: Hero | null = null): TableRoll {
  const r = req as unknown as Record<string, unknown> | null;
  if (!r || typeof r !== "object") throw new RangeError("not a roll");
  if (!okModifier(r.modifier)) throw new RangeError("modifier must be a whole number from -10 to 15");
  const modifier = r.modifier;
  const base = { id: randomUUID(), laneId, who, modifier, at: now().toISOString() };
  if (r.kind === "task") {
    const extra = r.extra;
    if (!isInt(extra) || extra < -3 || extra > 3) throw new RangeError("extra must be a whole number from -3 to 3");
    const res = rollDice(extra === 0 ? { count: 2, sides: 6, modifier } : { count: 2 + Math.abs(extra), sides: 6, keep: extra > 0 ? "highest" : "lowest", keepCount: 2, modifier }, rng);
    const natural = naturalOf(res.kept, 6);
    const pair = sheetPair(hero, r.sheet);
    const label = pair ? `${extraLabel(extra)}: ${pair}, ${modifier < 0 ? "-" : "+"}${Math.abs(modifier)}` : extraLabel(extra);
    return { ...base, kind: "task", label, dice: res.dice, kept: res.kept, total: res.total, ...(natural ? { natural } : {}), text: res.text };
  }
  if (r.kind === "damage") {
    const die = r.die as DamageDie;
    if (!DAMAGE_DICE.includes(die)) throw new RangeError("unknown damage die");
    if (die === "d3") {
      const d = rng(6);
      const k = Math.ceil(d / 2);
      return { ...base, kind: "damage", label: "Damage d3", dice: [d], kept: [k], total: k + modifier, text: `d3 (${d}→${k}) = ${k}${signedText(k, modifier)}` };
    }
    const res = rollDice(die === "d6" ? { count: 1, sides: 6, modifier } : { count: 2, sides: 6, keep: die === "d6H" ? "highest" : "lowest", keepCount: 1, modifier }, rng);
    return { ...base, kind: "damage", label: `Damage ${die}`, dice: res.dice, kept: res.kept, total: res.total, text: res.text };
  }
  throw new RangeError("not a roll");
}

/** What the GM gave roll_dice. */
export interface GmRollArgs {
  count: number;
  sides: number;
  keep?: "highest" | "lowest";
  keepCount?: number;
  modifier?: number;
  /** What the roll is for, shown to the players. */
  for?: string;
  /** A Task Roll: only then is a 6+6 or 1+1 a natural 12 or 2. */
  task?: boolean;
  /** Only the GM may know the result: the players see just that the GM rolled. */
  secret?: boolean;
}

/** A roll the GM made, as the players see it. */
export function gmRoll(result: RollResult, args: GmRollArgs, now: () => Date = () => new Date()): TableRoll {
  // A secret roll keeps nothing the players must not see: it is saved and shown like this everywhere.
  if (args.secret === true) {
    return { id: randomUUID(), laneId: null, who: "GM", kind: "gm", label: "", dice: [], kept: [], modifier: 0, total: 0, text: "", at: now().toISOString(), secret: true };
  }
  // A reaction or a random table on 2d6 is not a Task Roll, so 1+1 there is no "always fails".
  const natural = args.task === true ? naturalOf(result.kept, args.sides) : undefined;
  return {
    id: randomUUID(),
    laneId: null,
    who: "GM",
    kind: "gm",
    label: args.for?.trim() ?? "",
    dice: result.dice,
    kept: result.kept,
    modifier: args.modifier ?? 0,
    total: result.total,
    ...(natural ? { natural } : {}),
    text: result.text,
    at: now().toISOString(),
  };
}

/** The GM's dice tool. `onRoll` hears of every roll it makes (the Table shows it to the players). */
export function makeRollDiceTool(onRoll?: (result: RollResult, args: GmRollArgs) => void) {
  return tool(
    "roll_dice",
    "The Game Master's dice. Use it for every roll you make yourself: NPC and creature attacks, damage, random tables. " +
      "Gives genuinely random results. Examples: Task Roll 2d6 -> {count:2,sides:6,task:true}; bonus die -> {count:3,sides:6,keep:'highest',keepCount:2,task:true}; " +
      "penalty die -> {count:3,sides:6,keep:'lowest',keepCount:2,task:true}; d6H -> {count:2,sides:6,keep:'highest'}; d6L -> {count:2,sides:6,keep:'lowest'}. " +
      "The players see every roll you make on their screen, with your `for` text. " +
      "For a roll they must not see (a hidden trap check, a lie noticed or not), add secret: true: you still get the whole result, they see only that you rolled. Never write a secret roll's dice, result or purpose in your reply.",
    {
      count: z.number().int().min(1).max(10).describe("How many dice to roll"),
      sides: z.number().int().min(2).max(100).describe("Sides per die, 6 for a d6"),
      keep: z.enum(["highest", "lowest"]).optional().describe("Keep only the highest or lowest dice"),
      keepCount: z.number().int().min(1).max(10).optional().describe("How many dice to keep (default 1 when keep is set)"),
      modifier: z.number().int().optional().describe("Flat number added to the kept dice"),
      for: z.string().max(80).optional().describe("What the roll is for, shown to the players with the dice, e.g. 'Chief attacks Bear'."),
      task: z.boolean().optional().describe("true when this is a Task Roll"),
      secret: z.boolean().optional().describe("true for a roll the players must not see, e.g. a hidden trap check"),
    },
    async (args) => {
      let result: RollResult;
      try {
        result = rollDice(args);
      } catch (e) {
        return { content: [{ type: "text", text: `Could not roll: ${(e as Error).message}` }], isError: true };
      }
      try {
        onRoll?.(result, args);
      } catch (e) {
        console.error("Could not show the GM's roll:", e);
      }
      return { content: [{ type: "text", text: result.text }] };
    },
  );
}

/** The dice tool without anyone watching (kept for older callers). */
export const rollDiceTool = makeRollDiceTool();
