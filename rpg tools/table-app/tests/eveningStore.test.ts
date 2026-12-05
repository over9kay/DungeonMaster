import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { EveningStore } from "../server/eveningStore.ts";
import type { ChatItem, Lane, TableRoll } from "../shared/protocol.ts";

let dir: string;
const now = () => new Date(2026, 10, 28, 19, 30); // 28 Nov 2026, 19:30 local time
const later = () => new Date(2026, 10, 29, 20, 5);
const lanes: Lane[] = [
  { id: 1, label: "Bear", heroName: "Bear", playerName: null },
  { id: 2, label: "Wolf", heroName: "Wolf", playerName: null },
];
const players: ChatItem = {
  kind: "players",
  id: "p1",
  entries: [
    { laneId: 1, label: "Bear", text: "I kick it in." },
    { laneId: 2, label: "Wolf", text: "I listen." },
  ],
};

beforeEach(() => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "table-evening-"));
  dir = path.join(root, "The Dreamwine of Urceb");
  fs.mkdirSync(dir);
});

const transcript = (store: EveningStore) => fs.readFileSync(path.join(dir, store.state!.transcriptFile), "utf8");

test("begin creates a dated transcript with a header", () => {
  const store = new EveningStore(dir, now);
  const state = store.begin(lanes, null);
  expect(state.transcriptFile).toBe("transcripts/2026-11-28-1930.md");
  expect(transcript(store).startsWith("# The Dreamwine of Urceb – evening of 28 November 2026\n")).toBe(true);
  expect(state.chat).toEqual([]);
  expect(state.sessionId).toBeNull();
});

test("players and finished GM items reach the transcript in order, each once", () => {
  const store = new EveningStore(dir, now);
  store.begin(lanes, null);
  store.append(players);
  store.upsertGm("g1", "Half", false);
  store.upsertGm("g1", "Half a reply.", true);
  const text = transcript(store);
  expect(text).toContain("**Bear:** I kick it in.\n**Wolf:** I listen.");
  expect(text).toContain("**GM:**\nHalf a reply.");
  expect(text.indexOf("**Bear:**")).toBeLessThan(text.indexOf("**GM:**"));
  expect(text.split("Half a reply.").length - 1).toBe(1);
  expect(text).not.toContain("**GM:**\nHalf\n");
});

test("a GM item finished twice is written once", () => {
  const store = new EveningStore(dir, now);
  store.begin(lanes, null);
  store.upsertGm("g1", "Done.", true);
  store.upsertGm("g1", "Done.", true);
  expect(transcript(store).split("Done.").length - 1).toBe(1);
  expect(store.state!.chat).toHaveLength(1);
});

test("pictures are linked in the transcript", () => {
  const store = new EveningStore(dir, now);
  store.begin(lanes, null);
  store.append({ kind: "picture", id: "pic1", url: "/pictures/2026-11-28/193005-the-vault.jpg", caption: "The vault" });
  expect(transcript(store)).toContain("![The vault](../pictures/2026-11-28/193005-the-vault.jpg)");
});

test("notices are quoted in the transcript", () => {
  const store = new EveningStore(dir, now);
  store.begin(lanes, null);
  store.append({ kind: "notice", id: "n1", level: "error", text: "The GM could not answer: overloaded" });
  expect(transcript(store)).toContain("> The GM could not answer: overloaded");
});

test("state survives a restart", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  a.setSession("s1");
  a.append(players);
  a.upsertGm("g1", "A whole reply.", true);

  const b = new EveningStore(dir, now);
  const loaded = b.load();
  expect(loaded).toEqual(a.state);
  expect(loaded!.sessionId).toBe("s1");
  expect(loaded!.lanes).toEqual(lanes);
  expect(loaded!.chat).toEqual([players, { kind: "gm", id: "g1", text: "A whole reply.", done: true }]);
});

test("a half-written GM item is kept in memory without touching the disk on every word", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  const file = path.join(dir, "table-state.json");
  const before = fs.readFileSync(file, "utf8");
  a.upsertGm("g1", "Half a sen", false);
  expect(a.state!.chat).toEqual([{ kind: "gm", id: "g1", text: "Half a sen", done: false }]);
  expect(fs.readFileSync(file, "utf8")).toBe(before);
  a.flush();
  expect(new EveningStore(dir, now).load()!.chat).toEqual([{ kind: "gm", id: "g1", text: "Half a sen", done: false }]);
});

test("a failed save does not throw", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  // Make saving impossible: the temporary file's name is taken by a folder.
  fs.mkdirSync(path.join(dir, "table-state.json.tmp"));
  expect(() => a.append(players)).not.toThrow();
  expect(() => a.upsertGm("g1", "Done.", true)).not.toThrow();
  expect(a.state!.chat).toHaveLength(2);
});

test("starting fresh sets the previous saved evening aside instead of overwriting it", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  a.setSession("s1");
  a.append(players);

  const b = new EveningStore(dir, later);
  const state = b.begin(lanes, null);
  expect(state.sessionId).toBeNull();
  expect(state.chat).toEqual([]);
  const kept = fs.readdirSync(dir).filter((n) => /^table-state\.previous-.*\.json$/.test(n));
  expect(kept).toHaveLength(1);
  expect(JSON.parse(fs.readFileSync(path.join(dir, kept[0]), "utf8")).sessionId).toBe("s1");
});

test("begin with keep continues the chat and session but starts a new transcript file", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  a.setSession("s1");
  a.append(players);

  const b = new EveningStore(dir, later);
  const state = b.begin(lanes, b.load());
  expect(state.chat).toEqual([players]);
  expect(state.sessionId).toBe("s1");
  expect(state.transcriptFile).toBe("transcripts/2026-11-29-2005.md");
  expect(fs.existsSync(path.join(dir, "transcripts", "2026-11-28-1930.md"))).toBe(true);
});

test("an unfinished GM item is closed when the evening is resumed", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  a.upsertGm("g1", "Half a sen", false);
  a.flush();
  const b = new EveningStore(dir, later);
  const state = b.begin(lanes, b.load());
  expect(state.chat).toEqual([{ kind: "gm", id: "g1", text: "Half a sen", done: true }]);
});

test("two evenings started in the same minute get different transcript files", () => {
  const a = new EveningStore(dir, now);
  const first = a.begin(lanes, null).transcriptFile;
  const b = new EveningStore(dir, now);
  const second = b.begin(lanes, null).transcriptFile;
  expect(second).not.toBe(first);
  expect(fs.readFileSync(path.join(dir, first), "utf8")).toContain("# The Dreamwine of Urceb");
});

test("load returns null when nothing was saved", () => {
  expect(new EveningStore(dir, now).load()).toBeNull();
});

test("a corrupt state file is set aside, not deleted", () => {
  fs.writeFileSync(path.join(dir, "table-state.json"), "{oops");
  expect(new EveningStore(dir, now).load()).toBeNull();
  const names = fs.readdirSync(dir);
  expect(names.some((n) => /^table-state\.broken-.*\.json$/.test(n))).toBe(true);
  expect(names).not.toContain("table-state.json");
});

test("setLanes is saved", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  a.setLanes([{ id: 1, label: "Krongar", heroName: "Krongar", playerName: "Anna" }]);
  expect(new EveningStore(dir, now).load()!.lanes[0].label).toBe("Krongar");
});

// ---------- dice waiting to be sent, and button changes the GM has not heard of ----------


const bearRoll: TableRoll = {
  id: "r1", laneId: 1, who: "Bear", kind: "task", label: "Task Roll", dice: [6, 6], kept: [6, 6], modifier: 1, total: 13, natural: 12,
  text: "2d6 (6,6) = 12 +1 = 13", at: "2026-11-28T19:30:00.000Z",
};
const change = { key: "hero:Bear:lb", label: "Bear Lifeblood", from: "13/15", to: "12/15", kind: "change" as const };

test("pending rolls and untold changes survive a resume", () => {
  const store = new EveningStore(dir, now);
  store.begin(lanes, null);
  store.setPendingRolls([bearRoll]);
  store.addUntold([change]);
  store.addUntold([{ ...change, from: "12/15", to: "11/15" }]);
  const saved = new EveningStore(dir, later).load()!;
  expect(saved.pendingRolls).toEqual([bearRoll]);
  expect(saved.untold).toEqual([{ ...change, to: "11/15" }]);
  const again = new EveningStore(dir, later);
  const state = again.begin(lanes, saved);
  expect(state.pendingRolls).toEqual([bearRoll]);
  expect(again.takeUntold()).toEqual([{ ...change, to: "11/15" }]);
  expect(again.takeUntold()).toEqual([]);
  expect(new EveningStore(dir, later).load()!.untold).toEqual([]);
});

test("badly formed rolls and changes in the saved file are left out", () => {
  const store = new EveningStore(dir, now);
  store.begin(lanes, null);
  const file = path.join(dir, "table-state.json");
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  raw.pendingRolls = [bearRoll, { ...bearRoll, laneId: 0 }, { ...bearRoll, dice: [7] }, { ...bearRoll, text: "x".repeat(201) }, { ...bearRoll, total: 1.5 }, { ...bearRoll, kind: "gm" }, null, "roll"];
  raw.untold = [change, { ...change, from: 3 }, { ...change, kind: "other" }, null];
  fs.writeFileSync(file, JSON.stringify(raw));
  const saved = new EveningStore(dir, later).load()!;
  expect(saved.pendingRolls).toEqual([bearRoll]);
  expect(saved.untold).toEqual([change]);
  // An older file without them at all.
  delete raw.pendingRolls;
  delete raw.untold;
  fs.writeFileSync(file, JSON.stringify(raw));
  expect(new EveningStore(dir, later).load()).toMatchObject({ pendingRolls: [], untold: [] });
});

test("a fresh evening starts with no rolls and nothing untold; going back clears untold", () => {
  const store = new EveningStore(dir, now);
  store.begin(lanes, null);
  store.setPendingRolls([bearRoll]);
  store.addUntold([change]);
  const fresh = new EveningStore(dir, later).begin(lanes, null);
  expect(fresh).toMatchObject({ pendingRolls: [], untold: [] });

  const s2 = new EveningStore(dir, later);
  s2.begin(lanes, null);
  s2.append(players);
  s2.addCheckpoint({ id: "c1", chatCount: 1, sessionAt: "aaaaaaaa-0001", snapshot: "point-0001" });
  s2.addUntold([change]);
  s2.rewind(s2.state!.checkpoints[0]);
  expect(s2.state!.untold).toEqual([]);
});

test("the transcript shows a player's Table dice and the GM's rolls", () => {
  const store = new EveningStore(dir, now);
  store.begin(lanes, null);
  store.append({ kind: "players", id: "p2", entries: [{ laneId: 1, label: "Bear", text: "I swing.", rolls: [bearRoll] }, { laneId: 2, label: "Wolf", text: "", rolls: [{ ...bearRoll, laneId: 2, natural: undefined, text: "2d6 (3,4) = 7" }] }] });
  store.append({ kind: "roll", id: "g1", roll: { ...bearRoll, laneId: null, who: "GM", kind: "gm", label: "Chief attacks Bear", natural: undefined, text: "2d6 (3,5) = 8" } });
  store.append({ kind: "roll", id: "g2", roll: { ...bearRoll, laneId: null, who: "GM", kind: "gm", label: "", natural: undefined, text: "1d20 (7) = 7" } });
  const t = transcript(store);
  expect(t).toContain("**Bear:** I swing. [Table dice: Task Roll: 2d6 (6,6) = 12 +1 = 13, natural 12]\n**Wolf:** [Table dice: Task Roll: 2d6 (3,4) = 7]");
  expect(t).toContain("\n> 🎲 GM – Chief attacks Bear: 2d6 (3,5) = 8\n");
  expect(t).toContain("\n> 🎲 GM: 1d20 (7) = 7\n");
});
