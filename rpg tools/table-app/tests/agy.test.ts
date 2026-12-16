import path from "node:path";
import { expect, test } from "vitest";
import { agyEnv, agyStatus, antigravityAppInstalled, findAgy, parseAgyModels, parseAgyUsage, runAgy } from "../server/gm/agy.ts";
import { allowanceWindow, allowanceWindowOfMinutes, parseRegPath } from "../server/gm/programs.ts";
import { allowanceText } from "../web/components/Allowance.tsx";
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

test("agy installed a minute ago is found: winget's places, and the PATH Windows has stored since the Table started", () => {
  const local = "C:\\Users\\Ann\\AppData\\Local";
  const links = `${local}\\Microsoft\\WinGet\\Links\\agy.exe`;
  const pkgDir = "Google.AntigravityCLI_Microsoft.Winget.Source_8wekyb3d8bbwe";
  const pkg = `${local}\\Microsoft\\WinGet\\Packages\\${pkgDir}\\cli_windows_x64.exe`;
  const fresh = "E:\\Fresh\\bin\\agy.exe";
  const win = (there: string[]) => ({
    platform: "win32" as const,
    home: "C:\\Users\\Ann",
    exists: (p: string) => there.includes(p.replace(/\//g, "\\")),
    list: (dir: string) => (dir.endsWith("Packages") ? ["Other.Tool_x", pkgDir] : []),
  });
  const env = { PATH: "C:\\Windows", LOCALAPPDATA: local };
  expect(findAgy({ ...win([links]), env })).toBe(links);
  expect(findAgy({ ...win([pkg]), env })).toBe(pkg);
  // Neither on the Table's own PATH nor in a usual place: the PATH Windows has stored by now names its folder.
  expect(findAgy({ ...win([fresh]), env, stored: () => "C:\\Windows;\"E:\\Fresh\\bin\"" })).toBe(fresh);
  // Surroundings given (as in these tests) and no stored PATH given: the registry is not read.
  expect(findAgy({ ...win([fresh]), env })).toBeNull();
  // A relative entry is passed over there too.
  expect(findAgy({ ...win(["here\\agy.exe"]), env: { PATH: "" }, stored: () => "here;.\\" })).toBeNull();
});

test("the PATH Windows has stored, as reg query prints it, with its %NAMES% filled in", () => {
  const out = "\r\nHKEY_CURRENT_USER\\Environment\r\n    Path    REG_EXPAND_SZ    %USERPROFILE%\\AppData\\Local\\Microsoft\\WindowsApps;%localappdata%\\agy\\bin;%NOPE%\\x\r\n\r\n";
  expect(parseRegPath(out, { USERPROFILE: "C:\\Users\\Ann", LOCALAPPDATA: "C:\\Users\\Ann\\AppData\\Local" })).toBe(
    "C:\\Users\\Ann\\AppData\\Local\\Microsoft\\WindowsApps;C:\\Users\\Ann\\AppData\\Local\\agy\\bin;%NOPE%\\x",
  );
  expect(parseRegPath("    Path    REG_SZ    C:\\Tools\r\n", {})).toBe("C:\\Tools");
  expect(parseRegPath("ERROR: The system was unable to find the specified registry key or value.\r\n", {})).toBe("");
});

test("Google's Antigravity app, which is not the CLI, is told apart", async () => {
  const local = "C:\\Users\\Ann\\AppData\\Local";
  expect(antigravityAppInstalled({ LOCALAPPDATA: local }, "C:\\Users\\Ann", (p) => p === `${local}\\Programs\\antigravity\\Antigravity.exe`)).toBe(true);
  expect(antigravityAppInstalled({ LOCALAPPDATA: local }, "C:\\Users\\Ann", () => false)).toBe(false);
  const app = await agyStatus(null, undefined, { app: true });
  expect(app).toMatchObject({ installed: false, ready: false, allowance: [], line: { state: "missing" } });
  expect(app.line.detail).toMatch(/Antigravity app is installed, but the Table needs .* the Antigravity CLI \(agy\)/);
  expect(app.line.detail).toContain('Press "Install the Antigravity CLI"');
});

test("agy usage --json: what is left in each window of the plan, read tolerantly", () => {
  const out = JSON.stringify({
    command: {
      data: {
        groups: [
          {
            name: "Gemini models",
            buckets: [
              { id: "gemini-weekly", window: "weekly", remaining_fraction: 0.983, reset_time: "2026-12-21T11:09:00Z" },
              { id: "gemini-5h", window: "5h", remaining_fraction: 1, reset_time: "1970-01-01T00:00:00Z" },
              // No share printed but a refill coming: used up.
              { id: "gemini-daily", window: "daily", reset_time: "2026-12-16T00:00:00Z" },
              // No share and no refill: nothing known, passed over; so is a window that is switched off.
              { id: "gemini-other", window: "weekly" },
              { id: "off", window: "weekly", remaining_fraction: 0.5, disabled: true },
            ],
          },
        ],
      },
    },
  });
  expect(parseAgyUsage(`Checking...\n${out}`)).toEqual([
    { window: "week", left: 98, resets: "2026-12-21T11:09:00.000Z" },
    { window: "5h", left: 100 },
    { window: "day", left: 0, resets: "2026-12-16T00:00:00.000Z" },
  ]);
  // Two groups: each line says which one it is for.
  const two = JSON.stringify({ groups: [{ name: "Gemini", buckets: [{ window: "weekly", remaining_fraction: 0.25 }] }, { display_name: "Claude", buckets: [{ id: "claude-5h", remaining_fraction: 0.5 }] }] });
  expect(parseAgyUsage(two)).toEqual([
    { group: "Gemini", window: "week", left: 25 },
    { group: "Claude", window: "5h", left: 50 },
  ]);
  for (const junk of ["", "Usage is not available.", '{"groups": "nonsense"}', "[1,2]", '{"groups": [null, 3, {"buckets": [null, {"remaining_fraction": 0.5}]}]}']) expect(parseAgyUsage(junk), junk).toEqual([]);
});

test("a window of the allowance in plain words", () => {
  expect(["weekly", "gemini-weekly", "5h", "gemini-5h", "5 hours", "daily", "24h", "monthly", "Something else"].map(allowanceWindow)).toEqual([
    "week", "week", "5h", "5h", "5h", "day", "day", "month", "Something else",
  ]);
  expect([300, 10080, 1440, 43200, 45].map(allowanceWindowOfMinutes)).toEqual(["5h", "week", "day", "month", "45 min"]);
  expect(allowanceText({ window: "week", left: 98, resets: "2026-12-21T11:09:00.000Z" })).toMatch(/^98% left this week \(full again .+\)$/);
  expect(allowanceText({ window: "5h", left: 0 })).toBe("Used up in the current 5-hour window");
  expect(allowanceText({ group: "Claude", window: "day", left: 40 })).toBe("Claude: 40% left today");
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
  expect(ready.allowance).toEqual([
    { window: "week", left: 98, resets: "2026-12-21T11:09:00.000Z" },
    { window: "5h", left: 100 },
  ]);
  expect(ready.line.detail).toMatch(/^Signed in\./);

  process.env.FAKE_AGY_SIGNED_OUT = "1";
  try {
    expect(await agyStatus(FAKE)).toMatchObject({ installed: true, ready: false, allowance: [], line: { state: "missing", detail: expect.stringMatching(/not signed in/) } });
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
