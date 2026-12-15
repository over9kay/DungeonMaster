// Follow-ups: what a player may do to a roll after seeing it, while it still waits in their box (the pack's
// `dice.after`): add a number, roll fate dice again, roll again the dice of a pool that are no hits. A follow-up may
// cost a point of the sheet; the Table takes it when the button is pressed, and gives it back when the table goes back
// in time to before that. Tried with the made-up game (tests\fixtures\packs\tales).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, test } from "vitest";
import { EveningStore } from "../server/saga/eveningStore.ts";
import type { GmSession } from "../server/gm/gm.ts";
import { parseParty } from "../server/saga/party.ts";
import { rollLine } from "../server/table/round.ts";
import { loadPack } from "../server/systems/registry.ts";
import { Table } from "../server/table.ts";
import { AFTER_FAILED, CANNOT_PAY, unpaidAgain } from "../server/table/dice.ts";
import { WAIT_FOR_GM } from "../server/table/fight.ts";
import { before, followUp, playerRoll, stepsOf } from "../server/tools/dice.ts";
import { diceSchema, MAX_AFTER, type DiceDef } from "../shared/dice.ts";
import type { ClientMsg, TableRoll } from "../shared/protocol.ts";
import { systemSchema } from "../shared/system.ts";
import { RollCard } from "../web/components/RollCard.tsx";
import { afterChoices, afterTitle, canTakeBack, firstTotal, rollSteps } from "../web/dice.ts";
import { markup } from "./helpers/render.ts";
import { dice as tableDice, FakeGm, gms, last, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";
import { TALES_PARTY, TALES_SHEET } from "./helpers/talesSheet.ts";

const TALES_PACK = path.join(import.meta.dirname, "fixtures", "packs", "tales");
const pack = loadPack(TALES_PACK);
if (!pack.ok) throw new Error(pack.problem);
const TALES: DiceDef = pack.pack.system.dice;
const at = () => new Date("2026-12-06T20:00:00.000Z");
const fixed = (faces: number[]) => {
  let i = 0;
  return () => faces[i++ % faces.length];
};
const kids = parseParty(TALES_PARTY, TALES_SHEET).heroes;
// Mirela's wounds left out: these tests are about the follow-ups; the sheet's penalties are tried in shadowrunDice.test.ts.
const mirela = { ...kids.find((h) => h.name === "Mirela")!, penalties: [] };
const roll = (request: unknown, faces: number[]) => playerRoll(TALES, request, "Mirela", 1, fixed(faces), at, mirela);

// ---- the follow-ups themselves ----
describe("a follow-up changes the roll and keeps how it stood before", () => {
  test("adding a number to fate dice: the total, its word on the ladder, and the whole story in the text", () => {
    const first = roll({ roll: "nerve", modifier: 1 }, [3, 2, 1, 2]);
    expect(first.text).toBe("4dF (+,0,-,0) = +0 +1 = +1 (Fair)");
    const pushed = followUp(TALES, first, "push", fixed([1]), { text: "1 Luck", since: null });
    expect(pushed).toMatchObject({ id: first.id, roll: "nerve", label: "Nerve Roll", dice: [1, 0, -1, 0], modifier: 1, total: 3, ladder: "Great", text: "4dF (+,0,-,0) = +0 +1 = +1 (Fair), Push +2 = +3 (Great)" });
    expect(pushed.after).toEqual({ id: "push", name: "Push", paid: "1 Luck", since: null, before: { dice: [1, 0, -1, 0], kept: [1, 0, -1, 0], total: 1, ladder: "Fair", text: "4dF (+,0,-,0) = +0 +1 = +1 (Fair)" } });
    expect(rollLine(pushed)).toBe("Nerve Roll: 4dF (+,0,-,0) = +0 +1 = +1 (Fair), Push +2 = +3 (Great)");
    // The pack lets it be done twice; past the ladder's end there is no word.
    const twice = followUp(TALES, pushed, "push");
    expect(twice).toMatchObject({ total: 5, text: "4dF (+,0,-,0) = +0 +1 = +1 (Fair), Push +2 = +3 (Great), Push +2 = +5" });
    expect(twice).not.toHaveProperty("ladder");
    expect(stepsOf(twice).map((s) => [s.id, s.paid])).toEqual([["push", undefined], ["push", "1 Luck"]]);
    expect(() => followUp(TALES, twice, "push")).toThrow(RangeError);
    // Taken away again, step by step, the roll is as it was.
    expect(before(twice)).toEqual(pushed);
    expect(before(before(twice))).toEqual(first);
    expect(before(first)).toBe(first);
  });

  test("fate dice rolled again keep what was added before", () => {
    const first = roll({ roll: "nerve", modifier: 2 }, [1, 1, 2, 2]);
    const pushed = followUp(TALES, first, "push");
    const again = followUp(TALES, pushed, "again", fixed([3, 3, 2, 1]));
    expect(again).toMatchObject({ dice: [1, 1, 0, -1], kept: [1, 1, 0, -1], modifier: 2, total: 5, text: "4dF (-,-,0,0) = -2 +2 = +0 (So-so), Push +2 = +2 (Good), Try Again: 4dF (+,+,0,-) = +1 +2 = +3 +2 = +5" });
    // Rolled again without anything added: the plain text of fate dice, with the word.
    const plain = followUp(TALES, first, "again", fixed([2, 2, 2, 3]));
    expect(plain).toMatchObject({ total: 3, ladder: "Great", text: "4dF (-,-,0,0) = -2 +2 = +0 (So-so), Try Again: 4dF (0,0,0,+) = +1 +2 = +3 (Great)" });
    expect(() => followUp(TALES, plain, "again")).toThrow(RangeError);
  });

  test("a pool's dice that are no hits are rolled again, once: the limit still caps, a glitch stays", () => {
    const first = roll({ roll: "trouble", dice: 6, limit: 2 }, [1, 1, 1, 1, 2, 3]);
    expect(first).toMatchObject({ total: 0, glitch: "critical", text: "6d6 (1,1,1,1,2,3) = 0 hits, critical glitch" });
    const wind = followUp(TALES, first, "wind", fixed([5, 6, 5, 1, 2, 3]));
    expect(wind).toMatchObject({ engine: "pool", dice: [5, 6, 5, 1, 2, 3], kept: [5, 6, 5], total: 2, limit: 2, glitch: "glitch", text: "6d6 (1,1,1,1,2,3) = 0 hits, critical glitch, Second Wind: 6d6 (5,6,5,1,2,3) = 3 hits, limit 2 = 2 hits, no longer critical" });
    // Still no hit: it stays critical, and the text says nothing new.
    expect(followUp(TALES, first, "wind", fixed([1, 2, 3, 4, 1, 2]))).toMatchObject({ total: 0, glitch: "critical", text: "6d6 (1,1,1,1,2,3) = 0 hits, critical glitch, Second Wind: 6d6 (1,2,3,4,1,2) = 0 hits" });
    // The hits there were stay; only the others are rolled.
    const some = roll({ roll: "trouble", dice: 4 }, [6, 2, 5, 4]);
    expect(followUp(TALES, some, "wind", fixed([5, 1]))).toMatchObject({ dice: [6, 5, 5, 1], kept: [6, 5, 5], total: 3, text: "4d6 (6,2,5,4) = 2 hits, Second Wind: 2d6 (5,1) = 3 hits" });
    expect(followUp(TALES, some, "wind", fixed([5, 1]))).not.toHaveProperty("glitch");
    // Nothing to roll again: refused, so that nothing is paid for it.
    expect(() => followUp(TALES, roll({ roll: "trouble", dice: 2 }, [6, 5]), "wind")).toThrow("every die is a hit already");
  });

  test("a number added to plain dice; and only the follow-ups the pack gives that roll", () => {
    const harm = roll({ roll: "d6", modifier: 1 }, [4]);
    expect(followUp(TALES, harm, "hand")).toMatchObject({ total: 6, text: "1d6 (4) = 4 +1 = 5, Helping Hand +1 = 6" });
    expect(followUp(TALES, harm, "hand").after).not.toHaveProperty("paid");
    for (const id of ["push", "wind", "nothing", 7, undefined]) expect(() => followUp(TALES, harm, id), String(id)).toThrow(RangeError);
    expect(() => followUp(TALES, roll({ roll: "worst" }, [2, 3]), "hand")).toThrow(RangeError);
    // A roll from before packs named their dice has none.
    const { roll: _id, ...old } = harm;
    expect(() => followUp(TALES, old as TableRoll, "hand")).toThrow(RangeError);
    // Never more than six on one roll, whatever a pack says.
    const many: DiceDef = { ...TALES, after: [{ id: "hand", name: "Helping Hand", on: ["d6"], does: "add", amount: 1, times: 6 }, { id: "more", name: "More", on: ["d6"], does: "add", amount: 1 }] };
    let r = harm;
    for (let i = 0; i < MAX_AFTER; i++) r = followUp(many, r, "hand");
    expect(r.total).toBe(11);
    expect(() => followUp(many, r, "more")).toThrow(RangeError);
  });
});

describe("mistakes in a pack's follow-ups are told in plain words", () => {
  const base = { rolls: TALES.rolls, ladder: TALES.ladder, gm: TALES.gm };
  const told = (after: unknown, more: object = {}) => {
    const parsed = diceSchema.safeParse({ ...base, after, ...more });
    return parsed.success ? "accepted" : `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}`;
  };
  test.each([
    ["adding without an amount", [{ id: "push", name: "Push", on: ["nerve"], does: "add" }], "after.0.amount: adds a number but has no amount"],
    ["an amount on a reroll", [{ id: "again", name: "Again", on: ["nerve"], does: "reroll", amount: 2 }], "after.0.amount: has an amount but does not add a number"],
    ["a roll that is not there", [{ id: "push", name: "Push", on: ["task"], does: "add", amount: 2 }], 'after.0.on: follows the roll "task", but there is no roll with that id'],
    ["a reroll of plain dice", [{ id: "again", name: "Again", on: ["d6"], does: "reroll" }], 'after.0.on: cannot follow the roll "d6": "reroll" is for fate dice'],
    ["misses of fate dice", [{ id: "wind", name: "Wind", on: ["nerve"], does: "rerollMisses" }], 'after.0.on: cannot follow the roll "nerve": "rerollMisses" is for a pool'],
    ["a number added to a pool", [{ id: "push", name: "Push", on: ["trouble"], does: "add", amount: 1 }], 'after.0.on: cannot follow the roll "trouble": "add" is for sum and fate dice'],
    ["the same id twice", [{ id: "push", name: "Push", on: ["nerve"], does: "add", amount: 2 }, { id: "push", name: "Shove", on: ["nerve"], does: "add", amount: 1 }], 'after.1.id: names the follow-up "push" twice'],
  ])("%s", (_name, after, message) => {
    expect(told(after)).toBe(message);
  });
  test("what is good is accepted; rolls that stand are switched on with false only", () => {
    expect(told(TALES.after)).toBe("accepted");
    expect(told(TALES.after, { takeBack: false })).toBe("accepted");
    expect(told(TALES.after, { takeBack: true })).toBe("takeBack: can only be false: leave the entry out otherwise");
  });
  test("what a follow-up costs must be a number of the sheet that the Table can count down", () => {
    const system = (tracker: string) => systemSchema.safeParse({ ...pack.pack.system, dice: { ...TALES, after: [{ id: "push", name: "Push", on: ["nerve"], does: "add", amount: 2, pays: { tracker } }] } });
    expect(system("luck").success).toBe(true);
    expect(system("grit").success).toBe(true);
    expect(system("fortune").error!.issues[0]).toMatchObject({ path: ["dice", "after"], message: 'a follow-up is paid from "fortune", but the sheet has no tracker with that id' });
    expect(system("dread").error!.issues[0].message).toBe('a follow-up is paid from "dread", but only a counter or a pool can pay');
    expect(system("heat").error!.issues[0].message).toBe('a follow-up is paid from "heat", but the Game Master keeps that number');
  });
});

// ---- in the players' window ----
test("the window offers what can still be done to a roll, and shows what was done", () => {
  const first = roll({ roll: "nerve", modifier: 1 }, [3, 2, 1, 2]);
  expect(afterChoices(first, TALES).map((a) => a.id)).toEqual(["push", "again", "hand"]);
  expect(afterChoices(roll({ roll: "worst" }, [1, 2]), TALES)).toEqual([]);
  expect(afterChoices(first, null)).toEqual([]);
  const name = (id: string) => (id === "luck" ? "Luck" : undefined);
  expect(afterChoices(first, TALES).map((a) => afterTitle(a, name))).toEqual(["Push +2 (costs 1 Luck)", "Try Again: roll these dice again (costs 1 Luck)", "Helping Hand +1"]);
  expect(afterTitle(TALES.after!.find((a) => a.id === "wind")!, () => undefined)).toBe("Second Wind: roll the dice again that are no hits (costs 2 from the sheet)");
  expect(canTakeBack(first, TALES)).toBe(true);
  expect(canTakeBack(first, { ...TALES, takeBack: false })).toBe(false);
  expect(firstTotal(first)).toBeNull();
  const helped = followUp(TALES, first, "hand");
  expect(canTakeBack(helped, TALES)).toBe(true);
  const pushed = followUp(TALES, followUp(TALES, helped, "push", undefined, { text: "1 Luck", since: null }), "push", undefined, { text: "1 Luck", since: null });
  expect(afterChoices(pushed, TALES).map((a) => a.id)).toEqual(["again"]);
  expect(canTakeBack(pushed, TALES)).toBe(false);
  expect(rollSteps(pushed)).toEqual([{ id: "hand", name: "Helping Hand" }, { id: "push", name: "Push", paid: "1 Luck" }, { id: "push", name: "Push", paid: "1 Luck" }]);
  expect(firstTotal(pushed)).toBe("+1");
  expect(markup(RollCard({ roll: pushed, size: "chip", dice: TALES }))).toContain('<span class="roll-chip-after">Helping Hand, Push, Push (was +1)</span>');
  expect(markup(RollCard({ roll: pushed, size: "big", dice: TALES }))).toContain('<div class="roll-after">Helping Hand, Push, Push (was +1)</div>');
  expect(markup(RollCard({ roll: first, size: "big", dice: TALES }))).not.toContain("roll-after");
});

// ---- on the whole Table ----
beforeEach(() => {
  resetTable();
  fs.writeFileSync(path.join(root, SAGA, "party.md"), TALES_PARTY);
  fs.writeFileSync(path.join(root, SAGA, "campaign.json"), '{ "system": "tales" }');
});

function talesTable(change: (system: any) => void = () => {}) {
  const systemsDir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-systems-"));
  fs.cpSync(SYSTEMS_DIR, systemsDir, { recursive: true });
  fs.cpSync(TALES_PACK, path.join(systemsDir, "tales"), { recursive: true });
  const file = path.join(systemsDir, "tales", "system.json");
  const system = JSON.parse(fs.readFileSync(file, "utf8"));
  change(system);
  fs.writeFileSync(file, JSON.stringify(system));
  return new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    rng: () => (tableDice.length ? tableDice.shift()! : 2),
    broadcast: (msg) => sent.push(structuredClone(msg)),
    gmSkill: () => ({ from: "core", text: "# Game Master\n\nRun the game the pack describes." }),
  });
}
const partyFile = () => path.join(root, SAGA, "party.md");
const party = () => fs.readFileSync(partyFile(), "utf8");
const ask = (laneId: number, request: unknown): ClientMsg => ({ type: "roll", laneId, request } as ClientMsg);
const then = (laneId: number, rollId: string, after: string): ClientMsg => ({ type: "rollAfter", laneId, rollId, after });
const waiting = (table: Table) => (table.snapshot() as any).pendingRolls as TableRoll[];
const lastError = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" && m.item.level === "error" ? m.item.text : null)).filter(Boolean).at(-1);
const begin = async (table: Table) => table.handle(start({ heroes: ["Mirela", "Tobin"], newPlayers: ["Sam"] }));

test("a paid follow-up takes its cost from that character's sheet, and the GM reads the roll and the payment with the round", async () => {
  const table = talesTable();
  await begin(table);
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  const first = waiting(table)[0];
  sent.length = 0;
  await table.handle(then(1, first.id, "push"));
  // One number of one character changed in party.md, and nothing else.
  expect(party()).toBe(TALES_PARTY.replace("Luck: 3 (refresh 3)", "Luck: 2 (refresh 3)"));
  expect(waiting(table)).toHaveLength(1);
  expect(waiting(table)[0]).toMatchObject({ id: first.id, laneId: 1, total: 3, text: "4dF (+,0,-,0) = +0 +1 = +1 (Fair), Push +2 = +3 (Great)", after: { id: "push", paid: "1 Luck", since: null } });
  expect(last("pendingRolls")!.rolls).toEqual(waiting(table));
  // It is saved with the evening.
  const saved = JSON.parse(fs.readFileSync(path.join(root, SAGA, "table-state.json"), "utf8"));
  expect(saved.pendingRolls).toEqual(waiting(table));
  // What was paid for cannot be taken back.
  await table.handle({ type: "dropRoll", laneId: 1, rollId: first.id });
  expect(waiting(table)).toHaveLength(1);
  // A free one can be added, and such a roll could still be taken back.
  tableDice.push(4);
  await table.handle(ask(3, { roll: "d6", modifier: 0 }));
  const harm = waiting(table)[1];
  await table.handle(then(3, harm.id, "hand"));
  expect(waiting(table)[1]).toMatchObject({ total: 5, text: "1d6 (4) = 4, Helping Hand +1 = 5" });
  expect(waiting(table)[1].after).not.toHaveProperty("paid");
  await table.handle({ type: "dropRoll", laneId: 3, rollId: harm.id });
  expect(waiting(table)).toHaveLength(1);
  expect(lastError()).toBeUndefined();
  gms[0].turn("The ferry rocks.", "aaaaaaaa-1111-2222-3333-444444444444");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold my nerve." }] });
  const told = gms[0].sent.at(-1) ?? "";
  expect(told).toContain("(Table: since your last reply the players changed on screen: Mirela Luck 3 → 2.");
  expect(told).toContain("Mirela: I hold my nerve. [Table dice: Nerve Roll: 4dF (+,0,-,0) = +0 +1 = +1 (Fair), Push +2 = +3 (Great)]");
});

test("what cannot be paid is not rolled: the roll and the sheet stay as they are, and the player is told", async () => {
  const table = talesTable();
  await begin(table);
  tableDice.push(1, 1, 2, 2, 1, 1, 2, 2, 1, 1, 2, 3, 4, 4);
  await table.handle(ask(1, { roll: "nerve", modifier: 0 }));
  await table.handle(ask(2, { roll: "nerve", modifier: 0 }));
  await table.handle(ask(3, { roll: "nerve", modifier: 0 }));
  await table.handle(ask(1, { roll: "trouble", dice: 2 }));
  const [hers, his, sams, pool] = waiting(table);
  const asWas = structuredClone(waiting(table));
  // Tobin has no Luck left; Sam has no character yet.
  await table.handle(then(2, his.id, "again"));
  expect(lastError()).toBe(CANNOT_PAY);
  sent.length = 0;
  await table.handle(then(3, sams.id, "push"));
  expect(lastError()).toBe(CANNOT_PAY);
  // Mirela has 3 Luck: a Second Wind costs 2, and then one more does not fit.
  await table.handle(then(1, pool.id, "wind"));
  expect(party()).toContain("Luck: 1 (refresh 3)");
  expect(waiting(table)[3].after).toMatchObject({ id: "wind", paid: "2 Luck" });
  sent.length = 0;
  // With 1 Luck left, another Second Wind (2 Luck) cannot be paid.
  tableDice.push(6, 6);
  await table.handle(ask(1, { roll: "trouble", dice: 2 }));
  await table.handle(then(1, waiting(table)[4].id, "wind"));
  expect(lastError()).toBe(CANNOT_PAY);
  expect(party()).toContain("Luck: 1 (refresh 3)");
  // Another box's roll, a roll that is not waiting, a follow-up of another roll or of no pack: refused.
  for (const m of [then(2, hers.id, "push"), then(1, "nothing", "push"), then(1, hers.id, "wind"), then(1, hers.id, "nothing"), then(0, hers.id, "push"), { type: "rollAfter", laneId: 1, rollId: hers.id } as any]) {
    sent.length = 0;
    await table.handle(m);
    expect(lastError(), JSON.stringify(m)).toBe(AFTER_FAILED);
  }
  expect(waiting(table).slice(0, 3)).toEqual(asWas.slice(0, 3));
  // While the GM is answering nothing is taken from a sheet; a free follow-up is still made.
  gms[0].busy = true;
  sent.length = 0;
  await table.handle(then(1, hers.id, "push"));
  expect(lastError()).toBe(WAIT_FOR_GM);
  expect(party()).toContain("Luck: 1 (refresh 3)");
  await table.handle(then(1, hers.id, "hand"));
  expect(waiting(table)[0]).toMatchObject({ total: -1, after: { id: "hand" } });
});

test("a pool with nothing but hits is refused before the Table asks the sheet", async () => {
  const table = talesTable();
  await begin(table);
  tableDice.push(6, 6);
  await table.handle(ask(1, { roll: "trouble", dice: 2 }));
  await table.handle(then(1, waiting(table)[0].id, "wind"));
  expect(party()).toBe(TALES_PARTY);
  expect(waiting(table)[0]).not.toHaveProperty("after");
});

test("where the pack says rolls stand, a waiting roll cannot be taken back", async () => {
  const table = talesTable((system) => (system.dice.takeBack = false));
  await begin(table);
  expect(last("evening")!.dice.takeBack).toBe(false);
  await table.handle(ask(1, { roll: "d6", modifier: 0 }));
  await table.handle({ type: "dropRoll", laneId: 1, rollId: waiting(table)[0].id });
  expect(waiting(table)).toHaveLength(1);
});

test("going back in time gives back what was paid since then, and the roll is as it stood before", async () => {
  const table = talesTable();
  await begin(table);
  gms[0].turn("The lock gates groan.", "aaaaaaaa-0001");
  // After the first point: Mirela rolls and pays for a Push. Her roll stays waiting while Tobin's round goes out.
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  const first = structuredClone(waiting(table)[0]);
  await table.handle(then(1, first.id, "push"));
  const pushed = structuredClone(waiting(table)[0]);
  expect(pushed.after!.since).toEqual(expect.any(String));
  const paidOnce = party();
  expect(paidOnce).toContain("Luck: 2 (refresh 3)");
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Tobin", text: "I wait." }] });
  gms[0].turn("Nothing stirs.", "aaaaaaaa-0002");
  // After the second point she pays for another Push, and sends.
  await table.handle(then(1, first.id, "push"));
  expect(party()).toContain("Luck: 1 (refresh 3)");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold." }] });
  gms[0].turn("You hold.", "aaaaaaaa-0003");
  const chat = (table.snapshot() as any).chat as { id: string; kind: string }[];
  const [tobinsRound, mirelasRound] = chat.filter((c) => c.kind === "players");

  // Back to before her round: the second point. The Luck paid after it is back; the Luck paid before it is not.
  await table.handle({ type: "goBack", itemId: mirelasRound.id });
  expect(party()).toBe(paidOnce);
  expect(waiting(table)).toEqual([pushed]);
  // Back to before Tobin's round: the first point. Now the first payment is undone too, and her roll is the first one.
  await table.handle({ type: "goBack", itemId: tobinsRound.id });
  expect(party()).toBe(TALES_PARTY);
  expect(waiting(table).filter((r) => r.laneId === 1)).toEqual([first]);
  // She can pay again.
  await table.handle(then(1, first.id, "push"));
  expect(party()).toContain("Luck: 2 (refresh 3)");
});

test("a round that is undone gives back a roll whose payment still stands", async () => {
  const table = talesTable();
  await begin(table);
  gms[0].turn("The lock gates groan.", "aaaaaaaa-0001");
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  const first = waiting(table)[0];
  await table.handle(then(1, first.id, "push"));
  const pushed = structuredClone(waiting(table)[0]);
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Tobin", text: "I wait." }] });
  const second = gms[0].turn("Nothing stirs.", "aaaaaaaa-0002");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold." }] });
  gms[0].turn("You hold.", "aaaaaaaa-0003");
  expect(waiting(table)).toEqual([]);
  // Back to the GM's second message: her round is undone. The Luck was paid before that point and stays paid,
  // so her roll waits in her box again, with its Push.
  await table.handle({ type: "goBack", itemId: second });
  expect(party()).toContain("Luck: 2 (refresh 3)");
  expect(waiting(table)).toEqual([pushed]);
  // An unpaid roll of an undone round does not come back that way (only when the table goes back to that very message).
  tableDice.push(4);
  await table.handle(ask(2, { roll: "d6", modifier: 0 }));
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Tobin", text: "I strike." }] });
  gms[0].turn("A hit.", "aaaaaaaa-0004");
  await table.handle({ type: "goBack", itemId: second });
  expect(waiting(table)).toEqual([pushed]);
});

test("a step without what was before it (a file somebody edited) breaks nothing", () => {
  const first = roll({ roll: "nerve", modifier: 1 }, [3, 2, 1, 2]);
  const broken = { ...first, after: { id: "push", name: "Push", paid: "1 Luck", since: "p1" } } as unknown as TableRoll;
  expect(stepsOf(broken)).toHaveLength(1);
  expect(unpaidAgain(broken, ["p1"], "p1")).not.toHaveProperty("after.id");
  expect(rollSteps(broken)).toEqual([{ id: "push", name: "Push", paid: "1 Luck" }]);
  expect(firstTotal(broken)).toBeNull();
  expect(() => markup(RollCard({ roll: broken, size: "chip", dice: TALES }))).not.toThrow();
});

test("which steps going back takes away: the paid ones since that point, and what was done after them", () => {
  const first = roll({ roll: "nerve", modifier: 1 }, [3, 2, 1, 2]);
  const a = followUp(TALES, first, "push", undefined, { text: "1 Luck", since: "p1" });
  const b = followUp(TALES, a, "hand");
  const c = followUp(TALES, b, "push", undefined, { text: "1 Luck", since: "p3" });
  const points = ["p1", "p2", "p3"];
  expect(unpaidAgain(c, points, "p3")).toEqual(b);
  expect(unpaidAgain(c, points, "p2")).toEqual(b);
  // The free step made after a payment that is undone goes with it: the roll is as it stood before that payment.
  expect(unpaidAgain(c, points, "p1")).toEqual(first);
  expect(unpaidAgain(b, points, "p2")).toEqual(b);
  expect(unpaidAgain(first, points, "p1")).toBe(first);
  // Paid before there was any point, or with a point that is no longer known: it stays paid.
  const early = followUp(TALES, first, "push", undefined, { text: "1 Luck", since: null });
  expect(unpaidAgain(early, points, "p1")).toEqual(early);
  expect(unpaidAgain(followUp(TALES, first, "push", undefined, { text: "1 Luck", since: "gone" }), points, "p1")).toMatchObject({ total: 3 });
});

test("a roll with its follow-ups comes back from a saved evening; one that is not well formed does not", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-after-"));
  const first = roll({ roll: "nerve", modifier: 1 }, [3, 2, 1, 2]);
  const good = followUp(TALES, followUp(TALES, first, "push", undefined, { text: "1 Luck", since: "p1" }), "hand");
  const wind = followUp(TALES, roll({ roll: "trouble", dice: 6, limit: 2 }, [1, 1, 1, 1, 2, 3]), "wind", fixed([5, 6, 5, 1, 2, 3]), { text: "2 Luck", since: null });
  const bad = (change: (r: any) => void) => {
    const r = structuredClone(good) as any;
    change(r);
    return { ...r, id: `bad-${Math.random()}` };
  };
  let deep: any = structuredClone(first);
  for (let i = 0; i < MAX_AFTER + 1; i++) deep = { ...deep, after: { id: "hand", name: "Helping Hand", before: { dice: deep.dice, kept: deep.kept, total: deep.total, text: deep.text, ...(deep.after ? { after: deep.after } : {}) } } };
  const rolls = [
    good,
    wind,
    bad((r) => (r.after.before = null)),
    bad((r) => (r.after.id = "Not An Id")),
    bad((r) => (r.after.name = "x".repeat(41))),
    bad((r) => (r.after.before.after.paid = 7)),
    bad((r) => (r.after.before.after.before.dice = "many")),
    bad((r) => (r.after.before.text = "x".repeat(701))),
    { ...deep, id: "too-deep" },
  ];
  const store = new EveningStore(dir, at);
  store.begin([{ id: 1, label: "Mirela", heroName: "Mirela", playerName: null }], null);
  fs.writeFileSync(path.join(dir, "table-state.json"), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(dir, "table-state.json"), "utf8")), pendingRolls: rolls }));
  const again = new EveningStore(dir, at);
  expect(again.load()?.pendingRolls).toEqual([good, wind]);
});
