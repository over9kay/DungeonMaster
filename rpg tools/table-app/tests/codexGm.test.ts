import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { agyWorkFolder } from "../server/gm/agyGm.ts";
import { CodexGmSession, codexToolsNote, type CodexGmDeps } from "../server/gm/codexGm.ts";
import type { GmOptions } from "../server/gm/gm.ts";

// The ChatGPT GM against a stand-in for OpenAI's Codex (tests/fixtures/fake-codex.mjs), which speaks the same protocol
// as `codex app-server` and calls the Table's tools over the loopback MCP server as the real one does.

const FAKE = path.join(import.meta.dirname, "fixtures", "fake-codex.mjs");
const FAKE_ENV = ["FAKE_CODEX_LOG", "FAKE_CODEX_KNOWN", "FAKE_CODEX_EFFORT", "FAKE_CODEX_ACCOUNT", "FAKE_CODEX_PLAN", "OPENAI_API_KEY"];
let root: string;
let logFile: string;
const live: CodexGmSession[] = [];

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "codex-gm-"));
  fs.mkdirSync(path.join(root, "Campaigns", "Saga"), { recursive: true });
  fs.writeFileSync(path.join(root, "Campaigns", "Saga", "party.md"), "## Kord (player: Ann)\nLifeblood: 10/12\n");
  logFile = path.join(root, "fake-codex.log");
  for (const k of FAKE_ENV) delete process.env[k];
  process.env.FAKE_CODEX_LOG = logFile;
});

afterEach(() => {
  for (const gm of live.splice(0)) gm.close();
  for (const k of FAKE_ENV) delete process.env[k];
  // Codex's process has just been ended and Windows keeps its folder a moment longer: try again for a while.
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
});

const workBase = () => path.join(root, "data", "chatgpt-gm");

function opts(over: Partial<GmOptions> = {}): GmOptions {
  return {
    projectRoot: root,
    campaignDir: path.join(root, "Campaigns", "Saga"),
    skillsDir: path.join(root, "pack"),
    tableNote: "TABLE NOTE FOR TONIGHT",
    noSkills: true,
    model: "chatgpt",
    ...over,
  };
}

function make(over: Partial<GmOptions> = {}, bin: string | null = FAKE, more: Partial<CodexGmDeps> = {}) {
  const offered: string[][] = [];
  const gm = new CodexGmSession(opts(over), { bin: () => bin, workBase: workBase(), onModels: (m) => offered.push(m.map((x) => x.id)), ...more });
  live.push(gm);
  const seen = { deltas: [] as string[], done: [] as string[], doneIds: [] as string[], busy: [] as boolean[], sessions: [] as string[], errors: [] as string[], turns: [] as [string | null, boolean][], models: [] as string[], lost: 0, offered };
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

const logged = (): any[] =>
  fs.existsSync(logFile)
    ? fs
        .readFileSync(logFile, "utf8")
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l))
    : [];
const sent = (method: string) => logged().filter((l) => l.method === method);
const turnsSent = () => logged().filter((l) => l.turn !== undefined);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test("a reply streams as the GM's words, one message per message of Codex, and its thinking stays hidden", async () => {
  const { gm, seen } = make();
  expect(gm.provider).toBe("chatgpt");
  expect(gm.rewinds).toBe(true);
  await gm.send("We sit down.");
  expect(seen.deltas).toEqual(["Hello ", "adventurers.", "The gate ", "opens."]);
  expect(seen.done).toEqual(["Hello adventurers.", "The gate opens."]);
  expect(new Set(seen.doneIds).size).toBe(2);
  expect(seen.errors).toEqual([]);
  expect(seen.busy).toEqual([true, false]);
  expect(seen.sessions).toHaveLength(1);
  expect(seen.sessions[0]).toMatch(UUID);
  expect(gm.sessionId).toBe(seen.sessions[0]);
  // The point to go back to is Codex's own turn.
  expect(seen.turns).toEqual([[turnsSent()[0].turnId, true]]);
  expect(seen.turns[0][0]).toMatch(UUID);
  // The model that answers is named, as ChatGPT's; the menu is offered the models of the sign-in (not the hidden one).
  expect(seen.models).toEqual(["chatgpt:gpt-test-large"]);
  expect(seen.offered).toEqual([["gpt-test-large", "gpt-test-small"]]);
});

test("Codex runs in an empty folder of the Table's own, without a billed key, with only the Table's tools, and is told how it works here", async () => {
  process.env.OPENAI_API_KEY = "billed-key";
  const { gm } = make();
  await gm.send("We sit down.");
  const log = logged();
  const start = log.find((l) => l.start);
  expect(start.start).toEqual(["app-server"]);
  // A key that would be billed per use never reaches it.
  expect(start.keys).toEqual([]);
  // Not the saga's folder: what Codex reads there by itself holds nothing of the saga. Only the Table's note of which
  // notes each conversation was given lies there.
  const work = agyWorkFolder(workBase(), path.join(root, "Campaigns", "Saga"));
  expect(fs.realpathSync(start.cwd)).toBe(fs.realpathSync(work));
  expect(fs.readdirSync(work)).toEqual(["notes.json"]);
  // Codex's own way of speaking: no "jsonrpc" field; the Table names itself.
  expect(log.filter((l) => l.method).every((l) => l.jsonrpc === null)).toBe(true);
  expect(sent("initialize")[0].params.clientInfo.name).toBe("the_table");
  expect(sent("initialized")).toHaveLength(1);
  const started = sent("thread/start")[0].params;
  expect(started.baseInstructions).toBe(codexToolsNote(root));
  expect(started.baseInstructions).toContain('MCP server named "table"');
  expect(started.developerInstructions).toBe("TABLE NOTE FOR TONIGHT");
  expect(started.approvalPolicy).toBe("untrusted");
  expect(started.sandbox).toBe("read-only");
  // The usual model: none is asked for.
  expect(started.model).toBeUndefined();
  // The owner's own MCP servers are off for this conversation; the Table's tools are on, and need no asking.
  expect(started.config.mcp_servers).toEqual({
    github: { enabled: false },
    notes: { enabled: false },
    table: {
      url: expect.stringMatching(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/),
      http_headers: { Authorization: expect.stringMatching(/^Bearer [0-9a-f]{48}$/) },
      default_tools_approval_mode: "approve",
      required: true,
      startup_timeout_sec: 30,
      tool_timeout_sec: 600,
    },
  });
  // Commands, the web, its own pictures, plugins, apps, skills and memories are off.
  for (const f of ["shell_tool", "unified_exec", "image_generation", "apps", "plugins", "memories", "browser_use", "computer_use"]) expect(started.config.features[f], f).toBe(false);
  expect(started.config.web_search).toBe("disabled");
  expect(started.config.project_doc_max_bytes).toBe(0);
  expect(started.config.skills).toEqual({ include_instructions: false, bundled: { enabled: false } });
  // So the owner knows the conversation in the Codex app.
  expect(sent("thread/name/set")[0].params).toEqual({ threadId: gm.sessionId, name: "The Table: Game Master" });
  // The players' words, as they were sent.
  expect(sent("turn/start")[0].params.input).toEqual([{ type: "text", text: "We sit down.", text_elements: [] }]);
});

test("a chosen model is asked for, and a change counts from the next reply; one conversation and one program for the evening", async () => {
  const { gm, seen } = make({ model: "chatgpt:gpt-test-small" });
  await gm.send("one");
  gm.setModel("chatgpt:gpt-test-large");
  await gm.send("two");
  expect(sent("thread/start")[0].params.model).toBe("gpt-test-small");
  expect(turnsSent().map((t) => t.model)).toEqual(["gpt-test-small", "gpt-test-large"]);
  // Asked for only when it differs from the one the conversation answers with.
  expect(sent("turn/start").map((t) => t.params.model)).toEqual([undefined, "gpt-test-large"]);
  expect(seen.models).toEqual(["chatgpt:gpt-test-small", "chatgpt:gpt-test-large"]);
  expect(logged().filter((l) => l.start)).toHaveLength(1);
  expect(sent("thread/start")).toHaveLength(1);
});

test("after another model, choosing the usual one again asks for it by name (a model asked for stays the conversation's)", async () => {
  const { gm } = make();
  await gm.send("one");
  gm.setModel("chatgpt:gpt-test-small");
  await gm.send("two");
  gm.setModel("chatgpt");
  await gm.send("three");
  expect(sent("turn/start").map((t) => t.params.model)).toEqual([undefined, "gpt-test-small", "gpt-test-large"]);
  expect(turnsSent().map((t) => t.model)).toEqual(["gpt-test-large", "gpt-test-small", "gpt-test-large"]);
});

test("a slow thinking effort set for programming is turned down at the table; any other is left as it is", async () => {
  process.env.FAKE_CODEX_EFFORT = "xhigh";
  const slow = make();
  await slow.gm.send("one");
  expect(turnsSent().at(-1).effort).toBe("medium");
  slow.gm.close();

  process.env.FAKE_CODEX_EFFORT = "low";
  const quick = make();
  await quick.gm.send("two");
  expect(turnsSent().at(-1).effort).toBeNull();
});

test("a saved conversation is opened again; tonight's notes are added when they differ from the ones it has", async () => {
  const first = make();
  await first.gm.send("First evening.");
  const id = first.gm.sessionId!;
  first.gm.close();
  process.env.FAKE_CODEX_KNOWN = JSON.stringify({ [id]: [] });

  // The same notes: opened again as it is.
  const same = make({ sessionId: id });
  await same.gm.send("We are back.");
  const resumed = sent("thread/resume");
  expect(resumed).toHaveLength(1);
  expect(resumed[0].params.threadId).toBe(id);
  expect(resumed[0].params.excludeTurns).toBe(true);
  expect(resumed[0].params.config.mcp_servers.table.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/);
  expect(sent("thread/inject_items")).toEqual([]);
  expect(same.seen.sessions).toEqual([]);
  expect(same.seen.done).toEqual(["Hello adventurers.", "The gate opens."]);
  same.gm.close();

  // Other notes tonight (a new player, another game): they are added to the conversation as the newest.
  const other = make({ sessionId: id, tableNote: "ANOTHER NOTE" });
  await other.gm.send("Another evening.");
  const injected = sent("thread/inject_items");
  expect(injected).toHaveLength(1);
  expect(injected[0].params.threadId).toBe(id);
  const item = injected[0].params.items[0];
  expect(item.type).toBe("message");
  expect(item.role).toBe("developer");
  expect(item.content[0].type).toBe("input_text");
  expect(item.content[0].text).toMatch(/^The Table's notes for this evening\. They take the place of the notes given before\./);
  expect(item.content[0].text).toContain("ANOTHER NOTE");
  other.gm.close();

  // Given once: the next evening with these notes adds nothing.
  const again = make({ sessionId: id, tableNote: "ANOTHER NOTE" });
  await again.gm.send("And again.");
  expect(sent("thread/inject_items")).toHaveLength(1);
});

test("a conversation Codex no longer has (or a garbled one) is a lost memory, not an error", async () => {
  for (const gone of [randomUUID(), "not-a-conversation"]) {
    const { gm, seen } = make({ sessionId: gone });
    await gm.send("We are back.");
    expect(seen.lost).toBe(1);
    expect(seen.errors).toEqual([]);
    expect(gm.sessionId).toBeUndefined();
    expect(seen.turns).toEqual([[null, false]]);
    // The next reply starts a new conversation.
    await gm.send("Recap, please.");
    expect(seen.sessions).toHaveLength(1);
    expect(seen.done).toEqual(["Hello adventurers.", "The gate opens."]);
    gm.close();
  }
});

test("going back cuts the conversation back to that reply: every later one is taken out of it", async () => {
  const { gm, seen } = make();
  await gm.send("one");
  await gm.send("two");
  await gm.send("three");
  const [t1, t2] = seen.turns.map(([at]) => at!);
  gm.rewindTo(t1);
  await gm.send("four");
  expect(sent("thread/revert").map((r) => r.params)).toEqual([{ threadId: gm.sessionId, beforeTurnId: t2 }]);
  // What Codex has of the conversation when it answers: the first reply and this one.
  const four = turnsSent().at(-1);
  expect(four.turns).toEqual([t1, four.turnId]);
  // Cut once: the reply after that goes on from there.
  await gm.send("five");
  expect(sent("thread/revert")).toHaveLength(1);
  expect(turnsSent().at(-1).turns).toHaveLength(3);
  // Never while it answers.
  const slow = gm.send("SLOW");
  await new Promise<void>((resolve) => gm.once("delta", () => resolve()));
  expect(() => gm.rewindTo(t1)).toThrow("busy");
  gm.stop();
  await slow;
});

test("after a restart the conversation is cut back to where the saga was saved; a point it does not have is a lost memory", async () => {
  const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
  const saved = randomUUID();
  process.env.FAKE_CODEX_KNOWN = JSON.stringify({ [saved]: [a, b, c] });
  const cut = make({ sessionId: saved, resumeAt: a });
  await cut.gm.send("We are back.");
  expect(sent("thread/revert").map((r) => r.params)).toEqual([{ threadId: saved, beforeTurnId: b }]);
  expect(turnsSent().at(-1).turns).toEqual([a, turnsSent().at(-1).turnId]);
  cut.gm.close();

  // Saved at its last reply: nothing to cut.
  fs.rmSync(logFile, { force: true });
  const whole = make({ sessionId: saved, resumeAt: c });
  await whole.gm.send("We are back.");
  expect(sent("thread/revert")).toEqual([]);
  expect(whole.seen.errors).toEqual([]);
  whole.gm.close();

  const unknown = make({ sessionId: saved, resumeAt: randomUUID() });
  await unknown.gm.send("We are back.");
  expect(unknown.seen.lost).toBe(1);
  expect(unknown.seen.errors).toEqual([]);
  expect(unknown.gm.sessionId).toBeUndefined();
});

test("ChatGPT's limit, a missing Codex, a missing sign-in and a model not on the plan are said in one plain sentence", async () => {
  const limit = make();
  await limit.gm.send("LIMIT");
  expect(limit.seen.errors).toEqual(["ChatGPT's usage limit for your plan is reached. Everything is saved; continue when it resets, or choose another GM in Settings."]);
  expect(limit.seen.turns).toEqual([[null, false]]);

  const missing = make({}, null);
  await missing.gm.send("hello");
  expect(missing.seen.errors[0]).toMatch(/^OpenAI's Codex is not installed on this PC/);
  expect(missing.seen.turns).toEqual([[null, false]]);

  const signedOut = make();
  await signedOut.gm.send("SIGNEDOUT");
  expect(signedOut.seen.errors[0]).toMatch(/^Codex is not signed in with ChatGPT on this PC/);

  const noModel = make();
  await noModel.gm.send("NOMODEL");
  expect(noModel.seen.errors[0]).toMatch(/^That ChatGPT model is not available on your plan/);
});

test("Stop ends the reply without an error; the words so far are kept", async () => {
  const { gm, seen } = make();
  const reply = gm.send("SLOW");
  await new Promise<void>((resolve) => gm.once("delta", () => resolve()));
  expect(gm.busy).toBe(true);
  await expect(gm.send("again")).rejects.toThrow("busy");
  gm.stop();
  await reply;
  expect(sent("turn/interrupt").length).toBeGreaterThanOrEqual(1);
  expect(seen.errors).toEqual([]);
  expect(seen.done).toEqual(["Once upon "]);
  expect(seen.turns.at(-1)![1]).toBe(false);
  expect(gm.busy).toBe(false);
});

test("a Codex that does not stop when asked is ended: the reply ends as stopped, and the next one starts it again", async () => {
  const { gm, seen } = make({}, FAKE, { stopGraceMs: 200 });
  await gm.send("We sit down.");
  process.env.FAKE_CODEX_KNOWN = JSON.stringify({ [gm.sessionId!]: [] });
  const reply = gm.send("STUCK");
  await new Promise<void>((resolve) => gm.once("delta", () => resolve()));
  gm.stop();
  await reply;
  expect(seen.errors).toEqual([]);
  expect(seen.done.at(-1)).toBe("Stuck ");
  expect(seen.turns.at(-1)![1]).toBe(false);
  expect(gm.busy).toBe(false);
  await gm.send("Go on.");
  expect(logged().filter((l) => l.start)).toHaveLength(2);
  expect(sent("thread/resume").map((r) => r.params.threadId)).toEqual([gm.sessionId]);
  expect(seen.done.at(-1)).toBe("The gate opens.");
});

test("the GM's dice go through the Table's own tool, which the players see", async () => {
  const rolls: unknown[] = [];
  const { gm, seen } = make({ onRoll: (result) => rolls.push(result) });
  await gm.send("ROLL");
  expect(rolls).toHaveLength(1);
  expect(seen.done[0]).toMatch(/^The dice: /);
  expect(seen.done[0]).toMatch(/2d6/);
});

test("whatever Codex asks permission for is refused; only a question about the Table's own tools is answered yes", async () => {
  const { gm, seen } = make();
  await gm.send("ASK");
  const answers = seen.done[0].split(" | ").map((a) => JSON.parse(a));
  expect(answers).toEqual([
    { decision: "decline" },
    { decision: "decline" },
    { permissions: {}, scope: "turn" },
    { decision: { denied: { rejection: "Not at this table." } } },
    { action: "accept", content: {}, _meta: null },
    { action: "decline", content: null, _meta: null },
    { contentItems: [{ type: "inputText", text: "That tool is not available at this table." }], success: false },
  ]);
});

test("a message that arrives whole is shown too, and a reply without words leaves no point to go back to", async () => {
  const { gm, seen } = make();
  await gm.send("WHOLE");
  expect(seen.deltas).toEqual(["All at once."]);
  expect(seen.done).toEqual(["All at once."]);
  await gm.send("SILENT");
  expect(seen.turns.at(-1)).toEqual([null, true]);
  expect(seen.done).toEqual(["All at once."]);
});

test("Codex ending in the middle of a reply is said; the next reply starts it again in the same conversation", async () => {
  const { gm, seen } = make();
  await gm.send("We sit down.");
  const id = gm.sessionId!;
  process.env.FAKE_CODEX_KNOWN = JSON.stringify({ [id]: [] });
  await gm.send("CRASH");
  expect(seen.errors).toHaveLength(1);
  expect(seen.errors[0]).toMatch(/^The GM could not answer: Codex ended/);
  expect(seen.done.at(-1)).toBe("Half a ");
  expect(seen.turns.at(-1)![1]).toBe(false);
  expect(gm.busy).toBe(false);
  await gm.send("Go on.");
  expect(logged().filter((l) => l.start)).toHaveLength(2);
  expect(sent("thread/resume").map((r) => r.params.threadId)).toEqual([id]);
  expect(gm.sessionId).toBe(id);
  expect(seen.done.at(-1)).toBe("The gate opens.");
});

test("codexToolsNote: the Table's tools are the only ones, with the working folder named", () => {
  const note = codexToolsNote("C:\\Lemuria");
  expect(note).toContain("`C:\\Lemuria`");
  expect(note).toContain("roll_dice");
  expect(note).toMatch(/no shell, no web search/);
});
