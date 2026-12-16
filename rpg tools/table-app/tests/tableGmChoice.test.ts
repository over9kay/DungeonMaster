import fs from "node:fs";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmSession } from "../server/gm/gm.ts";
import { GmModels } from "../server/gm/models.ts";
import { Table } from "../server/table.ts";
import type { ClientMsg } from "../shared/protocol.ts";
import { FakeGm, gms, last, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";

// Choosing which AI plays the Game Master: Claude, Google or ChatGPT, also in the middle of an evening.

beforeEach(resetTable);

const round = (text: string): ClientMsg => ({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text }] });
const readState = () => JSON.parse(fs.readFileSync(path.join(root, SAGA, "table-state.json"), "utf8"));
const notices = () => sent.flatMap((m) => (m.type === "notice" && m.item.kind === "notice" ? [m.item.text] : []));
const RECAP = /your memory of our last evening is not available here/;

function makeTable(chosen: string | null = null, skill: "backup" | "installed" = "backup") {
  const models = new GmModels({ chosen });
  models.setList([{ value: "default", displayName: "Default" }, { value: "opus", displayName: "Opus" }]);
  models.setGoogle({ installed: true, ready: true, models: [{ id: "gemini-4-neon", name: "Gemini 4 Neon" }] });
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    gmSkill: () => (skill === "backup" ? { from: "backup", text: "THE SKILL" } : { from: "installed" }),
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    models,
  });
  return { table, models };
}

test("Google takes over in the middle of an evening: the story stays, its memory starts with a recap", async () => {
  const { table } = makeTable();
  await table.handle(start());
  expect(gms[0].provider).toBe("claude");
  gms[0].emit("session", "claude-session-1");
  gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  // (The first chat line is the Table's note that the GM plays from its backup copy of the skill.)
  expect(last("points")!.points).toEqual([2]);

  await table.handle({ type: "setModel", model: "google:gemini-4-neon" });
  expect(gms).toHaveLength(2);
  expect(gms[0].stopped).toBe(1);
  expect(gms[0].closed).toBe(1);
  expect(gms[1].provider).toBe("google");
  expect(gms[1].opts.model).toBe("google:gemini-4-neon");
  expect(gms[1].opts.sessionId).toBeUndefined();
  expect(gms[1].opts.tableNote).toBe(gms[0].opts.tableNote);
  expect(notices().at(-1)).toMatch(/^The Game Master is now played by Google's Gemini\. It has no memory of this evening yet/);
  // The points to go back to belonged to Claude's memory.
  expect(last("points")!.points).toEqual([]);
  expect(readState().sessionId).toBeNull();
  expect(last("model")!.model!.chosen).toBe("google:gemini-4-neon");

  // The old GM's words no longer reach the table.
  gms[0].emit("done", "late", "Claude, too late.");
  expect(last("evening")?.chat.some((c) => c.kind === "gm" && c.text === "Claude, too late.") ?? false).toBe(false);

  await table.handle(round("We go in."));
  expect(gms[1].sent).toHaveLength(1);
  expect(gms[1].sent[0]).toMatch(RECAP);
  expect(gms[1].sent[0]).toContain("Bear: We go in.");
  gms[1].emit("session", "google-session-1");
  expect(readState()).toMatchObject({ sessionId: "google-session-1", gmProvider: "google" });
  gms[1].turn("Recap, and the hall beyond the gate.", "bbbbbbbb-0001");
  // Once Google has answered, the next round is plain again.
  await table.handle(round("We look around."));
  expect(gms[1].sent[1]).not.toMatch(RECAP);

  // Back to Claude: the same again, the other way.
  await table.handle({ type: "setModel", model: "opus" });
  expect(gms[2].provider).toBe("claude");
  expect(gms[2].opts.sessionId).toBeUndefined();
  expect(readState().gmProvider).toBeUndefined();
});

test("another model of the same AI keeps the conversation", async () => {
  const { table } = makeTable("google");
  await table.handle(start());
  await table.handle({ type: "setModel", model: "google:gemini-4-neon" });
  expect(gms).toHaveLength(1);
  expect(gms[0].models).toEqual(["google:gemini-4-neon"]);
});

test("the AI is not changed while the GM is answering", async () => {
  const { table } = makeTable();
  await table.handle(start());
  gms[0].busy = true;
  await table.handle({ type: "setModel", model: "google" });
  expect(gms).toHaveLength(1);
  expect(notices().at(-1)).toMatch(/^The GM is still answering/);
  expect(last("model")!.model!.chosen).toBe("default");
});

test("an evening saved by Claude and resumed with Google opens with a recap; one saved by Google goes on", async () => {
  const first = makeTable();
  await first.table.handle(start());
  gms[0].emit("session", "claude-session-1");
  gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  await first.table.handle({ type: "endEvening" });

  const second = makeTable("google");
  sent.length = 0;
  await second.table.handle(start({ resume: true }));
  expect(gms[1].provider).toBe("google");
  expect(gms[1].opts.sessionId).toBeUndefined();
  expect(gms[1].sent[0]).toMatch(RECAP);
  expect(notices()).toContainEqual(expect.stringMatching(/^The Game Master is now played by Google's Gemini/));
  expect(last("evening")!.points).toEqual([]);
  gms[1].emit("session", "google-session-9");
  gms[1].turn("Where were we.", "bbbbbbbb-0001");
  await second.table.handle({ type: "endEvening" });

  const third = makeTable("google");
  await third.table.handle(start({ resume: true }));
  expect(gms[2].opts.sessionId).toBe("google-session-9");
  expect(gms[2].sent[0]).not.toMatch(RECAP);
});

test("going back with Google, which cannot cut its memory: files and chat go back, and it starts afresh with a recap", async () => {
  const { table } = makeTable("google");
  await table.handle(start());
  gms[0].emit("session", "google-session-1");
  const g1 = gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  await table.handle(round("I kick the gate in."));
  gms[0].turn("The gate falls on you.", "aaaaaaaa-0002");
  expect(last("points")!.points).toEqual([2, 4]);

  await table.handle({ type: "goBack", itemId: g1 });
  expect(gms[0].rewound).toEqual(["aaaaaaaa-0001"]);
  // The conversation is dropped, the point stays.
  expect(readState().sessionId).toBeNull();
  expect(last("evening")!.points).toEqual([2]);
  await table.handle(round("I knock politely."));
  const prompt = gms[0].sent.at(-1)!;
  expect(prompt).toMatch(RECAP);
  expect(prompt).toMatch(/gone back in time/);
  expect(prompt).toContain("Bear: I knock politely.");
});

test("Google cannot play from a skill installed for Claude", async () => {
  const { table } = makeTable("google", "installed");
  await table.handle(start());
  expect(gms).toHaveLength(0);
  expect(notices().at(-1)).toMatch(/^Google's Gemini cannot play the Game Master with the instructions on this PC/);
});

test("nor take over an evening that Claude plays from such a skill", async () => {
  const { table } = makeTable(null, "installed");
  await table.handle(start());
  expect(gms).toHaveLength(1);
  await table.handle({ type: "setModel", model: "google:gemini-4-neon" });
  expect(gms).toHaveLength(1);
  expect(gms[0].stopped).toBe(0);
  expect(notices().at(-1)).toMatch(/^Google's Gemini cannot play the Game Master with the instructions on this PC .* Keep Claude as the GM tonight\.$/);
  expect(last("model")!.model!.chosen).toBe("default");
  // Another Claude model is still fine.
  await table.handle({ type: "setModel", model: "opus" });
  expect(gms[0].models).toEqual(["opus"]);
});

test("the whole way round: a Google GM on the stand-in CLI plays at the Table, and its dice show on screen", async () => {
  const { AgyGmSession } = await import("../server/gm/agyGm.ts");
  const FAKE = path.join(import.meta.dirname, "fixtures", "fake-agy.mjs");
  const models = new GmModels({ chosen: "google" });
  models.setGoogle({ installed: true, ready: true, models: [] });
  const live: InstanceType<typeof AgyGmSession>[] = [];
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    gmSkill: () => ({ from: "backup", text: "THE SKILL" }),
    makeGm: (opts) => {
      const gm = new AgyGmSession(opts, { bin: () => FAKE, workBase: path.join(root, "google-gm"), onModels: (m) => models.setGoogleModels(m) });
      live.push(gm);
      return gm;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    models,
  });
  try {
    await table.handle(start());
    const opening = readState().chat.filter((c: { kind: string }) => c.kind === "gm").map((c: { text: string }) => c.text);
    expect(opening).toEqual(["Hello adventurers.", "The gate opens."]);
    expect(readState()).toMatchObject({ gmProvider: "google", sessionId: expect.stringMatching(/^sess-1-/) });
    // The models the CLI named are on the menu now.
    expect(models.info().options.filter((o) => o.group === "Google").map((o) => o.id)).toEqual(["google", "google:gemini-4-neon", "google:gemini-4-flash"]);
    await table.handle(round("ROLL for the orc"));
    expect(sent.some((m) => m.type === "notice" && m.item.kind === "roll")).toBe(true);
    const said = sent.flatMap((m) => (m.type === "gmDone" ? [m.text] : []));
    expect(said.at(-1)).toMatch(/^Permission: yes\. .*2d6/);
  } finally {
    await table.handle({ type: "endEvening" });
    for (const gm of live) gm.close();
  }
});

test("the whole way round: a ChatGPT GM on the stand-in Codex plays at the Table, shows its dice, and goes back", async () => {
  const { CodexGmSession } = await import("../server/gm/codexGm.ts");
  const FAKE = path.join(import.meta.dirname, "fixtures", "fake-codex.mjs");
  const logFile = path.join(root, "fake-codex.log");
  process.env.FAKE_CODEX_LOG = logFile;
  const models = new GmModels({ chosen: "chatgpt" });
  models.setChatgpt({ installed: true, ready: true, models: [] });
  const live: InstanceType<typeof CodexGmSession>[] = [];
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    gmSkill: () => ({ from: "backup", text: "THE SKILL" }),
    makeGm: (opts) => {
      const gm = new CodexGmSession(opts, { bin: () => FAKE, workBase: path.join(root, "chatgpt-gm"), onModels: (m) => models.setOtherModels("chatgpt", m) });
      live.push(gm);
      return gm;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    models,
  });
  const logged = () => fs.readFileSync(logFile, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  try {
    await table.handle(start());
    const opening = readState().chat.filter((c: { kind: string }) => c.kind === "gm");
    expect(opening.map((c: { text: string }) => c.text)).toEqual(["Hello adventurers.", "The gate opens."]);
    expect(readState()).toMatchObject({ gmProvider: "chatgpt", sessionId: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    // The GM was given the Table's notes (with the skill) as its instructions for the conversation.
    expect(logged().find((l) => l.method === "thread/start").params.developerInstructions).toContain("THE SKILL");
    // The models Codex named are on the menu now.
    expect(models.info().options.filter((o) => o.group === "ChatGPT").map((o) => o.id)).toEqual(["chatgpt", "chatgpt:gpt-test-large", "chatgpt:gpt-test-small"]);
    await table.handle(round("ROLL for the orc"));
    expect(sent.some((m) => m.type === "notice" && m.item.kind === "roll")).toBe(true);
    const said = sent.flatMap((m) => (m.type === "gmDone" ? [m.text] : []));
    expect(said.at(-1)).toMatch(/^The dice: .*2d6/);
    const rollTurn = logged().filter((l) => l.turn !== undefined).at(-1).turnId;

    // Back to the end of the opening: Codex's memory is cut back there too, before its next reply.
    await table.handle({ type: "goBack", itemId: opening.at(-1).id });
    await table.handle(round("We go in."));
    expect(logged().filter((l) => l.method === "thread/revert").map((l) => l.params.beforeTurnId)).toEqual([rollTurn]);
    expect(logged().filter((l) => l.turn !== undefined).at(-1).turns).toHaveLength(2);
  } finally {
    await table.handle({ type: "endEvening" });
    for (const gm of live) gm.close();
    delete process.env.FAKE_CODEX_LOG;
  }
});

test("when Claude's limit is reached, the players are told which other AI can play on (ChatGPT too)", async () => {
  const { table, models } = makeTable();
  models.setChatgpt({ installed: true, ready: true, models: [{ id: "gpt-test-large", name: "GPT Test Large" }] });
  await table.handle(start());
  gms[0].emit("error", "The Claude usage limit is reached. Everything is saved; continue when the limit resets.");
  expect(notices().at(-1)).toBe("The Claude usage limit is reached. Everything is saved; continue when the limit resets. Or choose a Google model or a ChatGPT model in the GM menu under Settings to play on now; it starts with a short recap.");
  // With only ChatGPT ready, only ChatGPT is named.
  models.setGoogle({ installed: false, ready: false, models: [] });
  gms[0].emit("error", "The Claude usage limit is reached. Everything is saved; continue when the limit resets.");
  expect(notices().at(-1)).toMatch(/Or choose a ChatGPT model in the GM menu/);
});

test("when Claude's limit is reached and Google is ready, the players are told they can play on with Google", async () => {
  const { table } = makeTable();
  await table.handle(start());
  gms[0].emit("error", "The Claude usage limit is reached. Everything is saved; continue when the limit resets.");
  expect(notices().at(-1)).toBe("The Claude usage limit is reached. Everything is saved; continue when the limit resets. Or choose a Google model in the GM menu under Settings to play on now; it starts with a short recap.");
  gms[0].emit("error", "The GM could not answer: something else");
  expect(notices().at(-1)).toBe("The GM could not answer: something else");
});
