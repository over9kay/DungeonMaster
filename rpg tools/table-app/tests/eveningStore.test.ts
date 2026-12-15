import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { EveningStore } from "../server/saga/eveningStore.ts";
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
  raw.pendingRolls = [bearRoll, { ...bearRoll, laneId: 0 }, { ...bearRoll, dice: [101] }, { ...bearRoll, dice: [-2] }, { ...bearRoll, text: "x".repeat(701) }, { ...bearRoll, roll: "Task Roll" }, { ...bearRoll, kind: 7 }, { ...bearRoll, total: 1.5 }, { ...bearRoll, kind: "gm" }, null, "roll"];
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

test("where the GM was told the saga's folder is survives a restart and a resume", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  expect(a.state!.campaignPath).toBeUndefined();
  a.setCampaignPath("Campaigns\\The Dreamwine of Urceb");
  const b = new EveningStore(dir, later);
  const loaded = b.load()!;
  expect(loaded.campaignPath).toBe("Campaigns\\The Dreamwine of Urceb");
  expect(b.begin(lanes, loaded).campaignPath).toBe("Campaigns\\The Dreamwine of Urceb");
  // A new evening has not told the GM anything yet.
  expect(new EveningStore(dir, later).begin(lanes, null).campaignPath).toBeUndefined();
});

test("a saved evening from before the sagas moved has no folder path, and a badly formed one is left out", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  const file = path.join(dir, "table-state.json");
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  expect("campaignPath" in raw).toBe(false);
  for (const bad of [7, "", "x".repeat(401), null]) {
    fs.writeFileSync(file, JSON.stringify({ ...raw, campaignPath: bad }));
    expect(new EveningStore(dir, now).load()!.campaignPath, String(bad).slice(0, 10)).toBeUndefined();
  }
});

test("forgetting the session drops Claude's memory and the points to go back to, and keeps the chat", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  a.setSession("s1");
  a.append(players);
  a.upsertGm("g1", "A whole reply.", true);
  a.forgetSession();
  const loaded = new EveningStore(dir, now).load()!;
  expect(loaded.sessionId).toBeNull();
  expect(loaded.resumeAt).toBeNull();
  expect(loaded.checkpoints).toEqual([]);
  expect(loaded.chat).toHaveLength(2);
  expect(loaded.lanes).toEqual(lanes);
});

test("forgetting the session also drops a place to cut the memory at, and every point with its place in the lost memory", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  a.setSession("s1");
  a.setCampaignPath("Campaigns\\The Dreamwine of Urceb");
  a.append(players);
  a.upsertGm("g1", "A whole reply.", true);
  a.addCheckpoint({ id: "c1", chatCount: 2, sessionAt: "aaaaaaaa-1111-2222-3333-444444444444", snapshot: "point-0001-aaaaaaaa" });
  a.addCheckpoint({ id: "c2", chatCount: 2, sessionAt: "bbbbbbbb-1111-2222-3333-444444444444", snapshot: "point-0002-bbbbbbbb" });
  a.setResumeAt("aaaaaaaa-1111-2222-3333-444444444444");
  expect(new EveningStore(dir, now).load()!.checkpoints).toHaveLength(2);
  a.forgetSession();
  const loaded = new EveningStore(dir, now).load()!;
  expect(loaded.sessionId).toBeNull();
  expect(loaded.resumeAt).toBeNull();
  expect(loaded.checkpoints).toEqual([]);
  expect(loaded.chat).toHaveLength(2);
  // Where the saga's folder is has nothing to do with Claude's memory: it stays.
  expect(loaded.campaignPath).toBe("Campaigns\\The Dreamwine of Urceb");
  // The conversation that follows is saved like any other.
  a.setSession("s2");
  expect(new EveningStore(dir, now).load()!.sessionId).toBe("s2");
});

test("the transcript to recap from is the last sitting with play: a sitting without a word from the GM does not replace it", () => {
  const first = new EveningStore(dir, now);
  const played = first.begin(lanes, null).transcriptFile;
  // A new evening has nothing earlier to recap from.
  expect(first.state!.recapFrom).toBeUndefined();
  first.setSession("s1");
  first.upsertGm("g1", "The gate stands open.", true);

  // Resumed, but the GM never got a word out (a limit): this sitting's own transcript holds no play.
  const second = new EveningStore(dir, later);
  const empty = second.begin(lanes, second.load()!).transcriptFile;
  expect(empty).not.toBe(played);
  expect(second.state!.recapFrom).toBe(played);

  // Resumed again: still the sitting that was played, not the empty one in between.
  const third = new EveningStore(dir, () => new Date(2026, 11, 20, 20, 0));
  third.begin(lanes, third.load()!);
  expect(third.state!.recapFrom).toBe(played);
  expect(new EveningStore(dir, later).load()!.recapFrom).toBe(played);

  // The GM writes: from now on this sitting's own transcript is the newest play.
  third.clearRecapFrom();
  expect(third.state!.recapFrom).toBeUndefined();
  const fourth = new EveningStore(dir, () => new Date(2026, 11, 21, 20, 0));
  fourth.begin(lanes, fourth.load()!);
  expect(fourth.state!.recapFrom).toBe(third.state!.transcriptFile);
});

test("a recap pointer that is not a transcript of this saga is left out", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  const file = path.join(dir, "table-state.json");
  for (const bad of ["../Other Saga/gm-notes-SPOILERS.md", "transcripts/../../x.md", "C:/Users/x.md", "transcripts/x.txt", 7]) {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    fs.writeFileSync(file, JSON.stringify({ ...raw, recapFrom: bad }));
    expect(new EveningStore(dir, now).load()!.recapFrom, String(bad)).toBeUndefined();
  }
});

test("every point notes where the GM had been told the saga's folder is, and going back puts that back", () => {
  const a = new EveningStore(dir, now);
  a.begin(lanes, null);
  a.setSession("s1");
  a.upsertGm("g1", "One.", true);
  // Made before the GM was told any path: an evening from before the sagas moved.
  a.addCheckpoint({ id: "c1", chatCount: 1, sessionAt: "aaaaaaaa-1111-2222-3333-444444444444", snapshot: "point-0001-aaaaaaaa" });
  a.setCampaignPath("Campaigns\\The Dreamwine of Urceb");
  a.upsertGm("g2", "Two.", true);
  a.addCheckpoint({ id: "c2", chatCount: 2, sessionAt: "bbbbbbbb-1111-2222-3333-444444444444", snapshot: "point-0002-bbbbbbbb" });
  const loaded = new EveningStore(dir, now).load()!;
  expect(loaded.checkpoints.map((c) => c.campaignPath)).toEqual([undefined, "Campaigns\\The Dreamwine of Urceb"]);

  // Back to the later point: the GM still knows today's path.
  a.rewind(a.state!.checkpoints[1]);
  expect(a.state!.campaignPath).toBe("Campaigns\\The Dreamwine of Urceb");
  // Back to the first: its memory ends before it was told.
  a.rewind(a.state!.checkpoints[0]);
  expect(a.state!.campaignPath).toBeUndefined();
  expect(new EveningStore(dir, now).load()!.campaignPath).toBeUndefined();
});
