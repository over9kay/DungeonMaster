import { expect, test } from "vitest";
import { FALLBACK_MODELS, GmModels, modelOptions } from "../server/gm/models.ts";

const offered = [
  { value: "default", resolvedModel: "claude-opus-5-5", displayName: "Default (recommended)", description: "Opus 5.5 · Best for everyday, complex tasks" },
  { value: "opus", resolvedModel: "claude-opus-5-5", displayName: "Opus 5.5", description: "Best for everyday, complex tasks" },
  { value: "claude-fable-5-2", resolvedModel: "claude-fable-5-2", displayName: "Fable 5.2", description: "Most capable for your hardest and longest-running tasks" },
  { value: "haiku", resolvedModel: "claude-haiku-5-5", displayName: "Haiku 5.5", description: "Fastest for quick answers" },
];

test("the models this PC's login offers become the menu, the usual one first and named", () => {
  expect(modelOptions(offered)).toEqual([
    { id: "default", label: "Usual", note: "The model this PC normally uses." },
    { id: "opus", label: "Opus 5.5", note: "Best for everyday, complex tasks", resolved: "claude-opus-5-5" },
    { id: "claude-fable-5-2", label: "Fable 5.2", note: "Most capable for your hardest and longest-running tasks" },
    { id: "haiku", label: "Haiku 5.5", note: "Fastest for quick answers", resolved: "claude-haiku-5-5" },
  ]);
});

test("the usual model gets its name once the GM has answered with it", () => {
  const m = new GmModels({ chosen: null });
  m.setList(offered);
  expect(m.info().options[0].label).toBe("Usual");
  expect(m.noteUsual("claude-haiku-5-5")).toBe(true);
  expect(m.noteUsual("claude-haiku-5-5")).toBe(false);
  expect(m.info().options[0]).toEqual({ id: "default", label: "Usual (Haiku 5.5)", note: "The model this PC normally uses." });
  expect(m.noteUsual("claude-fable-5-2")).toBe(true);
  expect(m.info().options[0].label).toBe("Usual (Fable 5.2)");
  expect(m.noteUsual("some-new-model")).toBe(true);
  expect(m.info().options[0].label).toBe("Usual (some-new-model)");
  expect(m.noteUsual("bad id; rm")).toBe(false);
  // Only what the window needs is sent.
  expect(m.info().options.every((o) => !("resolved" in o))).toBe(true);
});

test("junk in the list is left out, and an empty list gives the built-in menu", () => {
  expect(modelOptions([{ value: 7 }, null, { value: "x y; rm", displayName: "Bad" }, { value: "sonnet", displayName: "Sonnet 5.5" }] as any)).toEqual([
    { id: "default", label: "Usual", note: "The model this PC normally uses." },
    { id: "sonnet", label: "Sonnet 5.5", note: "" },
  ]);
  expect(modelOptions([])).toEqual(FALLBACK_MODELS);
  expect(modelOptions("nonsense" as any)).toEqual(FALLBACK_MODELS);
  expect(FALLBACK_MODELS.map((m) => m.id)).toEqual(["default", "claude-fable-5-2", "opus", "sonnet", "haiku"]);
});

test("a model is chosen from the menu only, and remembered", () => {
  const saved: (string | null)[] = [];
  const m = new GmModels({ chosen: null, onChange: (model) => saved.push(model) });
  expect(m.info().chosen).toBe("default");
  expect(m.current()).toBeNull();
  m.setList(offered);
  expect(m.choose("claude-fable-5-2")).toBe(true);
  expect(m.current()).toBe("claude-fable-5-2");
  expect(m.info().chosen).toBe("claude-fable-5-2");
  for (const bad of ["gpt-9", "", 7 as any, null as any, "claude-opus-5-5"]) expect(m.choose(bad)).toBe(false);
  expect(m.current()).toBe("claude-fable-5-2");
  // The usual model is stored as "nothing chosen".
  expect(m.choose("default")).toBe(true);
  expect(m.current()).toBeNull();
  expect(saved).toEqual(["claude-fable-5-2", null]);
});

test("a model from settings.json that is not in the menu stays usable and is shown", () => {
  const m = new GmModels({ chosen: "claude-opus-4-8" });
  m.setList(offered);
  expect(m.current()).toBe("claude-opus-4-8");
  expect(m.info().options.at(-1)).toEqual({ id: "claude-opus-4-8", label: "claude-opus-4-8", note: "Set in settings.json." });
  expect(m.info().chosen).toBe("claude-opus-4-8");
  expect(m.choose("haiku")).toBe(true);
  expect(m.info().options.some((o) => o.id === "claude-opus-4-8")).toBe(false);
});

const googleModels = [
  { id: "gemini-4-neon", name: "Gemini 4 Neon" },
  { id: "gemini-4-flash", name: "Gemini 4 Flash" },
];

test("Google's models stand in their own group once Antigravity is signed in; Claude's menu is as before", () => {
  const m = new GmModels({ chosen: null });
  m.setList(offered);
  const claudeOnly = m.info().options;
  expect(claudeOnly.some((o) => o.group)).toBe(false);
  expect(m.setGoogle({ installed: true, ready: true, models: googleModels })).toBe(true);
  expect(m.setGoogle({ installed: true, ready: true, models: googleModels })).toBe(false);
  const options = m.info().options;
  expect(options.slice(0, claudeOnly.length)).toEqual(claudeOnly);
  expect(options.slice(claudeOnly.length)).toEqual([
    { id: "google", label: "Usual", note: expect.stringMatching(/^Antigravity's usual model\./), group: "Google" },
    { id: "google:gemini-4-neon", label: "Gemini 4 Neon", note: expect.stringMatching(/Google AI plan/), group: "Google" },
    { id: "google:gemini-4-flash", label: "Gemini 4 Flash", note: expect.stringMatching(/Google AI plan/), group: "Google" },
  ]);
  expect(m.choose("google:gemini-4-flash")).toBe(true);
  expect(m.current()).toBe("google:gemini-4-flash");
  expect(m.choose("google")).toBe(true);
  expect(m.current()).toBe("google");
  expect(m.choose("google:made-up")).toBe(false);
  // Google names its usual model when it answers; the menu then shows it.
  expect(m.noteUsual("google:gemini-4-neon")).toBe(true);
  expect(m.info().options.find((o) => o.id === "google")!.label).toBe("Usual (Gemini 4 Neon)");
  // A Claude model answering while Google is chosen changes nothing.
  expect(m.noteUsual("claude-haiku-5-5")).toBe(false);
});

test("a Google that is missing or not signed in is one line that cannot be chosen", () => {
  const m = new GmModels({ chosen: null });
  m.setGoogle({ installed: false, ready: false, models: [] });
  expect(m.info().options.filter((o) => o.group)).toEqual([{ id: "google:-", label: "Not installed (see Accounts & keys)", note: expect.any(String), group: "Google", disabled: true }]);
  expect(m.choose("google:-")).toBe(false);
  expect(m.choose("google")).toBe(false);
  m.setGoogle({ installed: true, ready: false, models: [] });
  expect(m.info().options.filter((o) => o.group).map((o) => o.label)).toEqual(["Not signed in (see Accounts & keys)"]);
  // A Google model chosen earlier stays shown, as not available now.
  const kept = new GmModels({ chosen: "google:gemini-4-neon" });
  kept.setGoogle({ installed: true, ready: false, models: [] });
  expect(kept.info().chosen).toBe("google:gemini-4-neon");
  expect(kept.info().options.at(-1)).toEqual({ id: "google:gemini-4-neon", label: "gemini-4-neon (not available now)", note: expect.any(String), group: "Google" });
  // The list a conversation names counts as being signed in.
  expect(kept.setGoogleModels(googleModels)).toBe(true);
  expect(kept.info().options.find((o) => o.id === "google:gemini-4-neon")!.label).toBe("Gemini 4 Neon");
});

test("the GM menu is one plain list with Claude alone, and grouped by AI with another", async () => {
  const { modelGroups } = await import("../web/components/OptionsBar.tsx");
  const claude = [{ id: "default", label: "Usual", note: "" }, { id: "opus", label: "Opus", note: "" }];
  expect(modelGroups(claude)).toEqual([{ group: null, options: claude }]);
  const google = { id: "google", label: "Usual", note: "", group: "Google" };
  expect(modelGroups([...claude, google])).toEqual([
    { group: "Claude", options: claude },
    { group: "Google", options: [google] },
  ]);
});

test("ChatGPT's models stand in a group of their own after Google's; each AI's usual model is named apart", () => {
  const m = new GmModels({ chosen: null });
  m.setList(offered);
  const claudeOnly = m.info().options;
  expect(m.setGoogle({ installed: true, ready: true, models: googleModels })).toBe(true);
  expect(m.setChatgpt({ installed: true, ready: true, models: [{ id: "gpt-test-large", name: "GPT Test Large" }, { id: "gpt-test-small", name: "GPT Test Small" }] })).toBe(true);
  expect(m.setChatgpt({ installed: true, ready: true, models: [{ id: "gpt-test-large", name: "GPT Test Large" }, { id: "gpt-test-small", name: "GPT Test Small" }] })).toBe(false);
  const options = m.info().options;
  expect(options.slice(0, claudeOnly.length)).toEqual(claudeOnly);
  expect(options.filter((o) => o.group === "ChatGPT")).toEqual([
    { id: "chatgpt", label: "Usual", note: expect.stringMatching(/^Codex's usual model\. On your ChatGPT plan/), group: "ChatGPT" },
    { id: "chatgpt:gpt-test-large", label: "GPT Test Large", note: expect.stringMatching(/ChatGPT plan/), group: "ChatGPT" },
    { id: "chatgpt:gpt-test-small", label: "GPT Test Small", note: expect.stringMatching(/ChatGPT plan/), group: "ChatGPT" },
  ]);
  // Google's group comes first, then ChatGPT's.
  expect([...new Set(options.flatMap((o) => (o.group ? [o.group] : [])))]).toEqual(["Google", "ChatGPT"]);
  expect(m.choose("chatgpt:gpt-test-small")).toBe(true);
  expect(m.current()).toBe("chatgpt:gpt-test-small");
  expect(m.choose("chatgpt")).toBe(true);
  expect(m.choose("chatgpt:made-up")).toBe(false);
  // ChatGPT names its usual model when it answers; Google's usual one stays as it was.
  expect(m.noteUsual("chatgpt:gpt-test-large")).toBe(true);
  // A chosen model answering says nothing about which one is the usual.
  expect(m.choose("chatgpt:gpt-test-small")).toBe(true);
  expect(m.noteUsual("chatgpt:gpt-test-small")).toBe(false);
  expect(m.choose("chatgpt")).toBe(true);
  expect(m.info().options.find((o) => o.id === "chatgpt")!.label).toBe("Usual (GPT Test Large)");
  expect(m.info().options.find((o) => o.id === "google")!.label).toBe("Usual");
});

test("a ChatGPT whose Codex is missing or not signed in is one line that cannot be chosen", () => {
  const m = new GmModels({ chosen: null });
  m.setChatgpt({ installed: false, ready: false, models: [] });
  expect(m.info().options.filter((o) => o.group)).toEqual([{ id: "chatgpt:-", label: "Not installed (see Accounts & keys)", note: "Install OpenAI's Codex to let ChatGPT play the Game Master.", group: "ChatGPT", disabled: true }]);
  expect(m.choose("chatgpt:-")).toBe(false);
  expect(m.choose("chatgpt")).toBe(false);
  m.setChatgpt({ installed: true, ready: false, models: [] });
  expect(m.info().options.filter((o) => o.group).map((o) => o.note)).toEqual(["Sign in to Codex with your ChatGPT account to let ChatGPT play the Game Master."]);
  // A ChatGPT model chosen earlier stays shown, as not available now; the list a conversation names counts as signed in.
  const kept = new GmModels({ chosen: "chatgpt:gpt-test-large" });
  kept.setChatgpt({ installed: false, ready: false, models: [] });
  expect(kept.info().options.at(-1)).toEqual({ id: "chatgpt:gpt-test-large", label: "gpt-test-large (not available now)", note: "OpenAI's Codex is not installed or not signed in on this PC.", group: "ChatGPT" });
  expect(kept.setOtherModels("chatgpt", [{ id: "gpt-test-large", name: "GPT Test Large" }])).toBe(true);
  expect(kept.info().options.find((o) => o.id === "chatgpt:gpt-test-large")!.label).toBe("GPT Test Large");
});
