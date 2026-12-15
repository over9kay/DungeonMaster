import { expect, test } from "vitest";
import { scenePage } from "../shared/scene.ts";
import * as ui from "../web/fight.ts";
import { fromOld, LEMURIA_SCENE, type OldBoard as Board, type OldFoe as Foe } from "./helpers/lemuriaFight.ts";

// These tests were written for Lemuria's fight before fights became scenes of the pack. They still speak of foes and
// conditions; each question is put to today's functions with the scene of Lemuria's pack.
const PAGE = scenePage(LEMURIA_SCENE);
const CONDITION = PAGE.tags[0];
const CONDITIONS = CONDITION.offered!;
const nb = (b: Board | null) => b && fromOld(b);
const fighter = (f: Foe) => fromOld({ fight: { round: 1, turn: null, order: [], foes: [f] }, heroConditions: {} }).fight!.who[0];
const conditionsOf = (b: Board | null, name: string | null) => ui.tagsOf(nb(b), name, "condition").map((t) => t.text);
const isTurnOf = (b: Board | null, name: string | null) => ui.isTurnOf(nb(b), name);
const { turnText } = ui;
const isDown = (f: Foe) => ui.isDown(PAGE, fighter(f));
const foeLine = (f: Foe) => ui.foeLine(PAGE, fighter(f));
const stripText = (b: Board) => ui.stripText(PAGE, fromOld(b));
const conditionsWithoutLane = (b: Board | null, lanes: (string | null)[]) => ui.tagsWithoutLane(nb(b), CONDITION, lanes, []).map((r) => ({ name: r.name, conditions: r.tags.map((t) => t.text) }));
const nextTurnState = (order: string[], busy: boolean) => {
  const s = ui.nextStep(PAGE, { round: 1, turn: null, order, who: [] }, busy);
  return { disabled: s.disabled, title: s.title };
};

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

// The buttons of a hero's live numbers (once statButtons here) are trackerButtons of web\sheet.ts: tests\sheetUi.test.ts.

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

test("fightHeading names the fight and its round", () => {
  expect(ui.fightHeading(PAGE, { round: 3, turn: null, order: [], who: [] })).toBe(`${PAGE.words.title} · Round 3`);
});

test("a fight that starts opens the pictures column on the fight tab", () => {
  const onMap = { ...ui.SIDE_START, tab: "map" as const, newest: "p1" };
  expect(ui.nextSideView(onMap, true, "p1")).toEqual({ tab: "fight", unseen: false, fightOn: true, newest: "p1" });
});

test("a picture that comes in during a fight marks the map tab new, and opening the map clears it", () => {
  let v = ui.nextSideView(ui.SIDE_START, true, "p1");
  expect(ui.nextSideView(v, true, "p1")).toBe(v);
  v = ui.nextSideView(v, true, "p2");
  expect(v).toMatchObject({ tab: "fight", unseen: true });
  v = ui.chooseSideTab(v, "map");
  expect(v).toMatchObject({ tab: "map", unseen: false });
  // Looking at the map already: a new picture is seen, not marked.
  expect(ui.nextSideView(v, true, "p3")).toMatchObject({ tab: "map", unseen: false, newest: "p3" });
  // Back on the fight tab, the mark stays until the map is opened.
  v = ui.nextSideView(ui.chooseSideTab(v, "fight"), true, "p3");
  v = ui.nextSideView(v, true, "p4");
  expect(ui.chooseSideTab(v, "fight").unseen).toBe(true);
});

test("when the fight ends the column has no tabs and no mark", () => {
  const v = ui.nextSideView({ tab: "fight", unseen: true, fightOn: true, newest: "p1" }, false, "p1");
  expect(v).toMatchObject({ fightOn: false, unseen: false });
  expect(ui.nextSideView(v, false, "p1")).toBe(v);
});
