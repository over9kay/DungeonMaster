import { expect, test } from "vitest";
import { rollDice } from "../server/tools/dice.ts";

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
