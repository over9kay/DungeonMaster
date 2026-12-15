import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmSession } from "../server/gm/gm.ts";
import { Table } from "../server/table.ts";
import type { ClientMsg, ServerMsg } from "../shared/protocol.ts";
import { FakeGm, fixture, gms, last, makeTable as makeTableWith, noFakes, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";

// The evening itself: starting, rounds, the GM's words and voice, models, voices, accounts, deleting a campaign, quitting.
// Pictures and maps are in tablePictures.test.ts, going back in tableGoBack.test.ts.

let trashed: string[] = [];
let trashFails = false;
const makeTable = (settings?: Parameters<typeof makeTableWith>[0], dataDir?: string) =>
  makeTableWith(settings, dataDir, { ...noFakes, trashed: () => trashed, trashFails: () => trashFails });

beforeEach(resetTable);

test("accounts and keys go through the table to every window", async () => {
  const calls: unknown[] = [];
  const info = (said: any = null) => ({ claude: { state: "ok", detail: "" }, chatgpt: { state: "ok", detail: "" }, cloudflare: { state: "ok", detail: "" }, azure: { state: "missing", detail: "" }, thisPc: { pictures: true, speech: true }, said }) as any;
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => new FakeGm(opts) as unknown as GmSession,
    broadcast: (msg) => sent.push(structuredClone(msg)),
    accounts: {
      info: async () => info(),
      save: async (msg) => (calls.push(msg), info({ ok: true, text: "stored" })),
      remove: async (service) => (calls.push(service), info({ ok: true, text: "removed" })),
    },
  });
  await table.handle({ type: "getAccounts" });
  expect(last("accounts")!.accounts.said).toBeNull();
  await table.handle({ type: "saveKey", service: "azure", key: "SECRETKEY", region: "westeurope" });
  expect(last("accounts")!.accounts.said).toEqual({ ok: true, text: "stored" });
  await table.handle({ type: "removeKey", service: "azure" });
  expect(calls).toEqual([{ type: "saveKey", service: "azure", key: "SECRETKEY", region: "westeurope" }, "azure"]);
  // What was typed is never sent on to the windows.
  expect(JSON.stringify(sent)).not.toContain("SECRETKEY");
  // A table without the page ignores the messages.
  await makeTable().handle({ type: "getAccounts" });
});

// ---------- choosing the narrator's voices ----------

test("the window is told which voices exist and which are chosen, and can change them", async () => {
  const chosen = { de: "piper:de_DE-karlsson-low", en: "piper:en_GB-alan-medium" };
  const options = [
    { id: "piper:de_DE-karlsson-low", label: "Karlsson", lang: "de" as const },
    { id: "piper:de_DE-thorsten-high", label: "Thorsten", lang: "de" as const },
  ];
  const asked: string[] = [];
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => new FakeGm(opts) as unknown as GmSession,
    broadcast: (msg) => sent.push(structuredClone(msg)),
    voices: {
      info: () => ({ options, chosen }),
      choose: (lang, id) => {
        asked.push(`${lang}=${id}`);
        if (!options.some((o) => o.id === id && o.lang === lang)) return false;
        chosen[lang] = id;
        return true;
      },
    },
  });
  await table.handle({ type: "hello" });
  // No evening yet: no cast; no online voices: nothing to give a character.
  expect(last("campaigns")!.voices).toEqual({ options, chosen, cast: null, castOptions: [], characterVoices: true });
  await table.handle({ type: "setVoice", lang: "de", voice: "piper:de_DE-thorsten-high" });
  expect(last("voices")!.voices!.chosen.de).toBe("piper:de_DE-thorsten-high");
  // A refused choice still gets an answer, so the window can put its menu back.
  await table.handle({ type: "setVoice", lang: "en", voice: "piper:de_DE-thorsten-high" });
  expect(asked).toEqual(["de=piper:de_DE-thorsten-high", "en=piper:de_DE-thorsten-high"]);
  expect(sent.filter((m) => m.type === "voices")).toHaveLength(2);
  expect(last("voices")!.voices!.chosen.en).toBe("piper:en_GB-alan-medium");
  // Junk from the browser never reaches the chooser.
  await table.handle({ type: "setVoice", lang: "fr" as any, voice: 7 as any });
  expect(asked).toHaveLength(2);
  // The list can arrive later, when speech has warmed up.
  table.announceVoices();
  expect(sent.filter((m) => m.type === "voices")).toHaveLength(3);
  await table.handle(start());
  expect(last("evening")!.voices!.options).toHaveLength(2);
});

test("a table without voices to choose reports none", async () => {
  const table = makeTable();
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.voices).toBeNull();
  await table.handle({ type: "setVoice", lang: "de", voice: "piper:de_DE-thorsten-high" });
  expect(last("voices")).toBeUndefined();
});

// ---------- deleting a campaign ----------

test("a campaign is deleted by sending its folder to the recycle bin, and the list is sent again", async () => {
  trashed = [];
  trashFails = false;
  fs.mkdirSync(path.join(root, "Old Saga"));
  fs.writeFileSync(path.join(root, "Old Saga", "party.md"), "# Party\n");
  const table = makeTable();
  await table.handle({ type: "deleteCampaign", folder: "Old Saga" });
  expect(trashed).toEqual([path.join(root, "Old Saga")]);
  expect(last("campaigns")!.campaigns.map((c) => c.folder)).toEqual([SAGA]);
});

test("without a special delete routine the campaign is moved into the deleted campaigns folder", async () => {
  fs.mkdirSync(path.join(root, "Old Saga"));
  fs.writeFileSync(path.join(root, "Old Saga", "party.md"), "# Party\n");
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => new FakeGm(opts) as unknown as GmSession,
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle({ type: "deleteCampaign", folder: "Old Saga" });
  expect(fs.existsSync(path.join(root, "Old Saga"))).toBe(false);
  const kept = fs.readdirSync(path.join(root, "rpg tools", "deleted campaigns"));
  expect(kept).toHaveLength(1);
  expect(kept[0]).toMatch(/^Old Saga \(deleted \d{4}-\d{2}-\d{2} \d{4}\)$/);
  expect(last("campaigns")!.campaigns.map((c) => c.folder)).toEqual([SAGA]);
});

test("only real campaign folders can be deleted", async () => {
  trashed = [];
  fs.mkdirSync(path.join(root, "rpg tools"));
  fs.writeFileSync(path.join(root, "rpg tools", "party.md"), "# Party\n");
  fs.mkdirSync(path.join(root, "Just A Folder"));
  const table = makeTable();
  for (const folder of ["rpg tools", "Just A Folder", "..", "..\\..\\Windows", "", "No Such Saga", `${SAGA}\\pictures`]) {
    await table.handle({ type: "deleteCampaign", folder });
  }
  expect(trashed).toEqual([]);
  expect(sent.filter((m) => m.type === "notice" && m.item.kind === "notice").length).toBe(7);
});

test("the campaign being played cannot be deleted from under the table", async () => {
  trashed = [];
  const table = makeTable();
  await table.handle(start());
  await table.handle({ type: "deleteCampaign", folder: SAGA });
  expect(trashed).toEqual([]);
  expect(table.snapshot().type).toBe("evening");
  expect(fs.existsSync(path.join(root, SAGA, "party.md"))).toBe(true);
});

test("a delete that fails is reported and nothing is lost", async () => {
  trashed = [];
  trashFails = true;
  const table = makeTable();
  await table.handle({ type: "deleteCampaign", folder: SAGA });
  trashFails = false;
  expect(last("notice")!.item).toMatchObject({ kind: "notice", level: "error" });
  expect(fs.existsSync(path.join(root, SAGA, "party.md"))).toBe(true);
});

// ---------- the whole table speaking as one ----------

test("a line from everyone reaches the GM as the table speaking, ahead of the heroes' own lines", async () => {
  const table = makeTable();
  await table.handle(start());
  await table.handle({
    type: "sendRound",
    entries: [
      { laneId: 1, label: "Bear", text: "I guard the door." },
      { laneId: 0, label: "anything", text: "We go down the stairs together." },
    ],
  });
  expect(gms[0].sent.at(-1)).toBe("Everyone: We go down the stairs together.\nBear: I guard the door.");
  expect(gms[0].opts.tableNote).toContain("Everyone:");
});

test("hello with no evening lists campaigns", async () => {
  const table = makeTable({ model: null, sendImmediately: true });
  await table.handle({ type: "hello" });
  const msg = last("campaigns")!;
  expect(msg.campaigns).toEqual([{ folder: SAGA, saga: SAGA, heroes: ["Bear", "Wolf"], hasSavedEvening: false, played: expect.any(Number), system: "bol", systemName: "Barbarians of Lemuria" }]);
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
  expect(msg.party.heroes[0].trackers[0]).toEqual({ id: "lifeblood", name: "Lifeblood", short: "LB", onBox: true, kind: "pool", current: 9, max: 15 });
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
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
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

// ---------- characters speaking in their own voices ----------

const THOMAS = "azure:en-GB-ThomasNeural";
/** A table whose voices include online ones; the English narrator is Ryan. */
function tableWithOnlineVoices(switchState?: { on: boolean }) {
  const chosen = { de: "azure:de-DE-KlausNeural", en: "azure:en-GB-RyanNeural" };
  const online = ["de-DE-KlausNeural", "de-DE-ConradNeural", "de-DE-KatjaNeural", "en-GB-RyanNeural", "en-GB-ThomasNeural", "en-GB-SoniaNeural", "en-GB-AlfieNeural"];
  const options = [
    { id: "piper:en_GB-alan-medium", label: "Alan", lang: "en" as const },
    ...online.map((n) => ({ id: `azure:${n}`, label: n, lang: n.startsWith("de") ? ("de" as const) : ("en" as const), online: true as const })),
  ];
  return new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    voices: {
      info: () => ({ options, chosen }),
      choose: (lang, id) => (options.some((o) => o.id === id && o.lang === lang) ? ((chosen[lang] = id), true) : false),
    },
    ...(switchState ? { characterVoices: { on: () => switchState.on, set: (on: boolean) => void (switchState.on = on) } } : {}),
  });
}
const castFile = () => path.join(root, SAGA, "cast.json");

test("a character's words carry its name and its own voice; the narrator's words carry neither", async () => {
  const table = tableWithOnlineVoices();
  await table.handle(start());
  sent.length = 0;
  gms[0].emit("done", "g1", '<!-- voice: Tarsk, man, young -->\n**Tarsk:** "Turn back, fools!" he snarls.\nThe wind howls through the pass.');
  const lines = says();
  expect(lines.map((s) => s.text)).toEqual(["Turn back, fools!", "he snarls.", "The wind howls through the pass."]);
  expect(lines[0]).toMatchObject({ speaker: "Tarsk" });
  const voice = lines[0].voice!;
  expect(["azure:en-GB-ThomasNeural", "azure:en-GB-AlfieNeural"]).toContain(voice);
  // Narration has no voice key at all, so the narrator in use speaks it.
  expect("voice" in lines[1] || "speaker" in lines[1] || "voice" in lines[2]).toBe(false);
  // The cast is kept in the saga and shown in the panel.
  expect(JSON.parse(fs.readFileSync(castFile(), "utf8")).characters.tarsk).toMatchObject({ name: "Tarsk", gender: "man", age: "young", voices: { en: voice } });
  expect(last("voices")!.voices!.cast).toEqual([{ key: "tarsk", name: "Tarsk", voices: { en: voice }, byPlayers: { de: false, en: false } }]);
  // Speaking again changes nothing, so the panel is not told again.
  const told = sent.filter((m) => m.type === "voices").length;
  gms[0].emit("done", "g2", '**Tarsk:** "Last warning."');
  expect(says().at(-1)).toMatchObject({ speaker: "Tarsk", voice });
  expect(sent.filter((m) => m.type === "voices")).toHaveLength(told);
});

test("heroes and the GM always speak with the narrator's voice", async () => {
  const table = tableWithOnlineVoices();
  await table.handle(start());
  gms[0].emit("done", "g1", '<!-- voice: Bear, man -->\n**Bear:** "I will hold the door!"\n**GM:** "Roll for it."');
  expect(says().map((s) => s.voice)).toEqual([undefined, undefined]);
  // A hero named longer than in the party is still the hero.
  gms[0].emit("done", "g2", '<!-- voice: Wolf of Valgard, man -->\n**Wolf of Valgard:** "Behind me!"');
  expect(says().at(-1)).toMatchObject({ speaker: "Wolf of Valgard" });
  expect(says().at(-1)!.voice).toBeUndefined();
  expect(fs.existsSync(castFile())).toBe(false);
});

test("the players can give a character another voice, or hand the choice back", async () => {
  const table = tableWithOnlineVoices();
  await table.handle(start());
  gms[0].emit("done", "g1", '<!-- voice: Tarsk, man -->\n**Tarsk:** "Turn back!"');
  const given = says()[0].voice!;
  const other = given === THOMAS ? "azure:en-GB-AlfieNeural" : THOMAS;
  await table.handle({ type: "setCharacterVoice", key: "tarsk", lang: "en", voice: other });
  expect(last("voices")!.voices!.cast![0]).toMatchObject({ voices: { en: other }, byPlayers: { en: true } });
  gms[0].emit("done", "g2", '**Tarsk:** "Go!"');
  expect(says().at(-1)!.voice).toBe(other);
  // Refused: the narrator's voice, a voice not on offer, another language's voice, an unknown character. Answered anyway.
  const answers = sent.filter((m) => m.type === "voices").length;
  for (const voice of ["azure:en-GB-RyanNeural", "azure:en-GB-OliverNeural", "azure:de-DE-ConradNeural", 7 as any]) {
    await table.handle({ type: "setCharacterVoice", key: "tarsk", lang: "en", voice });
  }
  await table.handle({ type: "setCharacterVoice", key: "nobody", lang: "en", voice: THOMAS });
  expect(sent.filter((m) => m.type === "voices")).toHaveLength(answers + 5);
  expect(last("voices")!.voices!.cast![0].voices.en).toBe(other);
  // Automatic: the Table chooses again at once.
  await table.handle({ type: "setCharacterVoice", key: "tarsk", lang: "en", voice: null });
  expect(last("voices")!.voices!.cast![0]).toMatchObject({ byPlayers: { en: false } });
  expect(last("voices")!.voices!.cast![0].voices.en).toMatch(/^azure:en-GB-(Thomas|Alfie)Neural$/);
});

test("a character never keeps the voice the narrator is given", async () => {
  const table = tableWithOnlineVoices();
  await table.handle(start());
  gms[0].emit("done", "g1", '**Tarsk:** "Turn back!"');
  const given = says()[0].voice!;
  await table.handle({ type: "setVoice", lang: "en", voice: given });
  const now = last("voices")!.voices!;
  expect(now.chosen.en).toBe(given);
  expect(now.cast![0].voices.en).not.toBe(given);
});

test("with the switch off every sentence is the narrator's; the switch is remembered", async () => {
  const state = { on: true };
  const table = tableWithOnlineVoices(state);
  await table.handle(start());
  expect(last("evening")!.voices!.characterVoices).toBe(true);
  await table.handle({ type: "setCharacterVoices", on: false });
  expect(state.on).toBe(false);
  expect(last("voices")!.voices!.characterVoices).toBe(false);
  gms[0].emit("done", "g1", '**Tarsk:** "Turn back!"');
  expect(says()[0]).toMatchObject({ speaker: "Tarsk" });
  expect(says()[0].voice).toBeUndefined();
  await table.handle({ type: "setCharacterVoices", on: "yes" as any });
  expect(state.on).toBe(false);
  await table.handle({ type: "setCharacterVoices", on: true });
  gms[0].emit("done", "g2", '**Tarsk:** "Turn back!"');
  expect(says().at(-1)!.voice).toMatch(/^azure:en-/);
});

test("without online voices nobody is cast", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("done", "g1", '<!-- voice: Tarsk, man -->\n**Tarsk:** "Turn back!"');
  expect(says()[0]).toMatchObject({ text: "Turn back!", speaker: "Tarsk" });
  expect(says()[0].voice).toBeUndefined();
});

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

// ---------- choosing the GM's model while playing ----------

test("the window is told which Claude models can play the GM, and can change it mid-evening", async () => {
  let chosen: string | null = null;
  const options = [
    { id: "default", label: "Usual (Opus 5.5)", note: "" },
    { id: "claude-fable-5-2", label: "Fable 5.2", note: "" },
  ];
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: "ignored-when-there-is-a-menu", sendImmediately: false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    models: {
      info: () => ({ options, chosen: chosen ?? "default" }),
      choose: (id) => {
        if (!options.some((o) => o.id === id)) return false;
        chosen = id === "default" ? null : id;
        return true;
      },
      current: () => chosen,
    },
  });
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.model).toEqual({ options, chosen: "default" });
  await table.handle(start());
  expect(gms[0].opts.model).toBeNull();
  expect(last("evening")!.model!.chosen).toBe("default");
  // Changed while the evening runs: the same GM conversation goes on with the other model.
  await table.handle({ type: "setModel", model: "claude-fable-5-2" });
  expect(gms[0].models).toEqual(["claude-fable-5-2"]);
  expect(last("model")).toEqual({ type: "model", model: { options, chosen: "claude-fable-5-2" } });
  // A model that is not on the menu changes nothing, but the window gets its answer.
  await table.handle({ type: "setModel", model: "gpt-9" });
  await table.handle({ type: "setModel", model: 7 as any });
  expect(gms[0].models).toEqual(["claude-fable-5-2"]);
  expect(sent.filter((m) => m.type === "model")).toHaveLength(3);
  // The next evening starts with the chosen model.
  await table.handle({ type: "endEvening" });
  await table.handle(start());
  expect(gms[1].opts.model).toBe("claude-fable-5-2");
  // The list can arrive later.
  table.announceModels();
  expect(sent.filter((m) => m.type === "model")).toHaveLength(4);
});

test("a table without a model menu reports none", async () => {
  const table = makeTable();
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.model).toBeNull();
  await table.handle({ type: "setModel", model: "haiku" });
  expect(last("model")).toBeUndefined();
});

test("Quit saves the evening, says goodbye to every window and ends the program", async () => {
  let quits = 0;
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    quit: () => void quits++,
  });
  await table.handle(start());
  await table.handle({ type: "quit" });
  expect(quits).toBe(1);
  expect(sent.at(-1)).toEqual({ type: "bye" });
  expect(gms[0].stopped).toBe(1);
  expect(fs.existsSync(path.join(root, SAGA, "table-state.json"))).toBe(true);
  expect(table.campaignDir).toBeNull();
});

// ---------- the campaigns folder chosen in the welcome ----------

test("the campaigns folder can change between evenings, not during one; the next GM works in the new one", async () => {
  const table = makeTable();
  await table.handle(start());
  const other = fs.mkdtempSync(path.join(os.tmpdir(), "table-root-"));
  expect(table.setRoot(other)).toBe(false);
  await table.handle({ type: "endEvening" });
  expect(table.setRoot(other)).toBe(true);
  await table.handle({ type: "startEvening", folder: null, newSaga: "Fresh", copyHeroesFrom: null, heroes: [], newPlayers: ["Ann"], resume: false });
  expect(gms.at(-1)!.opts.projectRoot).toBe(other);
  expect(fs.existsSync(path.join(other, "Fresh", "party.md"))).toBe(true);
});

test("a campaigns folder that does not exist (yet) lists no sagas instead of failing", () => {
  const table = makeTable();
  expect(table.setRoot(path.join(os.tmpdir(), "no-such-folder-for-the-table"))).toBe(true);
  const snap = table.snapshot();
  expect(snap.type === "campaigns" && snap.campaigns).toEqual([]);
});

test("a saved evening without the GM's memory (brought from another PC) resumes with a recap from the saga's files", async () => {
  fs.writeFileSync(
    path.join(root, SAGA, "table-state.json"),
    JSON.stringify({
      sessionId: null,
      lanes: [{ id: 1, label: "Bear", heroName: "Bear", playerName: null }],
      chat: [{ kind: "gm", id: "g1", text: "The cellar smells.", done: true }],
      transcriptFile: "transcripts/old.md",
      startedAt: "2026-11-01T20:00:00.000Z",
      checkpoints: [],
      resumeAt: null,
    }),
  );
  const table = makeTable();
  await table.handle(start({ resume: true, heroes: [] }));
  expect(gms[0].opts.sessionId).toBeUndefined();
  expect(gms[0].sent).toEqual([
    "We are back at the table, on another PC or after a break: your memory of our last evening is not available here. Read the saga's chronicle and party, and the transcript of that evening (transcripts/old.md in the saga's folder), give us a short recap, then continue where we stopped.",
  ]);
  expect(last("evening")!.chat).toEqual([{ kind: "gm", id: "g1", text: "The cellar smells.", done: true }]);
});
