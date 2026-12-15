import { LEMURIA_DICE } from "./helpers/lemuriaSheets.ts";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { EveningStore } from "../server/saga/eveningStore.ts";
import { GmSession, type QueryFn } from "../server/gm/gm.ts";
import { logUndone, restoreCampaign, snapshotCampaign } from "../server/saga/history.ts";
import { isPathAllowed } from "../server/gm/permissions.ts";
import { buildTableNote } from "../server/table/round.ts";
import { pointFor } from "../shared/goBack.ts";
import type { ChatItem } from "../shared/protocol.ts";
import { applyServer, initialState } from "../web/store.ts";
import { bolGame } from "./helpers/tableHelpers.ts";

const gm = (id: string, text = id): ChatItem => ({ kind: "gm", id, text, done: true });
const players = (id: string, text = id): ChatItem => ({ kind: "players", id, entries: [{ laneId: 1, label: "Bear", text }] });
const picture = (id: string): ChatItem => ({ kind: "picture", id, url: `/pictures/2026-11-28/${id}.jpg`, caption: id });
const notice = (id: string): ChatItem => ({ kind: "notice", id, level: "info", text: id });

// Turn 1: g1 + a picture (point 2). Round p1, turn 2: g2a, g2b (point 5). Round p2, turn 3 stopped: g3 (no point).
const chat = [gm("g1"), picture("pic"), players("p1"), gm("g2a"), gm("g2b"), players("p2"), gm("g3"), notice("n")];
const points = [2, 5];

test("a GM message leads back to the end of its own turn, a players' message to just before it", () => {
  expect(pointFor(chat, points, "g1")).toBe(2);
  expect(pointFor(chat, points, "g2a")).toBe(5);
  expect(pointFor(chat, points, "g2b")).toBe(5);
  expect(pointFor(chat, points, "p1")).toBe(2);
  expect(pointFor(chat, points, "p2")).toBe(5);
});

test("there is no way back where there is no point, or nothing to undo", () => {
  // A stopped turn has no point of its own, and never borrows a later one.
  expect(pointFor(chat, points, "g3")).toBeNull();
  expect(pointFor([gm("a"), players("p"), gm("b")], [3], "a")).toBeNull();
  // The newest finished turn: nothing comes after it, and a notice from the Table does not count.
  expect(pointFor(chat.slice(0, 5), points, "g2b")).toBeNull();
  expect(pointFor([...chat.slice(0, 5), notice("went back")], points, "g2b")).toBeNull();
  expect(pointFor([...chat.slice(0, 5), notice("went back")], points, "g1")).toBe(2);
  // Pictures and notices have no button; unknown ids and a players' message before any point neither.
  expect(pointFor(chat, points, "pic")).toBeNull();
  expect(pointFor(chat, points, "n")).toBeNull();
  expect(pointFor(chat, points, "nope")).toBeNull();
  expect(pointFor([players("p0"), gm("g")], [2], "p0")).toBeNull();
});

function campaign(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "history-"));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}
const read = (dir: string, rel: string) => fs.readFileSync(path.join(dir, rel), "utf8");

test("the campaign's record is copied and put back exactly, with the map of that moment", () => {
  const dir = campaign({
    "party.md": "Lifeblood 12",
    "chronicle.md": "Day 1",
    "looks.json": "{}",
    "table-state.json": "STATE",
    "undone.md": "old log",
    "cast.json": '{"version":1,"characters":{}}',
    "pictures/2026-11-28/map.svg": "<svg>before</svg>",
    "pictures/2026-11-28/map.json": '{"title":"before"}',
    "pictures/2026-11-28/painting.jpg": "JPG",
    "transcripts/t.md": "T",
  });
  const store = fs.mkdtempSync(path.join(os.tmpdir(), "history-store-"));
  const snap = path.join(store, "point-1");
  snapshotCampaign(dir, snap, ["pictures/2026-11-28/map.svg", "pictures/2026-11-28/map.json", "../outside.txt", "C:\\Windows\\x"]);
  expect(fs.readdirSync(snap).sort()).toEqual(["chronicle.md", "looks.json", "party.md", "pictures", "record-files.json"]);

  // The story goes on: files change, one is new, one is deleted.
  fs.writeFileSync(path.join(dir, "party.md"), "Lifeblood 3");
  fs.writeFileSync(path.join(dir, "npc-zorak.md"), "A villain met later");
  fs.rmSync(path.join(dir, "chronicle.md"));
  fs.writeFileSync(path.join(dir, "pictures/2026-11-28/map.svg"), "<svg>after</svg>");
  fs.writeFileSync(path.join(dir, "table-state.json"), "NEWER STATE");
  fs.appendFileSync(path.join(dir, "undone.md"), " + entry");
  fs.writeFileSync(path.join(dir, "cast.json"), "PICKED LATER");

  restoreCampaign(dir, snap);
  expect(read(dir, "party.md")).toBe("Lifeblood 12");
  expect(read(dir, "chronicle.md")).toBe("Day 1");
  expect(read(dir, "pictures/2026-11-28/map.svg")).toBe("<svg>before</svg>");
  expect(fs.existsSync(path.join(dir, "npc-zorak.md"))).toBe(false);
  // Never touched by going back: the Table's own state, the undo log, paintings, transcripts.
  expect(read(dir, "table-state.json")).toBe("NEWER STATE");
  expect(read(dir, "undone.md")).toBe("old log + entry");
  // The voices the players picked outlast going back.
  expect(read(dir, "cast.json")).toBe("PICKED LATER");
  expect(read(dir, "pictures/2026-11-28/painting.jpg")).toBe("JPG");
  expect(read(dir, "transcripts/t.md")).toBe("T");
  expect(fs.existsSync(path.join(dir, "..", "outside.txt"))).toBe(false);
});

test("what was undone is written into the campaign folder, entry after entry", () => {
  const dir = campaign({ "party.md": "x" });
  const at = new Date(2026, 10, 28, 21, 4);
  logUndone(dir, { at, backTo: gm("g1", "The gate stands open.\nBeyond it, darkness."), kept: 3, undone: [players("p", "I burn the temple down."), gm("g", "It burns."), picture("fire"), notice("Stopped.")], filesAside: "rpg tools\\undo-history\\Saga\\undone-1" });
  logUndone(dir, { at, backTo: undefined, kept: 0, undone: [gm("only", "Hello.")], filesAside: "x" });
  const text = read(dir, "undone.md");
  expect(text.match(/^# What was undone/gm)?.length).toBe(1);
  expect(text).toContain("did **not** happen");
  expect(text).toContain("## 28 November 2026, 21:04");
  expect(text).toContain('Went back to the GM\'s message "The gate stands open. Beyond it, darkness.".');
  expect(text).toContain("4 messages undone, 3 kept.");
  expect(text).toContain("`rpg tools\\undo-history\\Saga\\undone-1`");
  expect(text).toContain("**Bear:** I burn the temple down.\n\n**GM:**\nIt burns.\n\n![fire](pictures/2026-11-28/fire.jpg)\n\n> Stopped.");
  expect(text).toContain("Went back to the start of the evening.");
  expect(text).toContain("1 message undone, 0 kept.");
});

test("the GM's voice hints never show in the note of where the table went back to", () => {
  const dir = campaign({ "party.md": "x" });
  logUndone(dir, { at: new Date(2026, 10, 28, 21, 4), backTo: gm("g1", '<!-- voice: Tarsk, man, young -->\n**Tarsk:** "Turn back!" <!-- unfinished'), kept: 1, undone: [], filesAside: "x" });
  expect(read(dir, "undone.md")).toContain(`Went back to the GM's message "**Tarsk:** "Turn back!"".`);
  expect(read(dir, "undone.md")).not.toContain("voice:");
});

test("a cast.json named in an older copy is not put back", () => {
  const dir = campaign({ "party.md": "x" });
  const snap = fs.mkdtempSync(path.join(os.tmpdir(), "history-store-"));
  fs.writeFileSync(path.join(snap, "party.md"), "x");
  fs.writeFileSync(path.join(snap, "cast.json"), "OLD");
  fs.writeFileSync(path.join(snap, "record-files.json"), JSON.stringify({ record: ["party.md", "cast.json"], extras: [] }));
  fs.writeFileSync(path.join(dir, "cast.json"), "NOW");
  restoreCampaign(dir, snap);
  expect(read(dir, "cast.json")).toBe("NOW");
});

test("a damaged cast set aside after a copy was made survives going back to it", () => {
  const dir = campaign({ "party.md": "x" });
  const snap = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "history-store-")), "point-1");
  snapshotCampaign(dir, snap);
  fs.writeFileSync(path.join(dir, "cast.broken-2026-11-29T20-00-00-000Z.json"), "OLD PICKS");
  snapshotCampaign(dir, `${snap}-later`);
  expect(fs.existsSync(path.join(`${snap}-later`, "cast.broken-2026-11-29T20-00-00-000Z.json"))).toBe(false);
  restoreCampaign(dir, snap);
  expect(read(dir, "cast.broken-2026-11-29T20-00-00-000Z.json")).toBe("OLD PICKS");
});

test("the points survive leaving and resuming, and going back cuts the chat and drops later points", () => {
  const dir = campaign({ "party.md": "x" });
  const first = new EveningStore(dir);
  first.begin([], null);
  for (const item of chat.slice(0, 5)) first.append(item);
  first.addCheckpoint({ id: "a", chatCount: 2, sessionAt: "11111111-aaaa", snapshot: "point-0001-a" });
  first.addCheckpoint({ id: "b", chatCount: 5, sessionAt: "22222222-bbbb", snapshot: "point-0002-b" });

  const saved = new EveningStore(dir).load()!;
  expect(saved.checkpoints.map((c) => c.chatCount)).toEqual([2, 5]);
  expect(saved.resumeAt).toBeNull();
  const second = new EveningStore(dir);
  second.begin([], saved);
  const { undone, dropped } = second.rewind(saved.checkpoints[0]);
  expect(undone.map((c) => c.id)).toEqual(["p1", "g2a", "g2b"]);
  expect(dropped.map((c) => c.id)).toEqual(["b"]);
  const after = new EveningStore(dir).load()!;
  expect(after.chat.map((c) => c.id)).toEqual(["g1", "pic"]);
  expect(after.checkpoints.map((c) => c.id)).toEqual(["a"]);
  expect(after.resumeAt).toBe("11111111-aaaa");
  expect(read(dir, second.state!.transcriptFile)).toContain("went back to an earlier point. The last 3 messages above did not happen");
  second.setResumeAt(null);
  expect(new EveningStore(dir).load()!.resumeAt).toBeNull();

  // A state file from before this existed, or one that was tampered with, simply has no points.
  const file = path.join(dir, "table-state.json");
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  fs.writeFileSync(file, JSON.stringify({ ...raw, checkpoints: [{ id: "x", chatCount: 99, sessionAt: "11111111", snapshot: "p" }, { id: "y", chatCount: 1, sessionAt: "11111111", snapshot: "..\\\\evil" }, "junk"], resumeAt: 5 }));
  expect(new EveningStore(dir).load()).toMatchObject({ checkpoints: [], resumeAt: null });
  delete raw.checkpoints;
  fs.writeFileSync(file, JSON.stringify(raw));
  expect(new EveningStore(dir).load()!.checkpoints).toEqual([]);
});

// ---------- the GM's own memory ----------

const init = { type: "system", subtype: "init", session_id: "s1", apiKeySource: "none" };
const said = (uuid: string, text: string, extra: object = {}) => ({ type: "assistant", uuid, session_id: "s1", message: { content: [{ type: "text", text }] }, ...extra });
const toolResult = (uuid: string) => ({ type: "user", uuid, session_id: "s1", message: { content: [{ type: "tool_result", tool_use_id: "t", content: "ok" }] } });
const ok = { type: "result", subtype: "success", is_error: false, session_id: "s1" };

function fakeQuery(scripts: unknown[][]) {
  const calls: { prompt: string; options: any }[] = [];
  const fn = ((params: any) => {
    calls.push(params);
    const script = scripts[calls.length - 1] ?? [];
    return (async function* () {
      for (const m of script) yield m;
    })();
  }) as unknown as QueryFn;
  return { fn, calls };
}
const opts = { projectRoot: "C:\\P", skillsDir: "C:\\S", tableNote: "" };

test("the GM reports where each turn ended, and whether it was finished", async () => {
  const { fn } = fakeQuery([
    [init, said("u-1", "One."), toolResult("u-2"), said("u-helper", "inside a tool", { parent_tool_use_id: "t" }), said("u-3", "Two."), ok],
    [init, said("u-4", "Half"), { type: "result", subtype: "success", is_error: true, result: "boom", session_id: "s1" }],
    [init, ok],
  ]);
  const session = new GmSession({ ...opts, queryFn: fn });
  const turns: [string | null, boolean][] = [];
  const order: string[] = [];
  session.on("turn", (at, complete) => (turns.push([at, complete]), order.push("turn")));
  session.on("busy", (b) => order.push(`busy:${b}`));
  session.on("error", () => {});
  await session.send("a");
  await session.send("b");
  await session.send("c");
  expect(turns).toEqual([["u-3", true], ["u-4", false], [null, true]]);
  // The table hears of the turn's end while the GM still counts as busy.
  expect(order.slice(0, 3)).toEqual(["busy:true", "turn", "busy:false"]);
});

test("after going back, the GM's memory is cut at that message until it has written on from there", async () => {
  const { fn, calls } = fakeQuery([[init, said("u-1", "One."), ok], [init, said("u-2", "Two."), ok], [init, ok], [init, said("u-3", "Again."), ok], [init, said("u-4", "On."), ok]]);
  const session = new GmSession({ ...opts, queryFn: fn });
  await session.send("a");
  await session.send("b");
  session.rewindTo("u-1");
  // A reply that brought nothing (stopped at once): the cut is asked for again next time.
  await session.send("c");
  await session.send("d");
  await session.send("e");
  expect(calls.map((c) => [c.options.resume, c.options.resumeSessionAt])).toEqual([[undefined, undefined], ["s1", undefined], ["s1", "u-1"], ["s1", "u-1"], ["s1", undefined]]);
  expect(calls.every((c) => c.options.forkSession === undefined)).toBe(true);
});

test("a table resumed after going back starts the GM at that point; without a session there is nothing to cut", async () => {
  const a = fakeQuery([[init, said("u-9", "Back."), ok]]);
  await new GmSession({ ...opts, queryFn: a.fn, sessionId: "s1", resumeAt: "u-1" }).send("x");
  expect(a.calls[0].options).toMatchObject({ resume: "s1", resumeSessionAt: "u-1" });
  const b = fakeQuery([[init, ok]]);
  await new GmSession({ ...opts, queryFn: b.fn, resumeAt: "u-1" }).send("x");
  expect(b.calls[0].options.resumeSessionAt).toBeUndefined();
});

test("going back is refused while the GM is answering", async () => {
  let release!: () => void;
  const hold = new Promise<void>((r) => (release = r));
  const fn = (() =>
    (async function* () {
      yield init;
      await hold;
      yield ok;
    })()) as unknown as QueryFn;
  const session = new GmSession({ ...opts, queryFn: fn });
  const running = session.send("a");
  await new Promise((r) => setTimeout(r, 10));
  expect(() => session.rewindTo("u-1")).toThrow("busy");
  release();
  await running;
});

// ---------- what the GM may see, and the window ----------

test("the GM can neither read nor change the record of what was undone, and is told to ignore it", () => {
  const root = "C:\\AIProjects\\BarbariansOfLemuria";
  const access = { workFolder: root, campaignDir: root + "\\Saga", skillsDir: "C:\\Users\\Admin\\.claude\\skills" };
  for (const tool of ["Read", "Write", "Edit"]) {
    expect(isPathAllowed(tool, "Saga\\undone.md", access)).toBe(false);
    expect(isPathAllowed(tool, "Saga/UNDONE.MD", access)).toBe(false);
    expect(isPathAllowed(tool, "Saga\\party.md", access)).toBe(true);
  }
  expect(buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [] })).toMatch(/`undone\.md`.*did not happen\. Never read it/);
});

test("the window learns the points, and gets the players' words back into empty boxes only", () => {
  const evening = applyServer(initialState, { type: "evening", folder: "S", saga: "S", lanes: [], chat: [], party: { tableRules: "", heroes: [], companions: [] }, blankTrackers: [], dice: LEMURIA_DICE, busy: false, speech: { status: "off", reason: "" }, pictures: null, voices: null, model: null, points: [2, 5] });
  expect(evening.points).toEqual([2, 5]);
  expect(applyServer(evening, { type: "points", points: [2] }).points).toEqual([2]);
  const typed = { ...evening, round: { 2: "already typing" } };
  const back = applyServer(typed, { type: "roundText", entries: [{ laneId: 1, label: "Bear", text: "I open the door." }, { laneId: 2, label: "Wolf", text: "I wait." }] });
  expect(back.round).toEqual({ 1: "I open the door.", 2: "already typing" });
});
