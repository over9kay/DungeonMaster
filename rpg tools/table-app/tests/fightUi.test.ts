import { expect, test } from "vitest";
import type { Board, Foe } from "../shared/protocol.ts";
import { CONDITIONS, conditionsOf, conditionsWithoutLane, foeLine, isDown, isTurnOf, nextTurnState, statButtons, stripText, turnText } from "../web/fight.ts";

const goblins: Foe = { id: "goblins", name: "Goblins", kind: "rabble", count: 4, start: 5, conditions: [] };
const priest: Foe = { id: "skull-priest", name: "Skull-Priest", kind: "villain", lifeblood: { current: 6, max: 10 }, conditions: ["Stunned"] };
const board: Board = {
  fight: { round: 2, turn: "Bear", order: ["Bear", "Goblins", "Skull-Priest"], foes: [goblins, priest] },
  heroConditions: { Bear: ["Prone", "Poisoned"] },
};

test("the condition list offers the usual ones", () => {
  expect(CONDITIONS).toContain("Stunned");
  expect(CONDITIONS).toContain("Prone");
  expect(CONDITIONS).toContain("Poisoned");
});

test("conditionsOf finds a hero's conditions ignoring case", () => {
  expect(conditionsOf(board, "Bear")).toEqual(["Prone", "Poisoned"]);
  expect(conditionsOf(board, "bEAR")).toEqual(["Prone", "Poisoned"]);
  expect(conditionsOf(board, "Wolf")).toEqual([]);
  expect(conditionsOf(board, null)).toEqual([]);
  expect(conditionsOf(null, "Bear")).toEqual([]);
});

test("hero conditions show without a fight too", () => {
  expect(conditionsOf({ fight: null, heroConditions: { Bear: ["Stunned"] } }, "bear")).toEqual(["Stunned"]);
});

test("isTurnOf ignores case and needs a fight", () => {
  expect(isTurnOf(board, "Bear")).toBe(true);
  expect(isTurnOf(board, "bear")).toBe(true);
  expect(isTurnOf(board, "Goblins")).toBe(false);
  expect(isTurnOf(board, null)).toBe(false);
  expect(isTurnOf(null, "Bear")).toBe(false);
  expect(isTurnOf({ fight: { round: 1, turn: null, order: [], foes: [] }, heroConditions: {} }, "Bear")).toBe(false);
  expect(isTurnOf({ fight: null, heroConditions: {} }, "Bear")).toBe(false);
});

test("turnText adds the right apostrophe", () => {
  expect(turnText("Bear")).toBe("Bear's turn");
  expect(turnText("Goblins")).toBe("Goblins' turn");
  expect(turnText(null)).toBe("");
  expect(turnText("  ")).toBe("");
});

test("isDown for rabble and for foes with Lifeblood", () => {
  expect(isDown(goblins)).toBe(false);
  expect(isDown({ ...goblins, count: 0 })).toBe(true);
  expect(isDown(priest)).toBe(false);
  expect(isDown({ ...priest, lifeblood: { current: 0, max: 10 } })).toBe(true);
  expect(isDown({ ...priest, lifeblood: { current: -2, max: 10 } })).toBe(true);
});

test("foeLine for rabble, a tough and a foe that is down", () => {
  expect(foeLine(goblins)).toBe("Goblins · 4 of 5 left");
  expect(foeLine({ id: "chief", name: "Chief", kind: "tough", lifeblood: { current: 7, max: 10 }, conditions: [] })).toBe("Chief · LB 7/10");
  expect(foeLine(priest)).toBe("Skull-Priest · LB 6/10");
  expect(foeLine({ ...goblins, count: 0 })).toBe("Goblins · down");
  expect(foeLine({ ...priest, lifeblood: { current: 0, max: 10 } })).toBe("Skull-Priest · down");
});

test("stripText sums up the fight on one line", () => {
  expect(stripText(board)).toBe("Fight · Round 2 · Bear's turn · Goblins 4/5 · Skull-Priest 6/10");
});

test("stripText leaves out a missing turn and marks foes that are down", () => {
  const b: Board = {
    fight: { round: 1, turn: null, order: [], foes: [{ ...goblins, count: 0 }, priest] },
    heroConditions: {},
  };
  expect(stripText(b)).toBe("Fight · Round 1 · Goblins down · Skull-Priest 6/10");
  expect(stripText({ fight: null, heroConditions: {} })).toBe("");
});

test("statButtons: hidden for a number the GM keeps", () => {
  expect(statButtons(null, false)).toEqual({ show: false, disabled: true, title: "The GM keeps this one" });
  expect(statButtons(null, true)).toEqual({ show: false, disabled: true, title: "The GM keeps this one" });
});

test("statButtons: disabled while the GM is busy", () => {
  expect(statButtons({ current: 3, max: 5 }, true)).toEqual({ show: true, disabled: true, title: "Wait until the GM has finished" });
});

test("statButtons: usable between turns", () => {
  expect(statButtons({ current: 3, max: 5 }, false)).toEqual({ show: true, disabled: false, title: "" });
});

test("conditionsWithoutLane lists hero and companion conditions no lane shows", () => {
  const b: Board = { fight: null, heroConditions: { Bear: ["Prone"], Izzara: ["Poisoned"], wolf: ["Stunned"], Empty: [] } };
  expect(conditionsWithoutLane(b, ["bear", null, "Wolf"])).toEqual([{ name: "Izzara", conditions: ["Poisoned"] }]);
  expect(conditionsWithoutLane(b, [])).toEqual([
    { name: "Bear", conditions: ["Prone"] },
    { name: "Izzara", conditions: ["Poisoned"] },
    { name: "wolf", conditions: ["Stunned"] },
  ]);
  expect(conditionsWithoutLane(b, ["Bear", "Izzara", "Wolf"])).toEqual([]);
  expect(conditionsWithoutLane(null, [])).toEqual([]);
});

test("nextTurnState is off until the GM has set an order", () => {
  expect(nextTurnState([], false)).toEqual({ disabled: true, title: "The GM has not set an order of action yet." });
  expect(nextTurnState(["Bear"], true)).toEqual({ disabled: true, title: "Wait until the GM has finished" });
  expect(nextTurnState(["Bear"], false)).toEqual({ disabled: false, title: "Pass the turn to the next in order" });
});
