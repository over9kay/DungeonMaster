import fs from "node:fs";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { ClientMsg } from "../shared/protocol.ts";
import { fixture, gms, last, makeTable, resetTable, root, SAGA, sent, start } from "./helpers/tableHelpers.ts";
// The fight is spoken to in its old shape (lemuriaFight.ts); the Table carries it out as a scene of the pack.
import { asOld, newClick } from "./helpers/lemuriaFight.ts";

// The fight overview and the +/- on the players' boxes.

beforeEach(resetTable);

const partyFile = () => path.join(root, SAGA, "party.md");
const fightFile = () => path.join(root, SAGA, "fight.json");
const readState = () => JSON.parse(fs.readFileSync(path.join(root, SAGA, "table-state.json"), "utf8"));
const lastError = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" && m.item.level === "error" ? m.item.text : null)).filter(Boolean).at(-1);
const stat = (laneId: number, s: "lifeblood" | "heroPoints", delta: 1 | -1): ClientMsg => ({ type: "tracker", laneId, tracker: s, change: { step: delta } });
/** A click as a broken or meddled-with page might send it: any tracker id, any change, or none at all. */
const click = (laneId: number, tracker: unknown, change?: unknown): ClientMsg => ({ type: "tracker", laneId, tracker, ...(change === undefined ? {} : { change }) }) as unknown as ClientMsg;
/** Lifeblood as the page is sent it for a hero of the fixture. */
const lifeblood = (current: number, max: number) => ({ id: "lifeblood", name: "Lifeblood", short: "LB", onBox: true, kind: "pool", current, max });
const goblins = { foes: [{ name: "Goblins", kind: "rabble" as const, count: 6 }, { name: "Chief", kind: "tough" as const, lifeblood: 10 }], order: ["Bear", "Chief", "Goblins"], turn: "Bear" };

test("a +/- while the GM is answering is refused and party.md is not touched", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].busy = true;
  await table.handle(stat(1, "lifeblood", -1));
  expect(lastError()).toBe("Wait until the GM has finished, then change it.");
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(fixture);
});

test("between turns a +/- changes only that number, every window sees it, and the GM is told with the next round", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle(stat(1, "lifeblood", -1));
  await table.handle(stat(1, "lifeblood", -1));
  await table.handle(stat(2, "heroPoints", 1));
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(fixture.replace("Lifeblood: 13/15", "Lifeblood: 11/15").replace("Lifeblood: 11/11   Hero Points: 2/5", "Lifeblood: 11/11   Hero Points: 3/5"));
  expect(last("party")!.party.heroes[0].trackers[0]).toEqual(lifeblood(11, 15));
  expect(readState().untold).toHaveLength(2);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I bind my wounds." }] });
  expect(gms[0].sent.at(-1)).toBe(
    "(Table: since your last reply the players changed on screen: Bear Lifeblood 13/15 → 11/15; Wolf Hero Points 2/5 → 3/5. party.md and the fight already show this; read party.md again before you edit it.)\nBear: I bind my wounds.",
  );
  expect(readState().untold).toEqual([]);
  // A + and a - in between cancel out: nothing to tell.
  await table.handle(stat(1, "heroPoints", 1));
  await table.handle(stat(1, "heroPoints", -1));
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Onward." }] });
  expect(gms[0].sent.at(-1)).toBe("Bear: Onward.");
});

test("a number the GM keeps in another form is refused with a plain reason", async () => {
  fs.writeFileSync(partyFile(), fixture.replace("Lifeblood: 13/15   Hero Points: 3/5", "Lifeblood: hale   Hero Points: 3/5"));
  const table = makeTable();
  await table.handle(start());
  await table.handle(stat(1, "lifeblood", -1));
  expect(lastError()).toBe("The GM keeps this number: it could not be found in party.md.");
});

// A click that is not one the page may send: dropped without a word. Each has one fault in an otherwise good click
// on lane 1, and a good click afterwards shows that the clicks do arrive.
const malformed: [string, ClientMsg][] = [
  ["a step of 2", click(1, "lifeblood", { step: 2 })],
  ["a step with a box's on beside it", click(1, "lifeblood", { step: 1, on: true })],
  ["a step of 2 on Hero Points", click(1, "heroPoints", { step: 2 })],
  ["a step with a box's on beside it, on Hero Points", click(1, "heroPoints", { step: 1, on: true })],
  ["an unknown tracker id", click(1, "sanity", { step: -1 })],
  ["a missing change", click(1, "lifeblood")],
];
test.each(malformed)("a malformed click is refused silently: %s", async (_what, msg) => {
  const table = makeTable();
  await table.handle(start());
  sent.length = 0;
  await table.handle(msg);
  // Nothing written, nothing shown in any window, nothing kept for the GM.
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(fixture);
  expect(fs.existsSync(`${partyFile()}.tmp`)).toBe(false);
  expect(sent).toEqual([]);
  expect(readState().untold).toEqual([]);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Onward." }] });
  expect(gms[0].sent.at(-1)).toBe("Bear: Onward.");
  // A well-formed click right after it is taken.
  await table.handle(stat(1, "lifeblood", -1));
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(fixture.replace("Lifeblood: 13/15", "Lifeblood: 12/15"));
  expect(last("party")!.party.heroes[0].trackers[0]).toEqual(lifeblood(12, 15));
  expect(readState().untold).toHaveLength(1);
});

test.each(["lifeblood", "heroPoints"] as const)("a box click on a pool is refused with the notice that the GM keeps the number: %s", async (pool) => {
  const table = makeTable();
  await table.handle(start());
  sent.length = 0;
  await table.handle(click(1, pool, { tick: 0, on: true }));
  // A pool has no boxes: one notice, nothing written, nothing kept for the GM.
  expect(sent).toHaveLength(1);
  expect(lastError()).toBe("The GM keeps this number: it could not be found in party.md.");
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(fixture);
  expect(readState().untold).toEqual([]);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Onward." }] });
  expect(gms[0].sent.at(-1)).toBe("Bear: Onward.");
});

test("on Resume the untold changes come before the opening words", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("session", "aaaaaaaa-5e55-0001");
  await table.handle(stat(1, "lifeblood", -1));
  const again = makeTable();
  await again.handle(start({ resume: true }));
  expect(gms[1].sent[0]).toMatch(/^\(Table: since your last reply the players changed on screen: Bear Lifeblood 13\/15 → 12\/15\. .*\)\nWe are back at the table\. Continue where we stopped\.$/);
  expect(readState().untold).toEqual([]);
});

test("fight clicks: refused while the GM answers, saved and shown between turns", async () => {
  const table = makeTable();
  await table.handle(start());
  const gm = gms[0];
  const answer = await gm.opts.fight!({ op: "start", args: goblins });
  expect(answer).toEqual({ ok: true, text: "Fight, round 1, turn: Bear. Order: Bear, Chief, Goblins. Goblins 6 of 6 standing; Chief Lifeblood 10/10." });
  expect(asOld(last("board")!.board).fight!.foes).toHaveLength(2);
  gm.busy = true;
  await table.handle({ type: "fightClick", click: newClick({ op: "rabble", foeId: "goblins", delta: -1 }) });
  expect(lastError()).toBe("Wait until the GM has finished, then change it.");
  gm.busy = false;
  await table.handle({ type: "fightClick", click: newClick({ op: "rabble", foeId: "goblins", delta: -1 }) });
  await table.handle({ type: "fightClick", click: newClick({ op: "condition", target: { hero: "bear" }, condition: "Stunned", on: true }) });
  await table.handle({ type: "fightClick", click: { op: "nextTurn" } });
  const board = asOld(JSON.parse(fs.readFileSync(fightFile(), "utf8")));
  expect(board.fight!.foes[0].count).toBe(5);
  expect(board.heroConditions).toEqual({ Bear: ["Stunned"] });
  expect(asOld(last("board")!.board)).toEqual(board);
  expect(asOld((table.snapshot() as any).board)).toEqual(board);
  // The GM's next change answers with the whole fight, the players' clicks included.
  const next = await gm.opts.fight!({ op: "update", args: { damage: [{ foe: "Chief", amount: 3 }] } });
  expect(next.text).toBe("Fight, round 1, turn: Chief. Order: Bear, Chief, Goblins. Goblins 5 of 6 standing; Chief Lifeblood 7/10. Heroes: Bear Stunned.");
  expect(await gm.opts.fight!({ op: "update", args: { damage: [{ foe: "Orc", amount: 1 }] } })).toMatchObject({ ok: false });
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Hm." }] });
  expect(gm.sent.at(-1)).toContain("Goblins standing 6 → 5; Bear is now stunned; Turn Bear → Chief.");
});

test("a new evening takes an old fight off but keeps the heroes' conditions; a resumed one keeps the fight", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.fight!({ op: "start", args: goblins });
  await gms[0].opts.fight!({ op: "update", args: { conditions_on: [{ who: "Wolf", condition: "poisoned" }] } });
  const resumed = makeTable();
  await resumed.handle(start({ resume: true }));
  expect(last("evening")!.board!.fight).not.toBeNull();
  const fresh = makeTable();
  await fresh.handle(start());
  expect(asOld(last("evening")!.board!)).toEqual({ fight: null, heroConditions: { Wolf: ["poisoned"] } });
  expect(JSON.parse(fs.readFileSync(fightFile(), "utf8")).fight).toBeNull();
});

test("a GM without its memory is told the fight on screen when the evening resumes", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.fight!({ op: "start", args: goblins });
  const again = makeTable();
  await again.handle(start({ resume: true }));
  // The fake GM never reported a session, so the resumed GM has no memory of the evening.
  expect(gms[1].sent[0]).toContain("The fight on screen now: Fight, round 1, turn: Bear.");
});

test("a new or resumed evening tells the GM in its opening about hero conditions still on screen", async () => {
  const table = makeTable();
  await table.handle(start());
  expect(gms[0].sent[0]).not.toContain("still on screen");
  gms[0].emit("session", "aaaaaaaa-5e55-0002");
  await gms[0].opts.fight!({ op: "update", args: { conditions_on: [{ who: "Wolf", condition: "Poisoned" }] } });
  // With its memory, a resumed GM is reminded in one line.
  const resumed = makeTable();
  await resumed.handle(start({ resume: true }));
  expect(gms[1].sent[0]).toBe("We are back at the table. Continue where we stopped. Conditions still on screen from before: Wolf Poisoned.");
  // A new evening too.
  const fresh = makeTable();
  await fresh.handle(start());
  expect(gms[2].sent[0]).toMatch(/Give us the recap and open the scene\. Conditions still on screen from before: Wolf Poisoned\.$/);
  expect(gms[2].sent[0]).not.toContain("\n");
  // Once they are off, nothing is said.
  await gms[2].opts.fight!({ op: "update", args: { conditions_off: [{ who: "Wolf", condition: "Poisoned" }] } });
  const later = makeTable();
  await later.handle(start());
  expect(gms[3].sent[0]).not.toContain("still on screen");
});

test("a GM without its memory hears the hero conditions once, with the board", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.fight!({ op: "update", args: { conditions_on: [{ who: "Wolf", condition: "Poisoned" }] } });
  const again = makeTable();
  await again.handle(start({ resume: true }));
  expect(gms[1].sent[0]).toContain("The fight on screen now: No fight on screen. Heroes: Wolf Poisoned.");
  expect(gms[1].sent[0]).not.toContain("from before");
});
