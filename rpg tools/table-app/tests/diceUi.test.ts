import { expect, test } from "vitest";
import type { Hero, RatingGroup, SheetValue, TableRoll } from "../shared/protocol.ts";
import fs from "node:fs";
import path from "node:path";
import { diceSchema, mainRoll, rollById, type DiceDef } from "../shared/dice.ts";
import {
  DEFAULT_DICE,
  choiceName,
  chooseSheetValue,
  crossChoice,
  defaultDice,
  diceFaces,
  extraLabel,
  faceText,
  isSet,
  mainRequest,
  pairChoices,
  rollNews,
  rollSummary,
  rollsFor,
  roundTookRolls,
  secretRollText,
  setText,
  poolUnit,
  sideModifier,
  sideRequest,
  sideRolls,
  signed,
  singleChoices,
  stepExtra,
  stepLimit,
  stepModifier,
  totalText,
  trayTitle,
  withArticle,
  type DiceSettings,
} from "../web/dice.ts";
import { LEMURIA_DICE } from "./helpers/lemuriaSheets.ts";

/** Lemuria's Task Roll and its two ways to add sheet values, as its pack has them. */
const TASK = mainRoll(LEMURIA_DICE);
const [FIGHT, CAREER] = TASK.adds!;
const set = (over: Partial<DiceSettings>): DiceSettings => ({ ...DEFAULT_DICE, ...over });
const damage = (id: string) => rollById(LEMURIA_DICE, id)!;

function roll(over: Partial<TableRoll>): TableRoll {
  return {
    id: "r1",
    laneId: 1,
    who: "Bear",
    kind: "task",
    label: "Task Roll",
    dice: [3, 4],
    kept: [3, 4],
    modifier: 0,
    total: 7,
    text: "2d6 (3,4) = 7",
    at: "2026-11-29T20:00:00.000Z",
    ...over,
  };
}

test("the default dice are a plain Task Roll with no modifier", () => {
  expect(DEFAULT_DICE).toEqual({ extra: 0, modifier: 0, use: null, limit: null, explode: false });
  expect(defaultDice(TASK)).toBe(DEFAULT_DICE);
});

test("bonus and penalty dice step from -3 to 3", () => {
  let s = DEFAULT_DICE;
  for (let i = 0; i < 5; i++) s = stepExtra(s, 1, TASK);
  expect(s.extra).toBe(3);
  for (let i = 0; i < 9; i++) s = stepExtra(s, -1, TASK);
  expect(s.extra).toBe(-3);
  expect(stepExtra(set({ modifier: 4 }), 1, TASK)).toEqual(set({ extra: 1, modifier: 4 }));
});

test("the modifier steps from -10 to 15", () => {
  let s = DEFAULT_DICE;
  for (let i = 0; i < 20; i++) s = stepModifier(s, 1, TASK);
  expect(s.modifier).toBe(15);
  for (let i = 0; i < 40; i++) s = stepModifier(s, -1, TASK);
  expect(s.modifier).toBe(-10);
  expect(stepModifier(set({ extra: -2 }), 1, TASK)).toEqual(set({ extra: -2, modifier: 1 }));
});

test("extra dice are named in plain words", () => {
  expect(extraLabel(0, TASK)).toBe("Normal");
  expect(extraLabel(1, TASK)).toBe("1 bonus die");
  expect(extraLabel(2, TASK)).toBe("2 bonus dice");
  expect(extraLabel(3, TASK)).toBe("3 bonus dice");
  expect(extraLabel(-1, TASK)).toBe("1 penalty die");
  expect(extraLabel(-3, TASK)).toBe("3 penalty dice");
});

test("a Task Roll request carries the extra dice and the modifier", () => {
  expect(mainRequest(set({ extra: 1, modifier: 2 }), TASK)).toEqual({ roll: "task", extra: 1, modifier: 2 });
  expect(mainRequest(DEFAULT_DICE, TASK)).toEqual({ roll: "task", extra: 0, modifier: 0 });
});

test("a damage request carries the die and the modifier", () => {
  expect(sideRequest(damage("d6H"), 1)).toEqual({ roll: "d6H", modifier: 1 });
  expect(sideRequest(damage("d3"), 0)).toEqual({ roll: "d3", modifier: 0 });
  // The damage dice stand in one row of the tray, under the group's name.
  expect(sideRolls(LEMURIA_DICE).map((row) => [row.name, row.rolls.map((r) => r.button)])).toEqual([["Damage", ["d3", "d6", "d6H", "d6L"]]]);
});

test("rollsFor picks one lane's rolls in order", () => {
  const rolls = [roll({ id: "a", laneId: 1 }), roll({ id: "b", laneId: 2 }), roll({ id: "c", laneId: 1 })];
  expect(rollsFor(rolls, 1).map((r) => r.id)).toEqual(["a", "c"]);
  expect(rollsFor(rolls, 3)).toEqual([]);
});

test("diceFaces greys out the dropped dice, counting duplicates", () => {
  expect(diceFaces(roll({ dice: [5, 5, 2], kept: [5, 5] }))).toEqual([
    { value: 5, kept: true },
    { value: 5, kept: true },
    { value: 2, kept: false },
  ]);
  expect(diceFaces(roll({ dice: [5, 2, 5], kept: [5, 2] }))).toEqual([
    { value: 5, kept: true },
    { value: 2, kept: true },
    { value: 5, kept: false },
  ]);
  expect(diceFaces(roll({ dice: [6, 6, 6], kept: [6, 6] })).filter((f) => !f.kept)).toHaveLength(1);
});

test("diceFaces keeps every die when nothing was dropped (a d3 shows the d6 rolled)", () => {
  expect(diceFaces(roll({ kind: "damage", dice: [5], kept: [3] }))).toEqual([{ value: 5, kept: true }]);
  expect(diceFaces(roll({ kind: "gm", dice: [17], kept: [17] }))).toEqual([{ value: 17, kept: true }]);
});

test("a roll's news names a natural 12 or 2 in the pack's words", () => {
  expect(rollNews(roll({ dice: [6, 6], kept: [6, 6], natural: 12 }), LEMURIA_DICE)).toEqual({ text: "Natural 12 – always succeeds", tone: "good", short: "12!" });
  expect(rollNews(roll({ dice: [1, 1], kept: [1, 1], natural: 2 }), LEMURIA_DICE)).toEqual({ text: "Natural 2 – always fails", tone: "bad", short: "2!" });
  expect(rollNews(roll({}), LEMURIA_DICE)).toBeNull();
  // The GM's roll, and a roll saved before rolls named their pack's roll: the game's main roll.
  expect(rollNews(roll({ kind: "gm", laneId: null, dice: [6, 6], kept: [6, 6], natural: 12 }), LEMURIA_DICE)?.text).toBe("Natural 12 – always succeeds");
  // Without the pack (no evening yet) it is still named, plainly.
  expect(rollNews(roll({ dice: [6, 6], kept: [6, 6], natural: 12 }), undefined)).toEqual({ text: "Natural 12", tone: null, short: "12!" });
});

test("signed shows the sign, with a true minus", () => {
  expect(signed(2)).toBe("+2");
  expect(signed(0)).toBe("+0");
  expect(signed(-1)).toBe("−1");
});


// ---- quick choices from the hero's sheet ----
function hero(over: Partial<Hero>): Hero {
  return { name: "Bear", title: "Bear of Valgard", player: null, trackers: [], ratings: [], lists: [], rest: [], penalties: [], raw: "", ...over };
}
/** Lemuria's three groups of named numbers, as the sheet reader gives them. */
const attributes = (values: SheetValue[]): RatingGroup => ({ id: "attributes", name: "Attributes", show: "signed", values });
const combat = (values: SheetValue[]): RatingGroup => ({ id: "combat", name: "Combat", show: "signed", values });
const careers = (values: SheetValue[]): RatingGroup => ({ id: "careers", name: "Careers", show: "plain", values });
const BEAR = hero({
  ratings: [
    attributes([
      { name: "Strength", value: 3 },
      { name: "Agility", value: 1 },
      { name: "Mind", value: 0 },
      { name: "Appeal", value: 0 },
    ]),
    combat([
      { name: "Initiative", value: 0 },
      { name: "Melee", value: 3 },
      { name: "Ranged", value: 0 },
      { name: "Defence", value: 1 },
    ]),
    careers([
      { name: "Barbarian", value: 2 },
      { name: "Hunter", value: 1 },
    ]),
  ],
});

test("combat choices pair each combat ability with its attribute, as the GM skill does (no Defence roll)", () => {
  expect(pairChoices(BEAR, FIGHT)).toEqual([
    { names: ["Mind", "Initiative"], value: 0 },
    { names: ["Agility", "Melee"], value: 4 },
    { names: ["Strength", "Melee"], value: 6, note: "brawling, grappling or an all-power blow" },
    { names: ["Agility", "Ranged"], value: 1 },
  ]);
});

test("combat choices skip what the sheet does not have; a sheet without the lines gives none", () => {
  expect(pairChoices(hero({ ratings: [attributes([{ name: "Strength", value: 2 }]), combat([{ name: "Melee", value: 1 }])] }), FIGHT)).toEqual([
    { names: ["Strength", "Melee"], value: 3, note: "brawling, grappling or an all-power blow" },
  ]);
  expect(pairChoices(hero({}), FIGHT)).toEqual([]);
  expect(pairChoices(null, FIGHT)).toEqual([]);
});

test("an attribute and a career make a non-combat choice", () => {
  expect(crossChoice(BEAR, CAREER, "Mind", "Hunter")).toEqual({ names: ["Mind", "Hunter"], value: 1 });
  expect(crossChoice(BEAR, CAREER, "Strength", "Barbarian")).toEqual({ names: ["Strength", "Barbarian"], value: 5 });
  expect(crossChoice(BEAR, CAREER, "Luck", "Hunter")).toBeNull();
  expect(crossChoice(BEAR, CAREER, "Mind", "Sailor")).toBeNull();
});

test("choiceName reads like the sheet", () => {
  expect(choiceName({ names: ["Strength", "Melee"] })).toBe("Strength + Melee");
  expect(choiceName({ names: ["Fight"] })).toBe("Fight");
});

test("choosing a sheet value sets the modifier and names it; the extra dice stay", () => {
  const s = chooseSheetValue(set({ extra: 1 }), { names: ["Strength", "Melee"], value: 6 }, TASK);
  expect(s).toEqual(set({ extra: 1, modifier: 6, use: { names: ["Strength", "Melee"] } }));
});

test("a chosen sheet value is kept inside -10..15", () => {
  expect(chooseSheetValue(DEFAULT_DICE, { names: ["A", "B"], value: 20 }, TASK).modifier).toBe(15);
  expect(chooseSheetValue(DEFAULT_DICE, { names: ["A", "B"], value: -12 }, TASK).modifier).toBe(-10);
});

test("the player can still step the modifier after choosing; the choice stays", () => {
  const s = stepModifier(chooseSheetValue(DEFAULT_DICE, { names: ["Strength", "Melee"], value: 6 }, TASK), -1, TASK);
  expect(s).toEqual(set({ modifier: 5, use: { names: ["Strength", "Melee"] } }));
});

test("a Task Roll request carries the chosen sheet values for the label", () => {
  expect(mainRequest(set({ modifier: 6, use: { names: ["Strength", "Melee"] } }), TASK)).toEqual({ roll: "task", extra: 0, modifier: 6, use: ["Strength", "Melee"] });
});

test("the roll summary names the sheet value, the extra dice and the modifier", () => {
  expect(rollSummary(DEFAULT_DICE, TASK)).toBe("Normal, +0");
  expect(rollSummary(set({ extra: 1, modifier: 2 }), TASK)).toBe("1 bonus die, +2");
  expect(rollSummary(set({ modifier: 6, use: { names: ["Strength", "Melee"] } }), TASK)).toBe("Strength + Melee, +6");
  expect(rollSummary(set({ extra: -1, modifier: 1, use: { names: ["Mind", "Hunter"] } }), TASK)).toBe("Mind + Hunter, 1 penalty die, +1");
  // What the Roll button shows of it, and what the tray's arrow says it opens.
  expect(isSet(DEFAULT_DICE, TASK)).toBe(false);
  expect(setText(set({ extra: -1, modifier: 1, use: { names: ["Mind", "Hunter"] } }), TASK)).toBe(" Mind + Hunter −1d +1");
  expect(trayTitle(LEMURIA_DICE)).toBe("Bonus and penalty dice, a modifier, damage");
  expect([withArticle("Career"), withArticle("Attribute")]).toEqual(["a career", "an attribute"]);
});

// ---- the GM's secret rolls ----
test("a secret GM roll is only ever shown as one sentence, without numbers", () => {
  expect(secretRollText).toBe("The GM rolled in secret");
});

// ---- taking a roll back ----
test("a lane's rolls going away means the round was sent, unless this window took them back", () => {
  expect(roundTookRolls(["a", "b"], [], new Set())).toBe(true);
  expect(roundTookRolls(["a", "b"], ["a"], new Set(["b"]))).toBe(false);
  expect(roundTookRolls(["a"], [], new Set(["a"]))).toBe(false);
  expect(roundTookRolls(["a", "b"], [], new Set(["b"]))).toBe(true);
  expect(roundTookRolls([], ["a"], new Set())).toBe(false);
  expect(roundTookRolls(["a"], ["a", "b"], new Set())).toBe(false);
});

// ---- another game's dice: a pool as the main roll, fate dice and plain dice beside it ----
const TALES: DiceDef = diceSchema.parse(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "packs", "tales", "system.json"), "utf8")).dice);
const POOL = mainRoll(TALES);
const NERVE = rollById(TALES, "nerve")!;
const traits = (values: SheetValue[]): RatingGroup => ({ id: "traits", name: "Traits", show: "plain", values });
const skills = (values: SheetValue[]): RatingGroup => ({ id: "skills", name: "Skills", show: "plain", values });
const KID = hero({ ratings: [traits([{ name: "Body", value: 3 }, { name: "Wits", value: 4 }]), skills([{ name: "Sneak", value: 2 }, { name: "Tinker", value: 5 }])] });

test("a pool starts at one die, steps inside the pack's size and takes its size from the sheet", () => {
  expect(POOL.id).toBe("trouble");
  expect(defaultDice(POOL)).toEqual(set({ modifier: 1 }));
  expect(stepModifier(defaultDice(POOL), -1, POOL).modifier).toBe(1);
  let s = defaultDice(POOL);
  for (let i = 0; i < 50; i++) s = stepModifier(s, 1, POOL);
  expect(s.modifier).toBe(30);
  // A pool has no bonus or penalty dice.
  expect(stepExtra(s, 1, POOL).extra).toBe(0);
  const picked = chooseSheetValue(defaultDice(POOL), crossChoice(KID, POOL.adds![0], "Wits", "Tinker")!, POOL);
  expect(picked).toEqual(set({ modifier: 9, use: { names: ["Wits", "Tinker"] } }));
  expect(mainRequest(picked, POOL)).toEqual({ roll: "trouble", dice: 9, use: ["Wits", "Tinker"] });
  expect(rollSummary(picked, POOL)).toBe("Wits + Tinker, 9 dice");
  expect(setText(picked, POOL)).toBe(" Wits + Tinker 9d");
  expect(isSet(defaultDice(POOL), POOL)).toBe(false);
  expect(isSet(picked, POOL)).toBe(true);
});

test("a pool's limit goes from none to 1 and up to the pack's highest, and back to none; rerolled sixes are a switch", () => {
  let s = defaultDice(POOL);
  expect(stepLimit(s, -1, POOL).limit).toBeNull();
  s = stepLimit(s, 1, POOL);
  expect(s.limit).toBe(1);
  for (let i = 0; i < 30; i++) s = stepLimit(s, 1, POOL);
  expect(s.limit).toBe(12);
  expect(mainRequest({ ...s, modifier: 7, explode: true }, POOL)).toEqual({ roll: "trouble", dice: 7, limit: 12, explode: true });
  expect(rollSummary({ ...s, modifier: 7, explode: true }, POOL)).toBe("7 dice, limit 12, Lucky Sixes");
  expect(setText({ ...s, modifier: 7, explode: true }, POOL)).toBe(" 7d [12] ✱");
  for (let i = 0; i < 12; i++) s = stepLimit(s, -1, POOL);
  expect(s.limit).toBeNull();
  // A roll without a limit has nothing to step.
  expect(stepLimit(DEFAULT_DICE, 1, TASK)).toBe(DEFAULT_DICE);
});

test("the other rolls of a game stand beside the main one: the ungrouped first, then each group", () => {
  expect(sideRolls(TALES).map((row) => [row.name, row.rolls.map((r) => r.id)])).toEqual([[null, ["nerve"]], ["Harm", ["d6", "worst"]]]);
  expect(trayTitle(TALES)).toBe("The dice pool, Nerve Roll, harm");
  // Each takes the tray's number where it has one of its own, kept inside its range.
  expect(sideRequest(NERVE, 9)).toEqual({ roll: "nerve", modifier: 8 });
  expect(sideRequest(rollById(TALES, "d6")!, -9)).toEqual({ roll: "d6", modifier: -4 });
  expect(sideRequest(rollById(TALES, "worst")!, 3)).toEqual({ roll: "worst" });
  expect(singleChoices(KID, { from: ["skills"], names: ["Skill"] })).toEqual([{ names: ["Sneak"], value: 2 }, { names: ["Tinker"], value: 5 }]);
  expect(rollSummary(DEFAULT_DICE, NERVE)).toBe("+0");
  // Beside a pool they get no number from the tray: the pool's size is no modifier.
  const nine = { ...defaultDice(POOL), modifier: 9 };
  expect(sideRequest(NERVE, sideModifier(nine, POOL))).toEqual({ roll: "nerve", modifier: 0 });
  expect(sideRequest(rollById(TALES, "d6")!, sideModifier(defaultDice(POOL), POOL))).toEqual({ roll: "d6", modifier: 0 });
  expect(sideModifier({ ...DEFAULT_DICE, modifier: 4 }, TASK)).toBe(4);
  // A pool's card says when the limit took hits away.
  expect(poolUnit({ dice: [6, 5, 5, 6, 2, 1, 3, 5, 4], kept: [6, 5, 5, 6, 5], limit: 2 })).toBe("of 9, limit 2");
  expect(poolUnit({ dice: [6, 5, 1], kept: [6, 5], limit: 2 })).toBe("of 3");
  expect(poolUnit({ dice: [6, 5, 1], kept: [6, 5] })).toBe("of 3");
});

test("fate dice show plus, minus and blank and a signed total; a pool shows its hits, and a glitch as bad news", () => {
  const fate = roll({ engine: "fate", kind: "nerve", dice: [1, -1, 0, 1], kept: [1, -1, 0, 1], modifier: 2, total: 3, ladder: "Great" });
  expect(diceFaces(fate).map((f) => faceText(fate, f.value))).toEqual(["+", "−", "", "+"]);
  expect(totalText(fate)).toBe("+3");
  expect(totalText(roll({ engine: "fate", total: -1 }))).toBe("−1");
  const pool = roll({ engine: "pool", kind: "trouble", dice: [6, 5, 1, 1, 1], kept: [6, 5], total: 2, glitch: "glitch" });
  expect(diceFaces(pool).map((f) => f.kept)).toEqual([true, true, false, false, false]);
  expect(totalText(pool)).toBe("2");
  expect(rollNews(pool, TALES)).toEqual({ text: "Glitch", tone: "bad", short: "glitch!" });
  expect(rollNews({ ...pool, kept: [], total: 0, glitch: "critical" }, TALES)).toEqual({ text: "Critical glitch", tone: "bad", short: "critical glitch!" });
});
