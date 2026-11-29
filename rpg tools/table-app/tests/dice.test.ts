import { expect, test } from "vitest";
import { gmRoll, makeRollDiceTool, naturalOf, playerRoll, rollDice } from "../server/tools/dice.ts";

const fixed = (values: number[]) => () => values.shift()!;

test("2d6 sums both dice", () => {
  const r = rollDice({ count: 2, sides: 6 }, fixed([5, 4]));
  expect(r).toMatchObject({ dice: [5, 4], kept: [5, 4], total: 9 });
  expect(r.text).toBe("2d6 (5,4) = 9");
});

test("penalty die: 3d6 keep lowest 2", () => {
  const r = rollDice({ count: 3, sides: 6, keep: "lowest", keepCount: 2 }, fixed([1, 5, 6]));
  expect(r.kept).toEqual([1, 5]);
  expect(r.total).toBe(6);
  expect(r.text).toBe("3d6 (1,5,6) keep lowest 2 = 6");
});

test("bonus die: 3d6 keep highest 2", () => {
  const r = rollDice({ count: 3, sides: 6, keep: "highest", keepCount: 2 }, fixed([1, 5, 6]));
  expect(r.kept).toEqual([5, 6]);
  expect(r.total).toBe(11);
});

test("keep without keepCount keeps one die", () => {
  const r = rollDice({ count: 2, sides: 6, keep: "highest" }, fixed([2, 5]));
  expect(r.kept).toEqual([5]);
  expect(r.total).toBe(5);
});

test("modifier is added and shown", () => {
  const r = rollDice({ count: 1, sides: 6, modifier: 3 }, fixed([3]));
  expect(r.total).toBe(6);
  expect(r.text).toBe("1d6 (3) = 3 +3 = 6");
});

test("negative modifier is subtracted and shown", () => {
  const r = rollDice({ count: 2, sides: 6, modifier: -1 }, fixed([4, 4]));
  expect(r.total).toBe(7);
  expect(r.text).toBe("2d6 (4,4) = 8 -1 = 7");
});

test("default rng stays in range", () => {
  for (let i = 0; i < 500; i++) {
    const r = rollDice({ count: 2, sides: 6 });
    expect(r.total).toBeGreaterThanOrEqual(2);
    expect(r.total).toBeLessThanOrEqual(12);
  }
});

test("bad specs throw", () => {
  expect(() => rollDice({ count: 0, sides: 6 })).toThrow(RangeError);
  expect(() => rollDice({ count: 11, sides: 6 })).toThrow(RangeError);
  expect(() => rollDice({ count: 2, sides: 1 })).toThrow(RangeError);
  expect(() => rollDice({ count: 2, sides: 6, keepCount: 3 })).toThrow(RangeError);
  expect(() => rollDice({ count: 1.5, sides: 6 })).toThrow(RangeError);
});

// ---------- the Table's dice: player buttons and the GM's rolls on screen ----------


const at = () => new Date("2026-11-29T20:00:00.000Z");

test("a plain Task Roll is 2d6 plus the modifier", () => {
  const r = playerRoll({ kind: "task", extra: 0, modifier: 2 }, "Bear", 1, fixed([5, 4]), at);
  expect(r).toMatchObject({ laneId: 1, who: "Bear", kind: "task", label: "Task Roll", dice: [5, 4], kept: [5, 4], modifier: 2, total: 11, text: "2d6 (5,4) = 9 +2 = 11", at: "2026-11-29T20:00:00.000Z" });
  expect(r.natural).toBeUndefined();
  expect(typeof r.id).toBe("string");
});

test("bonus dice keep the highest two, penalty dice the lowest two", () => {
  const one = playerRoll({ kind: "task", extra: 1, modifier: 0 }, "Bear", 1, fixed([2, 5, 6]), at);
  expect(one).toMatchObject({ label: "Task Roll, 1 bonus die", dice: [2, 5, 6], kept: [5, 6], total: 11, text: "3d6 (2,5,6) keep highest 2 = 11" });
  const two = playerRoll({ kind: "task", extra: 2, modifier: 0 }, "Bear", 1, fixed([1, 2, 5, 6]), at);
  expect(two).toMatchObject({ label: "Task Roll, 2 bonus dice", kept: [5, 6], total: 11 });
  const pen = playerRoll({ kind: "task", extra: -1, modifier: -1 }, "Bear", 1, fixed([2, 5, 6]), at);
  expect(pen).toMatchObject({ label: "Task Roll, 1 penalty die", kept: [2, 5], total: 6, text: "3d6 (2,5,6) keep lowest 2 = 7 -1 = 6" });
  const three = playerRoll({ kind: "task", extra: -3, modifier: 0 }, "Bear", 1, fixed([6, 6, 6, 1, 3]), at);
  expect(three).toMatchObject({ label: "Task Roll, 3 penalty dice", dice: [6, 6, 6, 1, 3], kept: [1, 3], total: 4 });
});

test("a natural 12 or 2 is read from the kept pair only", () => {
  expect(playerRoll({ kind: "task", extra: 0, modifier: 0 }, "Bear", 1, fixed([6, 6]), at).natural).toBe(12);
  expect(playerRoll({ kind: "task", extra: 0, modifier: 5 }, "Bear", 1, fixed([1, 1]), at).natural).toBe(2);
  // (6,6,1) with a penalty die keeps 1 and 6: no natural 12.
  expect(playerRoll({ kind: "task", extra: -1, modifier: 0 }, "Bear", 1, fixed([6, 6, 1]), at).natural).toBeUndefined();
  // (1,1,6) with a bonus die keeps 1 and 6: no natural 2.
  expect(playerRoll({ kind: "task", extra: 1, modifier: 0 }, "Bear", 1, fixed([1, 1, 6]), at).natural).toBeUndefined();
  expect(playerRoll({ kind: "task", extra: 1, modifier: 0 }, "Bear", 1, fixed([1, 6, 6]), at).natural).toBe(12);
  expect(naturalOf([6, 6], 6)).toBe(12);
  expect(naturalOf([6, 6], 8)).toBeUndefined();
  expect(naturalOf([6], 6)).toBeUndefined();
  expect(naturalOf([1, 1, 1], 6)).toBeUndefined();
});

test("damage dice: d6, d6H, d6L and d3", () => {
  expect(playerRoll({ kind: "damage", die: "d6", modifier: 3 }, "Bear", 1, fixed([4]), at)).toMatchObject({ kind: "damage", label: "Damage d6", dice: [4], kept: [4], total: 7, text: "1d6 (4) = 4 +3 = 7" });
  expect(playerRoll({ kind: "damage", die: "d6H", modifier: 0 }, "Bear", 1, fixed([2, 5]), at)).toMatchObject({ label: "Damage d6H", dice: [2, 5], kept: [5], total: 5, text: "2d6 (2,5) keep highest 1 = 5" });
  expect(playerRoll({ kind: "damage", die: "d6L", modifier: 1 }, "Bear", 1, fixed([2, 5]), at)).toMatchObject({ label: "Damage d6L", kept: [2], total: 3 });
  expect(playerRoll({ kind: "damage", die: "d3", modifier: 0 }, "Bear", 1, fixed([5]), at)).toMatchObject({ label: "Damage d3", dice: [5], kept: [3], total: 3, text: "d3 (5→3) = 3" });
  expect(playerRoll({ kind: "damage", die: "d3", modifier: -1 }, "Bear", 1, fixed([1]), at)).toMatchObject({ kept: [1], total: 0, text: "d3 (1→1) = 1 -1 = 0" });
  // Two d6 kept as one die never count as a natural.
  expect(playerRoll({ kind: "damage", die: "d6H", modifier: 0 }, "Bear", 1, fixed([6, 6]), at).natural).toBeUndefined();
});

test("bad roll requests throw a RangeError", () => {
  const bad: unknown[] = [
    { kind: "task", extra: 4, modifier: 0 },
    { kind: "task", extra: -4, modifier: 0 },
    { kind: "task", extra: 0.5, modifier: 0 },
    { kind: "task", extra: 0, modifier: 16 },
    { kind: "task", extra: 0, modifier: -11 },
    { kind: "task", extra: 0, modifier: 1.5 },
    { kind: "task", extra: "1", modifier: 0 },
    { kind: "damage", die: "d8", modifier: 0 },
    { kind: "damage", die: "d6", modifier: 99 },
    { kind: "attack" },
    null,
  ];
  for (const req of bad) expect(() => playerRoll(req as any, "Bear", 1, fixed([3, 3, 3, 3, 3]), at)).toThrow(RangeError);
});

test("a GM roll becomes a TableRoll with the GM's own words", () => {
  const args = { count: 2, sides: 6, modifier: 1, for: "  Chief attacks Bear " };
  const result = rollDice(args, fixed([6, 6]));
  expect(gmRoll(result, { ...args, task: true }, at)).toMatchObject({ laneId: null, who: "GM", kind: "gm", label: "Chief attacks Bear", dice: [6, 6], kept: [6, 6], modifier: 1, total: 13, natural: 12, text: "2d6 (6,6) = 12 +1 = 13" });
  expect(gmRoll(rollDice({ count: 1, sides: 20 }, fixed([7])), { count: 1, sides: 20 }, at)).toMatchObject({ label: "", modifier: 0, total: 7 });
});

test("a GM roll is a natural 12 or 2 only when the GM marks it as a Task Roll", () => {
  const reaction = { count: 2, sides: 6, for: "Mood of the tavern crowd" };
  expect(gmRoll(rollDice(reaction, fixed([1, 1])), reaction, at)).not.toHaveProperty("natural");
  expect(gmRoll(rollDice(reaction, fixed([6, 6])), { ...reaction, task: false }, at)).not.toHaveProperty("natural");
  expect(gmRoll(rollDice(reaction, fixed([1, 1])), { ...reaction, task: true }, at).natural).toBe(2);
  // A Task Roll with a bonus die looks at the kept pair.
  const bonus = { count: 3, sides: 6, keep: "highest" as const, keepCount: 2, task: true };
  expect(gmRoll(rollDice(bonus, fixed([1, 6, 6])), bonus, at).natural).toBe(12);
  expect(gmRoll(rollDice(bonus, fixed([1, 1, 6])), bonus, at)).not.toHaveProperty("natural");
});

test("roll_dice takes an optional task flag and passes it on", async () => {
  const seen: unknown[] = [];
  const t = makeRollDiceTool((_result, args) => seen.push(args)) as any;
  expect(Object.keys(t.inputSchema)).toContain("task");
  expect(t.inputSchema.task.description).toBe("true when this is a Task Roll");
  expect(t.inputSchema.task.safeParse(undefined).success).toBe(true);
  await t.handler({ count: 2, sides: 6, task: true, for: "Chief attacks Bear" }, {});
  expect(seen[0]).toMatchObject({ task: true });
});

test("the roll_dice tool tells the table about each roll it makes, with its `for`", async () => {
  const seen: [unknown, unknown][] = [];
  const t = makeRollDiceTool((result, args) => seen.push([result, args])) as any;
  const ok = await t.handler({ count: 2, sides: 6, for: "Goblin stabs Wolf" }, {});
  expect(ok.isError).toBeUndefined();
  expect(ok.content[0].text).toMatch(/^2d6 \(\d,\d\) = \d+$/);
  expect(seen.length).toBe(1);
  expect(seen[0][1]).toMatchObject({ count: 2, sides: 6, for: "Goblin stabs Wolf" });
  const bad = await t.handler({ count: 2, sides: 6, keepCount: 5 }, {});
  expect(bad.isError).toBe(true);
  expect(seen.length).toBe(1);
  // A table hook that fails never spoils the GM's roll.
  const broken = makeRollDiceTool(() => {
    throw new Error("boom");
  }) as any;
  expect((await broken.handler({ count: 1, sides: 6 }, {})).isError).toBeUndefined();
  // Without a hook it is the plain dice tool; the players are told in its description that they see the rolls.
  expect(t.description).toContain("The players see every roll you make on their screen, with your `for` text.");
});
