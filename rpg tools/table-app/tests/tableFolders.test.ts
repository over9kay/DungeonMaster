import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import type { GmOptions, GmSession } from "../server/gm/gm.ts";
import { LOST_MEMORY, Table } from "../server/table.ts";
import type { EveningBook } from "../server/rulebooks/rulebooks.ts";
import type { ServerMsg } from "../shared/protocol.ts";
import { snapshotCampaign } from "../server/saga/history.ts";
import { FakeGm, fixture, SAGA, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";

// The sagas in a folder of their own (`Campaigns`) inside the GM's working folder, and an evening whose
// memory Claude no longer has.

let work: string;
let campaigns: string;
let rules: string;
let sent: ServerMsg[];
let gms: FakeGm[];

/** A GM whose first reply fails because Claude has lost the conversation, as the real one reports it. */
class ForgetfulGm extends FakeGm {
  override async send(prompt: string) {
    this.sent.push(prompt);
    if (this.sessionId !== undefined) {
      this.sessionId = undefined;
      this.emit("lostMemory");
      this.emit("turn", null, false);
    }
  }
}

function makeTable(over: { gm?: new (opts: GmOptions) => FakeGm; flat?: boolean; books?: EveningBook[]; notAtHand?: string[] } = {}) {
  const Gm = over.gm ?? FakeGm;
  return new Table({
    root: over.flat ? work : campaigns,
    ...(over.flat ? {} : { workFolder: work }),
    ...(over.books ? { books: (pack) => (pack.id === "bol" ? over.books! : []) } : {}),
    ...(over.notAtHand ? { booksNotAtHand: (pack) => (pack.id === "bol" ? over.notAtHand! : []) } : {}),
    undoDir: path.join(work, "data", "undo-history"),
    deletedDir: path.join(work, "data", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => {
      const gm = new Gm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
}

function saga(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "party.md"), fixture);
  fs.writeFileSync(path.join(dir, "chronicle.md"), "CHRONICLE");
}

/** An evening saved in this saga, as an earlier Table left it. */
function savedEvening(dir: string, more: Record<string, unknown> = {}) {
  fs.writeFileSync(
    path.join(dir, "table-state.json"),
    JSON.stringify({
      sessionId: "sess-old",
      lanes: [{ id: 1, label: "Bear", heroName: "Bear", playerName: "Ann" }],
      chat: [{ kind: "gm", id: "g1", text: "The cellar smells.", done: true }],
      transcriptFile: "transcripts/2026-11-25-2000.md",
      startedAt: "2026-11-25T19:00:00.000Z",
      checkpoints: [{ id: "c1", chatCount: 1, sessionAt: "aaaaaaaa-1111-2222-3333-444444444444", snapshot: "point-0001-aaaaaaaa" }],
      resumeAt: null,
      pendingRolls: [],
      untold: [],
      scene: null,
      ...more,
    }),
  );
}

const state = (dir: string) => JSON.parse(fs.readFileSync(path.join(dir, "table-state.json"), "utf8"));

beforeEach(() => {
  work = fs.mkdtempSync(path.join(os.tmpdir(), "table-work-"));
  campaigns = path.join(work, "Campaigns");
  rules = path.join(work, "Rules");
  fs.mkdirSync(rules);
  saga(path.join(campaigns, SAGA));
  saga(path.join(campaigns, "Ashes of Kroth"));
  sent = [];
  gms = [];
});

test("the GM works in the working folder, may write only the campaign being played and may read the pages of the chosen rulebooks", async () => {
  const pages = path.join(rules, ".text", "bol", "core");
  const table = makeTable({ books: [{ title: "Barbarians of Lemuria", edition: "Mythic+ Edition", dir: pages }] });
  await table.handle(start());
  const o = gms[0].opts;
  // Claude files its memory of the evening under the working folder, which the sagas' own folder must not change.
  expect(o.projectRoot).toBe(work);
  expect(o.campaignDir).toBe(path.join(campaigns, SAGA));
  // Of the rulebooks only the chosen book's pages: never the folder of PDFs itself.
  expect(o.readOnlyDirs).toEqual([pages]);
  // The note names the folders as the GM reaches them from where it works.
  expect(o.tableNote).toContain(`the folder \`${path.join("Campaigns", SAGA)}\` inside the working folder`);
  expect(o.tableNote).toContain(`15. The rulebook is at hand as text, page by page: *Barbarians of Lemuria, Mythic+ Edition* in the folder \`${path.join("Rules", ".text", "bol", "core")}\`.`);
});

test("without a chosen rulebook the GM reads nothing of the rulebooks folder, and its notes say nothing of a rulebook", async () => {
  const table = makeTable();
  await table.handle(start());
  expect(gms[0].opts.readOnlyDirs).toEqual([]);
  expect(gms[0].opts.tableNote).not.toMatch(/rulebook/i);
  // Looking for the books can fail (a disk error): the evening starts all the same, without them.
  gms = [];
  const broken = new Table({ ...(makeTable() as unknown as { deps: ConstructorParameters<typeof Table>[0] }).deps, books: () => { throw new Error("disk"); } });
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  await broken.handle(start());
  error.mockRestore();
  expect(gms[0].opts.readOnlyDirs).toEqual([]);
});

test("a resumed evening gets the chosen rulebooks like a new one, and none when none is chosen", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir, { campaignPath: path.join("Campaigns", SAGA) });
  const pages = path.join(rules, ".text", "bol", "core");
  await makeTable({ books: [{ title: "Barbarians of Lemuria", edition: "Mythic+ Edition", dir: pages }] }).handle(start({ resume: true, heroes: [] }));
  expect(gms[0].opts.sessionId).toBe("sess-old");
  expect(gms[0].opts.readOnlyDirs).toEqual([pages]);
  expect(gms[0].opts.tableNote).toContain("15. The rulebook is at hand as text, page by page: *Barbarians of Lemuria, Mythic+ Edition*");
  await makeTable().handle(start({ resume: true, heroes: [] }));
  expect(gms[1].opts.sessionId).toBe("sess-old");
  expect(gms[1].opts.readOnlyDirs).toEqual([]);
  expect(gms[1].opts.tableNote).not.toMatch(/rulebook/i);
});

test("a chosen rulebook that is not at hand is said once when the evening starts, and the evening starts without it", async () => {
  const notices = () => sent.flatMap((m) => (m.type === "notice" && m.item.kind === "notice" ? [m.item] : []));
  await makeTable({ books: [], notAtHand: ["Barbarians of Lemuria"] }).handle(start());
  expect(gms[0].opts.readOnlyDirs).toEqual([]);
  expect(gms[0].opts.tableNote).not.toMatch(/rulebook/i);
  expect(notices()).toEqual([
    expect.objectContaining({
      level: "info",
      text: 'The rulebook "Barbarians of Lemuria" is not at hand this evening (the Table has no up-to-date text of it right now), so the Game Master rules from its own summary. Look at Rulebooks on the start page after the evening.',
    }),
  ]);
  // With every chosen book at hand, and with none chosen, nothing is said.
  sent = [];
  await makeTable({ books: [], notAtHand: [] }).handle(start());
  await makeTable().handle(start());
  expect(notices()).toEqual([]);
});

test("a line said for the evening is kept in its record, so a window that connects later still shows it", async () => {
  const table = makeTable();
  // Without an evening it is only said.
  table.note("Before the evening.");
  expect(sent).toEqual([{ type: "notice", item: expect.objectContaining({ kind: "notice", level: "info", text: "Before the evening." }) }]);
  await table.handle(start());
  sent = [];
  table.note("The book was not taken.");
  expect(sent).toEqual([{ type: "notice", item: expect.objectContaining({ kind: "notice", level: "info", text: "The book was not taken." }) }]);
  const snapshot = table.snapshot();
  expect(snapshot.type === "evening" && snapshot.chat.some((item) => item.kind === "notice" && item.text === "The book was not taken.")).toBe(true);
  expect(snapshot.type === "evening" && snapshot.chat.some((item) => item.kind === "notice" && item.text === "Before the evening.")).toBe(false);
});

test("without a folder of their own the sagas are where they always were, and the note names the saga's folder alone", async () => {
  saga(path.join(work, SAGA));
  const table = makeTable({ flat: true });
  await table.handle(start());
  const o = gms[0].opts;
  expect(o.projectRoot).toBe(work);
  expect(o.campaignDir).toBe(path.join(work, SAGA));
  expect(o.readOnlyDirs).toEqual([]);
  expect(o.tableNote).toContain(`the folder \`${SAGA}\` inside the working folder`);
});

test("an evening saved before the saga moved resumes with its memory, and the GM is told once where the folder is now", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir);
  const table = makeTable();
  await table.handle(start({ resume: true, heroes: [] }));
  const gm = gms[0];
  expect(gm.opts.sessionId).toBe("sess-old");
  expect(gm.opts.projectRoot).toBe(work);
  expect(gm.sent).toHaveLength(1);
  expect(gm.sent[0]).toContain("the saga's folder has moved");
  expect(gm.sent[0]).toContain(`\`${path.join("Campaigns", SAGA)}\``);
  expect(gm.sent[0]).toContain("We are back at the table. Continue where we stopped.");
  // Not noted as told before the GM has answered: a reply that failed leaves it to be said again.
  expect(state(dir).campaignPath).toBeUndefined();
  gm.turn("On we go.", "bbbbbbbb-1111-2222-3333-444444444444");
  expect(state(dir).campaignPath).toBe(path.join("Campaigns", SAGA));

  // The next resume says nothing about a move.
  const again = makeTable();
  await again.handle(start({ resume: true, heroes: [] }));
  expect(gms[1].sent[0]).not.toContain("has moved");
  expect(gms[1].sent[0]).toContain("Continue where we stopped.");
});

test("a saga that never moved is not said to have moved", async () => {
  saga(path.join(work, SAGA));
  savedEvening(path.join(work, SAGA));
  const table = makeTable({ flat: true });
  await table.handle(start({ resume: true, heroes: [] }));
  expect(gms[0].sent[0]).not.toContain("has moved");
});

test("when Claude has lost its memory of the evening, the GM is asked again with a recap and the players are told", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir, { campaignPath: path.join("Campaigns", SAGA) });
  const history = path.join(work, "data", "undo-history", SAGA, "point-0001-aaaaaaaa");
  fs.mkdirSync(history, { recursive: true });
  const table = makeTable({ gm: ForgetfulGm });
  await table.handle(start({ resume: true, heroes: [] }));
  const gm = gms[0];
  // First the ordinary resume, which fails; then the same opening as for an evening brought from another PC.
  expect(gm.sent).toHaveLength(2);
  expect(gm.sent[0]).toBe("We are back at the table. Continue where we stopped.");
  expect(gm.sent[1]).toContain("your memory of our last evening is not available here");
  expect(gm.sent[1]).toContain("transcripts/2026-11-25-2000.md");
  expect(gm.sent[1]).toContain("give us a short recap");
  // The players read why, once, and the chat they had is still there.
  const notices = sent.filter((m) => m.type === "notice").map((m) => (m as any).item.text);
  expect(notices).toEqual([LOST_MEMORY]);
  const saved = state(dir);
  expect(saved.sessionId).toBeNull();
  expect(saved.chat[0]).toMatchObject({ kind: "gm", text: "The cellar smells." });
  // The points to go back to named places in the lost memory: they are gone, with their copies.
  expect(saved.checkpoints).toEqual([]);
  expect(fs.existsSync(history)).toBe(false);
  expect(sent.filter((m) => m.type === "points").at(-1)).toEqual({ type: "points", points: [] });
  // The new conversation is remembered like any other.
  gm.emit("session", "sess-new");
  expect(state(dir).sessionId).toBe("sess-new");
});

test("memory lost in the middle of an evening: the round is sent again after the recap, with nothing dropped", async () => {
  const dir = path.join(campaigns, SAGA);
  const table = makeTable({ gm: ForgetfulGm });
  await table.handle(start());
  const gm = gms[0];
  expect(gm.sent).toHaveLength(1);
  // The GM answered once (a conversation exists), and then Claude loses it.
  gm.sessionId = "sess-1";
  gm.emit("session", "sess-1");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I open the door." }] });
  expect(gm.sent).toHaveLength(3);
  expect(gm.sent[1]).toBe("Bear: I open the door.");
  expect(gm.sent[2]).toContain("your memory of our last evening is not available here");
  expect(gm.sent[2].endsWith("Bear: I open the door.")).toBe(true);
  expect(state(dir).sessionId).toBeNull();
  // The players' message is in the chat once.
  expect(state(dir).chat.filter((c: any) => c.kind === "players")).toHaveLength(1);
});

test("sagas left directly in the working folder are named, never listed and never passed over in silence", () => {
  saga(path.join(work, "Left Behind"));
  const table = makeTable();
  expect(table.straySagas()).toEqual(["Left Behind"]);
  const listed = (table.snapshot() as Extract<ServerMsg, { type: "campaigns" }>).campaigns.map((c) => c.folder).sort();
  expect(listed).toEqual(["Ashes of Kroth", SAGA]);
  // With the sagas directly in the working folder there is nothing astray.
  expect(makeTable({ flat: true }).straySagas()).toEqual([]);
});

test("a folder chosen in the welcome brings its own campaigns folder: its sagas are listed and its strays named", () => {
  const table = makeTable({ flat: true });
  const other = fs.mkdtempSync(path.join(os.tmpdir(), "table-other-"));
  saga(path.join(other, "Campaigns", "Ice and Iron"));
  saga(path.join(other, "Left Behind"));
  expect(table.setRoot(path.join(other, "Campaigns"), other)).toBe(true);
  const snap = table.snapshot() as Extract<ServerMsg, { type: "campaigns" }>;
  expect(snap.campaigns.map((c) => c.folder)).toEqual(["Ice and Iron"]);
  expect(table.straySagas()).toEqual(["Left Behind"]);
  expect(snap.strays).toEqual({ sagas: ["Left Behind"], moveTo: path.join(other, "Campaigns") });
});

test("a stray folder with the name of a listed saga is marked, so the start page never advises moving it in on top", () => {
  saga(path.join(work, "ashes of kroth"));
  saga(path.join(work, "Left Behind"));
  const snap = makeTable().snapshot() as Extract<ServerMsg, { type: "campaigns" }>;
  expect([...snap.strays!.sagas].sort()).toEqual(["Left Behind", "ashes of kroth"]);
  expect(snap.strays).toEqual({ sagas: snap.strays!.sagas, moveTo: campaigns, taken: ["ashes of kroth"] });
});

// ---------- what the independent review asked to be proven ----------

/** A GM whose replies fail before a word is written, until told otherwise (a limit, the network). */
class StumblingGm extends FakeGm {
  failing = true;
  override async send(prompt: string) {
    this.sent.push(prompt);
    if (this.failing) this.emit("turn", null, false);
  }
}

test("the sagas directly in the working folder, named as the working folder too, are not astray", () => {
  saga(path.join(work, SAGA));
  const table = new Table({
    root: work,
    workFolder: work,
    undoDir: path.join(work, "data", "undo-history"),
    deletedDir: path.join(work, "data", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => new FakeGm(opts) as unknown as GmSession,
    broadcast: () => {},
  });
  expect(table.straySagas()).toEqual([]);
  expect("strays" in table.snapshot()).toBe(false);
});

test("the start page is told of stray sagas with every list of sagas, and where they belong", () => {
  const tidy = makeTable().snapshot() as Extract<ServerMsg, { type: "campaigns" }>;
  expect(tidy.strays).toBeUndefined();
  saga(path.join(work, "Left Behind"));
  const snap = makeTable().snapshot() as Extract<ServerMsg, { type: "campaigns" }>;
  expect(snap.strays).toEqual({ sagas: ["Left Behind"], moveTo: campaigns });
});

test("after another folder is chosen in the welcome, the GM works there: its sagas, its working folder", async () => {
  const other = fs.mkdtempSync(path.join(os.tmpdir(), "table-other-"));
  saga(path.join(other, "Campaigns", SAGA));
  const table = makeTable({ flat: true });
  expect(table.setRoot(path.join(other, "Campaigns"), other)).toBe(true);
  await table.handle(start());
  const o = gms[0].opts;
  expect(o.projectRoot).toBe(other);
  expect(o.campaignDir).toBe(path.join(other, "Campaigns", SAGA));
});

test("a new evening notes where the GM was told the folder is, so a later move can be told", async () => {
  const table = makeTable();
  await table.handle(start());
  expect(state(path.join(campaigns, SAGA)).campaignPath).toBe(path.join("Campaigns", SAGA));
});

test("an evening resumed without Claude's memory is not told of a move: its opening names today's folder anyway", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir, { sessionId: null, checkpoints: [] });
  const table = makeTable();
  await table.handle(start({ resume: true, heroes: [] }));
  expect(gms[0].sent).toHaveLength(1);
  expect(gms[0].sent[0]).not.toContain("has moved");
  expect(gms[0].sent[0]).toContain("your memory of our last evening is not available here");
  // The conversation that starts here knows today's path.
  expect(state(dir).campaignPath).toBe(path.join("Campaigns", SAGA));
});

test("the move is told again with every prompt until a reply has gone through whole, also after closing in between", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir);
  const table = makeTable({ gm: StumblingGm });
  await table.handle(start({ resume: true, heroes: [] }));
  const gm = gms[0] as StumblingGm;
  expect(gm.sent[0]).toContain("the saga's folder has moved");
  // The opening failed before a word: the players' round says it again.
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I wait." }] });
  expect(gm.sent[1]).toContain("the saga's folder has moved");
  expect(gm.sent[1].endsWith("Bear: I wait.")).toBe(true);
  expect(state(dir).campaignPath).toBeUndefined();
  // A reply that was stopped half-way is not a whole one either.
  gm.turn("The door", "bbbbbbbb-1111-2222-3333-444444444444", false);
  expect(state(dir).campaignPath).toBeUndefined();
  table.close();

  // The Table is closed and opened again: still owed.
  const again = makeTable({ gm: StumblingGm });
  await again.handle(start({ resume: true, heroes: [] }));
  const gm2 = gms[1] as StumblingGm;
  expect(gm2.sent[0]).toContain("the saga's folder has moved");
  gm2.failing = false;
  gm2.turn("On we go.", "cccccccc-1111-2222-3333-444444444444");
  expect(state(dir).campaignPath).toBe(path.join("Campaigns", SAGA));
  await again.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I go on." }] });
  expect(gm2.sent[1]).toBe("Bear: I go on.");
});

/** Loses the conversation on the first reply; the recap asked for next fails too (a limit), until told otherwise. */
class ForgetfulThenStumblingGm extends FakeGm {
  failing = true;
  override async send(prompt: string) {
    this.sent.push(prompt);
    if (this.sessionId !== undefined) {
      this.sessionId = undefined;
      this.emit("lostMemory");
      this.emit("turn", null, false);
    } else if (this.failing) this.emit("turn", null, false);
  }
}

test("a recap that did not get through is asked for again with the players' next round, and then no more", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir, { campaignPath: path.join("Campaigns", SAGA) });
  const table = makeTable({ gm: ForgetfulThenStumblingGm });
  await table.handle(start({ resume: true, heroes: [] }));
  const gm = gms[0] as ForgetfulThenStumblingGm;
  expect(gm.sent).toHaveLength(2);
  expect(gm.sent[1]).toContain("give us a short recap");
  // The recap failed before a word (the GM never read the record): the round carries the request again.
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I listen." }] });
  expect(gm.sent[2]).toContain("your memory of our last evening is not available here");
  expect(gm.sent[2]).toContain("transcripts/2026-11-25-2000.md");
  expect(gm.sent[2].endsWith("Bear: I listen.")).toBe(true);
  // The players are told once only.
  expect(sent.filter((m) => m.type === "notice" && (m as any).item.text === LOST_MEMORY)).toHaveLength(1);
  // Now the GM answers: the next round is the round alone.
  gm.failing = false;
  gm.turn("Here is what happened so far.", "dddddddd-1111-2222-3333-444444444444");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I go in." }] });
  expect(gm.sent[3]).toBe("Bear: I go in.");
});

test("lost memory on a resume keeps what the players changed on screen in the request for a recap", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir, {
    campaignPath: path.join("Campaigns", SAGA),
    untold: [{ key: "hero:Bear:lb", label: "Bear Lifeblood", from: "13/15", to: "12/15", kind: "change" }],
  });
  const table = makeTable({ gm: ForgetfulGm });
  await table.handle(start({ resume: true, heroes: [] }));
  const gm = gms[0];
  expect(gm.sent[0]).toContain("Bear Lifeblood");
  expect(gm.sent[1]).toContain("Bear Lifeblood");
  expect(gm.sent[1]).toContain("give us a short recap");
});

test("memory lost in the middle of an evening: the recap names this evening's own transcript", async () => {
  const dir = path.join(campaigns, SAGA);
  const table = makeTable({ gm: ForgetfulGm });
  await table.handle(start());
  const gm = gms[0];
  gm.sessionId = "sess-1";
  gm.emit("session", "sess-1");
  gm.turn("The gate stands open.", "eeeeeeee-1111-2222-3333-444444444444");
  gm.sessionId = "sess-1";
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I open the door." }] });
  const own = state(dir).transcriptFile as string;
  expect(own).toMatch(/^transcripts\//);
  expect(gm.sent.at(-1)).toContain(own);
});

test("the copies for going back that cannot be removed do not hold the recap up", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir, { campaignPath: path.join("Campaigns", SAGA) });
  const table = makeTable({ gm: ForgetfulGm });
  const realRm = fs.rmSync;
  const spy = vi.spyOn(fs, "rmSync").mockImplementation((target, options) => {
    if (String(target).includes("undo-history")) throw Object.assign(new Error("EBUSY: resource busy or locked"), { code: "EBUSY" });
    return realRm(target, options);
  });
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await table.handle(start({ resume: true, heroes: [] }));
    // The removal was tried, failed, and was written to the log.
    expect(spy.mock.calls.some(([target]) => String(target).includes("undo-history"))).toBe(true);
    expect(quiet).toHaveBeenCalled();
  } finally {
    spy.mockRestore();
    quiet.mockRestore();
  }
  const gm = gms[0];
  expect(gm.sent).toHaveLength(2);
  expect(gm.sent[1]).toContain("give us a short recap");
  expect(sent.filter((m) => m.type === "notice").map((m) => (m as any).item.text)).toEqual([LOST_MEMORY]);
  expect(state(dir).sessionId).toBeNull();
});

// ---------- what the second pass over the fixes asked to be proven ----------

test("going back to before the GM was told of the move owes the line again, also after closing in between", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir);
  // The point of the earlier sitting, with its copy of the saga's files, as the old program left it.
  snapshotCampaign(dir, path.join(work, "data", "undo-history", SAGA, "point-0001-aaaaaaaa"), []);
  const table = makeTable();
  await table.handle(start({ resume: true, heroes: [] }));
  const gm = gms[0];
  expect(gm.sent[0]).toContain("the saga's folder has moved");
  gm.turn("On we go.", "bbbbbbbb-1111-2222-3333-444444444444");
  expect(state(dir).campaignPath).toBe(path.join("Campaigns", SAGA));
  // The new point knows today's path; the old one knows none.
  expect(state(dir).checkpoints.map((c: any) => c.campaignPath)).toEqual([undefined, path.join("Campaigns", SAGA)]);

  // The players take the reply back: the GM's memory now ends before it was told.
  await table.handle({ type: "goBack", itemId: "g1" });
  expect(gm.rewound).toEqual(["aaaaaaaa-1111-2222-3333-444444444444"]);
  expect(state(dir).campaignPath).toBeUndefined();
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I wait." }] });
  expect(gm.sent[1]).toContain("the saga's folder has moved");
  expect(gm.sent[1].endsWith("Bear: I wait.")).toBe(true);
  table.close();

  // Closed before the GM answered: the next sitting says it once more, and then it is settled.
  const again = makeTable();
  await again.handle(start({ resume: true, heroes: [] }));
  expect(gms[1].sent[0]).toContain("the saga's folder has moved");
  gms[1].turn("On we go, again.", "cccccccc-1111-2222-3333-444444444444");
  expect(state(dir).campaignPath).toBe(path.join("Campaigns", SAGA));
  await again.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I go on." }] });
  expect(gms[1].sent[1]).toBe("Bear: I go on.");
});

test("going back within an evening that always knew its folder owes nothing", async () => {
  const dir = path.join(campaigns, SAGA);
  const table = makeTable();
  await table.handle(start());
  const gm = gms[0];
  const g1 = gm.turn("The gate stands open.", "aaaaaaaa-1111-2222-3333-444444444444");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I go in." }] });
  gm.turn("Darkness.", "bbbbbbbb-1111-2222-3333-444444444444");
  await table.handle({ type: "goBack", itemId: g1 });
  expect(state(dir).campaignPath).toBe(path.join("Campaigns", SAGA));
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I stay out." }] });
  expect(gm.sent.at(-1)).not.toContain("has moved");
});

test("a moved saga whose memory is also lost: the new conversation is never told of a move", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir);
  const table = makeTable({ gm: ForgetfulThenStumblingGm });
  await table.handle(start({ resume: true, heroes: [] }));
  const gm = gms[0] as ForgetfulThenStumblingGm;
  // The resume carried the line (the Table could not know yet); the recap that follows starts a new conversation.
  expect(gm.sent[0]).toContain("the saga's folder has moved");
  expect(gm.sent[1]).not.toContain("has moved");
  expect(gm.sent[1]).toContain("give us a short recap");
  // Noted at once that the new conversation knows today's path.
  expect(state(dir).campaignPath).toBe(path.join("Campaigns", SAGA));
  // The recap reply breaks off after some words: neither a whole reply nor nothing.
  gm.failing = false;
  gm.turn("So far:", "dddddddd-1111-2222-3333-444444444444", false);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I listen." }] });
  expect(gm.sent[2]).toBe("Bear: I listen.");
  table.close();
  const again = makeTable();
  await again.handle(start({ resume: true, heroes: [] }));
  expect(gms[1].sent[0]).not.toContain("has moved");
});

test("memory lost in the middle of a resumed evening: the recap names this sitting's transcript once the GM has written in it", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir, { campaignPath: path.join("Campaigns", SAGA) });
  const table = makeTable({ gm: ForgetfulGm });
  await table.handle(start({ resume: true, heroes: [] }));
  const gm = gms[0];
  // The first sends of this fake lose the memory at once; here it answers first, as a GM with its memory does.
  expect(gm.sent).toHaveLength(2);
  gm.sessionId = "sess-new";
  gm.emit("session", "sess-new");
  gm.turn("Here is what happened so far.", "eeeeeeee-1111-2222-3333-444444444444");
  expect(state(dir).recapFrom).toBeUndefined();
  // Much later the memory is lost again.
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I open the door." }] });
  const own = state(dir).transcriptFile as string;
  expect(own).not.toBe("transcripts/2026-11-25-2000.md");
  expect(gm.sent.at(-1)).toContain(own);
  expect(gm.sent.at(-1)).not.toContain("transcripts/2026-11-25-2000.md");
});

test("a sitting that ended before the GM wrote a word does not become the transcript to recap from", async () => {
  const dir = path.join(campaigns, SAGA);
  savedEvening(dir, { campaignPath: path.join("Campaigns", SAGA) });
  // First resume: the opening fails before a word (a limit), and the Table is closed.
  const first = makeTable({ gm: StumblingGm });
  await first.handle(start({ resume: true, heroes: [] }));
  const emptySitting = state(dir).transcriptFile as string;
  expect(emptySitting).not.toBe("transcripts/2026-11-25-2000.md");
  expect(state(dir).recapFrom).toBe("transcripts/2026-11-25-2000.md");
  first.close();

  // Weeks later Claude no longer has the conversation: the recap is asked for from the evening that was played.
  const second = makeTable({ gm: ForgetfulGm });
  await second.handle(start({ resume: true, heroes: [] }));
  const recap = gms[1].sent[1];
  expect(recap).toContain("give us a short recap");
  expect(recap).toContain("transcripts/2026-11-25-2000.md");
  expect(recap).not.toContain(emptySitting);
  second.close();

  // And again without memory at all (the recap itself never came): still the played evening.
  const third = makeTable();
  await third.handle(start({ resume: true, heroes: [] }));
  expect(gms[2].sent[0]).toContain("your memory of our last evening is not available here");
  expect(gms[2].sent[0]).toContain("transcripts/2026-11-25-2000.md");
});

test("the transcript to recap from is kept through closing and reopening under the name the Table gave it", async () => {
  const dir = path.join(campaigns, SAGA);
  // An evening is played and closed.
  const played = makeTable();
  await played.handle(start());
  gms[0].sessionId = "sess-played";
  gms[0].emit("session", "sess-played");
  gms[0].turn("The gate stands open.", "aaaaaaaa-1111-2222-3333-444444444444");
  expect(state(dir).sessionId).toBe("sess-played");
  const playedSitting = state(dir).transcriptFile as string;
  played.close();

  // It is resumed, the GM fails before a word, and the Table is closed again.
  const broken = makeTable({ gm: StumblingGm });
  await broken.handle(start({ resume: true, heroes: [] }));
  const emptySitting = state(dir).transcriptFile as string;
  expect(emptySitting).not.toBe(playedSitting);
  expect(state(dir).recapFrom).toBe(playedSitting);
  broken.close();

  // Resumed once more, and the memory is gone: the recap is made from the evening that was played.
  const last = makeTable({ gm: ForgetfulGm });
  await last.handle(start({ resume: true, heroes: [] }));
  expect(state(dir).recapFrom).toBe(playedSitting);
  const recap = gms[2].sent[1];
  expect(recap).toContain("give us a short recap");
  expect(recap).toContain(playedSitting);
  expect(recap).not.toContain(emptySitting);
});

// Before sheets became general, words after the player note were part of a character's name ("Krongar , slayer").
// An evening saved then names its lane so; resumed now, the lane finds its character again by its player.
test("an evening saved under a character's old name resumes with that lane on its character, and its numbers can be clicked", async () => {
  const dir = path.join(campaigns, SAGA);
  fs.writeFileSync(path.join(dir, "party.md"), "## Krongar (player: Tom), slayer of kings\nLifeblood: 5/9   Hero Points: 5/5\n");
  savedEvening(dir, { lanes: [{ id: 1, label: "Krongar , slayer", heroName: "Krongar , slayer", playerName: "Tom" }] });
  const table = makeTable();
  await table.handle(start({ resume: true, heroes: [] }));
  const evening = sent.findLast((m) => m.type === "evening");
  expect(evening?.type === "evening" && evening.lanes).toEqual([{ id: 1, label: "Krongar", heroName: "Krongar", playerName: "Tom" }]);
  await table.handle({ type: "tracker", laneId: 1, tracker: "lifeblood", change: { step: -1 } });
  expect(fs.readFileSync(path.join(dir, "party.md"), "utf8")).toBe("## Krongar (player: Tom), slayer of kings\nLifeblood: 4/9   Hero Points: 5/5\n");
  expect(state(dir).lanes).toEqual([{ id: 1, label: "Krongar", heroName: "Krongar", playerName: "Tom" }]);
});
