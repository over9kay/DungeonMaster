// A made-up game whose sheet uses every kind of live number (tests\fixtures\packs\tales), played on the whole Table
// with a fake Game Master: what every window is shown, what a click writes into party.md, and what the GM is told.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmSession } from "../server/gm/gm.ts";
import { parseParty } from "../server/saga/party.ts";
import { loadPack } from "../server/systems/registry.ts";
import { Table } from "../server/table.ts";
import type { ClientMsg, Tracker, TrackerChange } from "../shared/protocol.ts";
import { FakeGm, gms, last, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";
import { TALES_PARTY, TALES_SHEET } from "./helpers/talesSheet.ts";

const TALES_PACK = path.join(import.meta.dirname, "fixtures", "packs", "tales");
const partyFile = () => path.join(root, SAGA, "party.md");
const written = () => fs.readFileSync(partyFile(), "utf8");
const notices = () => sent.flatMap((m) => (m.type === "notice" && m.item.kind === "notice" ? [m.item.text] : []));
const click = (laneId: number, tracker: string, change: TrackerChange): ClientMsg => ({ type: "tracker", laneId, tracker, change });
const GM_KEEPS = "The GM keeps this number: it could not be found in party.md.";

beforeEach(() => {
  resetTable();
  fs.writeFileSync(partyFile(), TALES_PARTY);
  fs.writeFileSync(path.join(root, SAGA, "campaign.json"), '{ "system": "tales" }');
});

/** A Table that has the made-up game beside Lemuria, on the Table's own instructions for the GM. */
function talesTable() {
  const systemsDir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-systems-"));
  fs.cpSync(SYSTEMS_DIR, systemsDir, { recursive: true });
  fs.cpSync(TALES_PACK, path.join(systemsDir, "tales"), { recursive: true });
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
    broadcast: (msg) => sent.push(structuredClone(msg)),
    gmSkill: () => ({ from: "core", text: "# Game Master\n\nRun the game the pack describes." }),
  });
}

const kids = () => start({ heroes: ["Mirela", "Tobin"], newPlayers: ["Sam"] });
const tracker = (hero: number, id: string): Tracker | undefined => last("party")!.party.heroes[hero].trackers.find((t) => t.id === id);

test("the made-up pack is a good pack, and its sheet is the one the sheet tests read with", () => {
  const state = loadPack(TALES_PACK);
  expect(state).toMatchObject({ ok: true });
  expect(state.ok && state.pack.system.sheet).toEqual(TALES_SHEET);
});

test("an evening of the made-up game shows every kind of live number, and dashes where a player has no character yet", async () => {
  const table = talesTable();
  await table.handle(kids());
  const evening = last("evening")!;
  // Every live number of the game but the one only some characters have.
  expect(evening.blankTrackers.map((t) => [t.id, t.kind, t.kind === "none" && t.of])).toEqual([
    ["grit", "none", "pool"],
    ["luck", "none", "counter"],
    ["coin", "none", "counter"],
    ["wounds", "none", "boxes"],
    ["strain", "none", "boxes"],
    ["dread", "none", "boxes"],
    ["heat", "none", "counter"],
    ["scars", "none", "slots"],
    ["truths", "none", "tags"],
  ]);
  expect(evening.blankTrackers.filter((t) => t.onBox).map((t) => t.short)).toEqual(["GR", "LK", "W", "D"]);
  expect(evening.lanes.map((l) => [l.label, l.heroName])).toEqual([
    ["Mirela", "Mirela"],
    ["Tobin", "Tobin"],
    ["Sam", null],
  ]);
  const [mirela, tobin] = evening.party.heroes;
  expect(evening.party.heroes.map((h) => h.name)).toEqual(["Mirela", "Tobin", "Oksa", "Quill"]);
  expect(mirela.trackers.map((t) => t.id)).toEqual(["grit", "luck", "coin", "wounds", "strain", "dread", "heat", "scars", "truths"]);
  expect(mirela.trackers[0]).toEqual({ id: "grit", name: "Grit", short: "GR", onBox: true, kind: "pool", current: 7, max: 9 });
  expect(mirela.trackers[1]).toEqual({ id: "luck", name: "Luck", short: "LK", onBox: true, kind: "counter", value: 3, aside: { word: "refresh", value: 3 } });
  // "12,500¥" is not a number the Table can step: it is shown as written.
  expect(mirela.trackers[2]).toEqual({ id: "coin", name: "Coin", kind: "none", of: "counter", written: "12,500¥" });
  expect(mirela.trackers[3]).toEqual({ id: "wounds", name: "Wounds", short: "W", onBox: true, kind: "boxes", mode: "count", filled: 4, size: 9, group: 3 });
  expect(mirela.trackers[5]).toEqual({ id: "dread", name: "Dread", short: "D", onBox: true, kind: "boxes", mode: "ticked", ticked: [true, true, false, false, false], values: [1, 2, 3, 4, 5] });
  expect(mirela.trackers[6]).toMatchObject({ id: "heat", kind: "counter", value: 2, gmKept: true });
  expect(mirela.trackers[7]).toMatchObject({ kind: "slots", mark: "recovering" });
  expect(mirela.trackers[8]).toMatchObject({ kind: "tags" });
  // Wounds 4 and Strain 3, one point of Hurt for every three boxes of each.
  expect(mirela.penalties).toEqual([{ name: "Hurt", value: -2 }]);
  // Only Tobin has a deck.
  expect(tobin.trackers.map((t) => t.id)).toContain("deckDamage");
  expect(tobin.penalties).toEqual([{ name: "Hurt", value: -4 }]);
  // What the page is sent is what reading the file with the pack's sheet gives.
  expect(evening.party).toEqual(parseParty(TALES_PARTY, TALES_SHEET));
});

test("a click changes one number or one box of any kind, byte for byte, and the GM is told each in its own form", async () => {
  const table = talesTable();
  await table.handle(kids());
  await table.handle(click(1, "grit", { step: -1 }));
  await table.handle(click(1, "wounds", { step: 1 }));
  await table.handle(click(1, "wounds", { step: 1 }));
  await table.handle(click(1, "luck", { step: 1 }));
  await table.handle(click(1, "dread", { tick: 2, on: true }));
  await table.handle(click(2, "coin", { step: 1 }));
  await table.handle(click(2, "deckDamage", { tick: 1, on: true }));
  await table.handle(click(2, "deckDamage", { tick: 2, on: false }));
  expect(written()).toBe(
    TALES_PARTY.replace("Grit: 7/9  Wounds: 4/9", "Grit: 6/9  Wounds: 6/9")
      .replace("Luck: 3 (refresh 3)", "Luck: 4 (refresh 3)")
      .replace("Dread: [x][x][ ][ ][ ]", "Dread: [x][x][x][ ][ ]")
      .replace("Coin: 125000", "Coin: 125001")
      .replace("Deck Damage: [x] [ ] [X] [ ]  scorched", "Deck Damage: [x] [x] [ ] [ ]  scorched"),
  );
  expect(tracker(0, "grit")).toMatchObject({ current: 6, max: 9 });
  expect(tracker(0, "wounds")).toMatchObject({ filled: 6, size: 9 });
  expect(tracker(0, "dread")).toMatchObject({ ticked: [true, true, true, false, false] });
  // Six boxes of Wounds and three of Strain now.
  expect(last("party")!.party.heroes[0].penalties).toEqual([{ name: "Hurt", value: -3 }]);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I row on." }] });
  expect(gms[0].sent.at(-1)).toBe(
    "(Table: since your last reply the players changed on screen: Mirela Grit 7/9 → 6/9; Mirela Wounds 4/9 → 6/9; Mirela Luck 3 → 4; Mirela Dread [x][x][ ][ ][ ] → [x][x][x][ ][ ]; Tobin Coin 125000 → 125001; Tobin Deck Damage [x][ ][x][ ] → [x][x][ ][ ]. party.md and the fight already show this; read party.md again before you edit it.)\nMirela: I row on.",
  );
});

test("what the Table cannot change safely stays the GM's: the file is not touched and the player is told", async () => {
  const table = talesTable();
  await table.handle(kids());
  const refused: [number, string, TrackerChange][] = [
    // A number written with a comma.
    [1, "coin", { step: 1 }],
    // A number the pack leaves to the GM.
    [1, "heat", { step: 1 }],
    // Sentences and slots.
    [1, "scars", { step: 1 }],
    [1, "truths", { step: 1 }],
    // A step on ticked boxes, a tick on a number, a box that is not there.
    [1, "dread", { step: 1 }],
    [1, "grit", { tick: 0, on: true }],
    [1, "dread", { tick: 5, on: true }],
    // Mirela has no deck.
    [1, "deckDamage", { tick: 0, on: true }],
    // Sam has no character yet.
    [3, "grit", { step: -1 }],
  ];
  for (const [lane, id, change] of refused) {
    const before = notices().length;
    await table.handle(click(lane, id, change));
    expect(notices().slice(before), `${lane} ${id} ${JSON.stringify(change)}`).toEqual([GM_KEEPS]);
  }
  expect(written()).toBe(TALES_PARTY);
  // A click the page could not have sent is dropped without a word.
  const before = sent.length;
  await table.handle(click(1, "grit", { step: 2 } as never));
  await table.handle(click(1, "nothing", { step: 1 }));
  await table.handle({ type: "tracker", laneId: 1, tracker: "grit" } as never);
  await table.handle(click(1, "dread", { tick: 0, on: true, step: 1 } as never));
  expect(sent.length).toBe(before);
  expect(written()).toBe(TALES_PARTY);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "Hm." }] });
  expect(gms[0].sent.at(-1)).toBe("Mirela: Hm.");
});

test("a limit stops a click, and a number written beyond its limit is neither pushed further nor pulled back", async () => {
  const table = talesTable();
  await table.handle(kids());
  // Tobin's Wounds stand at 13 of 11, as the GM wrote them: up does nothing, down is an ordinary step.
  await table.handle(click(2, "wounds", { step: 1 }));
  expect(written()).toBe(TALES_PARTY);
  await table.handle(click(2, "wounds", { step: -1 }));
  expect(written()).toBe(TALES_PARTY.replace("Wounds: 13/11", "Wounds: 12/11"));
  // Tobin's Luck is 0, Grit is full, and a box that is already ticked stays ticked: nothing is written or told.
  const before = written();
  await table.handle(click(2, "luck", { step: -1 }));
  await table.handle(click(2, "grit", { step: 1 }));
  await table.handle(click(1, "dread", { tick: 0, on: true }));
  expect(written()).toBe(before);
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Tobin", text: "Ow." }] });
  expect(gms[0].sent.at(-1)).toContain("the players changed on screen: Tobin Wounds 13/11 → 12/11. party.md");
});
