import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { codexEnv, codexStatus, findCodex, parseCodexLimits, parseCodexModels } from "../server/gm/codex.ts";
import { chatgptId, chatgptModel, providerOf } from "../server/gm/gmProvider.ts";
import { allowanceText } from "../web/components/Allowance.tsx";

// Finding OpenAI's Codex, and what it says about the ChatGPT sign-in, against a stand-in (tests/fixtures/fake-codex.mjs).

const FAKE = path.join(import.meta.dirname, "fixtures", "fake-codex.mjs");
const FAKE_ENV = ["FAKE_CODEX_LOG", "FAKE_CODEX_ACCOUNT", "FAKE_CODEX_PLAN"];
let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "codex-"));
  for (const k of FAKE_ENV) delete process.env[k];
  process.env.FAKE_CODEX_LOG = path.join(dir, "fake-codex.log");
});

afterEach(() => {
  for (const k of FAKE_ENV) delete process.env[k];
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
});

const logged = (): any[] => {
  const file = path.join(dir, "fake-codex.log");
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : [];
};

test("which AI a chosen model belongs to: ChatGPT's models", () => {
  expect(providerOf("chatgpt")).toBe("chatgpt");
  expect(providerOf("chatgpt:gpt-test-large")).toBe("chatgpt");
  expect(providerOf("chatgptish")).toBe("claude");
  expect(chatgptModel("chatgpt")).toBeNull();
  expect(chatgptModel("chatgpt:")).toBeNull();
  expect(chatgptModel("chatgpt:gpt-test-large")).toBe("gpt-test-large");
  expect(chatgptModel("google:gemini")).toBeNull();
  expect(chatgptId("gpt-test-large")).toBe("chatgpt:gpt-test-large");
});

test("Codex is found where it is named, in the Table's own copy, on the PATH or where its installers put it", () => {
  const local = "C:\\Users\\Ann\\AppData\\Local";
  const roaming = "C:\\Users\\Ann\\AppData\\Roaming";
  const official = `${local}\\Programs\\OpenAI\\Codex\\bin\\codex.exe`;
  const npmScript = `${roaming}\\npm\\node_modules\\@openai\\codex\\bin\\codex.js`;
  const winget = `${local}\\Microsoft\\WinGet\\Links\\codex.exe`;
  const win = (there: string[], more: object = {}) => ({
    platform: "win32" as const,
    home: "C:\\Users\\Ann",
    exists: (p: string) => there.includes(p.replace(/\//g, "\\")),
    ...more,
  });
  const env = { PATH: "C:\\Windows", LOCALAPPDATA: local, APPDATA: roaming };
  // Named outright (the tests' stand-in, or an unusual place); a name that is not there is not looked past.
  expect(findCodex({ ...win(["D:\\codex.exe", official]), env: { ...env, LEMURIA_CODEX: "D:\\codex.exe" } })).toBe("D:\\codex.exe");
  expect(findCodex({ ...win([official]), env: { ...env, LEMURIA_CODEX: "D:\\missing.exe" } })).toBeNull();
  // The Table's own copy first, where it was installed with one.
  expect(findCodex({ ...win(["P:\\Table\\codex.js", official]), env, bundled: "P:\\Table\\codex.js" })).toBe("P:\\Table\\codex.js");
  // The PATH: the program itself, or the script next to npm's batch file (a batch file is never run).
  expect(findCodex({ ...win(["C:\\Tools\\codex.exe", official]), env: { ...env, PATH: "C:\\Windows;C:\\Tools" } })).toBe("C:\\Tools\\codex.exe");
  expect(findCodex({ ...win(["C:\\npm\\codex.cmd", "C:\\npm\\node_modules\\@openai\\codex\\bin\\codex.js"]), env: { ...env, PATH: "C:\\npm" } })).toBe("C:\\npm\\node_modules\\@openai\\codex\\bin\\codex.js");
  expect(findCodex({ ...win(["C:\\npm\\codex.cmd"]), env: { ...env, PATH: "C:\\npm" } })).toBeNull();
  // The installers' usual places: OpenAI's own installer, npm's global folder, winget.
  expect(findCodex({ ...win([official]), env })).toBe(official);
  expect(findCodex({ ...win([npmScript]), env })).toBe(npmScript);
  expect(findCodex({ ...win([winget]), env })).toBe(winget);
  // Installed a minute ago: the PATH Windows has stored by now names its folder.
  expect(findCodex({ ...win(["E:\\Fresh\\codex.exe"]), env, stored: () => "C:\\Windows;E:\\Fresh" })).toBe("E:\\Fresh\\codex.exe");
  // Surroundings given and no stored PATH given: the registry is not read.
  expect(findCodex({ ...win(["E:\\Fresh\\codex.exe"]), env })).toBeNull();
  // A relative PATH entry is passed over.
  expect(findCodex({ ...win(["here\\codex.exe"]), env: { PATH: ".;here" } })).toBeNull();
});

test("on other systems Codex is looked for under its own name", () => {
  const there = new Set(["/opt/bin/codex", "/home/ann/.local/bin/codex"]);
  const exists = (p: string) => there.has(p);
  expect(findCodex({ platform: "linux", home: "/home/ann", exists, env: { PATH: "/usr/bin:/opt/bin" } })).toBe("/opt/bin/codex");
  expect(findCodex({ platform: "linux", home: "/home/ann", exists, env: { PATH: "/usr/bin" } })).toBe("/home/ann/.local/bin/codex");
});

test("a key that would be billed per use never reaches Codex", () => {
  const env = codexEnv({ PATH: "x", OPENAI_API_KEY: "sk-1", CODEX_API_KEY: "k", OPENAI_BASE_URL: "http://elsewhere", OPENAI_ORGANIZATION: "o", OPENAI_PROJECT: "p", CODEX_HOME: "C:\\codex" });
  expect(env).toEqual({ PATH: "x", CODEX_HOME: "C:\\codex" });
});

test("the models of the sign-in, as the menu shows them: hidden ones and doubles left out", () => {
  expect(
    parseCodexModels({
      data: [
        { id: "gpt-a", displayName: "GPT A", isDefault: true, hidden: false },
        { id: "gpt-b", displayName: "  GPT   B  ", hidden: false },
        { id: "gpt-a", displayName: "again" },
        { id: "gpt-secret", displayName: "Secret", hidden: true },
        { model: "gpt-c" },
        { id: "bad id; rm", displayName: "Bad" },
        null,
      ],
    }),
  ).toEqual([
    { id: "gpt-a", name: "GPT A", usual: true },
    { id: "gpt-b", name: "GPT B" },
    { id: "gpt-c", name: "gpt-c" },
  ]);
  expect(parseCodexModels({})).toEqual([]);
  expect(parseCodexModels(null)).toEqual([]);
});

test("what is left of the ChatGPT plan, in each of its windows", () => {
  expect(
    parseCodexLimits({
      rateLimits: {
        primary: { usedPercent: 25, windowDurationMins: 300, resetsAt: 1797400000 },
        secondary: { usedPercent: 60.4, windowDurationMins: 10080, resetsAt: 1797800000 },
      },
    }),
  ).toEqual([
    { window: "5h", left: 75, resets: new Date(1797400000 * 1000).toISOString() },
    { window: "week", left: 40, resets: new Date(1797800000 * 1000).toISOString() },
  ]);
  // Nothing known of a window, or more than all of it used: said as it is, never below nothing.
  expect(parseCodexLimits({ rateLimits: { primary: { usedPercent: 130 }, secondary: null } })).toEqual([{ window: "window", left: 0 }]);
  expect(parseCodexLimits({ rateLimits: null })).toEqual([]);
  expect(allowanceText({ window: "5h", left: 75 })).toMatch(/^75% left in the current 5-hour window/);
});

test("Codex signed in with ChatGPT: ready, with the plan, its models and what is left of it; nothing is sent to a model", async () => {
  const s = await codexStatus(FAKE);
  expect(s.installed).toBe(true);
  expect(s.ready).toBe(true);
  expect(s.line).toEqual({ state: "ok", detail: "Signed in with ChatGPT (Plus plan). ChatGPT can play the Game Master and paint on your plan's own limits; nothing is billed per reply." });
  expect(s.line.detail).not.toContain("player@example.com");
  expect(s.models).toEqual([
    { id: "gpt-test-large", name: "GPT Test Large", usual: true },
    { id: "gpt-test-small", name: "GPT Test Small" },
  ]);
  expect(s.allowance.map((a) => [a.window, a.left])).toEqual([
    ["5h", 75],
    ["week", 40],
  ]);
  const asked = logged()
    .filter((l) => l.method)
    .map((l) => l.method);
  expect(asked).toEqual(expect.arrayContaining(["initialize", "initialized", "account/read", "model/list", "account/rateLimits/read"]));
  expect(asked.filter((m) => m.startsWith("turn/") || m.startsWith("thread/"))).toEqual([]);
});

test("both Pro plans are called Pro; a plan without a name OpenAI sells it under is not named", async () => {
  process.env.FAKE_CODEX_PLAN = "prolite";
  expect((await codexStatus(FAKE)).line.detail).toMatch(/^Signed in with ChatGPT \(Pro plan\)\./);
  process.env.FAKE_CODEX_PLAN = "enterprise_cbp_usage_based";
  expect((await codexStatus(FAKE)).line.detail).toMatch(/^Signed in with ChatGPT\. /);
});

test("Codex not installed, not signed in, or signed in with a developer key is said plainly", async () => {
  const missing = await codexStatus(null);
  expect(missing).toMatchObject({ installed: false, ready: false, models: [], allowance: [], line: { state: "missing" } });
  expect(missing.line.detail).toMatch(/^Codex is not installed on this PC\. Press "Install Codex"/);

  process.env.FAKE_CODEX_ACCOUNT = "none";
  const signedOut = await codexStatus(FAKE);
  expect(signedOut).toMatchObject({ installed: true, ready: false, line: { state: "missing" } });
  expect(signedOut.line.detail).toMatch(/not signed in\. Press "Sign in to ChatGPT"/);

  process.env.FAKE_CODEX_ACCOUNT = "apiKey";
  const keyed = await codexStatus(FAKE);
  expect(keyed).toMatchObject({ installed: true, ready: false, line: { state: "bad" } });
  expect(keyed.line.detail).toMatch(/developer key, which is billed per use/);

  // A program that cannot be started is as good as none.
  const broken = await codexStatus(path.join(dir, "not-there.mjs"));
  expect(broken).toMatchObject({ installed: false, ready: false, line: { state: "missing" } });
  expect(broken.line.detail).toMatch(/^Codex could not be started\./);
});
