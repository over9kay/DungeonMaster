import { expect, test } from "vitest";
import { gmRoll, makeRollDiceTool, naturalOf, playerRoll, rollDice } from "../server/tools/dice.ts";
import { parseParty } from "../server/saga/party.ts";
import { LEMURIA_DICE, LEMURIA_SHEET } from "./helpers/lemuriaSheets.ts";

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
/** Lemuria's Task Roll, as its pack has it. */
const TASK = LEMURIA_DICE.rolls[0];

test("a plain Task Roll is 2d6 plus the modifier", () => {
  const r = playerRoll(LEMURIA_DICE, { roll: "task", extra: 0, modifier: 2 }, "Bear", 1, fixed([5, 4]), at);
  expect(r).toMatchObject({ laneId: 1, who: "Bear", kind: "task", label: "Task Roll", dice: [5, 4], kept: [5, 4], modifier: 2, total: 11, text: "2d6 (5,4) = 9 +2 = 11", at: "2026-11-29T20:00:00.000Z" });
  expect(r.natural).toBeUndefined();
  expect(typeof r.id).toBe("string");
});

test("bonus dice keep the highest two, penalty dice the lowest two", () => {
  const one = playerRoll(LEMURIA_DICE, { roll: "task", extra: 1, modifier: 0 }, "Bear", 1, fixed([2, 5, 6]), at);
  expect(one).toMatchObject({ label: "Task Roll, 1 bonus die", dice: [2, 5, 6], kept: [5, 6], total: 11, text: "3d6 (2,5,6) keep highest 2 = 11" });
  const two = playerRoll(LEMURIA_DICE, { roll: "task", extra: 2, modifier: 0 }, "Bear", 1, fixed([1, 2, 5, 6]), at);
  expect(two).toMatchObject({ label: "Task Roll, 2 bonus dice", kept: [5, 6], total: 11 });
  const pen = playerRoll(LEMURIA_DICE, { roll: "task", extra: -1, modifier: -1 }, "Bear", 1, fixed([2, 5, 6]), at);
  expect(pen).toMatchObject({ label: "Task Roll, 1 penalty die", kept: [2, 5], total: 6, text: "3d6 (2,5,6) keep lowest 2 = 7 -1 = 6" });
  const three = playerRoll(LEMURIA_DICE, { roll: "task", extra: -3, modifier: 0 }, "Bear", 1, fixed([6, 6, 6, 1, 3]), at);
  expect(three).toMatchObject({ label: "Task Roll, 3 penalty dice", dice: [6, 6, 6, 1, 3], kept: [1, 3], total: 4 });
});

test("a natural 12 or 2 is read from the kept pair only", () => {
  expect(playerRoll(LEMURIA_DICE, { roll: "task", extra: 0, modifier: 0 }, "Bear", 1, fixed([6, 6]), at).natural).toBe(12);
  expect(playerRoll(LEMURIA_DICE, { roll: "task", extra: 0, modifier: 5 }, "Bear", 1, fixed([1, 1]), at).natural).toBe(2);
  // (6,6,1) with a penalty die keeps 1 and 6: no natural 12.
  expect(playerRoll(LEMURIA_DICE, { roll: "task", extra: -1, modifier: 0 }, "Bear", 1, fixed([6, 6, 1]), at).natural).toBeUndefined();
  // (1,1,6) with a bonus die keeps 1 and 6: no natural 2.
  expect(playerRoll(LEMURIA_DICE, { roll: "task", extra: 1, modifier: 0 }, "Bear", 1, fixed([1, 1, 6]), at).natural).toBeUndefined();
  expect(playerRoll(LEMURIA_DICE, { roll: "task", extra: 1, modifier: 0 }, "Bear", 1, fixed([1, 6, 6]), at).natural).toBe(12);
  expect(naturalOf(TASK, [6, 6], 6)).toBe(12);
  expect(naturalOf(TASK, [6, 6], 8)).toBeUndefined();
  expect(naturalOf(TASK, [6], 6)).toBeUndefined();
  expect(naturalOf(TASK, [1, 1, 1], 6)).toBeUndefined();
});

test("damage dice: d6, d6H, d6L and d3", () => {
  expect(playerRoll(LEMURIA_DICE, { roll: "d6", modifier: 3 }, "Bear", 1, fixed([4]), at)).toMatchObject({ kind: "damage", label: "Damage d6", dice: [4], kept: [4], total: 7, text: "1d6 (4) = 4 +3 = 7" });
  expect(playerRoll(LEMURIA_DICE, { roll: "d6H", modifier: 0 }, "Bear", 1, fixed([2, 5]), at)).toMatchObject({ label: "Damage d6H", dice: [2, 5], kept: [5], total: 5, text: "2d6 (2,5) keep highest 1 = 5" });
  expect(playerRoll(LEMURIA_DICE, { roll: "d6L", modifier: 1 }, "Bear", 1, fixed([2, 5]), at)).toMatchObject({ label: "Damage d6L", kept: [2], total: 3 });
  expect(playerRoll(LEMURIA_DICE, { roll: "d3", modifier: 0 }, "Bear", 1, fixed([5]), at)).toMatchObject({ label: "Damage d3", dice: [5], kept: [3], total: 3, text: "d3 (5→3) = 3" });
  expect(playerRoll(LEMURIA_DICE, { roll: "d3", modifier: -1 }, "Bear", 1, fixed([1]), at)).toMatchObject({ kept: [1], total: 0, text: "d3 (1→1) = 1 -1 = 0" });
  // Two d6 kept as one die never count as a natural.
  expect(playerRoll(LEMURIA_DICE, { roll: "d6H", modifier: 0 }, "Bear", 1, fixed([6, 6]), at).natural).toBeUndefined();
});

test("bad roll requests throw a RangeError", () => {
  const bad: unknown[] = [
    { roll: "task", extra: 4, modifier: 0 },
    { roll: "task", extra: -4, modifier: 0 },
    { roll: "task", extra: 0.5, modifier: 0 },
    { roll: "task", extra: 0, modifier: 16 },
    { roll: "task", extra: 0, modifier: -11 },
    { roll: "task", extra: 0, modifier: 1.5 },
    { roll: "task", extra: "1", modifier: 0 },
    { roll: "d8", modifier: 0 },
    { roll: "d6", modifier: 99 },
    { roll: "attack" },
    null,
  ];
  for (const req of bad) expect(() => playerRoll(LEMURIA_DICE, req, "Bear", 1, fixed([3, 3, 3, 3, 3]), at)).toThrow(RangeError);
});

test("a GM roll becomes a TableRoll with the GM's own words", () => {
  const args = { count: 2, sides: 6, modifier: 1, for: "  Chief attacks Bear " };
  const result = rollDice(args, fixed([6, 6]));
  expect(gmRoll(result, { ...args, task: true }, at, LEMURIA_DICE)).toMatchObject({ laneId: null, who: "GM", kind: "gm", label: "Chief attacks Bear", dice: [6, 6], kept: [6, 6], modifier: 1, total: 13, natural: 12, text: "2d6 (6,6) = 12 +1 = 13" });
  expect(gmRoll(rollDice({ count: 1, sides: 20 }, fixed([7])), { count: 1, sides: 20 }, at, LEMURIA_DICE)).toMatchObject({ label: "", modifier: 0, total: 7 });
});

test("a GM roll is a natural 12 or 2 only when the GM marks it as a Task Roll", () => {
  const reaction = { count: 2, sides: 6, for: "Mood of the tavern crowd" };
  expect(gmRoll(rollDice(reaction, fixed([1, 1])), reaction, at, LEMURIA_DICE)).not.toHaveProperty("natural");
  expect(gmRoll(rollDice(reaction, fixed([6, 6])), { ...reaction, task: false }, at, LEMURIA_DICE)).not.toHaveProperty("natural");
  expect(gmRoll(rollDice(reaction, fixed([1, 1])), { ...reaction, task: true }, at, LEMURIA_DICE).natural).toBe(2);
  // A Task Roll with a bonus die looks at the kept pair.
  const bonus = { count: 3, sides: 6, keep: "highest" as const, keepCount: 2, task: true };
  expect(gmRoll(rollDice(bonus, fixed([1, 6, 6])), bonus, at, LEMURIA_DICE).natural).toBe(12);
  expect(gmRoll(rollDice(bonus, fixed([1, 1, 6])), bonus, at, LEMURIA_DICE)).not.toHaveProperty("natural");
});

test("roll_dice takes an optional task flag and passes it on", async () => {
  const seen: unknown[] = [];
  const t = makeRollDiceTool((_result, args) => seen.push(args), LEMURIA_DICE) as any;
  expect(Object.keys(t.inputSchema)).toContain("task");
  expect(t.inputSchema.task.description).toBe("true when this is a Task Roll");
  expect(t.inputSchema.task.safeParse(undefined).success).toBe(true);
  await t.handler({ count: 2, sides: 6, task: true, for: "Chief attacks Bear" }, {});
  expect(seen[0]).toMatchObject({ task: true });
});

test("the roll_dice tool tells the table about each roll it makes, with its `for`", async () => {
  const seen: [unknown, unknown][] = [];
  const t = makeRollDiceTool((result, args) => seen.push([result, args]), LEMURIA_DICE) as any;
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

// ---------- secret GM rolls and the sheet's numbers ----------

test("a secret GM roll keeps no numbers and no `for` text for the players", () => {
  const args = { count: 3, sides: 100, modifier: 7, for: "ZZTRAP pit", task: true, secret: true };
  const r = gmRoll(rollDice(args, fixed([97, 98, 96])), args, at, LEMURIA_DICE);
  expect(r).toMatchObject({ laneId: null, who: "GM", kind: "gm", secret: true, label: "", dice: [], kept: [], modifier: 0, total: 0, text: "", at: "2026-11-29T20:00:00.000Z" });
  expect(r.natural).toBeUndefined();
  const open = gmRoll(rollDice({ count: 2, sides: 6 }, fixed([6, 6])), { count: 2, sides: 6, task: true, secret: false }, at, LEMURIA_DICE);
  expect(open.secret).toBeUndefined();
  expect(open.natural).toBe(12);
});

test("roll_dice takes an optional secret flag; the GM still gets the whole result", async () => {
  const seen: unknown[] = [];
  const t = makeRollDiceTool((_result, args) => seen.push(args), LEMURIA_DICE) as any;
  expect(t.inputSchema.secret.description).toBe("true for a roll the players must not see, e.g. a hidden trap check");
  expect(t.inputSchema.secret.safeParse(undefined).success).toBe(true);
  const res = await t.handler({ count: 2, sides: 6, secret: true, for: "trap" }, {});
  expect(res.content[0].text).toMatch(/^2d6 \(\d,\d\) = \d+$/);
  expect(seen[0]).toMatchObject({ secret: true });
  expect(t.description).toContain("secret: true");
});

const sheetHero = parseParty(
  "## Bear of Valgard\nAttributes: Strength 3 Agility 1 Mind 0 Appeal 0\nCombat: Initiative 0 Melee 3 Ranged 0 Defence 1\nCareers: Barbarian 2, Hunter 1\n",
  LEMURIA_SHEET,
).heroes[0];

test("a Task Roll from the sheet is labelled with the attribute and the ability or career", () => {
  const melee = playerRoll(LEMURIA_DICE, { roll: "task", extra: 0, modifier: 6, use: ["Strength", "Melee"] }, "Bear", 1, fixed([3, 4]), at, sheetHero);
  expect(melee).toMatchObject({ label: "Task Roll: Strength + Melee, +6", modifier: 6, total: 13 });
  const bonus = playerRoll(LEMURIA_DICE, { roll: "task", extra: 1, modifier: 1, use: ["mind", "hunter"] }, "Bear", 1, fixed([3, 4, 5]), at, sheetHero);
  expect(bonus.label).toBe("Task Roll, 1 bonus die: Mind + Hunter, +1");
  const init = playerRoll(LEMURIA_DICE, { roll: "task", extra: 0, modifier: -1, use: ["Mind", "Initiative"] }, "Bear", 1, fixed([3, 4]), at, sheetHero);
  expect(init.label).toBe("Task Roll: Mind + Initiative, -1");
  const zero = playerRoll(LEMURIA_DICE, { roll: "task", extra: 0, modifier: 0, use: ["Agility", "Ranged"] }, "Bear", 1, fixed([3, 4]), at, sheetHero);
  expect(zero.label).toBe("Task Roll: Agility + Ranged, +0");
});

test("sheet names that are not on the hero's sheet, or a pairing the rules do not have, leave the plain label", () => {
  const plain = (sheet: unknown, hero: typeof sheetHero | null = sheetHero) =>
    playerRoll(LEMURIA_DICE, { roll: "task", extra: 0, modifier: 2, use: sheet }, "Bear", 1, fixed([3, 4]), at, hero).label;
  expect(plain(["Strength", "Sorcerer"])).toBe("Task Roll");
  expect(plain(["Luck", "Hunter"])).toBe("Task Roll");
  expect(plain(["Mind", "Melee"])).toBe("Task Roll");
  expect(plain(["Agility", "Defence"])).toBe("Task Roll");
  expect(plain(["Strength <b>", "Melee"])).toBe("Task Roll");
  expect(plain("Strength + Melee")).toBe("Task Roll");
  expect(plain(["Strength", "Melee"], null)).toBe("Task Roll");
  // A damage roll never carries a sheet label.
  expect(playerRoll(LEMURIA_DICE, { roll: "d6", modifier: 0, use: ["Strength", "Melee"] }, "Bear", 1, fixed([3]), at, sheetHero).label).toBe("Damage d6");
});
