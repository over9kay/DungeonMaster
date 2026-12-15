import fs from "node:fs";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { ClientMsg } from "../shared/protocol.ts";
import { ratingValues } from "../shared/sheet.ts";
import { rollDice } from "../server/tools/dice.ts";
import { dice, gms, last, makeTable, resetTable, root, SAGA, sent, start } from "./helpers/tableHelpers.ts";

// The Table's dice: the players' dice buttons and the GM's rolls on screen.

beforeEach(resetTable);

const task = (laneId: number, extra = 0, modifier = 0): ClientMsg => ({ type: "roll", laneId, request: { roll: "task", extra, modifier } });
const readState = () => JSON.parse(fs.readFileSync(path.join(root, SAGA, "table-state.json"), "utf8"));
const lastError = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" && m.item.level === "error" ? m.item.text : null)).filter(Boolean).at(-1);

test("a player's roll is shown to every window and saved, also while the GM is answering", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].busy = true;
  dice.push(6, 2, 5);
  await table.handle(task(1, 1, 2));
  const msg = last("pendingRolls")!;
  expect(msg.rolls).toHaveLength(1);
  expect(msg.rolls[0]).toMatchObject({ laneId: 1, who: "Bear", kind: "task", label: "Task Roll, 1 bonus die", dice: [6, 2, 5], kept: [5, 6], total: 13 });
  expect(readState().pendingRolls).toEqual(msg.rolls);
  expect((table.snapshot() as any).pendingRolls).toEqual(msg.rolls);
});

test("a 7th roll in one box, a roll for Everyone or an unknown box, and a bad request are refused", async () => {
  const table = makeTable();
  await table.handle(start());
  for (let i = 0; i < 6; i++) await table.handle(task(1));
  sent.length = 0;
  await table.handle(task(1));
  expect(lastError()).toBe("Send the round first: at most 6 rolls wait for each player.");
  expect(last("pendingRolls")).toBeUndefined();
  // Wolf's box is not full.
  await table.handle(task(2));
  expect(last("pendingRolls")!.rolls).toHaveLength(7);
  await table.handle(task(0));
  expect(lastError()).toBe("That roll could not be made.");
  await table.handle(task(9));
  expect(lastError()).toBe("That roll could not be made.");
  await table.handle({ type: "roll", laneId: 2, request: { roll: "task", extra: 7, modifier: 0 } });
  expect(lastError()).toBe("That roll could not be made.");
  expect(readState().pendingRolls).toHaveLength(7);
});

test("a round of rolls only reaches the GM with the Table dice, and the boxes empty", async () => {
  const table = makeTable();
  await table.handle(start());
  dice.push(6, 6);
  await table.handle(task(1, 0, 1));
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "x", text: "", rolls: [{ fake: true }] as any }] });
  expect(gms[0].sent.at(-1)).toBe("Bear: [Table dice: Task Roll: 2d6 (6,6) = 12 +1 = 13, natural 12]");
  expect(last("pendingRolls")!.rolls).toEqual([]);
  const players = readState().chat.at(-1);
  expect(players.kind).toBe("players");
  expect(players.entries[0].rolls[0]).toMatchObject({ total: 13, natural: 12 });
  // The words and the dice go together.
  dice.push(4);
  await table.handle({ type: "roll", laneId: 2, request: { roll: "d6", modifier: 1 } });
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Wolf", text: "I stab him." }, { laneId: 2, label: "Wolf", text: "Again." }] });
  expect(gms[0].sent.at(-1)).toBe("Wolf: I stab him. [Table dice: Damage d6: 1d6 (4) = 4 +1 = 5]\nWolf: Again.");
});

test("while the GM is answering the round is refused and the rolls wait", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle(task(1));
  gms[0].busy = true;
  const before = gms[0].sent.length;
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "" }] });
  expect(gms[0].sent.length).toBe(before);
  expect(readState().pendingRolls).toHaveLength(1);
});

test("sending one box leaves another box's rolls waiting", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle(task(1));
  await table.handle(task(2));
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Go." }] });
  expect(gms[0].sent.at(-1)).toMatch(/^Bear: Go\. \[Table dice: /);
  expect(last("pendingRolls")!.rolls.map((r) => r.laneId)).toEqual([2]);
  // Everyone gets no dice of its own.
  await table.handle({ type: "sendRound", entries: [{ laneId: 0, label: "Everyone", text: "We charge." }] });
  expect(gms[0].sent.at(-1)).toBe("Everyone: We charge.");
  expect(readState().pendingRolls.map((r: any) => r.laneId)).toEqual([2]);
});

test("rolls waiting in the boxes come back on Resume", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle(task(2, -1));
  const rolls = last("pendingRolls")!.rolls;
  const again = makeTable();
  sent.length = 0;
  await again.handle(start({ resume: true }));
  expect(last("evening")!.pendingRolls).toEqual(rolls);
});

test("the GM's own rolls appear in the chat and the transcript", async () => {
  const table = makeTable();
  await table.handle(start());
  const args = { count: 2, sides: 6, keep: "highest" as const, modifier: 2, for: "Chief attacks Bear" };
  gms[0].opts.onRoll!(rollDice(args, () => 4), args);
  const notice = last("notice")!;
  expect(notice.item).toMatchObject({ kind: "roll", roll: { laneId: null, who: "GM", kind: "gm", label: "Chief attacks Bear", total: 6 } });
  expect(readState().chat.at(-1).kind).toBe("roll");
  const transcript = fs.readFileSync(path.join(root, SAGA, readState().transcriptFile), "utf8");
  expect(transcript).toContain("> 🎲 GM – Chief attacks Bear: 2d6 (4,4) keep highest 1 = 4 +2 = 6");
  // A roll for an evening that has ended is dropped.
  const old = gms[0];
  await table.handle({ type: "endEvening" });
  sent.length = 0;
  old.opts.onRoll!(rollDice(args, () => 4), args);
  expect(last("notice")).toBeUndefined();
});

// ---------- secret GM rolls ----------

test("a secret GM roll shows only that the GM rolled: no numbers or `for` text in windows, saved state, transcript or undone.md", async () => {
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("You walk on.", "aaaaaaaa-0001");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I step forward." }] });
  sent.length = 0;
  const args = { count: 2, sides: 100, modifier: 41, for: "ZZTRAP pit", secret: true };
  const result = rollDice(args, ((v) => () => v.shift()!)([97, 98]));
  gms[0].opts.onRoll!(result, args);
  const notice = last("notice")!;
  expect(notice.item).toMatchObject({ kind: "roll", roll: { laneId: null, who: "GM", kind: "gm", secret: true, label: "", dice: [], kept: [], total: 0, text: "" } });
  // Distinctive pieces of the roll: the dice, the sum, the modifier and the `for` text.
  const leaks = (s: string) => ["97,98", "(97", "= 195", "+41", "= 236", "ZZTRAP"].filter((x) => s.includes(x));
  expect(leaks(JSON.stringify(sent))).toEqual([]);
  expect(leaks(JSON.stringify(readState().chat))).toEqual([]);
  expect(leaks(JSON.stringify(table.snapshot()))).toEqual([]);
  const transcript = fs.readFileSync(path.join(root, SAGA, readState().transcriptFile), "utf8");
  expect(transcript).toContain("> 🎲 The GM rolled in secret");
  expect(leaks(transcript)).toEqual([]);
  gms[0].turn("Nothing happens.", "aaaaaaaa-0002");
  // Going back writes the undone roll to undone.md: still without its numbers.
  await table.handle({ type: "goBack", itemId: g1 });
  const undone = fs.readFileSync(path.join(root, SAGA, "undone.md"), "utf8");
  expect(undone).toContain("The GM rolled in secret");
  expect(leaks(undone)).toEqual([]);
});

// ---------- taking a roll back ----------

test("a waiting roll can be taken back from its own box; the GM is never told", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle(task(1));
  await table.handle(task(1));
  await table.handle(task(2));
  const [a, b, w] = last("pendingRolls")!.rolls;
  sent.length = 0;
  // Not from another box, and not an unknown roll: nothing changes.
  await table.handle({ type: "dropRoll", laneId: 1, rollId: w.id });
  await table.handle({ type: "dropRoll", laneId: 1, rollId: "nope" });
  await table.handle({ type: "dropRoll", laneId: 0, rollId: a.id });
  await table.handle({ type: "dropRoll", laneId: "1", rollId: a.id } as any);
  expect(readState().pendingRolls.map((r: any) => r.id)).toEqual([a.id, b.id, w.id]);
  expect(lastError()).toBeUndefined();
  // Taken back while the GM is answering, too.
  gms[0].busy = true;
  await table.handle({ type: "dropRoll", laneId: 1, rollId: a.id });
  expect(last("pendingRolls")!.rolls.map((r) => r.id)).toEqual([b.id, w.id]);
  expect(readState().pendingRolls.map((r: any) => r.id)).toEqual([b.id, w.id]);
  gms[0].busy = false;
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Go." }] });
  // Only the roll still waiting goes, and nothing tells the GM a roll was taken back.
  expect(gms[0].sent.at(-1)).toBe(`Bear: Go. [Table dice: Task Roll: ${b.text}]`);
  // After the round was sent the roll is no longer waiting: taking it back changes nothing.
  sent.length = 0;
  await table.handle({ type: "dropRoll", laneId: 1, rollId: b.id });
  expect(readState().chat.at(-1).entries[0].rolls.map((r: any) => r.id)).toEqual([b.id]);
  expect(readState().pendingRolls.map((r: any) => r.id)).toEqual([w.id]);
  const transcript = fs.readFileSync(path.join(root, SAGA, readState().transcriptFile), "utf8");
  expect(transcript).toContain(b.text);
});

// ---------- the sheet's numbers ----------

test("a roll from the hero's sheet is labelled from party.md, and the evening shows the sheet's numbers", async () => {
  const table = makeTable();
  await table.handle(start());
  const bear = last("evening")!.party.heroes.find((h) => h.name === "Bear")!;
  expect(ratingValues(bear.ratings, "combat")).toContainEqual({ name: "Melee", value: 3 });
  dice.push(3, 4);
  await table.handle({ type: "roll", laneId: 1, request: { roll: "task", extra: 0, modifier: 6, use: ["Strength", "Melee"] } });
  expect(last("pendingRolls")!.rolls[0]).toMatchObject({ label: "Task Roll: Strength + Melee, +6", total: 13 });
  // Wolf has no Mercenary career: Bear's career does not count for Wolf.
  await table.handle({ type: "roll", laneId: 2, request: { roll: "task", extra: 0, modifier: 1, use: ["Mind", "Mercenary"] } });
  expect(last("pendingRolls")!.rolls[1].label).toBe("Task Roll");
});

test("an evening saved before the dice came from the pack is resumed: its waiting rolls come back, and new ones are made beside them", async () => {
  const table = makeTable();
  await table.handle(start());
  dice.push(3, 4);
  await table.handle(task(2, 0, 1));
  // As that Table saved a roll: without the name of the pack's roll it was made with.
  const file = path.join(root, SAGA, "table-state.json");
  const state = readState();
  const old = state.pendingRolls.map(({ roll: _roll, ...rest }: any) => rest);
  expect(old[0]).not.toHaveProperty("roll");
  fs.writeFileSync(file, JSON.stringify({ ...state, pendingRolls: old }));
  const again = makeTable();
  sent.length = 0;
  await again.handle(start({ resume: true }));
  const evening = last("evening")!;
  expect(evening.pendingRolls).toEqual(old);
  expect(evening.dice.rolls.map((r) => r.id)).toEqual(["task", "d3", "d6", "d6H", "d6L"]);
  dice.push(6, 6, 2, 5);
  await again.handle(task(2));
  await again.handle({ type: "roll", laneId: 2, request: { roll: "d6H", modifier: 0 } });
  expect(last("pendingRolls")!.rolls.map((r) => [r.roll, r.text])).toEqual([
    [undefined, "2d6 (3,4) = 7 +1 = 8"],
    ["task", "2d6 (6,6) = 12"],
    ["d6H", "2d6 (2,5) keep highest 1 = 5"],
  ]);
  await again.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Wolf", text: "On." }] });
  expect(gms.at(-1)!.sent.at(-1)).toContain("Wolf: On. [Table dice: Task Roll: 2d6 (3,4) = 7 +1 = 8; Task Roll: 2d6 (6,6) = 12, natural 12; Damage d6H: 2d6 (2,5) keep highest 1 = 5]");
});
