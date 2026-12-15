// What a game may let a player do to a roll late: once the Game Master has read it, until the next round is sent
// (`late` on a follow-up of the pack; Fate: the Game Master names the opposition, then the players invoke). And a
// follow-up paid from the count of a tag on the scene (`pays.tag`; Fate's free invokes). Tried with the made-up game.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmSession } from "../server/gm/gm.ts";
import { rollLine } from "../server/table/round.ts";
import { loadPack } from "../server/systems/registry.ts";
import { Table } from "../server/table.ts";
import { AFTER_FAILED, CANNOT_PAY_TAG } from "../server/table/dice.ts";
import type { ClientMsg, TableRoll } from "../shared/protocol.ts";
import { systemSchema } from "../shared/system.ts";
import { afterChoices, afterTitle, canTakeBack, isNews, payingTags } from "../web/dice.ts";
import { applyServer, initialState, roundEntries } from "../web/store.ts";
import { dice as tableDice, FakeGm, gms, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";
import { TALES_PARTY } from "./helpers/talesSheet.ts";

const TALES_PACK = path.join(import.meta.dirname, "fixtures", "packs", "tales");
const tales = () => JSON.parse(fs.readFileSync(path.join(TALES_PACK, "system.json"), "utf8"));

/** The made-up game with a Push that may come late, and a "Use the Scene" paid from a feature's free uses. */
function lateGame(system: any): void {
  // (A pack has at most six follow-ups: Close Shave makes room.)
  system.dice.after = system.dice.after.filter((a: any) => a.id !== "close");
  system.dice.after.find((a: any) => a.id === "push").late = true;
  system.dice.after.push({ id: "scene", name: "Use the Scene", on: ["nerve"], does: "add", amount: 2, times: 3, pays: { tag: "feature" }, late: true });
}

beforeEach(() => {
  resetTable();
  fs.writeFileSync(path.join(root, SAGA, "party.md"), TALES_PARTY);
  fs.writeFileSync(path.join(root, SAGA, "campaign.json"), '{ "system": "tales" }');
});

function talesTable(change: (system: any) => void = lateGame) {
  const systemsDir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-systems-"));
  fs.cpSync(SYSTEMS_DIR, systemsDir, { recursive: true });
  fs.cpSync(TALES_PACK, path.join(systemsDir, "tales"), { recursive: true });
  const file = path.join(systemsDir, "tales", "system.json");
  const system = JSON.parse(fs.readFileSync(file, "utf8"));
  change(system);
  fs.writeFileSync(file, JSON.stringify(system));
  const state = loadPack(path.join(systemsDir, "tales"));
  if (!state.ok) throw new Error(state.problem);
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
const party = () => fs.readFileSync(path.join(root, SAGA, "party.md"), "utf8");
const ask = (laneId: number, request: unknown): ClientMsg => ({ type: "roll", laneId, request } as ClientMsg);
const then = (laneId: number, rollId: string, after: string, tag?: unknown): ClientMsg => ({ type: "rollAfter", laneId, rollId, after, ...(tag ? { tag } : {}) } as ClientMsg);
const waiting = (table: Table) => (table.snapshot() as any).pendingRolls as TableRoll[];
const lastError = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" && m.item.level === "error" ? m.item.text : null)).filter(Boolean).at(-1);
const begin = async (table: Table) => table.handle(start({ heroes: ["Mirela", "Tobin"], newPlayers: ["Sam"] }));
const told = () => gms[0].sent.at(-1) ?? "";

test("what the pack says about late follow-ups and tags that pay is checked when it is read", () => {
  const ok = tales();
  lateGame(ok);
  expect(systemSchema.safeParse(ok).success).toBe(true);
  const problem = (change: (s: any) => void) => {
    const s = tales();
    lateGame(s);
    change(s);
    const r = systemSchema.safeParse(s);
    return r.success ? null : r.error.issues.map((i) => i.message).join(" | ");
  };
  expect(problem((s) => (s.dice.after.at(-1).pays = { tag: "nothing" }))).toContain('a follow-up is paid from tags of the kind "nothing", but the scene has no such kind');
  expect(problem((s) => (s.dice.after.at(-1).pays = { tag: "mark" }))).toContain('a follow-up is paid from tags of the kind "mark", but those carry no count');
  expect(problem((s) => (s.dice.after.at(-1).pays = { tag: "feature", tracker: "luck" }))).toContain("is paid from one thing: a tracker of the sheet, or a kind of tag");
  expect(problem((s) => (s.dice.after.at(-1).pays = {}))).toContain("is paid from one thing: a tracker of the sheet, or a kind of tag");
  expect(problem((s) => (s.dice.after.at(-1).pays = { tag: "feature", amount: 2 }))).toContain("is paid from a tag's count, which is always one");
  expect(problem((s) => (s.dice.after.at(-1).late = false))).not.toBeNull();
  expect(problem((s) => delete s.scene)).toContain("the scene has no such kind");
});

test("a roll the GM has read stays open for what may come late, and goes again once it was changed", async () => {
  const table = talesTable();
  await begin(table);
  gms[0].turn("The lock gates groan.", "aaaaaaaa-0001");
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  const first = structuredClone(waiting(table)[0]);
  expect(first).not.toHaveProperty("sent");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold my nerve." }] });
  expect(told()).toContain("Mirela: I hold my nerve. [Table dice: Nerve Roll: 4dF (+,0,-,0) = +0 +1 = +1 (Fair)]");
  // It is still in her box, marked as read, and saved so.
  expect(waiting(table)).toEqual([{ ...first, sent: 0 }]);
  expect(JSON.parse(fs.readFileSync(path.join(root, SAGA, "table-state.json"), "utf8")).pendingRolls).toEqual([{ ...first, sent: 0 }]);
  // The round in the chat holds it as it went out.
  const round = ((table.snapshot() as any).chat as any[]).filter((c) => c.kind === "players").at(-1);
  expect(round.entries[0].rolls).toEqual([first]);
  gms[0].turn("Against Good (+2): you fall short by one. Does anyone push?", "aaaaaaaa-0002");

  // It cannot be taken back, and what the pack does not let come late is refused.
  await table.handle({ type: "dropRoll", laneId: 1, rollId: first.id });
  expect(waiting(table)).toHaveLength(1);
  await table.handle(then(1, first.id, "again"));
  expect(lastError()).toBe(AFTER_FAILED);
  expect(party()).toBe(TALES_PARTY);
  // The late one is taken, and paid as ever.
  await table.handle(then(1, first.id, "push"));
  expect(party()).toContain("Luck: 2 (refresh 3)");
  const pushed = structuredClone(waiting(table)[0]);
  expect(pushed).toMatchObject({ id: first.id, total: 3, sent: 0, text: "4dF (+,0,-,0) = +0 +1 = +1 (Fair), Push +2 = +3 (Great)" });
  expect(rollLine(pushed)).toBe("changed since you read it: Nerve Roll: 4dF (+,0,-,0) = +0 +1 = +1 (Fair), Push +2 = +3 (Great)");

  // With the next round it goes again, also when she writes nothing; then it is settled and gone.
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "" }] });
  expect(told()).toContain("Mirela Luck 3 → 2");
  expect(told()).toContain("Mirela: [Table dice: changed since you read it: Nerve Roll: 4dF (+,0,-,0) = +0 +1 = +1 (Fair), Push +2 = +3 (Great)]");
  expect(waiting(table)).toEqual([]);
  expect(lastError()).toBe(AFTER_FAILED);
});

test("a read roll nobody touched is not sent again, and is gone with the next round", async () => {
  const table = talesTable();
  await begin(table);
  gms[0].turn("The lock gates groan.", "aaaaaaaa-0001");
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold." }] });
  gms[0].turn("You hold.", "aaaaaaaa-0002");
  expect(waiting(table)).toHaveLength(1);
  // A new roll beside it: six of her own still fit (the read one does not count against them).
  for (let i = 0; i < 6; i++) await table.handle(ask(1, { roll: "d6", modifier: 0 }));
  expect(waiting(table)).toHaveLength(7);
  // Tobin's round alone: her new rolls wait on, the read one is gone and was not said again.
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Tobin", text: "I wait." }] });
  expect(told()).not.toContain("Nerve Roll");
  expect(waiting(table).map((r) => r.roll)).toEqual(["d6", "d6", "d6", "d6", "d6", "d6"]);
  // A game without late follow-ups keeps nothing: every roll is gone once sent, as before.
  resetTable();
  fs.writeFileSync(path.join(root, SAGA, "party.md"), TALES_PARTY);
  fs.writeFileSync(path.join(root, SAGA, "campaign.json"), '{ "system": "tales" }');
  const plain = talesTable(() => {});
  await begin(plain);
  tableDice.push(3, 2, 1, 2);
  await plain.handle(ask(1, { roll: "nerve", modifier: 1 }));
  await plain.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold." }] });
  expect(waiting(plain)).toEqual([]);
});

test("going back to before the round that carried it: the roll waits again as if never read", async () => {
  const table = talesTable();
  await begin(table);
  gms[0].turn("The lock gates groan.", "aaaaaaaa-0001");
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  const first = structuredClone(waiting(table)[0]);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold." }] });
  gms[0].turn("Does anyone push?", "aaaaaaaa-0002");
  await table.handle(then(1, first.id, "push"));
  expect(party()).toContain("Luck: 2 (refresh 3)");
  const firstRound = ((table.snapshot() as any).chat as any[]).filter((c) => c.kind === "players")[0];
  await table.handle({ type: "goBack", itemId: firstRound.id });
  // The Luck is back, and the roll is the one she first made: once, unread, and it can be taken back.
  expect(party()).toBe(TALES_PARTY);
  expect(waiting(table)).toEqual([first]);
  await table.handle({ type: "dropRoll", laneId: 1, rollId: first.id });
  expect(waiting(table)).toEqual([]);
});

test("going back to before the round that carried it a second time: it stands open again, as the GM read it", async () => {
  const table = talesTable();
  await begin(table);
  gms[0].turn("The lock gates groan.", "aaaaaaaa-0001");
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  const first = structuredClone(waiting(table)[0]);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold." }] });
  gms[0].turn("Does anyone push?", "aaaaaaaa-0002");
  await table.handle(then(1, first.id, "push"));
  const pushed = structuredClone(waiting(table)[0]);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I push." }] });
  gms[0].turn("You make it.", "aaaaaaaa-0003");
  expect(waiting(table)).toEqual([]);
  const secondRound = ((table.snapshot() as any).chat as any[]).filter((c) => c.kind === "players")[1];
  await table.handle({ type: "goBack", itemId: secondRound.id });
  // The point gone back to is the GM's answer to the first round. The Push was paid after it, so the Luck is back
  // and the roll is as the GM read it: open, read once, nothing new on it. She can push again.
  expect(pushed.sent).toBe(0);
  expect(party()).toBe(TALES_PARTY);
  expect(waiting(table)).toEqual([{ ...first, sent: 0 }]);
  expect(isNews(waiting(table)[0])).toBe(false);
  await table.handle(then(1, first.id, "push"));
  expect(waiting(table)).toEqual([pushed]);
});

test("a follow-up paid from a tag on the scene uses one up, whoever put it there, and the GM is told", async () => {
  const table = talesTable();
  await begin(table);
  const fight = gms[0].opts.fight!;
  // No clash is on: what lies on the scene needs none.
  expect((await fight({ op: "update", args: { features_on: [{ feature: "Fog off the river", count: 2 }, { feature: "Loose planks" }, { feature: "The floor is wired", count: 3, hidden: true }] } })).ok).toBe(true);
  gms[0].turn("Fog rolls in.", "aaaaaaaa-0001");
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  const first = waiting(table)[0];
  const fog = { target: { scene: true }, text: "Fog off the river" };
  await table.handle(then(1, first.id, "scene", fog));
  expect(lastError()).toBeUndefined();
  expect(waiting(table)[0]).toMatchObject({ total: 3, text: '4dF (+,0,-,0) = +0 +1 = +1 (Fair), Use the Scene "Fog off the river" +2 = +3 (Great)', after: { id: "scene", paid: '"Fog off the river"' } });
  const board = () => JSON.parse(fs.readFileSync(path.join(root, SAGA, "fight.json"), "utf8"));
  expect(board().tags.find((t: any) => t.text === "Fog off the river").count).toBe(1);
  // Nothing was taken from her sheet, and a roll paid this way stands.
  expect(party()).toBe(TALES_PARTY);
  await table.handle({ type: "dropRoll", laneId: 1, rollId: first.id });
  expect(waiting(table)).toHaveLength(1);
  // What cannot pay: a tag without a count, one the players do not see, one that is not there, no tag at all.
  for (const tag of [{ target: { scene: true }, text: "Loose planks" }, { target: { scene: true }, text: "The floor is wired" }, { target: { scene: true }, text: "Nothing like it" }, { target: { zone: "Gate" }, text: "Fog off the river" }, undefined, "fog", { text: 7 }]) {
    sent.length = 0;
    await table.handle(then(1, first.id, "scene", tag));
    expect(lastError(), JSON.stringify(tag)).toBe(CANNOT_PAY_TAG);
  }
  expect(board().tags.find((t: any) => t.text === "The floor is wired").count).toBe(3);
  expect(waiting(table)[0].total).toBe(3);
  // The last one of the fog, and then it is used up.
  sent.length = 0;
  await table.handle(then(1, first.id, "scene", fog));
  expect(waiting(table)[0].total).toBe(5);
  expect(board().tags.find((t: any) => t.text === "Fog off the river").count ?? 0).toBe(0);
  await table.handle(then(1, first.id, "scene", fog));
  expect(lastError()).toBe(CANNOT_PAY_TAG);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "Into the fog." }] });
  expect(told()).toContain("free uses 2 → 0");
  expect(told()).toContain('Use the Scene "Fog off the river" +2 = +3 (Great), Use the Scene "Fog off the river" +2 = +5');
});

test("going back gives a tag its count back, and the roll is as it stood before", async () => {
  const table = talesTable();
  await begin(table);
  const fight = gms[0].opts.fight!;
  await fight({ op: "update", args: { features_on: [{ feature: "Fog off the river", count: 1 }] } });
  gms[0].turn("Fog rolls in.", "aaaaaaaa-0001");
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  const first = structuredClone(waiting(table)[0]);
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Tobin", text: "I wait." }] });
  const second = gms[0].turn("Nothing stirs.", "aaaaaaaa-0002");
  await table.handle(then(1, first.id, "scene", { target: { scene: true }, text: "Fog off the river" }));
  expect(waiting(table)[0].total).toBe(3);
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Tobin", text: "I still wait." }] });
  gms[0].turn("Still nothing.", "aaaaaaaa-0003");
  await table.handle({ type: "goBack", itemId: second });
  const board = JSON.parse(fs.readFileSync(path.join(root, SAGA, "fight.json"), "utf8"));
  expect(board.tags.find((t: any) => t.text === "Fog off the river").count).toBe(1);
  expect(waiting(table)).toEqual([first]);
});

test("the window: a read roll offers only what may come late, cannot be taken back, and counts for the round only when changed", async () => {
  const table = talesTable();
  await begin(table);
  const fight = gms[0].opts.fight!;
  await fight({ op: "update", args: { features_on: [{ feature: "Fog off the river", count: 2 }, { feature: "Loose planks" }, { zone: "Gate", feature: "Rusted shut", count: 1 }, { feature: "The floor is wired", count: 3, hidden: true }] } });
  gms[0].turn("Fog rolls in.", "aaaaaaaa-0001");
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  let ui = applyServer(initialState, table.snapshot());
  const dice = ui.dice!;
  const fresh = ui.pendingRolls[0];
  expect(afterChoices(fresh, dice).map((a) => a.id)).toEqual(["push", "again", "hand", "scene"]);
  expect(canTakeBack(fresh, dice)).toBe(true);
  expect(roundEntries(ui).map((e) => e.laneId)).toEqual([1]);
  // What can pay for "Use the Scene": the tags of that kind the players see, with something left.
  const scene = dice.after!.find((a) => a.id === "scene")!;
  expect(payingTags(scene, ui.board).map((t) => [t.text, t.count])).toEqual([["Fog off the river", 2], ["Rusted shut", 1]]);
  expect(payingTags(dice.after!.find((a) => a.id === "push")!, ui.board)).toEqual([]);
  expect(afterTitle(scene, () => undefined)).toBe("Use the Scene +2 (uses up one from something on the scene)");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold." }] });
  gms[0].turn("Does anyone push?", "aaaaaaaa-0002");
  ui = applyServer(initialState, table.snapshot());
  const read = ui.pendingRolls[0];
  expect(read.sent).toBe(0);
  expect(afterChoices(read, dice).map((a) => a.id)).toEqual(["push", "scene"]);
  expect(canTakeBack(read, dice)).toBe(false);
  expect(isNews(read)).toBe(false);
  expect(roundEntries(ui)).toEqual([]);
  await table.handle(then(1, read.id, "scene", { target: { zone: "Gate" }, text: "Rusted shut" }));
  ui = applyServer(initialState, table.snapshot());
  expect(isNews(ui.pendingRolls[0])).toBe(true);
  expect(roundEntries(ui).map((e) => e.laneId)).toEqual([1]);
});

test("a round sent at once for one player leaves the others' read rolls open until a round of their own", async () => {
  const table = talesTable();
  await begin(table);
  gms[0].turn("The lock gates groan.", "aaaaaaaa-0001");
  tableDice.push(3, 2, 1, 2);
  await table.handle(ask(1, { roll: "nerve", modifier: 1 }));
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I hold." }], only: true } as ClientMsg);
  gms[0].turn("Does anyone push?", "aaaaaaaa-0002");
  // Tobin speaks first, sent at once: Mirela can still push.
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Tobin", text: "I wait." }], only: true } as ClientMsg);
  gms[0].turn("Tobin waits.", "aaaaaaaa-0003");
  expect(waiting(table)).toHaveLength(1);
  // Her own round closes it.
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "On." }], only: true } as ClientMsg);
  expect(waiting(table)).toEqual([]);
});
