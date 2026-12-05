import { expect, test } from "vitest";
import { GmSession, type QueryFn } from "../server/gm.ts";
import { ALLOWED_TOOLS, BUILTIN_TOOLS } from "../server/permissions.ts";

// Message factories shaped as recorded in rpg tools/docs/reference/agent-sdk-findings.md.
const initMsg = (sid: string) => ({ type: "system", subtype: "init", session_id: sid, skills: [], tools: [] });
const textDelta = (text: string, sid = "s1") => ({
  type: "stream_event",
  session_id: sid,
  event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
});
const thinkingDelta = (thinking: string) => ({
  type: "stream_event",
  session_id: "s1",
  event: { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking } },
});
const assistantMsg = (blocks: unknown[], sid = "s1") => ({
  type: "assistant",
  session_id: sid,
  message: { id: "msg_1", role: "assistant", content: blocks },
});
const toolResultMsg = (content: string) => ({
  type: "user",
  session_id: "s1",
  message: { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content }] },
});
const resultOk = () => ({ type: "result", subtype: "success", is_error: false, session_id: "s1", result: "" });
const resultError = (msg: string) => ({ type: "result", subtype: "success", is_error: true, session_id: "s1", result: msg });
const rateLimit = (status: string) => ({ type: "rate_limit_event", session_id: "s1", rate_limit_info: { status } });

interface Call {
  prompt: string;
  options: any;
}

function fake(scripts: unknown[][], opts: { throwAfter?: string } = {}): { fn: QueryFn; calls: Call[] } {
  const calls: Call[] = [];
  const fn = ((params: Call) => {
    calls.push(params);
    const script = scripts[calls.length - 1] ?? [];
    return (async function* () {
      for (const m of script) yield m;
      if (opts.throwAfter) throw new Error(opts.throwAfter);
    })();
  }) as unknown as QueryFn;
  return { fn, calls };
}

const base = {
  projectRoot: "C:\\AIProjects\\BarbariansOfLemuria",
  skillsDir: "C:\\Users\\Admin\\.claude\\skills",
  tableNote: "TABLE NOTE",
};

function record(gm: GmSession) {
  const seen = { deltas: [] as string[], deltaIds: [] as string[], done: [] as string[], doneIds: [] as string[], busy: [] as boolean[], sessions: [] as string[], errors: [] as string[] };
  gm.on("delta", (id, text) => (seen.deltaIds.push(id), seen.deltas.push(text)));
  gm.on("done", (id, text) => (seen.doneIds.push(id), seen.done.push(text)));
  gm.on("busy", (b) => seen.busy.push(b));
  gm.on("session", (id) => seen.sessions.push(id));
  gm.on("error", (m) => seen.errors.push(m));
  return seen;
}

test("forwards deltas and the finished text, never thinking, tool use or tool results", async () => {
  const { fn } = fake([
    [
      initMsg("s1"),
      thinkingDelta("SECRET PLAN"),
      assistantMsg([{ type: "thinking", thinking: "SECRET PLAN" }]),
      assistantMsg([{ type: "tool_use", id: "t1", name: "Read", input: { file_path: "gm-notes-SPOILERS.md" } }]),
      toolResultMsg("The villain is SPOILERS"),
      textDelta("The cellar "),
      textDelta("smells."),
      assistantMsg([{ type: "text", text: "The cellar smells." }]),
      resultOk(),
    ],
  ]);
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  await gm.send("Bear: I sniff.");
  expect(seen.deltas.join("")).toBe("The cellar smells.");
  expect(seen.done).toEqual(["The cellar smells."]);
  expect(new Set([...seen.deltaIds, ...seen.doneIds]).size).toBe(1);
  expect(JSON.stringify(seen)).not.toContain("SECRET PLAN");
  expect(JSON.stringify(seen)).not.toContain("SPOILERS");
  expect(gm.sessionId).toBe("s1");
  expect(seen.sessions).toEqual(["s1"]);
  expect(seen.busy).toEqual([true, false]);
  expect(seen.errors).toEqual([]);
  expect(gm.busy).toBe(false);
});

test("two text messages in one reply get two ids", async () => {
  const { fn } = fake([
    [
      initMsg("s1"),
      textDelta("One."),
      assistantMsg([{ type: "text", text: "One." }]),
      assistantMsg([{ type: "tool_use", id: "t1", name: "mcp__table__roll_dice", input: {} }]),
      textDelta("Two."),
      assistantMsg([{ type: "text", text: "Two." }]),
      resultOk(),
    ],
  ]);
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(seen.done).toEqual(["One.", "Two."]);
  expect(new Set(seen.doneIds).size).toBe(2);
});

test("second send resumes the stored session", async () => {
  const { fn, calls } = fake([
    [initMsg("s1"), resultOk()],
    [initMsg("s1"), resultOk()],
  ]);
  const gm = new GmSession({ ...base, queryFn: fn });
  await gm.send("first");
  await gm.send("second");
  expect(calls[0].options.resume).toBeUndefined();
  expect(calls[1].options.resume).toBe("s1");
  expect(calls[1].prompt).toBe("second");
});

test("a saved session id is used on the first send", async () => {
  const { fn, calls } = fake([[initMsg("old"), resultOk()]]);
  const gm = new GmSession({ ...base, sessionId: "old", queryFn: fn });
  await gm.send("hello again");
  expect(calls[0].options.resume).toBe("old");
});

test("send while busy rejects and does not call query again", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const calls: Call[] = [];
  const fn = ((params: Call) => {
    calls.push(params);
    return (async function* () {
      yield initMsg("s1");
      await gate;
      yield resultOk();
    })();
  }) as unknown as QueryFn;
  const gm = new GmSession({ ...base, queryFn: fn });
  const first = gm.send("one");
  await expect(gm.send("two")).rejects.toThrow("busy");
  release();
  await first;
  expect(calls).toHaveLength(1);
});

test("an error result keeps the session and the partial text, and reports plainly", async () => {
  const { fn } = fake([[initMsg("s1"), textDelta("Half a sen"), resultError("overloaded")]], {
    throwAfter: "Claude Code returned an error result: overloaded",
  });
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(seen.errors).toEqual(["The GM could not answer: overloaded"]);
  expect(seen.deltas).toEqual(["Half a sen"]);
  expect(seen.done).toEqual(["Half a sen"]);
  expect(gm.sessionId).toBe("s1");
  expect(seen.busy.at(-1)).toBe(false);
});

test("a usage-limit error gives the limit sentence", async () => {
  const { fn } = fake([[initMsg("s1"), resultError("You have hit your usage limit")]]);
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(seen.errors).toEqual(["The Claude usage limit is reached. Everything is saved; continue when the limit resets."]);
});

test("a rejected rate-limit event gives the limit sentence", async () => {
  const { fn } = fake([[initMsg("s1"), rateLimit("rejected"), resultError("request failed")]]);
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(seen.errors).toEqual(["The Claude usage limit is reached. Everything is saved; continue when the limit resets."]);
});

test("an allowed rate-limit event is not an error", async () => {
  const { fn } = fake([[initMsg("s1"), rateLimit("allowed"), resultOk()]]);
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(seen.errors).toEqual([]);
});

test("a thrown error is reported once and leaves the session usable", async () => {
  const { fn, calls } = fake([[initMsg("s1")], [initMsg("s1"), resultOk()]], { throwAfter: "socket hang up" });
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(seen.errors).toEqual(["The GM could not answer: socket hang up"]);
  expect(gm.busy).toBe(false);
  expect(gm.sessionId).toBe("s1");
  expect(calls).toHaveLength(1);
  await gm.send("again");
  expect(calls).toHaveLength(2);
  expect(calls[1].options.resume).toBe("s1");
});

test("a listener that throws cannot leave the GM stuck on busy", async () => {
  const { fn, calls } = fake([
    [initMsg("s1"), textDelta("Hi"), assistantMsg([{ type: "text", text: "Hi" }]), resultOk()],
    [initMsg("s1"), resultOk()],
  ]);
  const gm = new GmSession({ ...base, queryFn: fn });
  const busy: boolean[] = [];
  gm.on("busy", (b) => busy.push(b));
  gm.on("delta", () => {
    throw new Error("disk full");
  });
  gm.on("done", () => {
    throw new Error("disk full");
  });
  gm.on("error", () => {
    throw new Error("disk full");
  });
  await gm.send("x");
  expect(gm.busy).toBe(false);
  expect(busy.at(-1)).toBe(false);
  await gm.send("y");
  expect(calls).toHaveLength(2);
});

test("refuses to run when the engine reports a paid API key", async () => {
  const paidInit = { ...initMsg("s1"), apiKeySource: "ANTHROPIC_API_KEY" };
  let signal!: AbortSignal;
  const fn = ((params: Call) => {
    signal = params.options.abortController.signal;
    return (async function* () {
      yield paidInit;
      yield textDelta("This would cost money");
      yield resultOk();
    })();
  }) as unknown as QueryFn;
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(signal.aborted).toBe(true);
  expect(seen.deltas).toEqual([]);
  expect(seen.errors).toEqual([
    "The Table stopped because Claude would have run on a paid API key instead of this PC's Claude login. Nothing was sent.",
  ]);
});

test("the subscription login is accepted", async () => {
  const { fn } = fake([[{ ...initMsg("s1"), apiKeySource: "none" }, textDelta("Hi"), resultOk()]]);
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(seen.errors).toEqual([]);
  expect(seen.deltas).toEqual(["Hi"]);
});

test("options carry the constraints", async () => {
  const { fn, calls } = fake([[initMsg("s1"), resultOk()]]);
  const gm = new GmSession({ ...base, model: null, queryFn: fn });
  await gm.send("x");
  const o = calls[0].options;
  expect(o.cwd).toBe(base.projectRoot);
  expect(o.allowedTools).toEqual(ALLOWED_TOOLS);
  expect(o.tools).toEqual(BUILTIN_TOOLS);
  expect(o.skills).toEqual(["barbarians-of-lemuria-dungeon-master"]);
  expect(o.systemPrompt).toEqual({ type: "preset", preset: "claude_code", append: "TABLE NOTE" });
  expect(o.settingSources).toContain("user");
  expect(o.settings).toEqual({ disableAllHooks: true });
  expect(o.includePartialMessages).toBe(true);
  expect(Object.keys(o.mcpServers)).toEqual(["table"]);
  expect(o.strictMcpConfig).toBe(true);
  expect(typeof o.canUseTool).toBe("function");
  expect(typeof o.hooks.PreToolUse[0].hooks[0]).toBe("function");
  expect("model" in o).toBe(false);
});

test("a chosen model is passed on", async () => {
  const { fn, calls } = fake([[initMsg("s1"), resultOk()]]);
  const gm = new GmSession({ ...base, model: "claude-haiku-5-5", queryFn: fn });
  await gm.send("x");
  expect(calls[0].options.model).toBe("claude-haiku-5-5");
});

test("stop aborts the reply without reporting an error", async () => {
  let signal!: AbortSignal;
  const fn = ((params: Call) => {
    signal = params.options.abortController.signal;
    return (async function* () {
      yield initMsg("s1");
      yield textDelta("Half");
      await new Promise<void>((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));
    })();
  }) as unknown as QueryFn;
  const gm = new GmSession({ ...base, queryFn: fn });
  const seen = record(gm);
  const sending = gm.send("x");
  await new Promise((r) => setTimeout(r, 10));
  gm.stop();
  await sending;
  expect(signal.aborted).toBe(true);
  expect(seen.errors).toEqual([]);
  expect(seen.done).toEqual(["Half"]);
  expect(gm.busy).toBe(false);
});

test("the model can be changed between two replies of the same conversation", async () => {
  const { fn, calls } = fake([[initMsg("s1"), resultOk()], [resultOk()], [resultOk()]]);
  const gm = new GmSession({ ...base, model: null, queryFn: fn });
  await gm.send("one");
  gm.setModel("claude-fable-5-2");
  await gm.send("two");
  expect("model" in calls[0].options).toBe(false);
  expect(calls[1].options.model).toBe("claude-fable-5-2");
  expect(calls[1].options.resume).toBe("s1");
  gm.setModel(null);
  await gm.send("three");
  expect("model" in calls[2].options).toBe(false);
});

test("the background sound hook reaches set_sound, and the GM may call it", async () => {
  const { fn, calls } = fake([[initMsg("s1"), resultOk()]]);
  const heard: unknown[] = [];
  const gm = new GmSession({ ...base, queryFn: fn, scene: (s) => void heard.push(s) });
  await gm.send("x");
  const o = calls[0].options;
  expect(o.allowedTools).toContain("mcp__table__set_sound");
  const t = (o.mcpServers.table as any).instance._registeredTools.set_sound;
  await (t.handler ?? t.callback)({ scene: "tavern" }, {});
  await (t.handler ?? t.callback)({ scene: "none" }, {});
  expect(heard).toEqual(["tavern", null]);
});
