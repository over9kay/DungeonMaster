import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmOptions, GmSession } from "../server/gm.ts";
import { Table } from "../server/table.ts";
import type { ChatItem, ClientMsg, ServerMsg } from "../shared/protocol.ts";
import { PictureError, type PictureRequest } from "../server/pictures/cloudflare.ts";
import { resolvePicture } from "../server/pictures/files.ts";

test("picture addresses resolve only to pictures inside the campaign", () => {
  const dir = "C:\\Root\\Saga";
  expect(resolvePicture(dir, "/2026-11-26/210509-vault.jpg")).toBe("C:\\Root\\Saga\\pictures\\2026-11-26\\210509-vault.jpg");
  expect(resolvePicture(dir, "/heroes/Bear.jpg")).toBe("C:\\Root\\Saga\\pictures\\heroes\\Bear.jpg");
  expect(resolvePicture(dir, "/2026-11-26/210509-map-the-kennels.svg")).toBe("C:\\Root\\Saga\\pictures\\2026-11-26\\210509-map-the-kennels.svg");
  for (const bad of ["/2026-11-26/210509-map-the-kennels.json", "/../party.md", "/..%2Fgm-notes-SPOILERS.md", "/heroes/../../gm-notes-SPOILERS.md", "/x.md", "/a/b/c/d/e.jpg/..", "", "/", "/C:/Windows/x.jpg", "//server/share/x.jpg", "/heroes\\..\\..\\party.jpg"]) {
    expect(resolvePicture(dir, bad)).toBeNull();
  }
});

const fixture = fs.readFileSync(path.join(import.meta.dirname, "fixtures", "party-session1.md"), "utf8");
const SAGA = "The Dreamwine of Urceb";

class FakeGm extends EventEmitter {
  busy = false;
  sessionId: string | undefined;
  sent: string[] = [];
  stopped = 0;
  models: (string | null)[] = [];
  setModel(model: string | null) {
    this.models.push(model);
  }
  rewound: string[] = [];
  rewindTo(at: string) {
    this.rewound.push(at);
  }
  /** One whole GM turn: its words, then its end. */
  turn(text: string, at: string, complete = true) {
    const id = `gm-${at}`;
    this.emit("done", id, text);
    this.emit("turn", at, complete);
    return id;
  }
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

let painted: PictureRequest[];
let paintError: string | null;
let paintCrash: boolean;

function makeTable(settings = { model: null as string | null, sendImmediately: false }, dataDir = path.join(root, "rpg tools")) {
  return new Table({
    root,
    undoDir: path.join(dataDir, "undo-history"),
    deletedDir: path.join(dataDir, "deleted campaigns"),
    skillsDir: "C:\\skills",
    settings,
    painter: {
      generate: async (req) => {
        if (paintCrash) throw new Error("secret internal detail");
        if (paintError) throw new PictureError(paintError);
        painted.push(req);
        return JPEG;
      },
    },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    trash: async (dir) => {
      if (trashFails) throw new Error("recycle bin unavailable");
      trashed.push(dir);
      fs.rmSync(dir, { recursive: true });
    },
  });
}

let trashed: string[] = [];
let trashFails = false;

// ---------- where pictures are painted ----------

function tableWithSwitch(state: { source: string; note: string | null; metered: boolean }) {
  return new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    settings: { model: null, sendImmediately: false },
    painter: {
      available: true,
      generate: async (req) => (painted.push(req), JPEG),
      info: () => ({ source: state.source as any, cloudflare: true, local: true }),
      setSource: (s) => void (state.source = s),
      takeNote: () => {
        const n = state.note;
        state.note = null;
        return n;
      },
      metered: () => state.metered,
    },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
}

test("the window is told where pictures come from, and can change it", async () => {
  const state = { source: "auto", note: null, metered: true };
  const table = tableWithSwitch(state);
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.pictures).toEqual({ source: "auto", cloudflare: true, local: true });
  await table.handle({ type: "setPictureSource", source: "local" });
  expect(state.source).toBe("local");
  expect(last("pictures")).toEqual({ type: "pictures", pictures: { source: "local", cloudflare: true, local: true } });
  await table.handle(start());
  expect(last("evening")!.pictures!.source).toBe("local");
  // Nonsense from the browser is ignored.
  await table.handle({ type: "setPictureSource", source: "moon" as any });
  expect(state.source).toBe("local");
});

const SCENE = { title: "Das Tor", shapes: [{ shape: "rect", x: 0, y: 60, w: 160, h: 40, fill: "sand" }, { shape: "circle", x: 70, y: 5, w: 12, fill: "moon" }, { shape: "blob", points: [[10, 90], [40, 60], [80, 90]], fill: "jungle" }] };

test("the GM can draw a picture itself; it is saved as a drawing and shown", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.drawPicture!(SCENE);
  expect(out).toEqual({ ok: true, caption: "Das Tor" });
  const item = sent.filter((m) => m.type === "notice").map((m) => (m as any).item).filter((i: any) => i.kind === "picture").at(-1);
  expect(item.caption).toBe("Das Tor");
  expect(item.url).toMatch(/^\/pictures\/\d{4}-\d\d-\d\d\/\d{6}-drawing-das-tor\.svg$/);
  const file = path.join(root, SAGA, ...decodeURIComponent(item.url).split("/").filter(Boolean));
  expect(fs.readFileSync(file, "utf8")).toContain("<title>Das Tor</title>");
  expect(painted).toEqual([]);
  // Almost nothing on it: refused in a plain sentence. And not endlessly in one turn.
  expect(await gms[0].opts.drawPicture!({ title: "x", shapes: [{ shape: "rect" }] })).toMatchObject({ ok: false });
  expect((await gms[0].opts.drawPicture!(SCENE)).ok).toBe(true);
  expect((await gms[0].opts.drawPicture!(SCENE)).ok).toBe(false);
});

test("with the GM's own drawings chosen, the painter is not used and the GM is told once", async () => {
  const state = { source: "auto", note: null, metered: true };
  const table = tableWithSwitch(state);
  await table.handle(start());
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I look around." }] });
  expect(gms[0].sent.at(-1)).toBe("Bear: I look around.");

  await table.handle({ type: "setPictureSource", source: "claude" });
  expect(state.source).toBe("claude");
  // Reaching for the painter now only points the GM to its own drawing tool; the players see nothing of it.
  const before = sent.length;
  const out = await gms[0].opts.paint!({ description: "A gate.", caption: "Das Tor", heroes: [] });
  expect(out).toMatchObject({ ok: false, instead: true });
  expect((out as any).message).toContain("draw_picture");
  expect(painted).toEqual([]);
  expect(sent.length).toBe(before);

  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Draw the gate." }] });
  expect(gms[0].sent.at(-1)).toMatch(/^\(Table: the players have switched pictures to your own drawings[^\n]*\)\nBear: Draw the gate\.$/);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Again." }] });
  expect(gms[0].sent.at(-1)).toBe("Bear: Again.");
  // The players never see the note to the GM.
  expect(JSON.stringify(last("evening"))).not.toContain("Table:");
  expect(sent.some((m) => JSON.stringify(m).includes("(Table:"))).toBe(false);

  await table.handle({ type: "setPictureSource", source: "cloudflare" });
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Paint it." }] });
  expect(gms[0].sent.at(-1)).toMatch(/^\(Table: pictures are made by the painter now[^\n]*\)\nBear: Paint it\.$/);
  expect((await gms[0].opts.paint!({ description: "A gate.", caption: "Das Tor", heroes: [] })).ok).toBe(true);

  // After resuming, what the GM last heard is not relied on: the first round says how things stand, once.
  await table.handle({ type: "setPictureSource", source: "claude" });
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Draw." }] });
  await table.handle({ type: "endEvening" });
  await table.handle({ type: "setPictureSource", source: "auto" });
  await table.handle(start({ resume: true }));
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "On we go." }] });
  expect(gms[1].sent.at(-1)).toMatch(/^\(Table: pictures are made by the painter now[^\n]*\)\nBear: On we go\.$/);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "And on." }] });
  expect(gms[1].sent.at(-1)).toBe("Bear: And on.");
});

test("the evening's snapshot carries the pictures of earlier evenings for the history", async () => {
  const dir = path.join(root, SAGA, "pictures", "2026-01-02");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "200000-the-vault.jpg"), "jpg");
  fs.writeFileSync(path.join(dir, "200000-the-vault.prompt.txt"), "Caption: Die Schatzkammer\n");
  const table = makeTable();
  await table.handle(start());
  expect(last("evening")!.gallery).toEqual([{ url: expect.stringMatching(/^\/pictures\/2026-01-02\/200000-the-vault\.jpg\?v=\d+$/), caption: "Die Schatzkammer" }]);
});

test("accounts and keys go through the table to every window", async () => {
  const calls: unknown[] = [];
  const info = (said: any = null) => ({ claude: { state: "ok", detail: "" }, chatgpt: { state: "ok", detail: "" }, cloudflare: { state: "ok", detail: "" }, azure: { state: "missing", detail: "" }, thisPc: { pictures: true, speech: true }, said }) as any;
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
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

test("a table without a painter reports no picture choice", async () => {
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => new FakeGm(opts) as unknown as GmSession,
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.pictures).toBeNull();
  await table.handle({ type: "setPictureSource", source: "local" });
  expect(last("pictures")).toBeUndefined();
});

test("when a picture was painted on this PC instead, the players are told", async () => {
  const state = { source: "auto", note: "Today's free pictures are used up. They come back tomorrow. This one was painted on this PC instead.", metered: true };
  const table = tableWithSwitch(state);
  await table.handle(start());
  expect((await gms[0].opts.paint!({ description: "A drowned vault.", caption: "Vault", heroes: [] })).ok).toBe(true);
  const items = sent.filter((m) => m.type === "notice").map((m) => (m as any).item);
  expect(items.map((i: any) => i.kind)).toEqual(["notice", "picture"]);
  expect(items[0].text).toContain("painted on this PC instead");
  // Said once, not with every picture after it.
  await gms[0].opts.paint!({ description: "Another vault.", caption: "Vault 2", heroes: [] });
  expect(sent.filter((m) => m.type === "notice" && (m as any).item.kind === "notice")).toHaveLength(1);
});

test("pictures painted on this PC do not count against the evening's allowance", async () => {
  const table = tableWithSwitch({ source: "local", note: null, metered: false });
  await table.handle(start());
  for (let i = 0; i < 45; i++) {
    gms[0].emit("busy", true);
    expect((await gms[0].opts.paint!({ description: `Scene number ${i}.`, caption: `S${i}`, heroes: [] })).ok).toBe(true);
  }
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
  expect(last("campaigns")!.voices).toEqual({ options, chosen });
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
  painted = [];
  paintError = null;
  paintCrash = false;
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
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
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

// ---------- pictures ----------

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9]);
const pictureItems = () =>
  sent.filter((m) => m.type === "notice" && m.item.kind === "picture").map((m) => (m as any).item as Extract<ChatItem, { kind: "picture" }>);

test("the GM's paint tool saves the picture in the campaign and shows it to the players", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.paint!({ description: "A drowned vault under the city.", caption: "The drowned vault", heroes: [], shape: "wide" });
  expect(out).toMatchObject({ ok: true, caption: "The drowned vault" });
  expect(painted).toHaveLength(1);
  expect(painted[0]).toMatchObject({ width: 1280, height: 768, references: [] });
  expect(painted[0].prompt).toContain("A drowned vault under the city.");
  const item = pictureItems()[0];
  expect(item.caption).toBe("The drowned vault");
  expect(item.url).toMatch(/^\/pictures\/\d{4}-\d{2}-\d{2}\/\d{6}-the-drowned-vault\.jpg$/);
  const file = path.join(root, SAGA, "pictures", ...item.url.split("/").slice(2));
  expect(Buffer.compare(fs.readFileSync(file), JPEG)).toBe(0);
  const snap = table.snapshot();
  expect(snap.type === "evening" && snap.chat.at(-1)).toEqual(item);
});

test("hero names are replaced by their looks and their portraits are sent along", async () => {
  fs.mkdirSync(path.join(root, SAGA, "pictures", "heroes"), { recursive: true });
  fs.writeFileSync(path.join(root, SAGA, "pictures", "heroes", "Bear.jpg"), "PORTRAIT");
  fs.writeFileSync(
    path.join(root, SAGA, "looks.json"),
    JSON.stringify({ style: "STYLE.", heroes: { Bear: { label: "the bearded giant", looks: "huge, brown beard", portrait: "pictures/heroes/Bear.jpg" } } }),
  );
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.paint!({ description: "Bear kicks the door in.", caption: "The door", heroes: [] });
  expect(painted[0].prompt).toBe(
    "STYLE. the bearded giant kicks the door in. the bearded giant is the person in image 1, keep that face exactly: huge, brown beard.",
  );
  expect(painted[0].references.map(String)).toEqual(["PORTRAIT"]);
});

test("a missing portrait file does not stop the picture", async () => {
  fs.writeFileSync(
    path.join(root, SAGA, "looks.json"),
    JSON.stringify({ heroes: { Bear: { label: "the bearded giant", looks: "huge", portrait: "pictures/heroes/Gone.jpg" } } }),
  );
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.paint!({ description: "Bear waits.", caption: "Waiting", heroes: [] });
  expect(out.ok).toBe(true);
  expect(painted[0].references).toEqual([]);
});

test("a picture that cannot be painted is reported plainly and the game goes on", async () => {
  const table = makeTable();
  await table.handle(start());
  paintError = "Today's free pictures are used up. They come back tomorrow.";
  const out = await gms[0].opts.paint!({ description: "A vault.", caption: "Vault", heroes: [] });
  expect(out).toEqual({ ok: false, message: "Today's free pictures are used up. They come back tomorrow." });
  expect(pictureItems()).toEqual([]);
  expect(last("notice")!.item).toMatchObject({ kind: "notice", text: "Today's free pictures are used up. They come back tomorrow." });
  expect(fs.existsSync(path.join(root, SAGA, "pictures"))).toBe(false);
});

test("an unexpected failure while painting is also reported, without details", async () => {
  const table = makeTable();
  await table.handle(start());
  paintCrash = true;
  const out = await gms[0].opts.paint!({ description: "A vault.", caption: "Vault", heroes: [] });
  expect(out).toEqual({ ok: false, message: "The picture could not be painted." });
});

test("two pictures in the same second get different files", async () => {
  const table = makeTable();
  await table.handle(start());
  await Promise.all([
    gms[0].opts.paint!({ description: "One.", caption: "Same", heroes: [] }),
    gms[0].opts.paint!({ description: "Two.", caption: "Same", heroes: [] }),
  ]);
  const urls = pictureItems().map((i) => i.url);
  expect(urls).toHaveLength(2);
  expect(new Set(urls).size).toBe(2);
});

test("describing a hero stores the look and paints a reference portrait", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.describeHero!({ hero: "bear", label: "the bearded giant", looks: "a huge human barbarian with a brown beard" });
  expect(out).toMatchObject({ ok: true, caption: "Bear" });
  const looks = JSON.parse(fs.readFileSync(path.join(root, SAGA, "looks.json"), "utf8"));
  expect(looks.heroes.Bear).toEqual({ label: "the bearded giant", looks: "a huge human barbarian with a brown beard", portrait: "pictures/heroes/Bear.jpg" });
  expect(Buffer.compare(fs.readFileSync(path.join(root, SAGA, "pictures", "heroes", "Bear.jpg")), JPEG)).toBe(0);
  expect(painted[0]).toMatchObject({ width: 1024, height: 1024, references: [] });
  expect(painted[0].prompt).toContain("a huge human barbarian with a brown beard");
  expect(painted[0].prompt).not.toMatch(/\bBear\b/);
  expect(pictureItems()[0]).toMatchObject({ caption: "Bear", url: expect.stringMatching(/^\/pictures\/heroes\/Bear\.jpg\?v=\d+$/) });
});

test("a hero that is not in the party cannot be described", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.describeHero!({ hero: "Krongar", label: "the tall one", looks: "tall" });
  expect(out.ok).toBe(false);
  expect(painted).toHaveLength(0);
  expect(fs.existsSync(path.join(root, SAGA, "looks.json"))).toBe(false);
});

test("if the portrait fails, the written look is kept and no portrait is recorded", async () => {
  const table = makeTable();
  await table.handle(start());
  paintError = "The picture service refused this picture.";
  const out = await gms[0].opts.describeHero!({ hero: "Wolf", label: "the swordsman", looks: "lean, black hair" });
  expect(out.ok).toBe(false);
  const looks = JSON.parse(fs.readFileSync(path.join(root, SAGA, "looks.json"), "utf8"));
  expect(looks.heroes.Wolf).toEqual({ label: "the swordsman", looks: "lean, black hair", portrait: null });
});

test("a hero in the party without stored looks never has their name sent to the painter", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.paint!({ description: "Bear and Wolf dance.", caption: "Dance", heroes: [] });
  expect(painted[0].prompt).not.toMatch(/Bear|Wolf/);
  expect(painted[0].prompt).toContain("the first adventurer and the second adventurer dance.");
});

test("describing a hero strips every party name from the stored look and the portrait prompt", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.describeHero!({ hero: "Wolf", label: "Bear's lean friend", looks: "a lean human barbarian, a head shorter than Bear, with long black hair" });
  expect(painted[0].prompt).not.toMatch(/Bear|Wolf/);
  const looks = JSON.parse(fs.readFileSync(path.join(root, SAGA, "looks.json"), "utf8"));
  expect(JSON.stringify(looks.heroes.Wolf)).not.toMatch(/Bear/);
});

test("when a hero is described again and the new portrait fails, the old portrait is kept", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.describeHero!({ hero: "Bear", label: "the bearded giant", looks: "a huge human barbarian with a brown beard" });
  paintError = "The picture service refused this picture.";
  const out = await gms[0].opts.describeHero!({ hero: "Bear", label: "the bearded giant", looks: "a huge human barbarian with a red beard" });
  expect(out.ok).toBe(false);
  const looks = JSON.parse(fs.readFileSync(path.join(root, SAGA, "looks.json"), "utf8"));
  expect(looks.heroes.Bear).toMatchObject({ looks: "a huge human barbarian with a red beard", portrait: "pictures/heroes/Bear.jpg" });
});

test("at most three pictures per GM turn, and the count starts again with the next turn", async () => {
  const table = makeTable();
  await table.handle(start());
  const paint = gms[0].opts.paint!;
  gms[0].emit("busy", true);
  for (let i = 0; i < 3; i++) expect((await paint({ description: `Scene number ${i}.`, caption: `S${i}`, heroes: [] })).ok).toBe(true);
  expect(await paint({ description: "One too many.", caption: "X", heroes: [] })).toEqual({
    ok: false,
    message: "That is enough pictures for one turn. Paint more when the players ask again.",
  });
  expect(painted).toHaveLength(3);
  gms[0].emit("busy", false);
  gms[0].emit("busy", true);
  expect((await paint({ description: "A new turn.", caption: "N", heroes: [] })).ok).toBe(true);
});

test("an evening has a picture budget so a runaway GM cannot use up the whole day", async () => {
  const table = makeTable();
  await table.handle(start());
  const paint = gms[0].opts.paint!;
  for (let i = 0; i < 40; i++) {
    gms[0].emit("busy", true);
    expect((await paint({ description: `Scene number ${i}.`, caption: `S${i}`, heroes: [] })).ok).toBe(true);
  }
  gms[0].emit("busy", true);
  expect(await paint({ description: "Too many.", caption: "X", heroes: [] })).toEqual({
    ok: false,
    message: "This evening's pictures are used up (40). Leave the table and start again to paint more.",
  });
});

test("a picture waiting its turn is not painted once the evening has ended", async () => {
  const table = makeTable();
  await table.handle(start());
  const paint = gms[0].opts.paint!;
  const first = paint({ description: "First one.", caption: "A", heroes: [] });
  const second = paint({ description: "Second one.", caption: "B", heroes: [] });
  await table.handle({ type: "endEvening" });
  await Promise.all([first, second]);
  expect(painted.length).toBeLessThanOrEqual(1);
  expect((await second).ok).toBe(false);
});

test("without a picture key the GM is not offered the picture tools", async () => {
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    settings: { model: null, sendImmediately: false },
    painter: { available: false, generate: async () => JPEG },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle(start());
  expect(gms[0].opts.paint).toBeUndefined();
  expect(gms[0].opts.tableNote).not.toContain("`paint`");
});

test("painting after the evening ended does nothing", async () => {
  const table = makeTable();
  await table.handle(start());
  const paint = gms[0].opts.paint!;
  await table.handle({ type: "endEvening" });
  expect(await paint({ description: "x", caption: "x", heroes: [] })).toEqual({ ok: false, message: "The picture could not be painted." });
  expect(painted).toHaveLength(0);
});

// ---------- maps ----------

const kennels = {
  title: "The Kennels",
  width: 8,
  height: 6,
  areas: [{ id: "cell", name: "The cell", terrain: "stone", x: 1, y: 1, w: 2, h: 2 }],
  tokens: [{ id: "bear", name: "Bear", kind: "hero", x: 1, y: 1 }],
};
const itemUpdates = () => sent.filter((m) => m.type === "itemUpdate").map((m) => (m as any).item as Extract<ChatItem, { kind: "picture" }>);

test("the GM's map tool draws the map, saves it in the campaign and shows it", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.drawMap!(kennels);
  expect(out.ok).toBe(true);
  const item = pictureItems()[0];
  expect(item.caption).toBe("The Kennels");
  expect(item.url).toMatch(/^\/pictures\/\d{4}-\d{2}-\d{2}\/\d{6}-map-the-kennels\.svg\?v=\d+$/);
  const file = path.join(root, SAGA, "pictures", ...item.url.split("?")[0].split("/").slice(2));
  const svg = fs.readFileSync(file, "utf8");
  expect(svg).toContain("The cell");
  expect(svg.split('class="wall"').length - 1).toBe(8);
  expect(JSON.parse(fs.readFileSync(file.replace(/\.svg$/, ".json"), "utf8")).tokens[0]).toMatchObject({ id: "bear", x: 1, y: 1 });
  expect(painted).toHaveLength(0);
});

test("what had to be left out of a map is reported back to the GM", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.drawMap!({ ...kennels, features: [{ x: 99, y: 99, kind: "chest" }] });
  expect(out).toMatchObject({ ok: true });
  expect((out as any).caption).toContain("1 feature left out");
});

test("updating the map redraws the same picture in place instead of adding a new one", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.drawMap!(kennels);
  const first = pictureItems()[0];
  const out = await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 2 }, { id: "guard", name: "Guard", kind: "foe", x: 1, y: 2 }] });
  expect(out.ok).toBe(true);
  expect(pictureItems()).toHaveLength(1);
  const updated = itemUpdates().at(-1)!;
  expect(updated.id).toBe(first.id);
  expect(updated.url.split("?")[0]).toBe(first.url.split("?")[0]);
  expect(updated.url).not.toBe(first.url);
  const file = path.join(root, SAGA, "pictures", ...updated.url.split("?")[0].split("/").slice(2));
  expect(JSON.parse(fs.readFileSync(file.replace(/\.svg$/, ".json"), "utf8")).tokens.map((t: any) => [t.id, t.x, t.y])).toEqual([["bear", 2, 2], ["guard", 1, 2]]);
  expect(fs.readFileSync(file, "utf8")).toContain("Guard");
  const snap = table.snapshot();
  expect(snap.type === "evening" && snap.chat.filter((c) => c.kind === "picture")).toEqual([updated]);
});

test("updating without a map says so", async () => {
  const table = makeTable();
  await table.handle(start());
  expect(await gms[0].opts.updateMap!({ tokens: [] })).toEqual({ ok: false, message: "There is no map yet. Draw one first with draw_map." });
});

test("a new map replaces the current one as the map that updates change", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.drawMap!(kennels);
  await gms[0].opts.drawMap!({ ...kennels, title: "The Guardroom" });
  await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 1 }] });
  expect(pictureItems().map((i) => i.caption)).toEqual(["The Kennels", "The Guardroom"]);
  expect(itemUpdates().at(-1)!.id).toBe(pictureItems()[1].id);
});

test("after resuming an evening the map can still be updated", async () => {
  const first = makeTable();
  await first.handle(start());
  gms[0].emit("session", "s1");
  await gms[0].opts.drawMap!(kennels);
  await first.handle({ type: "endEvening" });
  const second = makeTable();
  await second.handle(start({ resume: true, heroes: [] }));
  const drawn = pictureItems()[0];
  const out = await gms[1].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 2 }] });
  expect(out.ok).toBe(true);
  const updated = itemUpdates().at(-1)!;
  expect(updated.caption).toBe("The Kennels");
  expect(updated.id).toBe(drawn.id);
  expect(updated.url.split("?")[0]).toBe(drawn.url.split("?")[0]);
  const data = JSON.parse(fs.readFileSync(path.join(root, SAGA, "pictures", ...updated.url.split("?")[0].split("/").slice(2)).replace(/\.svg$/, ".json"), "utf8"));
  expect(data.areas).toHaveLength(1);
  expect(data.tokens).toEqual([{ id: "bear", name: "Bear", kind: "hero", figure: "person", x: 2, y: 2 }]);
});

test("the GM is told the token ids, so it can move the right one later", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.drawMap!({ ...kennels, tokens: [{ name: "Guard", x: 1, y: 1 }, { name: "Guard", x: 2, y: 1 }] });
  expect((out as any).caption).toContain("guard, guard-2");
});

test("a saved evening with a damaged map entry still resumes", async () => {
  const first = makeTable();
  await first.handle(start());
  gms[0].emit("session", "s1");
  await gms[0].opts.drawMap!(kennels);
  await first.handle({ type: "endEvening" });
  const stateFile = path.join(root, SAGA, "table-state.json");
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  state.chat.push({ kind: "picture", id: "bad1", caption: "x" }, { kind: "picture", id: "bad2", url: "/pictures/../../gm-notes-SPOILERS.svg", caption: "y" });
  fs.writeFileSync(stateFile, JSON.stringify(state));
  const second = makeTable();
  await second.handle(start({ resume: true, heroes: [] }));
  expect(second.snapshot().type).toBe("evening");
  expect(await gms[1].opts.updateMap!({ tokens: [] })).toMatchObject({ ok: false });
});

test("a GM that redraws maps in a loop is stopped after three in one turn", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("busy", true);
  for (let i = 0; i < 3; i++) expect((await gms[0].opts.drawMap!({ ...kennels, title: `Map ${i}` })).ok).toBe(true);
  expect(await gms[0].opts.drawMap!(kennels)).toMatchObject({ ok: false });
  // Moving people on the map is not limited.
  for (let i = 0; i < 6; i++) expect((await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 1 + (i % 2), y: 1 }] })).ok).toBe(true);
});

test("maps are available even without a painter", async () => {
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle(start());
  expect(gms[0].opts.paint).toBeUndefined();
  expect((await gms[0].opts.drawMap!(kennels)).ok).toBe(true);
  expect(gms[0].opts.tableNote).toContain("`draw_map`");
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

// ---------- pictures: prompt kept, fine pictures, close-ups ----------

test("the prompt of every picture is saved next to it", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.paint!({ description: "A drowned vault. Cold moonlight.", caption: "The vault", heroes: [], ownLight: true });
  const day = fs.readdirSync(path.join(root, SAGA, "pictures")).find((d) => /^\d{4}-/.test(d))!;
  const files = fs.readdirSync(path.join(root, SAGA, "pictures", day));
  const jpg = files.find((f) => f.endsWith(".jpg"))!;
  const txt = fs.readFileSync(path.join(root, SAGA, "pictures", day, jpg.replace(/\.jpg$/, ".prompt.txt")), "utf8");
  expect(txt).toContain("Caption: The vault");
  expect(txt).toContain("Quality asked for: normal");
  expect(txt).toContain(painted[0].prompt);
  expect(painted[0].prompt).toContain("A drowned vault. Cold moonlight.");
});

test("fine pictures go to the better painter, four an evening; after that a normal one is painted and the players are told", async () => {
  const table = makeTable();
  await table.handle(start());
  for (let i = 0; i < 5; i++) {
    gms[0].emit("busy", true);
    expect((await gms[0].opts.paint!({ description: `Great moment number ${i}.`, caption: `M${i}`, heroes: [], quality: "fine" })).ok).toBe(true);
  }
  expect(painted.map((p) => p.quality ?? "normal")).toEqual(["fine", "fine", "fine", "fine", "normal"]);
  const notices = sent.filter((m) => m.type === "notice").map((m) => (m as any).item).filter((i: any) => i.kind === "notice");
  expect(notices).toHaveLength(1);
  expect(notices[0].text).toContain("fine pictures are used up");
  // An ordinary picture never asks for the better painter.
  gms[0].emit("busy", true);
  await gms[0].opts.paint!({ description: "An ordinary corridor.", caption: "Corridor", heroes: [] });
  expect(painted.at(-1)!.quality).toBeUndefined();
});

test("a hero's portrait is sent along only for a close-up", async () => {
  const table = makeTable();
  await table.handle(start());
  const dir = path.join(root, SAGA);
  fs.mkdirSync(path.join(dir, "pictures", "heroes"), { recursive: true });
  fs.writeFileSync(path.join(dir, "pictures", "heroes", "Bear.jpg"), JPEG);
  fs.writeFileSync(path.join(dir, "looks.json"), JSON.stringify({ style: "STYLE.", heroes: { Bear: { label: "the bearded giant", looks: "a huge human barbarian", portrait: "pictures/heroes/Bear.jpg" } } }));
  await gms[0].opts.paint!({ description: "Bear on a far ridge.", caption: "Ridge", heroes: ["Bear"], closeUp: false });
  await gms[0].opts.paint!({ description: "Bear scowls.", caption: "Scowl", heroes: ["Bear"], closeUp: true });
  expect(painted.at(-2)!.references).toHaveLength(0);
  expect(painted.at(-1)!.references).toHaveLength(1);
  expect(painted.at(-2)!.prompt).toContain("a huge human barbarian");
});

// ---------- the inventory sheet ----------

test("the GM can show what the heroes carry as a drawn sheet; it is saved and is not mistaken for the map", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.drawMap!(kennels);
  const out = await gms[0].opts.drawInventory!({ title: "Inventar", groups: [{ name: "Bear", items: [{ name: "Axt", note: "d6+2", shapes: [{ shape: "rect", x: 40, y: 10, w: 8, h: 80, fill: "wood" }] }] }] });
  expect(out.ok).toBe(true);
  const item = sent.filter((m) => m.type === "notice").map((m) => (m as any).item).filter((i: any) => i.kind === "picture").at(-1);
  expect(item.caption).toBe("Inventar");
  expect(item.url).toMatch(/inventory-inventar\.svg$/);
  const file = path.join(root, SAGA, ...decodeURIComponent(item.url).split("/").filter(Boolean));
  expect(fs.readFileSync(file, "utf8")).toContain(">Axt<");
  // The map can still be changed afterwards, also after resuming the evening.
  expect((await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 2 }] })).ok).toBe(true);
  await table.handle({ type: "endEvening" });
  await table.handle(start({ resume: true }));
  expect((await gms[1].opts.updateMap!({ tokens: [{ id: "bear", x: 1, y: 2 }] })).ok).toBe(true);
  // An empty sheet is refused with a plain sentence.
  expect((await gms[1].opts.drawInventory!({ groups: [] })).ok).toBe(false);
});

test("a picture that comes back as a PNG is saved as one, and a slow painter is announced first", async () => {
  const PNG_BYTES = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    settings: { model: null, sendImmediately: false },
    painter: { available: true, generate: async () => PNG_BYTES, waitNote: () => "ChatGPT is painting this one. It takes a minute or two.", metered: () => false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle(start());
  expect((await gms[0].opts.paint!({ description: "A drowned vault.", caption: "Vault", heroes: [] })).ok).toBe(true);
  const items = sent.filter((m) => m.type === "notice").map((m) => (m as any).item);
  expect(items.map((i: any) => i.kind)).toEqual(["notice", "picture"]);
  expect(items[0].text).toContain("ChatGPT is painting");
  expect(items[1].url).toMatch(/vault\.png$/);
  const day = fs.readdirSync(path.join(root, SAGA, "pictures")).find((d) => /^\d{4}-/.test(d))!;
  expect(fs.readdirSync(path.join(root, SAGA, "pictures", day)).sort().map((f) => f.replace(/^\d+-/, ""))).toEqual(["vault.png", "vault.prompt.txt"]);
});

test("Quit saves the evening, says goodbye to every window and ends the program", async () => {
  let quits = 0;
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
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

test("the Cloudflare fine choice is accepted from the window", async () => {
  const state = { source: "auto", note: null, metered: true };
  const table = tableWithSwitch(state);
  await table.handle({ type: "setPictureSource", source: "cloudflareFine" });
  expect(state.source).toBe("cloudflareFine");
});

// ---------- going back ----------

const partyFile = () => path.join(root, SAGA, "party.md");
const historyRoot = () => path.join(root, "rpg tools", "undo-history", SAGA);
const round = (text: string): ClientMsg => ({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text }] });
const readState = () => JSON.parse(fs.readFileSync(path.join(root, SAGA, "table-state.json"), "utf8"));
const lastNotice = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" ? m.item : null)).filter(Boolean).at(-1);

test("with the data folder outside the campaigns folder, going back keeps its copies there and nowhere else", async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "table-data-"));
  const table = makeTable(undefined, data);
  await table.handle(start());
  const g1 = gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  const before = fs.readFileSync(partyFile(), "utf8");
  await table.handle(round("I kick the gate in."));
  fs.writeFileSync(partyFile(), before + "\nBear lost 5 Lifeblood.");
  gms[0].turn("The gate falls on you.", "aaaaaaaa-0002");

  await table.handle({ type: "goBack", itemId: g1 });
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(before);
  const history = path.join(data, "undo-history", SAGA);
  const aside = fs.readdirSync(history).filter((n) => n.startsWith("undone-"));
  expect(aside.length).toBe(1);
  expect(fs.readFileSync(path.join(history, aside[0], "party.md"), "utf8")).toContain("Bear lost 5 Lifeblood.");
  expect(fs.readFileSync(path.join(root, SAGA, "undone.md"), "utf8")).toContain(path.join(history, aside[0]));
  expect(fs.existsSync(path.join(root, "rpg tools"))).toBe(false);
});

test("the table can go back to an earlier message: chat, GM memory, campaign files and a note of what was undone", async () => {
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  expect(last("points")).toEqual({ type: "points", points: [1] });
  const before = fs.readFileSync(partyFile(), "utf8");

  await table.handle(round("I kick the gate in."));
  fs.writeFileSync(partyFile(), before + "\nBear lost 5 Lifeblood.");
  fs.writeFileSync(path.join(root, SAGA, "npc-guard.md"), "A guard met behind the gate.");
  gms[0].turn("The gate falls on you. 5 damage.", "aaaaaaaa-0002");
  await table.handle(round("I curse."));
  gms[0].turn("Nobody hears it.", "aaaaaaaa-0003");
  expect(last("points")!.points).toEqual([1, 3, 5]);

  // Back to the first GM message: everything after it is undone.
  sent.length = 0;
  await table.handle({ type: "goBack", itemId: g1 });
  const evening = last("evening")!;
  expect(evening.chat.map((c) => c.kind)).toEqual(["gm"]);
  expect(evening.points).toEqual([1]);
  expect(gms[0].rewound).toEqual(["aaaaaaaa-0001"]);
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(before);
  expect(fs.existsSync(path.join(root, SAGA, "npc-guard.md"))).toBe(false);
  expect(sent.some((m) => m.type === "roundText")).toBe(false);

  // What was undone is written down in the campaign folder, and the files of that moment are kept.
  const log = fs.readFileSync(path.join(root, SAGA, "undone.md"), "utf8");
  expect(log).toContain('Went back to the GM\'s message "You stand before the gate.".');
  expect(log).toContain("4 messages undone, 1 kept.");
  expect(log).toContain("**Bear:** I kick the gate in.");
  expect(log).toContain("Nobody hears it.");
  const aside = fs.readdirSync(historyRoot()).filter((n) => n.startsWith("undone-"));
  expect(aside.length).toBe(1);
  expect(fs.readFileSync(path.join(historyRoot(), aside[0], "party.md"), "utf8")).toContain("Bear lost 5 Lifeblood.");
  expect(fs.readFileSync(path.join(historyRoot(), aside[0], "npc-guard.md"), "utf8")).toContain("A guard");
  // The copies of the points that no longer exist are cleared away.
  expect(fs.readdirSync(historyRoot()).filter((n) => n.startsWith("point-")).length).toBe(1);

  // The GM is told once, with the next round, and the story goes on from there with new points.
  await table.handle(round("I knock politely."));
  expect(gms[0].sent.at(-1)).toMatch(/^\(Table: the players have gone back in time[^\n]*\)\nBear: I knock politely\.$/);
  gms[0].turn("A hatch opens.", "aaaaaaaa-0004");
  await table.handle(round("Hello."));
  expect(gms[0].sent.at(-1)).toBe("Bear: Hello.");
  expect(last("points")!.points).toEqual([1, 3]);
});

test("going back to a players' message returns to just before it and hands their words back", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  await table.handle({ type: "sendRound", entries: [{ laneId: 0, label: "x", text: "We all shout." }, { laneId: 1, label: "x", text: "I kick the gate in." }] });
  gms[0].turn("It falls.", "aaaaaaaa-0002");
  const playersItem = (last("evening") ?? { chat: [] as ChatItem[] }).chat.find((c) => c.kind === "players");
  const id = playersItem?.id ?? sent.map((m) => (m.type === "notice" ? m.item : null)).find((i) => i?.kind === "players")!.id;
  await table.handle({ type: "goBack", itemId: id });
  expect(last("evening")!.chat.map((c) => c.kind)).toEqual(["gm"]);
  expect(last("roundText")).toEqual({ type: "roundText", entries: [{ laneId: 0, label: "Everyone", text: "We all shout." }, { laneId: 1, label: "Bear", text: "I kick the gate in." }] });
  expect(gms[0].rewound).toEqual(["aaaaaaaa-0001"]);
});

test("going back is refused while the GM answers, for messages without a point, and when nothing would be undone", async () => {
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("One.", "aaaaaaaa-0001");
  await table.handle(round("Go."));
  // A turn that was stopped leaves no point.
  const g2 = gms[0].turn("Tw", "aaaaaaaa-0002", false);
  expect(last("points")!.points).toEqual([1]);
  const chatBefore = JSON.stringify(readState().chat);

  gms[0].busy = true;
  await table.handle({ type: "goBack", itemId: g1 });
  expect(lastNotice()).toMatchObject({ level: "error", text: expect.stringContaining("Press Stop first") });
  gms[0].busy = false;
  await table.handle({ type: "goBack", itemId: g2 });
  expect(lastNotice()).toMatchObject({ level: "error", text: "The table cannot go back to that message." });
  await table.handle({ type: "goBack", itemId: "no-such-message" });
  await table.handle({ type: "goBack", itemId: 7 as any });
  expect(JSON.stringify(readState().chat)).toBe(chatBefore);
  expect(gms[0].rewound).toEqual([]);
  expect(fs.existsSync(path.join(root, SAGA, "undone.md"))).toBe(false);

  // The stopped turn's leftovers go too when the table returns to the last good point.
  await table.handle({ type: "goBack", itemId: g1 });
  expect(readState().chat.map((c: ChatItem) => c.kind)).toEqual(["gm"]);
  // Now g1 is the newest: nothing after it, no way "back" to it.
  await table.handle({ type: "goBack", itemId: g1 });
  expect(gms[0].rewound).toEqual(["aaaaaaaa-0001"]);
});

test("a table left right after going back resumes with the GM's memory cut at that point, and tells it so", async () => {
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("One.", "aaaaaaaa-0001");
  gms[0].sessionId = "sess-1";
  gms[0].emit("session", "sess-1");
  await table.handle(round("Go."));
  gms[0].turn("Two.", "aaaaaaaa-0002");
  await table.handle({ type: "goBack", itemId: g1 });
  await table.handle({ type: "endEvening" });
  await table.handle(start({ resume: true }));
  expect(gms[1].opts).toMatchObject({ sessionId: "sess-1", resumeAt: "aaaaaaaa-0001" });
  expect(gms[1].sent[0]).toMatch(/^\(Table: the players have gone back in time[^\n]*\)\nWe are back at the table\./);
  expect(last("evening")!.points).toEqual([1]);
  // Once the GM has answered from there, the cut is no longer pending.
  gms[1].turn("Welcome back.", "aaaaaaaa-0009");
  expect(readState().resumeAt).toBeNull();
  await table.handle(round("Hello."));
  expect(gms[1].sent.at(-1)).toMatch(/Bear: Hello\.$/);
  expect(gms[1].sent.at(-1)).not.toContain("gone back");
});

test("a new evening and a deleted campaign leave no old copies behind; the map of the point comes back", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.drawMap!(kennels);
  const g1 = gms[0].turn("A map.", "aaaaaaaa-0001");
  await table.handle(round("We move."));
  await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 2 }] });
  gms[0].turn("You moved.", "aaaaaaaa-0002");
  const mapItem = () => readState().chat.find((c: ChatItem) => c.kind === "picture");
  const file = () => path.join(root, SAGA, ...decodeURIComponent(mapItem().url.split("?")[0]).split("/").filter(Boolean));
  const moved = fs.readFileSync(file().replace(/\.svg$/, ".json"), "utf8");
  const urlBefore = mapItem().url;
  await table.handle({ type: "goBack", itemId: g1 });
  const restored = fs.readFileSync(file().replace(/\.svg$/, ".json"), "utf8");
  expect(restored).not.toBe(moved);
  expect(mapItem().url).not.toBe(urlBefore);
  // The restored map is the current one again and can be changed.
  expect((await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 1, y: 1 }] })).ok).toBe(true);

  expect(fs.existsSync(historyRoot())).toBe(true);
  await table.handle({ type: "endEvening" });
  await table.handle(start());
  expect(fs.existsSync(historyRoot())).toBe(false);
  expect(last("evening")!.points).toEqual([]);
  gms[1].turn("New evening.", "bbbbbbbb-0001");
  expect(fs.existsSync(historyRoot())).toBe(true);
  await table.handle({ type: "endEvening" });
  await table.handle({ type: "deleteCampaign", folder: SAGA });
  expect(fs.existsSync(historyRoot())).toBe(false);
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
