import { expect, test } from "vitest";
import type { TableRoll } from "../shared/protocol.ts";
import {
  DEFAULT_DICE,
  damageRequest,
  diceFaces,
  extraLabel,
  naturalText,
  rollsFor,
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
  expect(DEFAULT_DICE).toEqual({ extra: 0, modifier: 0 });
});

test("bonus and penalty dice step from -3 to 3", () => {
  let s = DEFAULT_DICE;
  for (let i = 0; i < 5; i++) s = stepExtra(s, 1);
  expect(s.extra).toBe(3);
  for (let i = 0; i < 9; i++) s = stepExtra(s, -1);
  expect(s.extra).toBe(-3);
  expect(stepExtra({ extra: 0, modifier: 4 }, 1)).toEqual({ extra: 1, modifier: 4 });
});

test("the modifier steps from -10 to 15", () => {
  let s = DEFAULT_DICE;
  for (let i = 0; i < 20; i++) s = stepModifier(s, 1);
  expect(s.modifier).toBe(15);
  for (let i = 0; i < 40; i++) s = stepModifier(s, -1);
  expect(s.modifier).toBe(-10);
  expect(stepModifier({ extra: -2, modifier: 0 }, 1)).toEqual({ extra: -2, modifier: 1 });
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
  expect(taskRequest({ extra: 1, modifier: 2 })).toEqual({ kind: "task", extra: 1, modifier: 2 });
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
