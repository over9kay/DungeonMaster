import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { makeTableToolServer } from "../server/tools/tableTools.ts";
// Lemuria's fight, spoken to in its old shape and carried out by today's code (lemuriaFight.ts).
import { applyClick, applyGmFight, describeBoard, emptyBoard, FIGHT_FILE, LEMURIA_SCENE, loadBoard, saveBoard, type GmFightCall, type OldBoard as Board } from "./helpers/lemuriaFight.ts";

const names = ["Bear", "Wolf", "Izzara"];

function gm(board: Board, call: GmFightCall): Board {
  const r = applyGmFight(board, call, names);
  if (!r.ok) throw new Error(r.error);
  return r.board;
}

const started = () =>
  gm(emptyBoard(), {
    op: "start",
    args: {
      foes: [
        { name: "Goblins", kind: "rabble", count: 6 },
        { name: "Chief", kind: "tough", lifeblood: 10 },
        { name: "Skull-Priest", kind: "villain", lifeblood: 12 },
      ],
      order: ["Bear", "Chief", "Goblins"],
      turn: "Chief",
    },
  });

test("start puts the foes on screen with ids, wounds and the turn", () => {
  const b = started();
  expect(b.fight).toMatchObject({ round: 1, turn: "Chief", order: ["Bear", "Chief", "Goblins"] });
  expect(b.fight!.foes).toEqual([
    { id: "goblins", name: "Goblins", kind: "rabble", count: 6, start: 6, conditions: [] },
    { id: "chief", name: "Chief", kind: "tough", lifeblood: { current: 10, max: 10 }, conditions: [] },
    { id: "skull-priest", name: "Skull-Priest", kind: "villain", lifeblood: { current: 12, max: 12 }, conditions: [] },
  ]);
  // Without a turn, the first in the order acts.
  expect(gm(emptyBoard(), { op: "start", args: { foes: [{ name: "Rat", kind: "tough", lifeblood: 3 }], order: ["Wolf", "Rat"] } }).fight!.turn).toBe("Wolf");
});

test("start refuses rabble without a count and a tough without Lifeblood", () => {
  expect(applyGmFight(emptyBoard(), { op: "start", args: { foes: [{ name: "Goblins", kind: "rabble" }] } }, names)).toMatchObject({ ok: false, error: expect.stringContaining("count") });
  expect(applyGmFight(emptyBoard(), { op: "start", args: { foes: [{ name: "Chief", kind: "tough" }] } }, names)).toMatchObject({ ok: false, error: expect.stringContaining("lifeblood") });
  expect(applyGmFight(emptyBoard(), { op: "start", args: { foes: [] } }, names).ok).toBe(false);
});

test("duplicate names are numbered, and foes are found by id or name ignoring case", () => {
  const b = gm(emptyBoard(), { op: "start", args: { foes: [{ name: "Goblin", kind: "tough", lifeblood: 4 }, { name: "Goblin", kind: "tough", lifeblood: 4 }] } });
  expect(b.fight!.foes.map((f) => [f.id, f.name])).toEqual([["goblin", "Goblin"], ["goblin-2", "Goblin 2"]]);
  const hit = gm(b, { op: "update", args: { damage: [{ foe: "GOBLIN 2", amount: 1 }, { foe: "goblin", amount: 2 }] } });
  expect(hit.fight!.foes.map((f) => f.lifeblood!.current)).toEqual([2, 3]);
});

test("an unknown foe changes nothing, and the error lists the known names", () => {
  const b = started();
  const r = applyGmFight(b, { op: "update", args: { damage: [{ foe: "Chief", amount: 3 }, { foe: "Orc", amount: 1 }] } }, names);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.error).toContain("Goblins, Chief, Skull-Priest");
  expect(b.fight!.foes[1].lifeblood!.current).toBe(10);
  expect(applyGmFight(emptyBoard(), { op: "update", args: { round: 2 } }, names)).toEqual({
    ok: false,
    error: "No fight is on screen, so only conditions on heroes and companions can change now. Start a fight with start_fight before you change: round.",
  });
});

test("without a fight, update_fight still sets and clears conditions on heroes and companions", () => {
  let b = gm(emptyBoard(), { op: "update", args: { conditions_on: [{ who: "bear", condition: "Poisoned" }, { who: "Izzara", condition: "Stunned" }] } });
  expect(b).toEqual({ fight: null, heroConditions: { Bear: ["Poisoned"], Izzara: ["Stunned"] } });
  b = gm(b, { op: "update", args: { conditions_off: [{ who: "Bear", condition: "poisoned" }] } });
  expect(b).toEqual({ fight: null, heroConditions: { Izzara: ["Stunned"] } });
  // Empty lists of the fight-only fields are no change, so they are fine.
  expect(gm(b, { op: "update", args: { damage: [], conditions_off: [{ who: "Izzara", condition: "Stunned" }] } })).toEqual(emptyBoard());
  // A fight-only field is refused in plain words, and nothing changes, not even the conditions.
  const r = applyGmFight(b, { op: "update", args: { conditions_off: [{ who: "Izzara", condition: "Stunned" }], damage: [{ foe: "Chief", amount: 2 }], next_turn: true } }, names);
  expect(r).toEqual({ ok: false, error: "No fight is on screen, so only conditions on heroes and companions can change now. Start a fight with start_fight before you change: damage, next_turn." });
  expect(b.heroConditions).toEqual({ Izzara: ["Stunned"] });
  // An unknown name is still refused, with the names that are known.
  const who = applyGmFight(b, { op: "update", args: { conditions_on: [{ who: "Goblins", condition: "Prone" }] } }, names);
  expect(who).toEqual({ ok: false, error: 'Nothing was changed. Nobody called "Goblins" is known. Known are: Bear, Wolf, Izzara.' });
  // Nothing at all to change, without a fight: the old answer.
  expect(applyGmFight(emptyBoard(), { op: "update", args: {} }, names)).toEqual({ ok: false, error: "No fight is on screen; start one with start_fight." });
});

test("a removed foe leaves the order too, and its turn passes to the next one still there", () => {
  // started(): order Bear, Chief, Goblins; turn Chief.
  let b = gm(started(), { op: "update", args: { remove_foes: ["chief"] } });
  expect(b.fight).toMatchObject({ order: ["Bear", "Goblins"], turn: "Goblins", round: 1 });
  // The last in the order goes: the turn comes round to the first, in a new round.
  b = gm(b, { op: "update", args: { remove_foes: ["GOBLINS"] } });
  expect(b.fight).toMatchObject({ order: ["Bear"], turn: "Bear", round: 2 });
  // A foe whose turn it is not leaves the order without touching the turn; found by id as well.
  b = gm(started(), { op: "update", args: { remove_foes: ["skull-priest", "goblins"] } });
  expect(b.fight).toMatchObject({ order: ["Bear", "Chief"], turn: "Chief", round: 1 });
  // Nobody left in the order: no turn.
  const solo = gm(emptyBoard(), { op: "start", args: { foes: [{ name: "Rat", kind: "tough", lifeblood: 3 }, { name: "Bat", kind: "tough", lifeblood: 2 }], order: ["Rat"], turn: "Rat" } });
  expect(gm(solo, { op: "update", args: { remove_foes: ["Rat"] } }).fight).toMatchObject({ order: [], turn: null });
  // A turn on a removed foe that was not in the order goes to the first one in it.
  const outside = gm(started(), { op: "update", args: { turn: "Skull-Priest" } });
  expect(gm(outside, { op: "update", args: { remove_foes: ["Skull-Priest"] } }).fight).toMatchObject({ order: ["Bear", "Chief", "Goblins"], turn: "Bear" });
  // A new turn the GM gives in the same call wins.
  expect(gm(started(), { op: "update", args: { remove_foes: ["Chief"], turn: "Bear" } }).fight!.turn).toBe("Bear");
  // Rabble down to 0 stay listed (as down) and keep their place in the order.
  const down = gm(started(), { op: "update", args: { fall: [{ foe: "Goblins", count: 6 }] } });
  expect(down.fight!.order).toEqual(["Bear", "Chief", "Goblins"]);
  expect(down.fight!.foes.map((f) => f.name)).toContain("Goblins");
});

test("the GM's damage and a player's click add up; Lifeblood stays within 0..max", () => {
  let b = gm(started(), { op: "update", args: { damage: [{ foe: "Chief", amount: 3 }] } });
  const click = applyClick(b, { op: "foeLifeblood", foeId: "chief", delta: -1 }, names);
  if (!click.ok) throw new Error(click.error);
  b = gm(click.board, { op: "update", args: { damage: [{ foe: "Chief", amount: 2 }] } });
  expect(b.fight!.foes[1].lifeblood!.current).toBe(4);
  expect(gm(b, { op: "update", args: { damage: [{ foe: "chief", amount: 50 }] } }).fight!.foes[1].lifeblood!.current).toBe(0);
  expect(gm(b, { op: "update", args: { heal: [{ foe: "chief", amount: 50 }] } }).fight!.foes[1].lifeblood!.current).toBe(10);
  // Rabble are counted, not wounded.
  expect(applyGmFight(b, { op: "update", args: { damage: [{ foe: "Goblins", amount: 1 }] } }, names).ok).toBe(false);
});

test("fallen rabble stop at 0, a foe at 0 stays listed as down, and remove_foes takes it off", () => {
  let b = gm(started(), { op: "update", args: { fall: [{ foe: "Goblins", count: 9 }], damage: [{ foe: "Skull-Priest", amount: 12 }] } });
  expect(b.fight!.foes[0].count).toBe(0);
  expect(describeBoard(b)).toContain("Goblins down; Chief Lifeblood 10/10; Skull-Priest down.");
  expect(applyGmFight(b, { op: "update", args: { fall: [{ foe: "Chief", count: 1 }] } }, names).ok).toBe(false);
  b = gm(b, { op: "update", args: { remove_foes: ["goblins", "Skull-Priest"] } });
  expect(b.fight!.foes.map((f) => f.name)).toEqual(["Chief"]);
  b = gm(b, { op: "update", args: { add_foes: [{ name: "Chief", kind: "villain", lifeblood: 8 }] } });
  expect(b.fight!.foes.map((f) => f.name)).toEqual(["Chief", "Chief 2"]);
});

test("next_turn goes down the order and a new round begins after the last", () => {
  let b = gm(started(), { op: "update", args: { next_turn: true } });
  expect(b.fight).toMatchObject({ turn: "Goblins", round: 1 });
  b = gm(b, { op: "update", args: { next_turn: true } });
  expect(b.fight).toMatchObject({ turn: "Bear", round: 2 });
  // A turn that is not in the order goes to the first name.
  b = gm(b, { op: "update", args: { turn: "Izzara" } });
  b = gm(b, { op: "update", args: { next_turn: true } });
  expect(b.fight).toMatchObject({ turn: "Bear", round: 2 });
  const noOrder = gm(emptyBoard(), { op: "start", args: { foes: [{ name: "Rat", kind: "tough", lifeblood: 3 }] } });
  expect(applyGmFight(noOrder, { op: "update", args: { next_turn: true } }, names).ok).toBe(false);
});

test("conditions: trimmed, no doubles, at most 6, heroes by the party's spelling, strangers refused", () => {
  let b = gm(started(), {
    op: "update",
    args: { conditions_on: [{ who: "chief", condition: " stunned " }, { who: "Chief", condition: "STUNNED" }, { who: "bear", condition: "prone" }] },
  });
  expect(b.fight!.foes[1].conditions).toEqual(["stunned"]);
  expect(b.heroConditions).toEqual({ Bear: ["prone"] });
  const six = ["a", "b", "c", "d", "e", "f"].map((c) => ({ who: "Wolf", condition: c }));
  b = gm(b, { op: "update", args: { conditions_on: six } });
  expect(applyGmFight(b, { op: "update", args: { conditions_on: [{ who: "Wolf", condition: "g" }] } }, names).ok).toBe(false);
  expect(applyGmFight(b, { op: "update", args: { conditions_on: [{ who: "Wolf", condition: "x".repeat(25) }] } }, names).ok).toBe(false);
  const stranger = applyGmFight(b, { op: "update", args: { conditions_on: [{ who: "Conan", condition: "prone" }] } }, names);
  expect(stranger.ok).toBe(false);
  if (!stranger.ok) expect(stranger.error).toContain("Bear, Wolf, Izzara");
  b = gm(b, { op: "update", args: { conditions_off: [{ who: "BEAR", condition: "Prone" }, { who: "chief", condition: "stunned" }] } });
  expect(b.heroConditions.Bear).toBeUndefined();
  expect(b.fight!.foes[1].conditions).toEqual([]);
});

test("end takes the fight off and keeps hero conditions unless they are cleared", () => {
  const b = gm(started(), { op: "update", args: { conditions_on: [{ who: "Wolf", condition: "poisoned" }] } });
  expect(gm(b, { op: "end", args: {} })).toEqual({ fight: null, heroConditions: { Wolf: ["poisoned"] } });
  expect(gm(b, { op: "end", args: { clear_hero_conditions: true } })).toEqual(emptyBoard());
  // Hero conditions can be set with no fight on screen.
  const r = applyClick(emptyBoard(), { op: "condition", target: { hero: "izzara" }, condition: "Frightened", on: true }, names);
  expect(r).toMatchObject({ ok: true, board: { heroConditions: { Izzara: ["Frightened"] } } });
});

test("describeBoard tells the GM the whole fight", () => {
  let b = gm(started(), {
    op: "update",
    args: { fall: [{ foe: "Goblins", count: 2 }], damage: [{ foe: "Chief", amount: 3 }, { foe: "Skull-Priest", amount: 12 }], conditions_on: [{ who: "Chief", condition: "stunned" }, { who: "Bear", condition: "stunned" }], round: 2 },
  });
  expect(describeBoard(b)).toBe("Fight, round 2, turn: Chief. Order: Bear, Chief, Goblins. Goblins 4 of 6 standing; Chief Lifeblood 7/10 (stunned); Skull-Priest down. Heroes: Bear stunned.");
  b = gm(b, { op: "end", args: {} });
  expect(describeBoard(b)).toBe("No fight on screen. Heroes: Bear stunned.");
  expect(describeBoard(emptyBoard())).toBe("No fight on screen.");
});

test("clicks say what changed, for the GM", () => {
  const b = started();
  const lb = applyClick(b, { op: "foeLifeblood", foeId: "chief", delta: -1 }, names);
  expect(lb).toMatchObject({ ok: true, untold: [{ key: "foe:chief:lb", label: "Chief Lifeblood", from: "10/10", to: "9/10", kind: "change" }] });
  const full = applyClick(b, { op: "foeLifeblood", foeId: "chief", delta: 1 }, names);
  expect(full).toMatchObject({ ok: true, untold: [] });
  const fall = applyClick(b, { op: "rabble", foeId: "goblins", delta: -1 }, names);
  expect(fall).toMatchObject({ ok: true, untold: [{ key: "foe:goblins:count", label: "Goblins standing", from: "6", to: "5" }] });
  expect(applyClick(b, { op: "rabble", foeId: "goblins", delta: 1 }, names)).toMatchObject({ ok: true, untold: [] });
  const turn = applyClick(b, { op: "nextTurn" }, names);
  expect(turn).toMatchObject({ ok: true, untold: [{ key: "turn", label: "Turn", from: "Chief", to: "Goblins" }] });
  const cond = applyClick(b, { op: "condition", target: { foeId: "chief" }, condition: "Prone", on: true }, names);
  expect(cond).toMatchObject({ ok: true, untold: [{ key: "cond:Chief:prone", label: "Chief", from: "off", to: "on", kind: "condition" }] });
  expect(applyClick(b, { op: "condition", target: { hero: "Conan" }, condition: "Prone", on: true }, names).ok).toBe(false);
  expect(applyClick(b, { op: "rabble", foeId: "chief", delta: -1 }, names).ok).toBe(false);
  expect(applyClick(b, { op: "foeLifeblood", foeId: "chief", delta: 5 } as any, names).ok).toBe(false);
  expect(applyClick(emptyBoard(), { op: "nextTurn" }, names).ok).toBe(false);
  // Nothing is changed in place.
  expect(b).toEqual(started());
});

test("fight.json is saved and loaded; a broken one is set aside", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fight-"));
  expect(loadBoard(dir)).toEqual(emptyBoard());
  const b = started();
  saveBoard(dir, b);
  expect(loadBoard(dir)).toEqual(b);
  expect(fs.readdirSync(dir)).toEqual([FIGHT_FILE]);
  fs.writeFileSync(path.join(dir, FIGHT_FILE), "{ not json");
  expect(loadBoard(dir)).toEqual(emptyBoard());
  expect(fs.readdirSync(dir).some((n) => /^fight\.broken-.*\.json$/.test(n))).toBe(true);
  expect(fs.existsSync(path.join(dir, FIGHT_FILE))).toBe(false);
  fs.writeFileSync(path.join(dir, FIGHT_FILE), JSON.stringify({ fight: { round: 1, turn: null, order: [], foes: [{ id: "x", name: "X", kind: "rabble", count: 9, start: 3, conditions: [] }] }, heroConditions: {} }));
  expect(loadBoard(dir)).toEqual(emptyBoard());
});

// ---------- the GM's three fight tools ----------


test("the fight tools pass the GM's call on and mark a refusal as an error", async () => {
  const calls: GmFightCall[] = [];
  const server: any = makeTableToolServer({
    sceneDef: LEMURIA_SCENE,
    fight: async (call) => (calls.push(call), call.op === "update" ? { ok: false, text: "No fight is on screen; start one with start_fight." } : { ok: true, text: "No fight on screen." }),
  });
  const tools = server.instance._registeredTools;
  expect(Object.keys(tools)).toEqual(expect.arrayContaining(["roll_dice", "start_fight", "update_fight", "end_fight"]));
  const run = (name: string, args: unknown) => (tools[name].handler ?? tools[name].callback)(args, {});
  expect(await run("start_fight", { foes: [{ name: "Rat", kind: "tough", lifeblood: 3 }] })).toEqual({ content: [{ type: "text", text: "No fight on screen." }], isError: false });
  expect(await run("update_fight", { next_turn: true })).toMatchObject({ isError: true });
  expect(await run("end_fight", {})).toMatchObject({ isError: false });
  expect(calls.map((c) => c.op)).toEqual(["start", "update", "end"]);
  // Without the hook there are no fight tools.
  expect(Object.keys((makeTableToolServer({}) as any).instance._registeredTools)).toEqual(["roll_dice", "set_sound"]);
});

test("a click that cannot be done is explained in the players' words", () => {
  expect(applyClick(emptyBoard(), { op: "nextTurn" }, names)).toEqual({ ok: false, error: "There is no fight on screen." });
  const noOrder = gm(emptyBoard(), { op: "start", args: { foes: [{ name: "Rat", kind: "tough", lifeblood: 3 }] } });
  expect(applyClick(noOrder, { op: "nextTurn" }, names)).toEqual({ ok: false, error: "The GM has not set an order of action yet." });
});

test("a fight.json written before fights became scenes is read as it is, and saved in today's shape", async () => {
  const real = await import("../server/table/fightBoard.ts");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fight-old-"));
  const old = {
    fight: {
      round: 3,
      turn: "Chief",
      order: ["Bear", "Chief", "Goblins"],
      foes: [
        { id: "goblins", name: "Goblins", kind: "rabble", count: 4, start: 6, conditions: ["Frightened"] },
        { id: "chief", name: "Chief", kind: "tough", lifeblood: { current: 7, max: 10 }, conditions: [] },
      ],
    },
    heroConditions: { Bear: ["Prone", "Poisoned"], Izzara: ["Stunned"] },
  };
  fs.writeFileSync(path.join(dir, FIGHT_FILE), JSON.stringify(old, null, 2));
  const board = real.loadBoard(dir, LEMURIA_SCENE);
  expect(board).toEqual({
    format: 2,
    fight: {
      round: 3,
      turn: "Chief",
      order: ["Bear", "Chief", "Goblins"],
      who: [
        { id: "goblins", name: "Goblins", kind: "rabble", tracks: { count: { current: 4, max: 6 } } },
        { id: "chief", name: "Chief", kind: "tough", tracks: { lifeblood: { current: 7, max: 10 } } },
      ],
    },
    tags: [
      { kind: "condition", text: "Frightened", on: { fighter: "goblins" } },
      { kind: "condition", text: "Prone", on: { hero: "Bear" } },
      { kind: "condition", text: "Poisoned", on: { hero: "Bear" } },
      { kind: "condition", text: "Stunned", on: { hero: "Izzara" } },
    ],
    counters: {},
  });
  // Nothing was set aside, and the old words are the same fight.
  expect(fs.readdirSync(dir)).toEqual([FIGHT_FILE]);
  expect(loadBoard(dir)).toEqual(old);
  expect(describeBoard(old)).toBe(real.describeBoard(LEMURIA_SCENE, board));
  real.saveBoard(dir, board);
  expect(JSON.parse(fs.readFileSync(path.join(dir, FIGHT_FILE), "utf8")).format).toBe(2);
  expect(real.loadBoard(dir, LEMURIA_SCENE)).toEqual(board);
});

test("as before scenes: the turn-holder removed together with next_turn passes the turn twice", () => {
  // The order is Bear, Chief, Goblins and it is Chief's turn. Chief leaves: the turn is on Goblins; next_turn then passes it on to Bear.
  const b = gm(started(), { op: "update", args: { remove_foes: ["Chief"], next_turn: true } });
  expect(b.fight).toMatchObject({ turn: "Bear", order: ["Bear", "Goblins"], round: 2 });
});
