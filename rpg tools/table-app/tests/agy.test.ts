import path from "node:path";
import { expect, test } from "vitest";
import { agyEnv, agyStatus, findAgy, parseAgyModels, runAgy } from "../server/gm/agy.ts";
import { googleModel, providerOf } from "../server/gm/gmProvider.ts";

const FAKE = path.join(import.meta.dirname, "fixtures", "fake-agy.mjs");

test("which AI a chosen model belongs to", () => {
  expect(providerOf(null)).toBe("claude");
  expect(providerOf("opus")).toBe("claude");
  expect(providerOf("google")).toBe("google");
  expect(providerOf("google:gemini-4-neon")).toBe("google");
  expect(providerOf("googleish")).toBe("claude");
  expect(googleModel("google")).toBeNull();
  expect(googleModel("google:")).toBeNull();
  expect(googleModel("google:gemini-4-neon")).toBe("gemini-4-neon");
});

test("agy is found on the PATH or where its installer puts it, never through a relative PATH entry", () => {
  const there = new Set(["C:\\Tools\\agy.exe", "C:\\Users\\Ann\\AppData\\Local\\agy\\bin\\agy.exe", "D:\\here\\agy.exe"]);
  const exists = (p: string) => there.has(p.replace(/\//g, "\\"));
  const win = { platform: "win32" as const, home: "C:\\Users\\Ann", exists };
  expect(findAgy({ ...win, env: { PATH: "C:\\Windows;C:\\Tools" } })).toMatch(/Tools[\\/]agy\.exe$/);
  expect(findAgy({ ...win, env: { PATH: ".;here", LOCALAPPDATA: "C:\\Users\\Ann\\AppData\\Local" } })).toMatch(/agy[\\/]bin[\\/]agy\.exe$/);
  expect(findAgy({ ...win, env: { PATH: "" , LOCALAPPDATA: "C:\\Nowhere" } })).toBeNull();
  expect(findAgy({ ...win, env: { LEMURIA_AGY: "D:\\here\\agy.exe" } })).toBe("D:\\here\\agy.exe");
  expect(findAgy({ ...win, env: { LEMURIA_AGY: "D:\\missing.exe", PATH: "C:\\Tools" } })).toBeNull();
});

test("keys that would be billed per use are left out of agy's surroundings", () => {
  const env = agyEnv({ PATH: "x", GEMINI_API_KEY: "k", GOOGLE_API_KEY: "k", GOOGLE_APPLICATION_CREDENTIALS: "f", HOME: "h" });
  expect(env).toEqual({ PATH: "x", HOME: "h" });
});

test("agy models: one model a line, id and name apart by a tab; junk is passed over", () => {
  expect(parseAgyModels("gemini-4-neon\tGemini 4 Neon\r\nheader without tab\n\tno id\nbad id;rm\tX\ngemini-4-neon\tTwice\nclaude-sonnet-5-5\t  Claude   Sonnet 5.5 \n")).toEqual([
    { id: "gemini-4-neon", name: "Gemini 4 Neon" },
    { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5" },
  ]);
});

test("the Accounts line: not installed, signed in with its models, not signed in, no answer", async () => {
  const none = await agyStatus(null);
  expect(none).toMatchObject({ installed: false, ready: false, line: { state: "missing" } });
  expect(none.line.detail).toContain("https://antigravity.google/download");

  const ready = await agyStatus(FAKE);
  expect(ready).toMatchObject({ installed: true, ready: true, line: { state: "ok" }, models: [{ id: "gemini-4-neon", name: "Gemini 4 Neon" }, { id: "gemini-4-flash", name: "Gemini 4 Flash" }] });
  expect(ready.line.detail).toMatch(/^Signed in\./);

  process.env.FAKE_AGY_SIGNED_OUT = "1";
  try {
    expect(await agyStatus(FAKE)).toMatchObject({ installed: true, ready: false, line: { state: "missing", detail: expect.stringMatching(/not signed in/) } });
  } finally {
    delete process.env.FAKE_AGY_SIGNED_OUT;
  }

  const slow = await agyStatus("agy", async () => ({ code: null, out: "", err: "", timedOut: true }));
  expect(slow).toMatchObject({ installed: true, ready: false, line: { state: "unknown" } });
  const odd = await agyStatus("agy", async () => ({ code: 3, out: "something else", err: "", timedOut: false }));
  expect(odd.line.state).toBe("unknown");
  const broken = await runAgy(path.join(import.meta.dirname, "no-such-agy.exe"), ["models"]);
  expect(broken.code).toBeNull();
});
