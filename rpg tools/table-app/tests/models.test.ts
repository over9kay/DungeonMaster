import { expect, test } from "vitest";
import { FALLBACK_MODELS, GmModels, modelOptions } from "../server/models.ts";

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
