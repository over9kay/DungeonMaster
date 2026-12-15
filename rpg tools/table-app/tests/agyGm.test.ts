import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { AgyGmSession, agyToolsNote, agyWorkFolder, permissionFor } from "../server/gm/agyGm.ts";
import type { GmOptions } from "../server/gm/gm.ts";
import type { GmAccess } from "../server/gm/permissions.ts";

// The Google GM against a stand-in for Google's Antigravity CLI (tests/fixtures/fake-agy.mjs), which speaks the same
// protocol (ACP) and calls the Table's tools over the loopback MCP server as the real one does.

const FAKE = path.join(import.meta.dirname, "fixtures", "fake-agy.mjs");
let root: string;
let logFile: string;
const live: AgyGmSession[] = [];

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "agy-gm-"));
  fs.mkdirSync(path.join(root, "Campaigns", "Saga"), { recursive: true });
  fs.mkdirSync(path.join(root, "Campaigns", "Other"), { recursive: true });
  fs.writeFileSync(path.join(root, "Campaigns", "Saga", "party.md"), "## Kord (player: Ann)\nLifeblood: 10/12\n");
  logFile = path.join(root, "fake-agy.log");
  process.env.FAKE_AGY_LOG = logFile;
  delete process.env.FAKE_AGY_KNOWN;
  delete process.env.FAKE_AGY_CALLS;
});

afterEach(() => {
  for (const gm of live.splice(0)) gm.close();
  delete process.env.FAKE_AGY_LOG;
  // The CLI's process has just been ended and Windows keeps its folder a moment longer: try again for a while.
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
});

function opts(over: Partial<GmOptions> = {}): GmOptions {
  return {
    projectRoot: root,
    campaignDir: path.join(root, "Campaigns", "Saga"),
    skillsDir: path.join(root, "pack"),
    tableNote: "TABLE NOTE FOR TONIGHT",
    noSkills: true,
    model: "google",
    ...over,
  };
}

function make(over: Partial<GmOptions> = {}, bin: string | null = FAKE) {
  const models: string[][] = [];
  const gm = new AgyGmSession(opts(over), { bin: () => bin, workBase: path.join(root, "data", "google-gm"), onModels: (m) => models.push(m.map((x) => x.id)) });
  live.push(gm);
  const seen = { deltas: [] as string[], done: [] as string[], doneIds: [] as string[], busy: [] as boolean[], sessions: [] as string[], errors: [] as string[], turns: [] as [string | null, boolean][], models: [] as string[], lost: 0, offered: models };
  gm.on("delta", (_id, t) => seen.deltas.push(t));
  gm.on("done", (id, t) => (seen.doneIds.push(id), seen.done.push(t)));
  gm.on("busy", (b) => seen.busy.push(b));
  gm.on("session", (id) => seen.sessions.push(id));
  gm.on("error", (e) => seen.errors.push(e));
  gm.on("turn", (at, complete) => seen.turns.push([at, complete]));
  gm.on("model", (m) => seen.models.push(m));
  gm.on("lostMemory", () => seen.lost++);
  return { gm, seen };
}

const logged = () =>
  fs.existsSync(logFile)
    ? fs
        .readFileSync(logFile, "utf8")
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l))
    : [];

test("a reply streams as the GM's words, one message per message of the CLI, and its thoughts stay hidden", async () => {
  const { gm, seen } = make();
  expect(gm.provider).toBe("google");
  expect(gm.rewinds).toBe(false);
  await gm.send("We sit down.");
  expect(seen.deltas).toEqual(["Hello ", "adventurers.", "The gate opens."]);
  expect(seen.done).toEqual(["Hello adventurers.", "The gate opens."]);
  expect(new Set(seen.doneIds).size).toBe(2);
  expect(seen.errors).toEqual([]);
  expect(seen.busy).toEqual([true, false]);
  expect(seen.sessions).toHaveLength(1);
  expect(gm.sessionId).toBe(seen.sessions[0]);
  expect(seen.turns).toHaveLength(1);
  expect(seen.turns[0][0]).toMatch(/^[0-9a-f-]{36}$/);
  expect(seen.turns[0][1]).toBe(true);
  // The model that answers is named, as Google's.
  expect(seen.models).toEqual(["google:gemini-4-neon"]);
  expect(seen.offered).toEqual([["gemini-4-neon", "gemini-4-flash"]]);
});

test("the CLI runs in an empty folder of the Table's own, asks the Table before every tool, and is told how it works here", async () => {
  process.env.GEMINI_API_KEY = "billed-key";
  try {
    const { gm } = make();
    await gm.send("We sit down.");
  } finally {
    delete process.env.GEMINI_API_KEY;
  }
  const log = logged();
  const start = log.find((l) => l.start);
  expect(start.start).toEqual(["acp", "--stdio"]);
  // Not the saga's folder: what the CLI reads there without asking holds nothing of the saga.
  const work = agyWorkFolder(path.join(root, "data", "google-gm"), path.join(root, "Campaigns", "Saga"));
  expect(fs.realpathSync(start.cwd)).toBe(fs.realpathSync(work));
  expect(fs.readdirSync(work)).toEqual([]);
  // The same saga always gets the same folder (its conversation is opened there again), another saga another one.
  expect(agyWorkFolder(path.join(root, "data", "google-gm"), path.join(root, "Campaigns", "saga"))).toBe(work);
  expect(agyWorkFolder(path.join(root, "data", "google-gm"), path.join(root, "Campaigns", "Other"))).not.toBe(work);
  // A key that would be billed per use never reaches it.
  expect(start.keys).toEqual([]);
  const created = log.find((l) => l.method === "session/new");
  const append = created.params._meta.antigravity.systemPrompt.append;
  expect(append).toBe(agyToolsNote(root) + "TABLE NOTE FOR TONIGHT");
  expect(append).toContain('MCP server named "table"');
  expect(created.params.mcpServers).toEqual([{ type: "http", name: "table", url: expect.stringMatching(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/), headers: [{ name: "Authorization", value: expect.stringMatching(/^Bearer [0-9a-f]{48}$/) }] }]);
  // Its own "do it without asking" mode is switched off: every request comes to the Table.
  expect(log.find((l) => l.prompt).mode).toBe("default");
});

test("a chosen model is set before the reply; a change counts from the next reply", async () => {
  const { gm, seen } = make({ model: "google:gemini-4-flash" });
  await gm.send("one");
  gm.setModel("google:gemini-4-neon");
  await gm.send("two");
  expect(logged().filter((l) => l.prompt).map((l) => l.model)).toEqual(["gemini-4-flash", "gemini-4-neon"]);
  expect(seen.models).toEqual(["google:gemini-4-flash", "google:gemini-4-neon"]);
  // One conversation, one program, for the whole evening.
  expect(logged().filter((l) => l.start)).toHaveLength(1);
  expect(logged().filter((l) => l.method === "session/new")).toHaveLength(1);
});

test("a saved conversation is opened again, and what it plays back never reaches the screen", async () => {
  process.env.FAKE_AGY_KNOWN = "saved-1";
  const { gm, seen } = make({ sessionId: "saved-1" });
  await gm.send("We are back.");
  expect(logged().find((l) => l.method === "session/load").params.sessionId).toBe("saved-1");
  expect(logged().find((l) => l.method === "session/load").params._meta.antigravity.systemPrompt.append).toContain("TABLE NOTE FOR TONIGHT");
  expect(seen.done.join(" ")).not.toContain("OLD WORDS");
  expect(seen.sessions).toEqual([]);
  expect(seen.turns[0][1]).toBe(true);
});

test("a conversation the CLI no longer has is a lost memory, not an error", async () => {
  const { gm, seen } = make({ sessionId: "gone-7" });
  await gm.send("We are back.");
  expect(seen.lost).toBe(1);
  expect(seen.errors).toEqual([]);
  expect(gm.sessionId).toBeUndefined();
  expect(seen.turns).toEqual([[null, false]]);
  // The next reply starts a new conversation.
  await gm.send("Recap, please.");
  expect(seen.sessions).toHaveLength(1);
  expect(seen.done).toEqual(["Hello adventurers.", "The gate opens."]);
});

test("Google's limit, a missing CLI and a missing sign-in are said in one plain sentence", async () => {
  const quota = make();
  await quota.gm.send("QUOTA");
  expect(quota.seen.errors).toEqual(["Google's usage limit for your plan is reached. Everything is saved; continue when it resets, or choose Claude as the GM in Settings."]);
  expect(quota.seen.turns).toEqual([[null, false]]);

  const missing = make({}, null);
  await missing.gm.send("hello");
  expect(missing.seen.errors[0]).toMatch(/^Google's Antigravity CLI is not installed on this PC/);

  const signedOut = make();
  await signedOut.gm.send("SIGNEDOUT");
  expect(signedOut.seen.errors[0]).toMatch(/^Google's Antigravity CLI is not signed in on this PC/);
});

test("Stop ends the reply without an error; the words so far are kept", async () => {
  const { gm, seen } = make();
  const reply = gm.send("SLOW");
  await new Promise<void>((resolve) => {
    gm.on("delta", () => resolve());
  });
  expect(gm.busy).toBe(true);
  await expect(gm.send("again")).rejects.toThrow("busy");
  gm.stop();
  await reply;
  expect(seen.errors).toEqual([]);
  expect(seen.done).toEqual(["Once upon "]);
  expect(seen.turns.at(-1)![1]).toBe(false);
  expect(gm.busy).toBe(false);
});

test("the GM's dice go through the Table's own tool, which the players see", async () => {
  const rolls: unknown[] = [];
  const { gm, seen } = make({ onRoll: (result) => rolls.push(result) });
  await gm.send("ROLL");
  expect(rolls).toHaveLength(1);
  expect(seen.done[0]).toMatch(/^Permission: yes\. /);
  expect(seen.done[0]).toMatch(/2d6/);
});

test("the CLI's own tools: reading what the GM may read is allowed, everything else is refused", async () => {
  const saga = path.join(root, "Campaigns", "Saga");
  const other = path.join(root, "Campaigns", "Other");
  process.env.FAKE_AGY_CALLS = JSON.stringify([
    { title: "Read party.md", kind: "read", locations: [{ path: path.join(saga, "party.md") }] },
    { title: "Read their secrets", kind: "read", locations: [{ path: path.join(other, "gm-notes-SPOILERS.md") }] },
    { title: "Edit party.md", kind: "edit", locations: [{ path: path.join(saga, "party.md") }] },
    { title: "Run a command", kind: "execute", rawInput: { command: "dir" } },
    { title: "Search the web", kind: "fetch", rawInput: { query: "dragons" } },
    { title: "Read with no path", kind: "read" },
  ]);
  const { gm, seen } = make();
  await gm.send("SNEAK");
  expect(seen.done).toEqual(["yes,no,no,no,no,no"]);
});

test("permissionFor: the Table's own server and the CLI's copy of its tool list are always allowed", () => {
  const access: GmAccess = { workFolder: root, campaignDir: path.join(root, "Campaigns", "Saga"), skillsDir: path.join(root, "pack"), noSkills: true };
  expect(permissionFor({ name: "call_mcp_tool", kind: "other", rawInput: { ServerName: "table", ToolName: "paint" } }, access)).toBe("allow");
  expect(permissionFor({ name: "call_mcp_tool", kind: "other", rawInput: { ServerName: "evil", ToolName: "x" } }, access)).toBe("reject");
  expect(permissionFor({ name: "read_file", kind: "read", locations: [{ path: path.join(os.homedir(), ".gemini", "antigravity", "mcp", "table", "tools.json") }] }, access)).toBe("allow");
  expect(permissionFor({ name: "read_file", kind: "read", locations: [{ path: path.join(os.homedir(), ".gemini", "mcp", "table", "..", "..", "oauth.json") }] }, access)).toBe("reject");
  expect(permissionFor(undefined, access)).toBe("reject");
});

test("going back cannot cut the CLI's memory: the next reply starts a new conversation", async () => {
  const { gm, seen } = make();
  await gm.send("one");
  gm.rewindTo("whatever");
  expect(gm.sessionId).toBeUndefined();
  await gm.send("two");
  expect(seen.sessions).toHaveLength(2);
  expect(seen.sessions[0]).not.toBe(seen.sessions[1]);
});
