import { execFileSync, spawn, type ChildProcess, type SpawnOptions } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AccountLine, PlanAllowance } from "../../shared/protocol.ts";

// Google's official Antigravity CLI (`agy`): the program through which a Google sign-in (a Google AI plan, also the
// free one) plays the Game Master. The Table never sees the sign-in itself: it only starts the unmodified program, as
// Google allows (headless and as a helper of another program, on the owner's own account), and asks it questions.
// Gemini CLI is not used: since 2026-06-18 it no longer serves Google AI plans.

/** Where Google's download page is, for the window. */
export const AGY_DOWNLOAD = "https://antigravity.google/download";
const STATUS_TIMEOUT_MS = 20_000;
const KEEP = 256 * 1024;
const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/;

/**
 * Keys in the surroundings that would make Antigravity bill a Google Cloud project or an AI Studio key instead of
 * using the sign-in: the Table leaves them out, as it leaves out a Claude developer key.
 */
const BILLED_KEYS = ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_USE_VERTEXAI", "GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_CLOUD_PROJECT"];

export function agyEnv(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const env = { ...base };
  for (const k of BILLED_KEYS) delete env[k];
  return env;
}

/** The Antigravity CLI's name in winget, Windows' own installer, with which the window can install it. */
export const WINGET_ID = "Google.AntigravityCLI";

/** The entries of a folder, or none. */
function entries(dir: string): string[] {
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
}

/** The places the installers put `agy`, besides the PATH: Google's own installer, and winget's. */
function usualPlaces(env: NodeJS.ProcessEnv, home: string, win: boolean, list: (dir: string) => string[]): string[] {
  if (!win) return [path.posix.join(home, ".local", "bin", "agy"), "/usr/local/bin/agy", "/opt/homebrew/bin/agy"];
  const p = path.win32;
  const local = env.LOCALAPPDATA || p.join(home, "AppData", "Local");
  const winget = p.join(local, "Microsoft", "WinGet");
  // winget keeps the program in a folder of its own (named after the package and where it came from), and puts a
  // link to it in Links, which it adds to the PATH: a program that started earlier does not see that PATH yet.
  const packages = list(p.join(winget, "Packages"))
    .filter((d) => d.toLowerCase().startsWith(`${WINGET_ID.toLowerCase()}_`))
    .flatMap((d) => [p.join(winget, "Packages", d, "agy.exe"), p.join(winget, "Packages", d, "cli_windows_x64.exe")]);
  return [
    p.join(local, "agy", "bin", "agy.exe"),
    p.join(local, "Programs", "agy", "agy.exe"),
    p.join(local, "Programs", "agy", "bin", "agy.exe"),
    p.join(home, ".local", "bin", "agy.exe"),
    p.join(winget, "Links", "agy.exe"),
    ...packages,
  ];
}

/** One stored PATH value as `reg query` prints it, with its %NAMES% filled in from these surroundings. */
export function parseRegPath(text: string, env: NodeJS.ProcessEnv): string {
  const m = /^\s*Path\s+REG_(?:EXPAND_)?SZ\s+(.*)$/im.exec(text);
  if (!m) return "";
  const lower = new Map(Object.entries(env).map(([k, v]) => [k.toLowerCase(), v]));
  return m[1].trim().replace(/%([^%;]+)%/g, (all, name: string) => lower.get(name.toLowerCase()) ?? all);
}

/**
 * The PATH as Windows has it stored now, for the owner and for the whole PC. An installer that ran after the Table
 * started adds its folder there, and the Table's own PATH (a copy taken when it started) does not have it yet: this
 * is how "Check again" finds a program installed a minute ago without the Table being started again.
 */
export function storedWindowsPath(env: NodeJS.ProcessEnv = process.env): string {
  const reg = path.win32.join(env.SystemRoot || env.windir || "C:\\Windows", "System32", "reg.exe");
  const keys = ["HKCU\\Environment", "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment"];
  const parts: string[] = [];
  for (const key of keys) {
    try {
      const out = execFileSync(reg, ["query", key, "/v", "Path"], { encoding: "utf8", windowsHide: true, timeout: 5_000, stdio: ["ignore", "pipe", "ignore"] });
      const value = parseRegPath(out, env);
      if (value) parts.push(value);
    } catch {
      // no such value, or reg.exe missing: nothing more to look in
    }
  }
  return parts.join(";");
}

/** Every full folder named in a PATH value, in its order. A relative entry would find a program in whatever folder the Table happens to run in. */
function pathFolders(value: string, win: boolean): string[] {
  const P = win ? path.win32 : path.posix;
  return value
    .split(win ? ";" : ":")
    .map((dir) => dir.trim().replace(/^"(.*)"$/, "$1"))
    .filter((d) => d && P.isAbsolute(d) && (!win || /^[A-Za-z]:[\\/]/.test(d)));
}

/**
 * Where `agy` is on this PC, or null. `LEMURIA_AGY` names it outright (the tests' stand-in, or an unusual place).
 * Then the Table's PATH, the installers' usual places, and the PATH Windows has stored by now (see storedWindowsPath:
 * read only on Windows, and only when no surroundings are given, as the tests give).
 * Only a real program is taken (agy.exe on Windows), never a batch file: nothing is ever run through a shell.
 */
export function findAgy(
  opts: { env?: NodeJS.ProcessEnv; home?: string; platform?: NodeJS.Platform; exists?: (p: string) => boolean; stored?: () => string; list?: (dir: string) => string[] } = {},
): string | null {
  const env = opts.env ?? process.env;
  const win = (opts.platform ?? process.platform) === "win32";
  const exists = opts.exists ?? ((p: string) => {
    try {
      return fs.statSync(p).isFile();
    } catch {
      return false;
    }
  });
  const named = env.LEMURIA_AGY?.trim();
  if (named) return exists(named) ? named : null;
  const name = win ? "agy.exe" : "agy";
  const P = win ? path.win32 : path.posix;
  for (const d of pathFolders(env.PATH ?? env.Path ?? "", win)) {
    const p = P.join(d, name);
    if (exists(p)) return p;
  }
  for (const p of usualPlaces(env, opts.home ?? os.homedir(), win, opts.list ?? entries)) if (exists(p)) return p;
  const stored = opts.stored ?? (win && !opts.env ? () => storedWindowsPath(env) : null);
  for (const d of stored ? pathFolders(stored(), win) : []) {
    const p = P.join(d, name);
    if (exists(p)) return p;
  }
  return null;
}

/** Google's Antigravity app (the desktop program, not the CLI) is on this PC: then the window says which of the two the Table needs. */
export function antigravityAppInstalled(env: NodeJS.ProcessEnv = process.env, home = os.homedir(), exists: (p: string) => boolean = fs.existsSync): boolean {
  if (process.platform !== "win32" && !env.LOCALAPPDATA) return false;
  const p = path.win32;
  const local = env.LOCALAPPDATA || p.join(home, "AppData", "Local");
  const places = [p.join(local, "Programs", "antigravity", "Antigravity.exe"), p.join(local, "Programs", "Antigravity", "Antigravity.exe")];
  if (env.ProgramFiles) places.push(p.join(env.ProgramFiles, "Antigravity", "Antigravity.exe"));
  return places.some((f) => exists(f));
}

/** Starts `agy` with these arguments. A stand-in written in JavaScript (the tests) runs on the Table's own Node. */
export function spawnAgy(bin: string, args: string[], opts: SpawnOptions = {}): ChildProcess {
  const env = agyEnv(opts.env ?? process.env);
  if (/\.(m?js|cjs)$/i.test(bin)) return spawn(process.execPath, [bin, ...args], { windowsHide: true, ...opts, env: { ...env, ELECTRON_RUN_AS_NODE: "1" } });
  return spawn(bin, args, { windowsHide: true, ...opts, env });
}

/** Runs `agy` once and gives back what it printed. It never rejects: a program that could not start gives code null. */
export function runAgy(bin: string, args: string[], timeoutMs = STATUS_TIMEOUT_MS): Promise<{ code: number | null; out: string; err: string; timedOut: boolean }> {
  return new Promise((resolve) => {
    let out = "";
    let err = "";
    let timedOut = false;
    let child: ChildProcess;
    try {
      child = spawnAgy(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
    } catch {
      return resolve({ code: null, out, err, timedOut });
    }
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    timer.unref?.();
    child.stdout?.on("data", (d: Buffer) => void (out.length < KEEP && (out += d.toString("utf8"))));
    child.stderr?.on("data", (d: Buffer) => void (err.length < KEEP && (err += d.toString("utf8"))));
    let done = false;
    const finish = (code: number | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ code, out, err, timedOut });
    };
    child.once("error", () => finish(null));
    child.once("close", (code) => finish(code));
  });
}

export interface AgyModel {
  id: string;
  name: string;
}

/** What `agy models` prints: one model a line, its id and its name apart by a tab. */
export function parseAgyModels(text: string): AgyModel[] {
  const out: AgyModel[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    const tab = raw.indexOf("\t");
    if (tab <= 0) continue;
    const id = raw.slice(0, tab).trim();
    const name = raw.slice(tab + 1).trim().replace(/\s+/g, " ").slice(0, 80);
    if (!MODEL_ID.test(id) || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name });
  }
  return out;
}

const SIGNED_OUT = /not (signed|logged) in|sign in|log ?in|login|unauthenticated|not authenticated|authenticate/i;

export interface AgyStatus {
  line: AccountLine;
  /** The models the sign-in offers; empty when they could not be read. */
  models: AgyModel[];
  /** True when `agy` is installed and signed in, so a Google Game Master can be offered. */
  ready: boolean;
  installed: boolean;
  /** What is left of the plan's included use, as `agy usage` tells it; empty when it could not be read. */
  allowance: PlanAllowance[];
}

const GET_IT = `Press "Install the Antigravity CLI" (or get it from ${AGY_DOWNLOAD}), sign in to it once with your Google account, then press "Check again".`;
const APP_ONLY =
  "Google's Antigravity app is installed, but the Table needs Google's command-line tool, the Antigravity CLI (agy), which is a separate install.";

/**
 * Asks `agy` which models this PC's Google sign-in offers (that is also the test of whether it is signed in), and how
 * much of the plan's allowance is left. `more.app`: Google's Antigravity app is on this PC, so a missing CLI is
 * explained in those words.
 */
export async function agyStatus(bin: string | null, run = runAgy, more: { app?: boolean } = {}): Promise<AgyStatus> {
  const none = { installed: false, ready: false, models: [], allowance: [] };
  if (!bin) return { ...none, line: { state: "missing", detail: more.app ? `${APP_ONLY} ${GET_IT}` : `Not installed. ${GET_IT}` } };
  const [got, usage] = await Promise.all([run(bin, ["models"]), run(bin, ["usage", "--json"])]);
  if (got.code === null && !got.timedOut) return { ...none, line: { state: "missing", detail: `The Antigravity CLI could not be started. ${GET_IT}` } };
  const signedOut = { ...none, installed: true };
  if (got.timedOut) return { ...signedOut, line: { state: "unknown", detail: "The Antigravity CLI did not answer in time. Is this PC online? Press \"Check again\"." } };
  const models = parseAgyModels(got.out);
  if (got.code === 0) {
    const how = models.length ? `${models.length} model${models.length === 1 ? "" : "s"} on offer.` : "Its usual model plays.";
    const allowance = usage.code === 0 ? parseAgyUsage(usage.out) : [];
    return { installed: true, ready: true, models, allowance, line: { state: "ok", detail: `Signed in. Google can play the Game Master on your Google AI plan's own limits; nothing is billed per reply. ${how}` } };
  }
  if (SIGNED_OUT.test(`${got.out}\n${got.err}`)) {
    return { ...signedOut, line: { state: "missing", detail: "Installed, but not signed in. Press \"Sign in to Google\" (or run agy login in a terminal) and sign in with your Google account." } };
  }
  return { ...signedOut, line: { state: "unknown", detail: "The Antigravity CLI did not say whether it is signed in. Press \"Sign in to Google\", then \"Check again\"." } };
}

/** A window of a plan's allowance in plain words: "week", "day", "5h" (hours), "month", or the program's own words. */
export function allowanceWindow(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (/week/.test(s)) return "week";
  if (/\bday\b|daily|\b24\s*h/.test(s)) return "day";
  if (/month/.test(s)) return "month";
  const hours = /(\d{1,3})\s*-?\s*h(?:ours?|rs?)?\b/.exec(s);
  if (hours) return `${Number(hours[1])}h`;
  return raw.trim().replace(/\s+/g, " ").slice(0, 40);
}

/** A window given in minutes (ChatGPT says it so) in the same plain words. */
export function allowanceWindowOfMinutes(minutes: number): string {
  if (minutes === 7 * 24 * 60) return "week";
  if (minutes === 24 * 60) return "day";
  if (minutes >= 28 * 24 * 60 && minutes <= 31 * 24 * 60) return "month";
  if (minutes > 0 && minutes % 60 === 0) return `${minutes / 60}h`;
  return `${Math.round(minutes)} min`;
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** A time worth showing: a real date after 2001 (the program gives 1970 where it has none). */
function realTime(v: unknown): string | undefined {
  const s = text(v);
  if (!s) return undefined;
  const t = Date.parse(s);
  return Number.isFinite(t) && t > Date.UTC(2001, 0, 1) ? new Date(t).toISOString() : undefined;
}

/** The list of groups somewhere in what `agy usage --json` printed (at most a few levels down), or null. */
function findGroups(data: unknown, depth = 0): unknown[] | null {
  if (!data || typeof data !== "object" || depth > 4) return null;
  if (Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  if (Array.isArray(o.groups)) return o.groups;
  if (Array.isArray(o.buckets)) return [o];
  for (const v of Object.values(o)) {
    const found = findGroups(v, depth + 1);
    if (found) return found;
  }
  return null;
}

/**
 * What `agy usage --json` prints, as lines for the window: for each group of models, each window of its allowance
 * (the weekly one, the one of a few hours) with how much is left. It reads only what it knows and passes over the
 * rest, so a newer Antigravity CLI that says more does not break it. A share of nothing is not printed at all, so a
 * window without a share but with a coming refill counts as used up.
 */
export function parseAgyUsage(out: string): PlanAllowance[] {
  let data: unknown;
  try {
    data = JSON.parse(out);
  } catch {
    const at = out.indexOf("{");
    try {
      data = at < 0 ? null : JSON.parse(out.slice(at));
    } catch {
      return [];
    }
  }
  const lines: PlanAllowance[] = [];
  for (const g of findGroups(data) ?? []) {
    if (!g || typeof g !== "object") continue;
    const group = g as Record<string, unknown>;
    const name = (text(group.display_name) || text(group.displayName) || text(group.name) || text(group.description)).slice(0, 40);
    for (const b of Array.isArray(group.buckets) ? group.buckets : []) {
      if (!b || typeof b !== "object") continue;
      const bucket = b as Record<string, unknown>;
      if (bucket.disabled === true || bucket.enabled === false) continue;
      const window = text(bucket.window) || text(bucket.refresh_window_label) || text(bucket.display_name) || text(bucket.id);
      if (!window) continue;
      const resets = realTime(bucket.reset_time ?? bucket.resetTime);
      let share = typeof bucket.remaining_fraction === "number" ? bucket.remaining_fraction : typeof bucket.remainingFraction === "number" ? bucket.remainingFraction : undefined;
      if (share === undefined) {
        if (!resets) continue;
        share = 0;
      }
      if (!Number.isFinite(share)) continue;
      if (share > 1 && share <= 100) share /= 100;
      const left = Math.round(Math.min(1, Math.max(0, share)) * 100);
      lines.push({ ...(name ? { group: name } : {}), window: allowanceWindow(window), left, ...(resets ? { resets } : {}) });
      if (lines.length >= 8) break;
    }
    if (lines.length >= 8) break;
  }
  // A group's name helps only where there is more than one group.
  if (new Set(lines.map((l) => l.group ?? "")).size > 1) return lines;
  return lines.map(({ group: _, ...rest }) => rest);
}

/**
 * Opens a console window of its own (Windows only) in which a program runs, and calls onClosed once that window has
 * closed. When the program fails, the window waits for a key, so what it said can be read. The program's path and
 * its words are checked first: nothing in them may be taken by Windows' command line for a command of its own.
 */
function openConsole(title: string, program: string, args: string[], onClosed?: () => void): boolean {
  const comspec = process.env.ComSpec || "C:\\Windows\\System32\\cmd.exe";
  const unsafe = /["%^&|<>!]/;
  if (process.platform !== "win32" || unsafe.test(program) || unsafe.test(comspec) || !args.every((a) => /^[A-Za-z0-9._:\/=-]+$/.test(a))) return false;
  try {
    // start "<title>" /wait cmd /d /c ""<program>" <words> || pause": a window of its own, which this hidden cmd waits for.
    const run = `""${program}" ${args.join(" ")} || pause"`;
    const child = spawn(comspec, ["/d", "/c", `start "${title}" /wait "${comspec}" /d /c ${run}`], {
      windowsVerbatimArguments: true,
      windowsHide: true,
      detached: true,
      stdio: "ignore",
      env: agyEnv(),
    });
    child.on("error", () => {});
    child.once("exit", () => onClosed?.());
    child.unref();
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens a console window in which `agy login` runs, so the owner can sign in with their Google account (Antigravity
 * then opens the browser). Windows only; the Table never sees what is typed there. onClosed: the window has closed.
 */
export function openAgySignIn(bin: string, onClosed?: () => void): boolean {
  if (!/\.exe$/i.test(bin)) return false;
  return openConsole("Sign in to Google for The Table", bin, ["login"], onClosed);
}

/**
 * Opens a console window in which winget, Windows' own installer, installs Google's Antigravity CLI. Whatever winget
 * asks (its terms, for one) is answered there by the owner. Windows only. onClosed: the window has closed.
 */
export function openAgyInstall(onClosed?: () => void): boolean {
  return openConsole("Install Google's Antigravity CLI for The Table", "winget", ["install", "--id", WINGET_ID, "--exact", "--source", "winget"], onClosed);
}
