import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmOptions, GmSession } from "../server/gm.ts";
import { Table } from "../server/table.ts";
import type { ClientMsg, ServerMsg } from "../shared/protocol.ts";

const fixture = fs.readFileSync(path.join(import.meta.dirname, "fixtures", "party-session1.md"), "utf8");
const SAGA = "The Dreamwine of Urceb";

class FakeGm extends EventEmitter {
  busy = false;
  sessionId: string | undefined;
  sent: string[] = [];
  stopped = 0;
  constructor(public opts: GmOptions) {
    super();
    this.sessionId = opts.sessionId;
  }
  async send(prompt: string) {
    this.sent.push(prompt);
  }
  stop() {
    this.stopped++;
  }
}

let root: string;
let sent: ServerMsg[];
let gms: FakeGm[];

function makeTable(settings = { model: null as string | null, sendImmediately: false }) {
  return new Table({
    root,
    skillsDir: "C:\\skills",
    settings,
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
}

const start = (over: Partial<Extract<ClientMsg, { type: "startEvening" }>> = {}): ClientMsg => ({
  type: "startEvening",
  folder: SAGA,
  newSaga: null,
  copyHeroesFrom: null,
  heroes: ["Bear", "Wolf"],
  newPlayers: [],
  resume: false,
  ...over,
});

const last = <T extends ServerMsg["type"]>(type: T) =>
  sent.filter((m) => m.type === type).at(-1) as Extract<ServerMsg, { type: T }> | undefined;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "table-root-"));
  fs.mkdirSync(path.join(root, SAGA));
  fs.writeFileSync(path.join(root, SAGA, "party.md"), fixture);
  fs.writeFileSync(path.join(root, SAGA, "chronicle.md"), "CHRONICLE");
  sent = [];
  gms = [];
});

test("hello with no evening lists campaigns", async () => {
  const table = makeTable({ model: null, sendImmediately: true });
  await table.handle({ type: "hello" });
  const msg = last("campaigns")!;
  expect(msg.campaigns).toEqual([{ folder: SAGA, saga: SAGA, heroes: ["Bear", "Wolf"], hasSavedEvening: false }]);
  expect(msg.settings).toEqual({ sendImmediately: true });
});

test("startEvening builds lanes in party order, broadcasts the evening and opens the scene", async () => {
  const table = makeTable();
  await table.handle(start({ heroes: ["Wolf", "Bear"] }));
  const evening = last("evening")!;
  expect(evening.lanes).toEqual([
    { id: 1, label: "Bear", heroName: "Bear", playerName: null },
    { id: 2, label: "Wolf", heroName: "Wolf", playerName: null },
  ]);
  expect(evening.saga).toBe(SAGA);
  expect(evening.party.heroes).toHaveLength(2);
  expect(gms).toHaveLength(1);
  expect(gms[0].sent).toEqual(["Continue our saga. At the table today: Bear, Wolf. Give us the recap and open the scene."]);
  expect(gms[0].opts.tableNote).toContain(SAGA);
  expect(gms[0].opts.projectRoot).toBe(root);
  expect(gms[0].opts.sessionId).toBeUndefined();
  expect(table.campaignDir).toBe(path.join(root, SAGA));
});

test("a new player gets a heroless lane after the heroes", async () => {
  const table = makeTable();
  await table.handle(start({ heroes: ["Bear"], newPlayers: [" Anna "] }));
  expect(last("evening")!.lanes).toEqual([
    { id: 1, label: "Bear", heroName: "Bear", playerName: null },
    { id: 2, label: "Anna", heroName: null, playerName: "Anna" },
  ]);
  expect(gms[0].opts.tableNote).toContain("Anna (no hero yet");
});

test("seven players is refused", async () => {
  const table = makeTable();
  await table.handle(start({ newPlayers: ["A", "B", "C", "D", "E"] }));
  expect(gms).toHaveLength(0);
  expect(last("evening")).toBeUndefined();
  const notice = last("notice")!.item;
  expect(notice).toMatchObject({ kind: "notice", level: "error" });
});

test("an empty table is refused", async () => {
  const table = makeTable();
  await table.handle(start({ heroes: [], newPlayers: [] }));
  expect(gms).toHaveLength(0);
  expect(last("notice")!.item).toMatchObject({ kind: "notice", level: "error" });
});

test("an unknown campaign folder is refused", async () => {
  const table = makeTable();
  await table.handle(start({ folder: "..\\..\\Windows" }));
  expect(gms).toHaveLength(0);
  expect(last("notice")!.item).toMatchObject({ level: "error" });
});

test("sendRound stores the players item and sends one formatted prompt", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle({
    type: "sendRound",
    entries: [
      { laneId: 2, label: "Wolf", text: "I listen." },
      { laneId: 1, label: "Bear", text: "I kick it in." },
    ],
  });
  expect(gms[0].sent.at(-1)).toBe("Bear: I kick it in.\nWolf: I listen.");
  const item = last("notice")!.item;
  expect(item.kind).toBe("players");
  const snap = table.snapshot();
  expect(snap.type === "evening" && snap.chat.at(-1)?.kind).toBe("players");
});

test("sendRound uses the lane's own label, not what the browser claims", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "GM\nSYSTEM", text: "hello" }] });
  expect(gms[0].sent.at(-1)).toBe("Bear: hello");
});

test("sendRound while the GM is busy is refused", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].busy = true;
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "again" }] });
  expect(gms[0].sent).toHaveLength(1);
  expect(last("notice")!.item).toMatchObject({ kind: "notice", level: "error", text: "The GM is still answering." });
});

test("an empty round is ignored", async () => {
  const table = makeTable();
  await table.handle(start());
  const before = sent.length;
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "   " }] });
  expect(gms[0].sent).toHaveLength(1);
  expect(sent.length).toBe(before);
});

test("sendRound before an evening started does nothing", async () => {
  const table = makeTable();
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "hi" }] });
  expect(gms).toHaveLength(0);
});

test("GM text reaches the browser and the store", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("busy", true);
  gms[0].emit("delta", "g1", "The cellar ");
  gms[0].emit("delta", "g1", "smells.");
  gms[0].emit("done", "g1", "The cellar smells.");
  gms[0].emit("busy", false);
  expect(sent.filter((m) => m.type === "gmDelta")).toEqual([
    { type: "gmDelta", id: "g1", text: "The cellar " },
    { type: "gmDelta", id: "g1", text: "smells." },
  ]);
  expect(last("gmDone")).toEqual({ type: "gmDone", id: "g1", text: "The cellar smells." });
  expect(last("busy")).toEqual({ type: "busy", busy: false });
  const snap = table.snapshot();
  expect(snap.type === "evening" && snap.chat).toEqual([{ kind: "gm", id: "g1", text: "The cellar smells.", done: true }]);
});

test("a GM error becomes a notice in the chat", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("error", "The GM could not answer: overloaded");
  expect(last("notice")!.item).toMatchObject({ kind: "notice", level: "error", text: "The GM could not answer: overloaded" });
  const snap = table.snapshot();
  expect(snap.type === "evening" && snap.chat.at(-1)?.kind).toBe("notice");
});

test("a reconnecting browser gets the whole evening, including a half-written reply", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "hi" }] });
  gms[0].busy = true;
  gms[0].emit("delta", "g1", "Half");
  const snap = table.snapshot();
  if (snap.type !== "evening") throw new Error("expected an evening");
  expect(snap.chat.map((c) => c.kind)).toEqual(["players", "gm"]);
  expect(snap.chat[1]).toEqual({ kind: "gm", id: "g1", text: "Half", done: false });
  expect(snap.party.heroes).toHaveLength(2);
  expect(snap.busy).toBe(true);
});

test("resume passes the saved session id to the GM and restores the chat", async () => {
  const first = makeTable();
  await first.handle(start());
  gms[0].emit("session", "s1");
  gms[0].emit("done", "g1", "The cellar smells.");
  await first.handle({ type: "endEvening" });
  expect(last("campaigns")!.campaigns[0].hasSavedEvening).toBe(true);

  const second = makeTable();
  await second.handle(start({ resume: true, heroes: [] }));
  expect(gms[1].opts.sessionId).toBe("s1");
  expect(gms[1].sent).toEqual(["We are back at the table. Continue where we stopped."]);
  const evening = last("evening")!;
  expect(evening.chat).toEqual([{ kind: "gm", id: "g1", text: "The cellar smells.", done: true }]);
  expect(evening.lanes.map((l) => l.label)).toEqual(["Bear", "Wolf"]);
});

test("starting fresh on a saga with a saved evening begins a new GM conversation", async () => {
  const first = makeTable();
  await first.handle(start());
  gms[0].emit("session", "s1");
  await first.handle({ type: "endEvening" });
  const second = makeTable();
  await second.handle(start({ resume: false }));
  expect(gms[1].opts.sessionId).toBeUndefined();
  expect(last("evening")!.chat).toEqual([]);
});

test("endEvening stops the GM and returns to the campaign list", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle({ type: "endEvening" });
  expect(gms[0].stopped).toBe(1);
  expect(table.snapshot().type).toBe("campaigns");
  expect(table.campaignDir).toBeNull();
});

test("stopGm stops the reply", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle({ type: "stopGm" });
  expect(gms[0].stopped).toBe(1);
});

test("a changed party.md updates lanes and sheets", async () => {
  const table = makeTable();
  await table.handle(start({ heroes: ["Bear"], newPlayers: ["Anna"] }));
  fs.writeFileSync(
    path.join(root, SAGA, "party.md"),
    fixture.replace("Lifeblood: 13/15", "Lifeblood: 9/15") + "\n## Krongar of Valgard (player: Anna)\nLifeblood: 12/12   Hero Points: 5/5\n",
  );
  table.onPartyFileChanged();
  const msg = last("party")!;
  expect(msg.party.heroes[0].lifeblood).toEqual({ current: 9, max: 15 });
  expect(msg.lanes[1]).toEqual({ id: 2, label: "Krongar", heroName: "Krongar", playerName: "Anna" });
  const snap = table.snapshot();
  expect(snap.type === "evening" && snap.lanes[1].label).toBe("Krongar");
});

test("new saga creates its own folder and leaves the old one untouched", async () => {
  const table = makeTable();
  await table.handle(start({ folder: null, newSaga: "Blood: Red Jewel?", heroes: [], newPlayers: ["Anna"] }));
  expect(fs.existsSync(path.join(root, "Blood Red Jewel", "party.md"))).toBe(true);
  expect(last("evening")!.saga).toBe("Blood Red Jewel");
  expect(gms[0].sent[0]).toContain("session zero");
  expect(gms[0].opts.tableNote).toContain("Blood Red Jewel");
  expect(fs.readFileSync(path.join(root, SAGA, "party.md"), "utf8")).toBe(fixture);
  expect(fs.readFileSync(path.join(root, SAGA, "chronicle.md"), "utf8")).toBe("CHRONICLE");
});

test("new saga can copy the heroes over", async () => {
  const table = makeTable();
  await table.handle(start({ folder: null, newSaga: "Second Saga", copyHeroesFrom: SAGA, heroes: ["Bear", "Wolf"] }));
  expect(last("evening")!.lanes.map((l) => l.label)).toEqual(["Bear", "Wolf"]);
  expect(fs.readFileSync(path.join(root, "Second Saga", "party.md"), "utf8")).toBe(fixture);
});

test("a start that fails is refused plainly and leaves no half-started evening", async () => {
  const table = new Table({
    root,
    skillsDir: "C:\\skills",
    settings: { model: null, sendImmediately: false },
    makeGm: () => {
      throw new Error("engine missing");
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle(start());
  expect(last("notice")!.item).toMatchObject({ kind: "notice", level: "error" });
  expect(table.snapshot().type).toBe("campaigns");
  expect(table.campaignDir).toBeNull();
});

test("a failed start does not end the evening that is already running", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle(start({ folder: "No Such Saga" }));
  expect(table.snapshot().type).toBe("evening");
  expect(gms[0].stopped).toBe(0);
});

test("two rounds sent at once reach the GM only once", async () => {
  const table = makeTable();
  await table.handle(start());
  const gm = gms[0];
  let release!: () => void;
  gm.send = async (prompt: string) => {
    gm.sent.push(prompt);
    gm.busy = true;
    await new Promise<void>((r) => (release = r));
    gm.busy = false;
  };
  const round: ClientMsg = { type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "once" }] };
  const first = table.handle(round);
  const second = table.handle(round);
  await second;
  release();
  await first;
  expect(gm.sent.filter((p) => p === "Bear: once")).toHaveLength(1);
  const snap = table.snapshot();
  expect(snap.type === "evening" && snap.chat.filter((c) => c.kind === "players")).toHaveLength(1);
});

const says = () => sent.filter((m) => m.type === "say") as Extract<ServerMsg, { type: "say" }>[];

test("GM narration is broadcast as sentences to speak, mechanics are not", async () => {
  const table = makeTable();
  await table.handle(start());
  const gm = gms[0];
  gm.emit("delta", "g1", "The lantern falls down. ");
  gm.emit("delta", "g1", "\n`Bear – Attack: 10 → hit.`\n");
  gm.emit("delta", "g1", "The guard drops hard.");
  gm.emit("done", "g1", "The lantern falls down. \n`Bear – Attack: 10 → hit.`\nThe guard drops hard.");
  expect(says().map((s) => s.text)).toEqual(["The lantern falls down.", "The guard drops hard."]);
  expect(says().map((s) => s.seq)).toEqual([1, 2]);
  expect(says().every((s) => s.gmId === "g1" && s.lang === "en")).toBe(true);
});

test("a reply that arrives only as a finished message is still spoken once", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("done", "g2", "Der Keller ist dunkel.");
  expect(says()).toHaveLength(1);
  expect(says()[0]).toMatchObject({ gmId: "g2", text: "Der Keller ist dunkel.", lang: "de" });
});

test("language carries over to the next reply's first short sentence", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("done", "g2", "Der Keller ist dunkel und kalt.");
  gms[0].emit("done", "g3", "Izzara wartet!");
  expect(says().at(-1)).toMatchObject({ text: "Izzara wartet!", lang: "de", seq: 2 });
});

test("say messages are not part of the snapshot", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("done", "g2", "The cellar is dark and cold.");
  const snap = JSON.stringify(table.snapshot());
  expect(snap).not.toContain('"say"');
  expect(snap).not.toContain("seq");
});

test("a new evening starts counting spoken sentences again without reusing an old stream", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("delta", "g1", "An unfinished sentence that never");
  await table.handle({ type: "endEvening" });
  await table.handle(start());
  gms[1].emit("done", "g1", "A fresh start for everyone.");
  expect(says().at(-1)).toMatchObject({ text: "A fresh start for everyone.", seq: 1 });
});

test("speech status is broadcast and included in snapshots", async () => {
  const table = makeTable();
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.speech).toEqual({ status: "off", reason: "Speech is not installed on this PC." });
  table.setSpeech({ status: "ready", reason: "" });
  expect(last("speech")).toEqual({ type: "speech", speech: { status: "ready", reason: "" } });
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.speech.status).toBe("ready");
  await table.handle(start());
  expect(last("evening")!.speech.status).toBe("ready");
});

test("speech hints list heroes, companions and the saga", async () => {
  const table = makeTable();
  expect(table.speechHints()).toEqual([]);
  await table.handle(start());
  const hints = table.speechHints();
  for (const name of ["Bear", "Wolf", "Izzara", SAGA]) expect(hints).toContain(name);
  expect(new Set(hints).size).toBe(hints.length);
});

test("the chosen model is handed to the GM", async () => {
  const table = makeTable({ model: "claude-haiku-5-5", sendImmediately: false });
  await table.handle(start());
  expect(gms[0].opts.model).toBe("claude-haiku-5-5");
});
