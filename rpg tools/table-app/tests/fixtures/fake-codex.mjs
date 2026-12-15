// A stand-in for OpenAI's Codex (`codex app-server`), for the tests: one JSON message a line, without a "jsonrpc"
// field, as Codex 0.172 speaks it. What it does on a turn depends on words in the prompt (see turn() below).
// Everything it is sent is written to FAKE_CODEX_LOG (one JSON object a line) for the tests to look at.
//   FAKE_CODEX_ACCOUNT  "chatgpt" (the default), "apiKey" or "none": the sign-in it reports
//   FAKE_CODEX_PLAN     the ChatGPT plan it reports ("plus" by default)
//   FAKE_CODEX_KNOWN    {"<thread id>": ["<turn id>", ...]}: conversations it has from earlier evenings
//   FAKE_CODEX_EFFORT   the thinking effort its owner set in its own settings
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import readline from "node:readline";

const log = (entry) => {
  if (process.env.FAKE_CODEX_LOG) fs.appendFileSync(process.env.FAKE_CODEX_LOG, `${JSON.stringify(entry)}\n`);
};
const args = process.argv.slice(2);
if (args[0] !== "app-server") process.exit(2);
log({ start: args, cwd: process.cwd(), keys: ["OPENAI_API_KEY", "CODEX_API_KEY", "OPENAI_BASE_URL"].filter((k) => process.env[k]) });

const account = process.env.FAKE_CODEX_ACCOUNT ?? "chatgpt";
const MODELS = [
  { id: "gpt-test-large", model: "gpt-test-large", displayName: "GPT Test Large", description: "The big one.", hidden: false, isDefault: true },
  { id: "gpt-test-small", model: "gpt-test-small", displayName: "GPT Test Small", description: "The quick one.", hidden: false, isDefault: false },
  { id: "gpt-test-hidden", model: "gpt-test-hidden", displayName: "Hidden", description: "Not offered.", hidden: true, isDefault: false },
];
const threads = new Map(Object.entries(JSON.parse(process.env.FAKE_CODEX_KNOWN ?? "{}")).map(([id, turns]) => [id, { turns: [...turns], model: "gpt-test-large", config: null, injected: [] }]));

const send = (msg) => process.stdout.write(`${JSON.stringify(msg)}\n`);
const note = (method, params) => send({ method, params });
const waiting = new Map();
let nextId = 1000;
const ask = (method, params) =>
  new Promise((resolve) => {
    const id = nextId++;
    waiting.set(id, resolve);
    send({ id, method, params });
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** The turn under way, which turn/interrupt may stop. */
let active = null;

const threadOf = (id, t) => ({ id, preview: "", ephemeral: false, modelProvider: "openai", turns: [], name: null, status: { type: "idle" }, cwd: "", turnsCount: t.turns.length });

async function turn(id, p) {
  const t = threads.get(p.threadId);
  if (!t) return send({ id, error: { code: -32600, message: `thread not found: ${p.threadId}` } });
  const text = (p.input ?? []).map((i) => i.text ?? "").join("");
  if (p.model) t.model = p.model;
  const threadId = p.threadId;
  const turnId = randomUUID();
  t.turns.push(turnId);
  log({ turn: text, threadId, turnId, model: t.model, effort: p.effort ?? null, turns: [...t.turns] });
  const turnObj = (status, error = null) => ({ id: turnId, items: [], status, error });
  send({ id, result: { turn: turnObj("inProgress") } });
  note("turn/started", { threadId, turn: turnObj("inProgress") });
  const words = (itemId, parts) => {
    note("item/started", { threadId, turnId, item: { type: "agentMessage", id: itemId, text: "", phase: null } });
    for (const delta of parts) note("item/agentMessage/delta", { threadId, turnId, itemId, delta });
    note("item/completed", { threadId, turnId, item: { type: "agentMessage", id: itemId, text: parts.join(""), phase: null } });
  };
  const end = (status, error = null) => note("turn/completed", { threadId, turn: turnObj(status, error) });
  const failed = (message, codexErrorInfo) => {
    const error = { message, codexErrorInfo, additionalDetails: null };
    note("error", { threadId, turnId, willRetry: false, error });
    end("failed", error);
  };
  // Another conversation's words must never reach this one's screen.
  note("item/agentMessage/delta", { threadId: "someone-else", turnId: "x", itemId: "x", delta: "NOT YOURS" });

  if (text.includes("LIMIT")) return failed("You've hit your usage limit. Try again later.", "usageLimitExceeded");
  if (text.includes("SIGNEDOUT")) return failed("Your access token could not be refreshed. Please log out and sign in again.", "unauthorized");
  if (text.includes("NOMODEL")) return failed("The model `gpt-gone` does not exist or you do not have access to it.", "modelNotFound");
  if (text.includes("CRASH")) {
    note("item/agentMessage/delta", { threadId, turnId, itemId: "m1", delta: "Half a " });
    return setTimeout(() => process.exit(3), 30);
  }
  if (text.includes("SLOW")) {
    active = { turnId, interrupted: false };
    note("item/started", { threadId, turnId, item: { type: "agentMessage", id: "m1", text: "", phase: null } });
    note("item/agentMessage/delta", { threadId, turnId, itemId: "m1", delta: "Once upon " });
    for (let i = 0; i < 150 && !active.interrupted; i++) await sleep(20);
    note("item/completed", { threadId, turnId, item: { type: "agentMessage", id: "m1", text: "Once upon ", phase: null } });
    active = null;
    return end("interrupted");
  }
  if (text.includes("STUCK")) {
    // Begins, and neither ends nor stops when asked.
    active = { turnId, interrupted: false, stuck: true };
    note("item/agentMessage/delta", { threadId, turnId, itemId: "m1", delta: "Stuck " });
    return;
  }
  if (text.includes("ROLL")) {
    // The tool call goes over the MCP server Codex was given for the conversation, as the real one's does.
    const mcp = t.config?.mcp_servers?.table;
    note("item/started", { threadId, turnId, item: { type: "mcpToolCall", id: "tool-1", server: "table", tool: "roll_dice", status: "inProgress", arguments: {} } });
    const res = await fetch(mcp.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...mcp.http_headers },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "roll_dice", arguments: { count: 2, sides: 6, for: "Orc attacks" } } }),
    }).then((r) => r.json());
    const said = res.result.content.map((c) => c.text).join(" ");
    note("item/completed", { threadId, turnId, item: { type: "mcpToolCall", id: "tool-1", server: "table", tool: "roll_dice", status: "completed", arguments: {} } });
    words("m2", [`The dice: ${said}`]);
    return end("completed");
  }
  if (text.includes("ASK")) {
    // Codex asks for what the GM is never given: every answer is shown as the reply.
    const answers = [
      await ask("item/commandExecution/requestApproval", { threadId, turnId, itemId: "c1", command: "dir", cwd: "." }),
      await ask("item/fileChange/requestApproval", { threadId, turnId, itemId: "f1" }),
      await ask("item/permissions/requestApproval", { threadId, turnId, itemId: "p1", permissions: { network: { enabled: true } } }),
      await ask("execCommandApproval", { conversationId: threadId, callId: "c2", command: ["dir"], cwd: "." }),
      await ask("mcpServer/elicitation/request", { threadId, turnId, serverName: "table", mode: "form", message: "Allow roll_dice?", requestedSchema: { type: "object", properties: {} } }),
      await ask("mcpServer/elicitation/request", { threadId, turnId, serverName: "github", mode: "form", message: "Allow push?", requestedSchema: { type: "object", properties: {} } }),
      await ask("item/tool/call", { threadId, turnId, callId: "d1", tool: "something", arguments: {} }),
    ];
    words("m1", [answers.map((a) => JSON.stringify(a)).join(" | ")]);
    return end("completed");
  }
  if (text.includes("WHOLE")) {
    // A message that comes whole, without being written out bit by bit.
    note("item/completed", { threadId, turnId, item: { type: "agentMessage", id: "w1", text: "All at once.", phase: null } });
    return end("completed");
  }
  if (text.includes("SILENT")) return end("completed");
  // The usual reply: thinking (never shown), words, a tool, more words.
  note("item/started", { threadId, turnId, item: { type: "reasoning", id: "r1", summary: [], content: [] } });
  words("m1", ["Hello ", "adventurers."]);
  note("item/started", { threadId, turnId, item: { type: "mcpToolCall", id: "t9", server: "table", tool: "Read", status: "inProgress", arguments: {} } });
  note("item/completed", { threadId, turnId, item: { type: "mcpToolCall", id: "t9", server: "table", tool: "Read", status: "completed", arguments: {} } });
  words("m2", ["The gate ", "opens."]);
  end("completed");
}

function handle(id, method, params) {
  if (method === "initialize") return send({ id, result: { userAgent: "fake-codex/0.0.0", codexHome: "/nowhere", platformFamily: "unix", platformOs: "linux" } });
  if (method === "account/read") {
    if (account === "none") return send({ id, result: { account: null, requiresOpenaiAuth: true } });
    if (account === "apiKey") return send({ id, result: { account: { type: "apiKey" }, requiresOpenaiAuth: true } });
    return send({ id, result: { account: { type: "chatgpt", email: "player@example.com", planType: process.env.FAKE_CODEX_PLAN ?? "plus" }, requiresOpenaiAuth: true } });
  }
  if (method === "model/list") return send({ id, result: { data: MODELS, nextCursor: null } });
  if (method === "account/rateLimits/read") {
    if (account !== "chatgpt") return send({ id, error: { code: -32600, message: "codex account authentication required to read rate limits" } });
    return send({ id, result: { rateLimits: { limitId: "codex", primary: { usedPercent: 25, windowDurationMins: 300, resetsAt: 1797400000 }, secondary: { usedPercent: 60.4, windowDurationMins: 10080, resetsAt: 1797800000 }, credits: null, planType: "plus" } } });
  }
  if (method === "config/read") {
    const effort = process.env.FAKE_CODEX_EFFORT;
    return send({ id, result: { config: { mcp_servers: { github: { url: "https://example.invalid/mcp" }, notes: { command: "notes-server" } }, ...(effort ? { model_reasoning_effort: effort } : {}) }, origins: {} } });
  }
  if (method === "thread/start") {
    const threadId = randomUUID();
    const t = { turns: [], model: params.model ?? "gpt-test-large", config: params.config, injected: [] };
    threads.set(threadId, t);
    return send({ id, result: { thread: threadOf(threadId, t), model: t.model, modelProvider: "openai", cwd: params.cwd, approvalPolicy: params.approvalPolicy, sandbox: { type: "readOnly" }, reasoningEffort: null } });
  }
  if (method === "thread/resume") {
    const t = threads.get(params.threadId);
    if (!/^[0-9a-f-]{36}$/i.test(params.threadId)) return send({ id, error: { code: -32600, message: `invalid session id: invalid character: found \`${params.threadId[0]}\` at 1` } });
    if (!t) return send({ id, error: { code: -32600, message: `no rollout found for thread id ${params.threadId}` } });
    t.config = params.config;
    if (params.model) t.model = params.model;
    return send({ id, result: { thread: threadOf(params.threadId, t), model: t.model, modelProvider: "openai", cwd: params.cwd, approvalPolicy: params.approvalPolicy, sandbox: { type: "readOnly" }, reasoningEffort: null } });
  }
  if (method === "thread/inject_items") {
    threads.get(params.threadId)?.injected.push(...params.items);
    return send({ id, result: {} });
  }
  if (method === "thread/name/set") return send({ id, result: {} });
  if (method === "thread/turns/list") {
    const t = threads.get(params.threadId);
    if (!t) return send({ id, error: { code: -32600, message: `thread not found: ${params.threadId}` } });
    const all = params.sortDirection === "asc" ? [...t.turns] : [...t.turns].reverse();
    const from = Number(params.cursor ?? 0);
    const limit = Number(params.limit ?? 25);
    const page = all.slice(from, from + limit).map((turnId) => ({ id: turnId, items: [], status: "completed", error: null }));
    return send({ id, result: { data: page, nextCursor: from + limit < all.length ? String(from + limit) : null } });
  }
  if (method === "thread/revert") {
    const t = threads.get(params.threadId);
    const at = t ? t.turns.indexOf(params.beforeTurnId) : -1;
    if (at < 0) return send({ id, error: { code: -32600, message: `turn not found: ${params.beforeTurnId}` } });
    t.turns = t.turns.slice(0, at);
    return send({ id, result: { thread: threadOf(params.threadId, t) } });
  }
  if (method === "turn/start") return void turn(id, params);
  if (method === "turn/interrupt") {
    if (!active || active.turnId !== params.turnId) return send({ id, error: { code: -32600, message: "no active turn to interrupt" } });
    if (!active.stuck) active.interrupted = true;
    return send({ id, result: {} });
  }
  if (id !== undefined) send({ id, error: { code: -32601, message: `Method not found: ${method}` } });
}

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line) => {
  const msg = JSON.parse(line);
  if (msg.id !== undefined && !msg.method) {
    waiting.get(msg.id)?.(msg.result ?? { error: msg.error });
    waiting.delete(msg.id);
    return;
  }
  log({ method: msg.method, params: msg.params, jsonrpc: msg.jsonrpc ?? null });
  handle(msg.id, msg.method, msg.params);
});
rl.on("close", () => process.exit(0));
