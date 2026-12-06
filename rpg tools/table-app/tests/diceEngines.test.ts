// The three kinds of dice (server\tools\diceEngines.ts), each with dice a test hands out.
import { expect, test } from "vitest";
import { MAX_DICE } from "../shared/dice.ts";
import { rollFate, rollHalved, rollPool, rollSum } from "../server/tools/diceEngines.ts";

/** Hands out these faces in turn, again and again. */
const fixed = (faces: number[]) => {
  let i = 0;
  return () => faces[i++ % faces.length];
};

// ---- sum ----
test("a sum adds its dice, keeps the highest or lowest when told to, and adds the modifier", () => {
  expect(rollSum({ count: 2, sides: 6, modifier: 2 }, fixed([5, 4]))).toEqual({ dice: [5, 4], kept: [5, 4], total: 11, text: "2d6 (5,4) = 9 +2 = 11" });
  expect(rollSum({ count: 3, sides: 6, keep: "highest", keepCount: 2 }, fixed([2, 5, 6]))).toMatchObject({ kept: [5, 6], total: 11, text: "3d6 (2,5,6) keep highest 2 = 11" });
  expect(rollSum({ count: 2, sides: 10, keep: "lowest", modifier: -1 }, fixed([7, 3]))).toMatchObject({ kept: [3], total: 2, text: "2d10 (7,3) keep lowest 1 = 3 -1 = 2" });
  // A sum never says which engine it is: its rolls look as they always did.
  expect(rollSum({ count: 1, sides: 6 }, fixed([4]))).not.toHaveProperty("engine");
});

test("a halved die counts half its face, rounded up", () => {
  expect(rollHalved(6, 0, fixed([5]))).toEqual({ dice: [5], kept: [3], total: 3, text: "d3 (5→3) = 3" });
  expect(rollHalved(6, -1, fixed([1]))).toMatchObject({ kept: [1], total: 0, text: "d3 (1→1) = 1 -1 = 0" });
  expect(rollHalved(10, 2, fixed([10]))).toMatchObject({ kept: [5], total: 7, text: "d5 (10→5) = 5 +2 = 7" });
});

// ---- fate ----
test("fate dice are minus, blank or plus, added to a number", () => {
  // A die's three faces: 1 is a minus, 2 a blank, 3 a plus.
  expect(rollFate({ count: 4, modifier: 3 }, fixed([3, 1, 2, 3]))).toEqual({ dice: [1, -1, 0, 1], kept: [1, -1, 0, 1], total: 4, text: "4dF (+,-,0,+) = +1 +3 = +4", engine: "fate" });
  expect(rollFate({ count: 4 }, fixed([1, 1, 1, 1]))).toMatchObject({ total: -4, text: "4dF (-,-,-,-) = -4" });
  expect(rollFate({ count: 4, modifier: -1 }, fixed([2, 2, 2, 2]))).toMatchObject({ total: -1, text: "4dF (0,0,0,0) = +0 -1 = -1" });
  expect(rollFate({ count: 2, modifier: 1 }, fixed([3, 3]))).toMatchObject({ dice: [1, 1], total: 3, text: "2dF (+,+) = +2 +1 = +3" });
});

test("every fate die asks for one of three faces", () => {
  const asked: number[] = [];
  rollFate({ count: 4 }, (sides) => (asked.push(sides), 2));
  expect(asked).toEqual([3, 3, 3, 3]);
});

// ---- pool ----
const pool = (faces: number[], more: object = {}) => rollPool({ count: faces.length, sides: 6, hit: 5, glitch: true, ...more }, fixed(faces));

test("a pool counts the dice at or above its hit number", () => {
  expect(pool([6, 5, 4, 3, 2, 1])).toEqual({ dice: [6, 5, 4, 3, 2, 1], kept: [6, 5], total: 2, text: "6d6 (6,5,4,3,2,1) = 2 hits", engine: "pool" });
  expect(pool([5, 2, 3])).toMatchObject({ total: 1, text: "3d6 (5,2,3) = 1 hit" });
  expect(pool([2, 3, 4])).toMatchObject({ kept: [], total: 0, text: "3d6 (2,3,4) = 0 hits" });
  expect(rollPool({ count: 3, sides: 10, hit: 8, words: ["success", "successes"] }, fixed([8, 10, 7]))).toMatchObject({ kept: [8, 10], total: 2, text: "3d10 (8,10,7) = 2 successes" });
});

test("a limit caps the hits that count, and is only named when it bites", () => {
  expect(pool([6, 5, 5, 6, 2], { limit: 3 })).toMatchObject({ kept: [6, 5, 5, 6], total: 3, limit: 3, text: "5d6 (6,5,5,6,2) = 4 hits, limit 3 = 3 hits" });
  expect(pool([6, 5, 2], { limit: 3 })).toMatchObject({ total: 2, limit: 3, text: "3d6 (6,5,2) = 2 hits" });
  expect(pool([6, 5, 2], { limit: 0 })).toMatchObject({ total: 0, limit: 0, text: "3d6 (6,5,2) = 2 hits, limit 0 = 0 hits" });
  expect(pool([6, 5, 2])).not.toHaveProperty("limit");
});

test("more than half of the dice showing 1 is a glitch; with no hit, a critical one", () => {
  expect(pool([1, 1, 1, 5, 6])).toMatchObject({ total: 2, glitch: "glitch", text: "5d6 (1,1,1,5,6) = 2 hits, glitch" });
  expect(pool([1, 1, 1, 2, 3])).toMatchObject({ total: 0, glitch: "critical", text: "5d6 (1,1,1,2,3) = 0 hits, critical glitch" });
  // Exactly half is none.
  expect(pool([1, 1, 5, 6])).not.toHaveProperty("glitch");
  expect(pool([1])).toMatchObject({ glitch: "critical" });
  // A game that names no glitch has none.
  expect(rollPool({ count: 3, sides: 6, hit: 5 }, fixed([1, 1, 1]))).not.toHaveProperty("glitch");
  // A limit that takes every hit away does not make it critical: the dice did hit.
  expect(pool([1, 1, 1, 5, 6], { limit: 0 })).toMatchObject({ glitch: "glitch" });
});

test("with dice rolled again, every highest face brings one more die, and so on", () => {
  // Two sixes: two more dice; the first of them is a six again: one more.
  expect(rollPool({ count: 4, sides: 6, hit: 5, explode: true, glitch: true }, fixed([6, 6, 2, 1, 6, 5, 3]))).toEqual({
    dice: [6, 6, 2, 1, 6, 5, 3],
    kept: [6, 6, 6, 5],
    total: 4,
    text: "4d6 (6,6,2,1) + 3 more (6,5,3) = 4 hits",
    engine: "pool",
  });
  // Without it, sixes are only hits.
  expect(rollPool({ count: 2, sides: 6, hit: 5 }, fixed([6, 6, 6]))).toMatchObject({ dice: [6, 6] });
  // A glitch is read from the dice first rolled.
  expect(rollPool({ count: 3, sides: 6, hit: 5, explode: true, glitch: true }, fixed([1, 1, 6, 2]))).toMatchObject({ dice: [1, 1, 6, 2], glitch: "glitch" });
});

test("dice that only ever show the highest face stop at the most dice a roll may have", () => {
  const r = rollPool({ count: 10, sides: 6, hit: 5, explode: true }, fixed([6]));
  expect(r.dice.length).toBe(MAX_DICE);
  expect(r.total).toBe(MAX_DICE);
});

test("each engine refuses what it cannot roll", () => {
  expect(() => rollSum({ count: 11, sides: 6 })).toThrow(RangeError);
  expect(() => rollSum({ count: 2, sides: 6, keepCount: 3 })).toThrow(RangeError);
  expect(() => rollFate({ count: 0 })).toThrow(RangeError);
  expect(() => rollFate({ count: 4, modifier: 0.5 })).toThrow(RangeError);
  expect(() => rollPool({ count: 0, sides: 6, hit: 5 })).toThrow(RangeError);
  expect(() => rollPool({ count: MAX_DICE + 1, sides: 6, hit: 5 })).toThrow(RangeError);
  expect(() => rollPool({ count: 3, sides: 6, hit: 7 })).toThrow(RangeError);
  expect(() => rollPool({ count: 3, sides: 6, hit: 5, limit: -1 })).toThrow(RangeError);
  expect(() => rollPool({ count: 3, sides: 6, hit: 5, limit: 1.5 })).toThrow(RangeError);
});
