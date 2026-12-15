import { spawn, type ChildProcess, type SpawnOptions } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AccountLine } from "../../shared/protocol.ts";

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

/** The places Antigravity's installer puts `agy`, besides the PATH. */
function usualPlaces(env: NodeJS.ProcessEnv, home: string, win: boolean): string[] {
  if (!win) return [path.posix.join(home, ".local", "bin", "agy"), "/usr/local/bin/agy", "/opt/homebrew/bin/agy"];
  const p = path.win32;
  const local = env.LOCALAPPDATA || p.join(home, "AppData", "Local");
  return [
    p.join(local, "agy", "bin", "agy.exe"),
    p.join(local, "Programs", "agy", "agy.exe"),
    p.join(local, "Programs", "agy", "bin", "agy.exe"),
    p.join(home, ".local", "bin", "agy.exe"),
  ];
}

/**
 * Where `agy` is on this PC, or null. `LEMURIA_AGY` names it outright (the tests' stand-in, or an unusual place).
 * Only a real program is taken (agy.exe on Windows), never a batch file: nothing is ever run through a shell.
 */
export function findAgy(opts: { env?: NodeJS.ProcessEnv; home?: string; platform?: NodeJS.Platform; exists?: (p: string) => boolean } = {}): string | null {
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
  const pathVar = env.PATH ?? env.Path ?? "";
  for (const dir of pathVar.split(win ? ";" : ":")) {
    const d = dir.trim().replace(/^"(.*)"$/, "$1");
    // A relative entry would find a program in whatever folder the Table happens to run in.
    if (!d || !P.isAbsolute(d) || (win && !/^[A-Za-z]:[\\/]/.test(d))) continue;
    const p = P.join(d, name);
    if (exists(p)) return p;
  }
  for (const p of usualPlaces(env, opts.home ?? os.homedir(), win)) if (exists(p)) return p;
  return null;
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
}

const INSTALL = `Install Google's Antigravity CLI from ${AGY_DOWNLOAD} and sign in to it once with your Google account; then press "Check again".`;

/** Asks `agy` which models this PC's Google sign-in offers. That is also the test of whether it is signed in. */
export async function agyStatus(bin: string | null, run = runAgy): Promise<AgyStatus> {
  if (!bin) return { installed: false, ready: false, models: [], line: { state: "missing", detail: `Not installed. ${INSTALL}` } };
  const got = await run(bin, ["models"]);
  if (got.code === null && !got.timedOut) return { installed: false, ready: false, models: [], line: { state: "missing", detail: `The Antigravity CLI could not be started. ${INSTALL}` } };
  if (got.timedOut) return { installed: true, ready: false, models: [], line: { state: "unknown", detail: "The Antigravity CLI did not answer in time. Is this PC online? Press \"Check again\"." } };
  const models = parseAgyModels(got.out);
  if (got.code === 0) {
    const how = models.length ? `${models.length} model${models.length === 1 ? "" : "s"} on offer.` : "Its usual model plays.";
    return { installed: true, ready: true, models, line: { state: "ok", detail: `Signed in. Google can play the Game Master on your Google AI plan's own limits; nothing is billed per reply. ${how}` } };
  }
  if (SIGNED_OUT.test(`${got.out}\n${got.err}`)) {
    return { installed: true, ready: false, models: [], line: { state: "missing", detail: "Installed, but not signed in. Press \"Sign in to Google\" (or run agy login in a terminal) and sign in with your Google account." } };
  }
  return { installed: true, ready: false, models: [], line: { state: "unknown", detail: "The Antigravity CLI did not say whether it is signed in. Press \"Sign in to Google\", then \"Check again\"." } };
}

/**
 * Opens a console window in which `agy login` runs, so the owner can sign in with their Google account (Antigravity
 * then opens the browser). Windows only; the Table never sees what is typed there.
 */
export function openAgySignIn(bin: string): boolean {
  if (process.platform !== "win32" || !/\.exe$/i.test(bin) || /["%^&|<>]/.test(bin)) return false;
  try {
    const comspec = process.env.ComSpec || "C:\\Windows\\System32\\cmd.exe";
    // start "<title>" "<program>" login: a window of its own, which stays open until the sign-in is done.
    const child = spawn(comspec, ["/d", "/c", `start "Sign in to Google for The Table" "${bin}" login`], {
      windowsVerbatimArguments: true,
      windowsHide: true,
      detached: true,
      stdio: "ignore",
      env: agyEnv(),
    });
    child.on("error", () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}
