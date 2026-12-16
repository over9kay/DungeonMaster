// A stand-in for Google's Antigravity CLI (`agy`), for the tests: `models`, `usage --json` and `acp --stdio` (the Agent Client
// Protocol, one JSON-RPC message a line). What it does on a prompt depends on words in the prompt (see below).
// Everything it is sent is written to FAKE_AGY_LOG (one JSON object a line) for the tests to look at.
import fs from "node:fs";
import readline from "node:readline";

const log = (entry) => {
  if (process.env.FAKE_AGY_LOG) fs.appendFileSync(process.env.FAKE_AGY_LOG, `${JSON.stringify(entry)}\n`);
};
const args = process.argv.slice(2);

if (args[0] === "models") {
  if (process.env.FAKE_AGY_SIGNED_OUT === "1") {
    process.stdout.write("You are not signed in. Run agy login first.\n");
    process.exit(1);
  }
  process.stdout.write("gemini-4-neon\tGemini 4 Neon\ngemini-4-flash\tGemini 4 Flash\n");
  process.exit(0);
}
// What is left of the plan, as Antigravity CLI 1.5 prints it: a share of nothing is left out, and 1970 means no time.
if (args[0] === "usage" && args[1] === "--json") {
  if (process.env.FAKE_AGY_SIGNED_OUT === "1") {
    process.stdout.write("You are not signed in. Run agy login first.\n");
    process.exit(1);
  }
  const buckets = [
    { id: "gemini-weekly", window: "weekly", remaining_fraction: 0.983, reset_time: "2026-12-21T11:09:00Z" },
    { id: "gemini-5h", window: "5h", remaining_fraction: 1, reset_time: "1970-01-01T00:00:00Z" },
  ];
  process.stdout.write(`${JSON.stringify({ command: { name: "usage", data: { groups: [{ name: "Gemini models", buckets }] } } })}\n`);
  process.exit(0);
}
if (args[0] !== "acp") process.exit(2);

log({ start: args, cwd: process.cwd(), keys: ["GEMINI_API_KEY", "GOOGLE_API_KEY"].filter((k) => process.env[k]) });
const known = new Set((process.env.FAKE_AGY_KNOWN ?? "").split(",").filter(Boolean));
let n = 0;
const sessions = new Map();
const models = [
  { value: "gemini-4-neon", name: "Gemini 4 Neon" },
  { value: "gemini-4-flash", name: "Gemini 4 Flash" },
];
const optionsOf = (s) => [
  { id: "mode", name: "Mode", category: "mode", type: "select", currentValue: s.mode, options: ["default", "accept-edits", "auto", "plan"].map((v) => ({ value: v, name: v })) },
  { id: "model", name: "Model", category: "model", type: "select", currentValue: s.model, options: models },
];
const send = (msg) => process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...msg })}\n`);
const update = (sessionId, u) => send({ method: "session/update", params: { sessionId, update: u } });
const waiting = new Map();
let nextId = 1000;
const ask = (method, params) =>
  new Promise((resolve) => {
    const id = nextId++;
    waiting.set(id, resolve);
    send({ id, method, params });
  });
const cancelled = new Set();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function prompt(id, p) {
  const s = sessions.get(p.sessionId);
  const text = p.prompt.map((b) => b.text).join("");
  log({ prompt: text, sessionId: p.sessionId, model: s.model, mode: s.mode });
  if (text.includes("QUOTA")) return send({ id, error: { code: -32000, message: "RESOURCE_EXHAUSTED: You have exhausted your quota for this week." } });
  if (text.includes("SIGNEDOUT")) return send({ id, error: { code: -32000, message: "Authentication required: please sign in." } });
  if (text.includes("SLOW")) {
    update(p.sessionId, { sessionUpdate: "agent_message_chunk", messageId: "m1", content: { type: "text", text: "Once upon " } });
    for (let i = 0; i < 100 && !cancelled.has(p.sessionId); i++) await sleep(20);
    cancelled.delete(p.sessionId);
    return send({ id, result: { stopReason: "cancelled" } });
  }
  if (text.includes("ROLL")) {
    const mcp = s.mcpServers.find((m) => m.name === "table");
    const headers = Object.fromEntries(mcp.headers.map((h) => [h.name, h.value]));
    const allowed = await ask("session/request_permission", {
      sessionId: p.sessionId,
      toolCall: { toolCallId: "t1", title: "call_mcp_tool", kind: "other", rawInput: { ServerName: "table", ToolName: "roll_dice" } },
      options: [
        { optionId: "yes", name: "Allow", kind: "allow_once" },
        { optionId: "no", name: "Reject", kind: "reject_once" },
      ],
    });
    update(p.sessionId, { sessionUpdate: "tool_call", toolCallId: "t1", title: "roll_dice", kind: "other", status: "in_progress" });
    const res = await fetch(mcp.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "roll_dice", arguments: { count: 2, sides: 6, for: "Orc attacks" } } }),
    }).then((r) => r.json());
    const said = res.result.content.map((c) => c.text).join(" ");
    update(p.sessionId, { sessionUpdate: "agent_message_chunk", messageId: "m2", content: { type: "text", text: `Permission: ${allowed.outcome.optionId}. ${said}` } });
    return send({ id, result: { stopReason: "end_turn" } });
  }
  if (text.includes("SNEAK")) {
    const answers = [];
    for (const call of JSON.parse(process.env.FAKE_AGY_CALLS ?? "[]")) {
      const got = await ask("session/request_permission", {
        sessionId: p.sessionId,
        toolCall: { toolCallId: `c${answers.length}`, ...call },
        options: [
          { optionId: "yes", name: "Allow once", kind: "allow_once" },
          { optionId: "no", name: "Reject", kind: "reject_once" },
        ],
      });
      answers.push(got.outcome.optionId ?? got.outcome.outcome);
    }
    update(p.sessionId, { sessionUpdate: "agent_message_chunk", messageId: "m1", content: { type: "text", text: answers.join(",") } });
    return send({ id, result: { stopReason: "end_turn" } });
  }
  // The usual reply: words, a tool call, more words, each its own message.
  update(p.sessionId, { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "secret thoughts" } });
  update(p.sessionId, { sessionUpdate: "agent_message_chunk", messageId: "m1", content: { type: "text", text: "Hello " } });
  update(p.sessionId, { sessionUpdate: "agent_message_chunk", messageId: "m1", content: { type: "text", text: "adventurers." } });
  update(p.sessionId, { sessionUpdate: "tool_call", toolCallId: "t9", title: "Reading party.md", kind: "read", status: "completed" });
  update(p.sessionId, { sessionUpdate: "agent_message_chunk", messageId: "m2", content: { type: "text", text: "The gate opens." } });
  send({ id, result: { stopReason: "end_turn" } });
}

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line) => {
  const msg = JSON.parse(line);
  if (msg.id !== undefined && !msg.method) {
    waiting.get(msg.id)?.(msg.result);
    waiting.delete(msg.id);
    return;
  }
  log({ method: msg.method, params: msg.params });
  const { id, method, params } = msg;
  if (method === "initialize") return send({ id, result: { protocolVersion: 1, agentInfo: { name: "fake-agy", version: "0" }, agentCapabilities: { loadSession: true } } });
  if (method === "session/new") {
    const sessionId = `sess-${++n}-${process.pid}`;
    const s = { mode: "auto", model: "gemini-4-neon", mcpServers: params.mcpServers };
    sessions.set(sessionId, s);
    return send({ id, result: { sessionId, configOptions: optionsOf(s), models: { availableModels: models.map((m) => ({ modelId: m.value, name: m.name })), currentModelId: s.model } } });
  }
  if (method === "session/load") {
    if (!known.has(params.sessionId) && !sessions.has(params.sessionId)) return send({ id, error: { code: -32002, message: `Session not found: ${params.sessionId}` } });
    const s = sessions.get(params.sessionId) ?? { mode: "auto", model: "gemini-4-neon", mcpServers: params.mcpServers };
    s.mcpServers = params.mcpServers;
    sessions.set(params.sessionId, s);
    // Loading plays the old conversation back; none of it may reach the screen again.
    update(params.sessionId, { sessionUpdate: "agent_message_chunk", messageId: "old", content: { type: "text", text: "OLD WORDS" } });
    return send({ id, result: { configOptions: optionsOf(s) } });
  }
  if (method === "session/set_config_option") {
    const s = sessions.get(params.sessionId);
    s[params.configId] = params.value;
    return send({ id, result: { configOptions: optionsOf(s) } });
  }
  if (method === "session/prompt") return void prompt(id, params);
  if (method === "session/cancel") return void cancelled.add(params.sessionId);
  if (id !== undefined) send({ id, error: { code: -32601, message: "Method not found" } });
});
rl.on("close", () => process.exit(0));
