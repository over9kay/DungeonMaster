import { randomInt } from "node:crypto";
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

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

const rollDiceTool = tool(
  "roll_dice",
  "The Game Master's dice. Use it for every roll you make yourself: NPC and creature attacks, damage, random tables. " +
    "Gives genuinely random results. Examples: Task Roll 2d6 -> {count:2,sides:6}; bonus die -> {count:3,sides:6,keep:'highest',keepCount:2}; " +
    "penalty die -> {count:3,sides:6,keep:'lowest',keepCount:2}; d6H -> {count:2,sides:6,keep:'highest'}; d6L -> {count:2,sides:6,keep:'lowest'}.",
  {
    count: z.number().int().min(1).max(10).describe("How many dice to roll"),
    sides: z.number().int().min(2).max(100).describe("Sides per die, 6 for a d6"),
    keep: z.enum(["highest", "lowest"]).optional().describe("Keep only the highest or lowest dice"),
    keepCount: z.number().int().min(1).max(10).optional().describe("How many dice to keep (default 1 when keep is set)"),
    modifier: z.number().int().optional().describe("Flat number added to the kept dice"),
  },
  async (args) => {
    try {
      return { content: [{ type: "text", text: rollDice(args).text }] };
    } catch (e) {
      return { content: [{ type: "text", text: `Could not roll: ${(e as Error).message}` }], isError: true };
    }
  },
);

export const tableToolServer = createSdkMcpServer({ name: "table", tools: [rollDiceTool] });
