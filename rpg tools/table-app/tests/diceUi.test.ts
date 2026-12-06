import { expect, test } from "vitest";
import type { Hero, RatingGroup, SheetValue, TableRoll } from "../shared/protocol.ts";
import {
  DEFAULT_DICE,
  careerChoice,
  choiceName,
  chooseSheetValue,
  combatChoices,
  rollSummary,
  roundTookRolls,
  damageRequest,
  diceFaces,
  extraLabel,
  naturalText,
  rollsFor,
  secretRollText,
  signed,
  stepExtra,
  stepModifier,
  taskRequest,
} from "../web/dice.ts";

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
  expect(DEFAULT_DICE).toEqual({ extra: 0, modifier: 0, use: null });
});

test("bonus and penalty dice step from -3 to 3", () => {
  let s = DEFAULT_DICE;
  for (let i = 0; i < 5; i++) s = stepExtra(s, 1);
  expect(s.extra).toBe(3);
  for (let i = 0; i < 9; i++) s = stepExtra(s, -1);
  expect(s.extra).toBe(-3);
  expect(stepExtra({ extra: 0, modifier: 4, use: null }, 1)).toEqual({ extra: 1, modifier: 4, use: null });
});

test("the modifier steps from -10 to 15", () => {
  let s = DEFAULT_DICE;
  for (let i = 0; i < 20; i++) s = stepModifier(s, 1);
  expect(s.modifier).toBe(15);
  for (let i = 0; i < 40; i++) s = stepModifier(s, -1);
  expect(s.modifier).toBe(-10);
  expect(stepModifier({ extra: -2, modifier: 0, use: null }, 1)).toEqual({ extra: -2, modifier: 1, use: null });
});

test("extra dice are named in plain words", () => {
  expect(extraLabel(0)).toBe("Normal");
  expect(extraLabel(1)).toBe("1 bonus die");
  expect(extraLabel(2)).toBe("2 bonus dice");
  expect(extraLabel(3)).toBe("3 bonus dice");
  expect(extraLabel(-1)).toBe("1 penalty die");
  expect(extraLabel(-3)).toBe("3 penalty dice");
});

test("a Task Roll request carries the extra dice and the modifier", () => {
  expect(taskRequest({ extra: 1, modifier: 2, use: null })).toEqual({ kind: "task", extra: 1, modifier: 2 });
  expect(taskRequest(DEFAULT_DICE)).toEqual({ kind: "task", extra: 0, modifier: 0 });
});

test("a damage request carries the die and the modifier", () => {
  expect(damageRequest("d6H", 1)).toEqual({ kind: "damage", die: "d6H", modifier: 1 });
  expect(damageRequest("d3", 0)).toEqual({ kind: "damage", die: "d3", modifier: 0 });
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

test("naturalText names a natural 12 or 2", () => {
  expect(naturalText(12)).toBe("Natural 12 – always succeeds");
  expect(naturalText(2)).toBe("Natural 2 – always fails");
  expect(naturalText(undefined)).toBeNull();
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
  expect(combatChoices(BEAR)).toEqual([
    { attribute: "Mind", with: "Initiative", value: 0 },
    { attribute: "Agility", with: "Melee", value: 4 },
    { attribute: "Strength", with: "Melee", value: 6, note: "brawling, grappling or an all-power blow" },
    { attribute: "Agility", with: "Ranged", value: 1 },
  ]);
});

test("combat choices skip what the sheet does not have; a sheet without the lines gives none", () => {
  expect(combatChoices(hero({ ratings: [attributes([{ name: "Strength", value: 2 }]), combat([{ name: "Melee", value: 1 }])] }))).toEqual([
    { attribute: "Strength", with: "Melee", value: 3, note: "brawling, grappling or an all-power blow" },
  ]);
  expect(combatChoices(hero({}))).toEqual([]);
  expect(combatChoices(null)).toEqual([]);
});

test("an attribute and a career make a non-combat choice", () => {
  expect(careerChoice(BEAR, "Mind", "Hunter")).toEqual({ attribute: "Mind", with: "Hunter", value: 1 });
  expect(careerChoice(BEAR, "Strength", "Barbarian")).toEqual({ attribute: "Strength", with: "Barbarian", value: 5 });
  expect(careerChoice(BEAR, "Luck", "Hunter")).toBeNull();
  expect(careerChoice(BEAR, "Mind", "Sailor")).toBeNull();
});

test("choiceName reads like the sheet", () => {
  expect(choiceName({ attribute: "Strength", with: "Melee" })).toBe("Strength + Melee");
});

test("choosing a sheet value sets the modifier and names it; the extra dice stay", () => {
  const s = chooseSheetValue({ extra: 1, modifier: 0, use: null }, { attribute: "Strength", with: "Melee", value: 6 });
  expect(s).toEqual({ extra: 1, modifier: 6, use: { attribute: "Strength", with: "Melee" } });
});

test("a chosen sheet value is kept inside -10..15", () => {
  expect(chooseSheetValue(DEFAULT_DICE, { attribute: "A", with: "B", value: 20 }).modifier).toBe(15);
  expect(chooseSheetValue(DEFAULT_DICE, { attribute: "A", with: "B", value: -12 }).modifier).toBe(-10);
});

test("the player can still step the modifier after choosing; the choice stays", () => {
  const s = stepModifier(chooseSheetValue(DEFAULT_DICE, { attribute: "Strength", with: "Melee", value: 6 }), -1);
  expect(s).toEqual({ extra: 0, modifier: 5, use: { attribute: "Strength", with: "Melee" } });
});

test("a Task Roll request carries the chosen sheet values for the label", () => {
  expect(taskRequest({ extra: 0, modifier: 6, use: { attribute: "Strength", with: "Melee" } })).toEqual({
    kind: "task",
    extra: 0,
    modifier: 6,
    sheet: { attribute: "Strength", with: "Melee" },
  });
});

test("the roll summary names the sheet value, the extra dice and the modifier", () => {
  expect(rollSummary(DEFAULT_DICE)).toBe("Normal, +0");
  expect(rollSummary({ extra: 1, modifier: 2, use: null })).toBe("1 bonus die, +2");
  expect(rollSummary({ extra: 0, modifier: 6, use: { attribute: "Strength", with: "Melee" } })).toBe("Strength + Melee, +6");
  expect(rollSummary({ extra: -1, modifier: 1, use: { attribute: "Mind", with: "Hunter" } })).toBe("Mind + Hunter, 1 penalty die, +1");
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
