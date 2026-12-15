import { expect, test } from "vitest";
import { GmSession, type QueryFn } from "../server/gm/gm.ts";
import { ALLOWED_TOOLS, BUILTIN_TOOLS } from "../server/gm/permissions.ts";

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
  // Never recorded with the conversation: the note changes from evening to evening.
  expect(o.systemPrompt).toEqual({ type: "preset", preset: "claude_code", append: "TABLE NOTE", snapshot: false });
  expect(o.settingSources).toContain("user");
  // No hooks, no automatic notes and no git instructions from the PC's own Claude settings.
  expect(o.settings).toEqual({ disableAllHooks: true, autoMemoryEnabled: false, includeGitInstructions: false });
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

// ---------- what the GM may touch, and a conversation Claude no longer has ----------

test("the GM's gate is built from the campaign being played and the rulebooks, not from the whole working folder", async () => {
  const { fn, calls } = fake([[initMsg("s1"), resultOk()]]);
  const saga = base.projectRoot + "\\Campaigns\\Saga";
  const gm = new GmSession({ ...base, campaignDir: saga, readOnlyDirs: [base.projectRoot + "\\Rules"], queryFn: fn });
  await gm.send("x");
  const can = calls[0].options.canUseTool;
  const o = { signal: new AbortController().signal };
  expect(await can("Write", { file_path: saga + "\\party.md", content: "x" }, o)).toMatchObject({ behavior: "allow" });
  expect(await can("Read", { file_path: base.projectRoot + "\\Campaigns\\Other\\party.md" }, o)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: base.projectRoot + "\\README.md" }, o)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: base.projectRoot + "\\Rules\\Game\\page.txt" }, o)).toMatchObject({ behavior: "allow" });
  expect(await can("Write", { file_path: base.projectRoot + "\\Rules\\Game\\page.txt", content: "x" }, o)).toMatchObject({ behavior: "deny" });
  // The file tools are approved without asking that callback: the hook is what decides at the table.
  const hook = hookOf(calls[0]);
  expect(await hook("Write", { file_path: saga + "\\party.md", content: "x" })).toBe("allow");
  expect(await hook("Read", { file_path: base.projectRoot + "\\Campaigns\\Other\\party.md" })).toBe("deny");
  expect(await hook("Read", { file_path: base.projectRoot + "\\README.md" })).toBe("deny");
  expect(await hook("Read", { file_path: base.projectRoot + "\\Rules\\Game\\page.txt" })).toBe("allow");
  expect(await hook("Write", { file_path: base.projectRoot + "\\Rules\\Game\\page.txt", content: "x" })).toBe("deny");
});

/** The pre-tool hook the GM was started with, asked about one call: "allow" or "deny". */
function hookOf(call: Call) {
  const hook = call.options.hooks.PreToolUse[0].hooks[0];
  return async (tool_name: string, tool_input: Record<string, unknown>): Promise<string> => {
    const out = await hook({ hook_event_name: "PreToolUse", tool_name, tool_input }, undefined, { signal: new AbortController().signal });
    return out.hookSpecificOutput.permissionDecision;
  };
}

test("without a campaign the GM can open nothing in the working folder", async () => {
  const { fn, calls } = fake([[initMsg("s1"), resultOk()]]);
  const gm = new GmSession({ ...base, queryFn: fn });
  await gm.send("x");
  const can = calls[0].options.canUseTool;
  const o = { signal: new AbortController().signal };
  expect(await can("Read", { file_path: base.projectRoot + "\\Saga\\party.md" }, o)).toMatchObject({ behavior: "deny" });
  expect(await can("Write", { file_path: base.projectRoot + "\\x.md", content: "x" }, o)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: base.skillsDir + "\\barbarians-of-lemuria-dungeon-master\\SKILL.md" }, o)).toMatchObject({ behavior: "allow" });
  const hook = hookOf(calls[0]);
  expect(await hook("Read", { file_path: base.projectRoot + "\\Saga\\party.md" })).toBe("deny");
  expect(await hook("Write", { file_path: base.projectRoot + "\\x.md", content: "x" })).toBe("deny");
  expect(await hook("Read", { file_path: base.skillsDir + "\\barbarians-of-lemuria-dungeon-master\\SKILL.md" })).toBe("allow");
});

const LOST = "No conversation found with session ID: s-old";
const lostResult = () => ({ type: "result", subtype: "error_during_execution", is_error: true, session_id: "s-old", errors: [LOST] });

test("a conversation Claude no longer has is reported as lost memory, not as an error, and the next send starts afresh", async () => {
  // As the real engine does it: an error result, then the same sentence thrown.
  const { fn, calls } = fake([[lostResult()], [initMsg("s-new"), assistantMsg([{ type: "text", text: "Recap." }], "s-new"), { ...resultOk(), session_id: "s-new" }]], {});
  const failing = ((params: Call) => {
    const stream = (fn as any)(params);
    if (calls.length > 1) return stream;
    return (async function* () {
      yield* stream;
      throw new Error(`Claude Code returned an error result: ${LOST}`);
    })();
  }) as unknown as QueryFn;
  const gm = new GmSession({ ...base, sessionId: "s-old", resumeAt: "11111111-aaaa-bbbb-cccc-222222222222", queryFn: failing });
  const seen = record(gm);
  let lost = 0;
  const turns: [string | null, boolean][] = [];
  gm.on("lostMemory", () => lost++);
  gm.on("turn", (at, complete) => turns.push([at, complete]));
  await gm.send("We are back.");
  expect(lost).toBe(1);
  expect(seen.errors).toEqual([]);
  expect(seen.done).toEqual([]);
  expect(turns).toEqual([[null, false]]);
  expect(gm.sessionId).toBeUndefined();
  expect(seen.busy).toEqual([true, false]);

  await gm.send("Read the record first.");
  // Nothing is resumed, and nothing is cut: the place to cut at was in the lost conversation.
  expect(calls[1].options.resume).toBeUndefined();
  expect(calls[1].options.resumeSessionAt).toBeUndefined();
  expect(gm.sessionId).toBe("s-new");
  expect(seen.done).toEqual(["Recap."]);
  expect(lost).toBe(1);
});

test("the same words from a conversation that did answer, or without a saved conversation, are an ordinary error", async () => {
  // The GM wrote something first: its memory was there.
  const spoke = fake([[initMsg("s1"), assistantMsg([{ type: "text", text: "Hello." }]), resultError(LOST)]]);
  const gm = new GmSession({ ...base, sessionId: "s1", queryFn: spoke.fn });
  const seen = record(gm);
  let lost = 0;
  gm.on("lostMemory", () => lost++);
  await gm.send("x");
  expect(lost).toBe(0);
  expect(seen.errors).toEqual([`The GM could not answer: ${LOST}`]);
  expect(gm.sessionId).toBe("s1");

  // A first evening has no conversation to lose.
  const fresh = fake([[resultError(LOST)]]);
  const gm2 = new GmSession({ ...base, queryFn: fresh.fn });
  const seen2 = record(gm2);
  gm2.on("lostMemory", () => lost++);
  await gm2.send("x");
  expect(lost).toBe(0);
  expect(seen2.errors).toHaveLength(1);
});

test("any other failure keeps the saved conversation: a limit, a network error", async () => {
  for (const words of ["You have hit your usage limit.", "fetch failed", "Session expired, please sign in again"]) {
    const { fn } = fake([[{ ...resultError(words), session_id: "s-keep" }]]);
    const gm = new GmSession({ ...base, sessionId: "s-keep", queryFn: fn });
    let lost = 0;
    gm.on("lostMemory", () => lost++);
    gm.on("error", () => {});
    await gm.send("x");
    expect(lost).toBe(0);
    expect(gm.sessionId).toBe("s-keep");
  }
});

test("the other way Claude says it no longer has the conversation is lost memory too", async () => {
  const words = "This session is from a different directory";
  const { fn } = fake([[{ ...resultError(words), session_id: "s-old" }]]);
  const gm = new GmSession({ ...base, sessionId: "s-old", queryFn: fn });
  const seen = record(gm);
  let lost = 0;
  gm.on("lostMemory", () => lost++);
  await gm.send("We are back.");
  expect(lost).toBe(1);
  expect(seen.errors).toEqual([]);
  expect(gm.sessionId).toBeUndefined();
});

test("after lost memory the new conversation is resumed like any other, and never cut at the old place", async () => {
  const { fn, calls } = fake([
    [lostResult()],
    [initMsg("s-new"), assistantMsg([{ type: "text", text: "Recap." }], "s-new"), { ...resultOk(), session_id: "s-new" }],
    [initMsg("s-new"), assistantMsg([{ type: "text", text: "On." }], "s-new"), { ...resultOk(), session_id: "s-new" }],
  ]);
  const gm = new GmSession({ ...base, sessionId: "s-old", resumeAt: "11111111-aaaa-bbbb-cccc-222222222222", queryFn: fn });
  gm.on("lostMemory", () => {});
  await gm.send("We are back.");
  expect(calls[0].options.resume).toBe("s-old");
  expect(calls[0].options.resumeSessionAt).toBe("11111111-aaaa-bbbb-cccc-222222222222");
  await gm.send("Read the record first.");
  await gm.send("Bear: I go on.");
  expect(calls[2].options.resume).toBe("s-new");
  expect(calls[2].options.resumeSessionAt).toBeUndefined();
});

test("a reply that failed before the GM did anything never replaces the evening's conversation with its own empty one", async () => {
  // The failed start reports a session of its own, in its first message and in its result.
  const { fn, calls } = fake([
    [initMsg("s-empty"), { ...resultError("fetch failed"), session_id: "s-empty" }],
    [initMsg("s-keep"), assistantMsg([{ type: "text", text: "On." }], "s-keep"), { ...resultOk(), session_id: "s-keep" }],
  ]);
  const gm = new GmSession({ ...base, sessionId: "s-keep", queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(seen.errors).toEqual(["The GM could not answer: fetch failed"]);
  expect(gm.sessionId).toBe("s-keep");
  // Whatever was noted on the way, the last word saved is the evening's own conversation.
  expect(seen.sessions.at(-1) ?? "s-keep").toBe("s-keep");
  await gm.send("y");
  expect(calls[1].options.resume).toBe("s-keep");

  // A failed result alone, naming another session: nothing is noted at all.
  const alone = fake([[{ ...resultError("fetch failed"), session_id: "s-empty" }]]);
  const gm2 = new GmSession({ ...base, sessionId: "s-keep", queryFn: alone.fn });
  const seen2 = record(gm2);
  await gm2.send("x");
  expect(seen2.sessions).toEqual([]);
  expect(gm2.sessionId).toBe("s-keep");
});

test("a reply that failed after the GM had begun keeps the conversation the GM wrote in", async () => {
  const { fn } = fake([[initMsg("s-forked"), { ...assistantMsg([{ type: "text", text: "The door" }], "s-forked"), uuid: "aaaaaaaa-0000-0000-0000-000000000001" }, { ...resultError("fetch failed"), session_id: "s-forked" }]]);
  const gm = new GmSession({ ...base, sessionId: "s-keep", queryFn: fn });
  const seen = record(gm);
  await gm.send("x");
  expect(seen.errors).toHaveLength(1);
  expect(gm.sessionId).toBe("s-forked");
});

test("the Table's own folders stay closed to the GM whatever the campaign is", async () => {
  const { fn, calls } = fake([[initMsg("s1"), resultOk()]]);
  const saga = base.projectRoot + "\\Campaigns\\Saga";
  const gm = new GmSession({ ...base, campaignDir: saga, privateDirs: [saga + "\\Lemuria Data"], queryFn: fn });
  await gm.send("x");
  const can = calls[0].options.canUseTool;
  const o = { signal: new AbortController().signal };
  expect(await can("Read", { file_path: saga + "\\Lemuria Data\\azure.env" }, o)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: saga + "\\party.md" }, o)).toMatchObject({ behavior: "allow" });
  const hook = hookOf(calls[0]);
  expect(await hook("Read", { file_path: saga + "\\Lemuria Data\\azure.env" })).toBe("deny");
  expect(await hook("Read", { file_path: saga + "\\party.md" })).toBe("allow");
});

test("the GM is not shown the project's git state or Claude's own notes about the folder", async () => {
  const { fn, calls } = fake([[initMsg("s1"), resultOk()]]);
  const gm = new GmSession({ ...base, queryFn: fn });
  await gm.send("x");
  expect(calls[0].options.settings).toMatchObject({ includeGitInstructions: false, autoMemoryEnabled: false });
});

test("a resumed reply stopped before the GM did anything keeps the evening's conversation too", async () => {
  let signal!: AbortSignal;
  const calls: Call[] = [];
  const fn = ((params: Call) => {
    calls.push(params);
    signal = params.options.abortController.signal;
    return (async function* () {
      // The start reports a session of its own, then nothing comes before the players press Stop.
      yield initMsg("s-empty");
      if (calls.length === 1) await new Promise<void>((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));
      yield { ...resultOk(), session_id: "s-keep" };
    })();
  }) as unknown as QueryFn;
  const gm = new GmSession({ ...base, sessionId: "s-keep", queryFn: fn });
  const seen = record(gm);
  const sending = gm.send("x");
  await new Promise((r) => setTimeout(r, 10));
  gm.stop();
  await sending;
  expect(seen.errors).toEqual([]);
  expect(gm.sessionId).toBe("s-keep");
  expect(seen.sessions.at(-1)).toBe("s-keep");
  await gm.send("y");
  expect(calls[1].options.resume).toBe("s-keep");
});
