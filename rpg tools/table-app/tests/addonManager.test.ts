import { expect, test, vi } from "vitest";
import type { AddonId, Located } from "../server/addons/locate.ts";
import { InstallError } from "../server/addons/install.ts";
import { AddonManager } from "../server/addons/manager.ts";
import type { AddonInfo } from "../shared/protocol.ts";

function setup(over: { nvidia?: boolean; located?: Partial<Record<AddonId, Located["where"]>> } = {}) {
  const located: Partial<Record<AddonId, Located["where"]>> = { ...over.located };
  const changes: AddonInfo[][] = [];
  const installed: AddonId[] = [];
  const removed: string[] = [];
  let finish: (() => void) | null = null;
  let fail: ((e: Error) => void) | null = null;
  const manager = new AddonManager({
    addons: "C:\\addons",
    nvidia: over.nvidia ?? true,
    locate: (id) => (located[id] ? ({ python: "py", codeDir: "code", where: located[id]! } as Located) : null),
    install: (_id, onStep) => {
      onStep("Getting Python", 1, 3);
      return new Promise<void>((resolve, reject) => {
        finish = resolve;
        fail = reject;
      });
    },
    remove: (dir) => void removed.push(dir),
    onChange: (list) => changes.push(structuredClone(list)),
    onInstalled: (id) => void installed.push(id),
  });
  return { manager, changes, installed, removed, located, finish: () => finish!(), fail: (e: Error) => fail!(e) };
}

const byId = (list: AddonInfo[], id: string) => list.find((a) => a.id === id)!;

test("each add-on says whether it is there, and where", () => {
  const { manager } = setup({ located: { speech: "program" } });
  expect(byId(manager.info(), "speech")).toMatchObject({ status: "installed", where: "program", unavailable: null });
  expect(byId(manager.info(), "pictures")).toMatchObject({ status: "missing", where: null, unavailable: null, size: expect.stringContaining("GB") });
});

test("without an NVIDIA card pictures cannot be installed, and it says why", async () => {
  const { manager } = setup({ nvidia: false });
  expect(byId(manager.info(), "pictures").unavailable).toMatch(/NVIDIA/);
  expect(byId(manager.info(), "speech").unavailable).toBeNull();
  expect(await manager.install("pictures")).toBe(false);
});

test("an install shows its step, then installed; the helper is told", async () => {
  const s = setup();
  const done = s.manager.install("speech");
  expect(byId(s.manager.info(), "speech")).toMatchObject({ status: "installing", step: "Getting Python (1 of 3)" });
  s.located.speech = "addon";
  s.finish();
  expect(await done).toBe(true);
  expect(byId(s.manager.info(), "speech")).toMatchObject({ status: "installed", where: "addon", step: null });
  expect(s.installed).toEqual(["speech"]);
  expect(s.changes.length).toBeGreaterThanOrEqual(2);
});

test("only one install at a time", async () => {
  const s = setup();
  const first = s.manager.install("speech");
  expect(await s.manager.install("speech")).toBe(false);
  expect(await s.manager.install("pictures")).toBe(false);
  s.finish();
  await first;
});

test("a failed install says what went wrong and can be tried again", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const s = setup();
  const done = s.manager.install("speech");
  s.fail(new InstallError("Installing the software did not work."));
  expect(await done).toBe(false);
  expect(byId(s.manager.info(), "speech")).toMatchObject({ status: "failed", error: "Installing the software did not work." });
  expect(s.installed).toEqual([]);
  const again = s.manager.install("speech");
  expect(byId(s.manager.info(), "speech").status).toBe("installing");
  s.finish();
  await again;
});

test("an unexpected error is not shown raw to the players", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const s = setup();
  const done = s.manager.install("speech");
  s.fail(new Error("EPERM C:\\secret\\path"));
  await done;
  expect(byId(s.manager.info(), "speech").error).toBe("The install did not work. Details are in the Table's log.");
});

test("only an add-on installed from the window can be removed there", () => {
  const s = setup({ located: { speech: "program", pictures: "addon" } });
  expect(s.manager.remove("speech")).toBe(false);
  expect(s.removed).toEqual([]);
  expect(s.manager.remove("pictures")).toBe(true);
  expect(s.removed).toEqual(["C:\\addons\\pictures"]);
});

test("nothing can be removed while an install runs", async () => {
  const s = setup({ located: { pictures: "addon" } });
  const done = s.manager.install("speech");
  expect(s.manager.remove("pictures")).toBe(false);
  s.finish();
  await done;
});

test("every add-on names the terms of what it downloads, each with a link to the licence itself", () => {
  const { manager } = setup();
  for (const a of manager.info()) {
    expect(a.licences.length, a.id).toBeGreaterThan(0);
    for (const l of a.licences) {
      expect(l.part.length).toBeGreaterThan(3);
      expect(l.terms.length).toBeGreaterThan(10);
      expect(l.url).toMatch(/^https:\/\//);
    }
  }
  // Pictures say who made the model, as its licence asks.
  expect(manager.info().find((a) => a.id === "pictures")!.licences.some((l) => /Stability AI/.test(l.part))).toBe(true);
});
