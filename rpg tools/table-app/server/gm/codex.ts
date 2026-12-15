import { spawn, type ChildProcess, type SpawnOptions } from "node:child_process";
import os from "node:os";
import path from "node:path";
import type { AccountLine, PlanAllowance } from "../../shared/protocol.ts";
import { AcpConnection } from "./acp.ts";
import { allowanceWindowOfMinutes, isFile, openConsole, pathFolders, storedWindowsPath } from "./programs.ts";

// OpenAI's official Codex program, the way a ChatGPT sign-in (a ChatGPT plan, also the free one) plays the Game Master
// and paints the best pictures. The Table never sees the sign-in itself: Codex keeps it in its own folder, and the
// Table only starts the unmodified program and talks to it (`codex app-server`, one JSON message a line).

/** Where OpenAI says how to install Codex. */
export const CODEX_DOWNLOAD = "https://github.com/openai/codex";
/** OpenAI's own installer for Windows, as its readme gives it. */
const INSTALL_SCRIPT = "https://chatgpt.com/codex/install.ps1";
const STATUS_TIMEOUT_MS = 25_000;
const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/;

/** Keys that would make Codex bill an OpenAI developer account instead of using the ChatGPT sign-in: left out. */
const BILLED_KEYS = ["OPENAI_API_KEY", "CODEX_API_KEY", "OPENAI_BASE_URL", "OPENAI_ORGANIZATION", "OPENAI_PROJECT"];

export function codexEnv(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const env = { ...base };
  for (const k of BILLED_KEYS) delete env[k];
  return env;
}

/** The places Codex's installers put it, besides the PATH: OpenAI's installer, npm's global folder, winget. */
function usualPlaces(env: NodeJS.ProcessEnv, home: string, win: boolean): string[] {
  const npmJs = (prefix: string) => path.join(prefix, "node_modules", "@openai", "codex", "bin", "codex.js");
  if (!win) return [path.posix.join(home, ".local", "bin", "codex"), "/usr/local/bin/codex", "/opt/homebrew/bin/codex", npmJs("/usr/local/lib")];
  const p = path.win32;
  const local = env.LOCALAPPDATA || p.join(home, "AppData", "Local");
  const roaming = env.APPDATA || p.join(home, "AppData", "Roaming");
  return [
    p.join(local, "Programs", "OpenAI", "Codex", "bin", "codex.exe"),
    p.join(roaming, "npm", "node_modules", "@openai", "codex", "bin", "codex.js"),
    p.join(local, "Microsoft", "WinGet", "Links", "codex.exe"),
  ];
}

/**
 * Where Codex is on this PC, or null. `LEMURIA_CODEX` names it outright (the tests' stand-in, or an unusual place).
 * Then the Table's own copy (`bundled`, where the Table was installed with it), the Table's PATH, the installers' usual
 * places, and the PATH Windows has stored by now (read only on Windows, and only when no surroundings are given).
 * Codex is either a real program (codex.exe) or Codex's own Node script (codex.js, run on the Table's Node); a batch
 * file is never taken: nothing is run through a shell. Next to an npm batch file on the PATH lies the script itself.
 */
export function findCodex(
  opts: { env?: NodeJS.ProcessEnv; home?: string; platform?: NodeJS.Platform; exists?: (p: string) => boolean; stored?: () => string; bundled?: string | null } = {},
): string | null {
  const env = opts.env ?? process.env;
  const win = (opts.platform ?? process.platform) === "win32";
  const exists = opts.exists ?? isFile;
  const named = env.LEMURIA_CODEX?.trim();
  if (named) return exists(named) ? named : null;
  if (opts.bundled && exists(opts.bundled)) return opts.bundled;
  const P = win ? path.win32 : path.posix;
  const inFolder = (d: string) => [P.join(d, win ? "codex.exe" : "codex"), P.join(d, "node_modules", "@openai", "codex", "bin", "codex.js")].find((p) => exists(p)) ?? null;
  for (const d of pathFolders(env.PATH ?? env.Path ?? "", win)) {
    const found = inFolder(d);
    if (found) return found;
  }
  for (const p of usualPlaces(env, opts.home ?? os.homedir(), win)) if (exists(p)) return p;
  const stored = opts.stored ?? (win && !opts.env ? () => storedWindowsPath(env) : null);
  for (const d of stored ? pathFolders(stored(), win) : []) {
    const found = inFolder(d);
    if (found) return found;
  }
  return null;
}

/** Codex's own script runs on the Table's Node (in the window program, ELECTRON_RUN_AS_NODE makes that plain Node). */
const isScript = (bin: string) => /\.(m?js|cjs)$/i.test(bin);

/** Starts Codex with these arguments, never on a developer key. */
export function spawnCodex(bin: string, args: string[], opts: SpawnOptions = {}): ChildProcess {
  const env = codexEnv(opts.env ?? process.env);
  if (isScript(bin)) return spawn(process.execPath, [bin, ...args], { windowsHide: true, ...opts, env: { ...env, ELECTRON_RUN_AS_NODE: "1" } });
  return spawn(bin, args, { windowsHide: true, ...opts, env });
}

/** Codex's app-server, started and greeted: the connection, and a way to end it. */
export async function openAppServer(bin: string, opts: { cwd?: string; timeoutMs?: number } = {}): Promise<{ conn: AcpConnection; child: ChildProcess; said: () => string; end: () => void }> {
  const child = spawnCodex(bin, ["app-server"], { cwd: opts.cwd, stdio: ["pipe", "pipe", "pipe"] });
  let said = "";
  child.stderr?.on("data", (d: Buffer) => {
    said = (said + d.toString("utf8")).slice(-4000);
  });
  const conn = new AcpConnection(child.stdout!, child.stdin!, { program: "Codex", jsonrpc: false });
  child.once("error", (e) => conn.close(e));
  child.once("exit", (code) => {
    const last = said.trim().split(/\r?\n/).filter((l) => !/bubblewrap|PATH aliases/i.test(l)).slice(-2).join(" ").replace(/\x1b\[[0-9;]*m/g, "").slice(0, 300);
    conn.close(new Error(`Codex ended${code === null ? "" : ` (code ${code})`}${last ? `: ${last}` : "."}`));
  });
  const end = () => {
    conn.close();
    if (child.exitCode === null) {
      try {
        child.stdin?.end();
        child.kill();
      } catch {
        // already gone
      }
    }
  };
  try {
    await conn.request("initialize", { clientInfo: { name: "the_table", title: "The Table", version: "2" }, capabilities: { experimentalApi: false, requestAttestation: false } }, opts.timeoutMs ?? STATUS_TIMEOUT_MS);
    conn.notify("initialized", undefined);
  } catch (e) {
    end();
    throw e;
  }
  return { conn, child, said: () => said, end };
}

export interface CodexModel {
  id: string;
  name: string;
  /** Codex's usual model for this sign-in. */
  usual?: boolean;
}

/** What model/list answers, as the menu's models: shown ones only, no model twice. */
export function parseCodexModels(res: unknown): CodexModel[] {
  const data = (res as { data?: unknown })?.data;
  if (!Array.isArray(data)) return [];
  const out: CodexModel[] = [];
  const seen = new Set<string>();
  for (const m of data) {
    if (!m || typeof m !== "object" || (m as any).hidden === true) continue;
    const id = typeof (m as any).id === "string" ? (m as any).id : typeof (m as any).model === "string" ? (m as any).model : "";
    if (!MODEL_ID.test(id) || seen.has(id)) continue;
    seen.add(id);
    const name = typeof (m as any).displayName === "string" && (m as any).displayName.trim() ? (m as any).displayName.trim().replace(/\s+/g, " ").slice(0, 80) : id;
    out.push({ id, name, ...((m as any).isDefault === true ? { usual: true } : {}) });
  }
  return out;
}

/** What account/rateLimits/read answers, as lines for the window: each window of the plan with how much is left. */
export function parseCodexLimits(res: unknown): PlanAllowance[] {
  const snap = (res as { rateLimits?: any })?.rateLimits;
  if (!snap || typeof snap !== "object") return [];
  const out: PlanAllowance[] = [];
  for (const w of [snap.primary, snap.secondary]) {
    if (!w || typeof w !== "object" || typeof w.usedPercent !== "number" || !Number.isFinite(w.usedPercent)) continue;
    const window = typeof w.windowDurationMins === "number" && w.windowDurationMins > 0 ? allowanceWindowOfMinutes(w.windowDurationMins) : "window";
    const resets = typeof w.resetsAt === "number" && w.resetsAt > Date.UTC(2001, 0, 1) / 1000 ? new Date(w.resetsAt * 1000).toISOString() : undefined;
    out.push({ window, left: Math.round(Math.min(100, Math.max(0, 100 - w.usedPercent))), ...(resets ? { resets } : {}) });
  }
  return out;
}

export interface CodexStatus {
  line: AccountLine;
  installed: boolean;
  /** Signed in with a ChatGPT account, so ChatGPT can play the Game Master and paint. */
  ready: boolean;
  models: CodexModel[];
  allowance: PlanAllowance[];
}

const GET_IT = `Press "Install Codex" (OpenAI's own installer; or see ${CODEX_DOWNLOAD}), sign in once with your ChatGPT account, then press "Check again".`;

/** ChatGPT's plans by the names OpenAI sells them under (both Pro tiers are called Pro); any other is not named. */
const PLAN_NAMES: Record<string, string> = { free: "Free", go: "Go", plus: "Plus", pro: "Pro", prolite: "Pro", promax: "Pro", business: "Business", enterprise: "Enterprise", edu: "Edu" };
const planName = (plan: unknown) => (typeof plan === "string" && Object.hasOwn(PLAN_NAMES, plan) ? PLAN_NAMES[plan] : "");

/**
 * Asks Codex which sign-in it has, which models that offers and how much of the plan is left. Nothing is sent to a
 * model, so it uses none of the allowance.
 */
export async function codexStatus(bin: string | null, open = openAppServer): Promise<CodexStatus> {
  const none = { installed: false, ready: false, models: [], allowance: [] };
  if (!bin) return { ...none, line: { state: "missing", detail: `Codex is not installed on this PC. ${GET_IT}` } };
  let server: Awaited<ReturnType<typeof openAppServer>>;
  try {
    server = await open(bin, { timeoutMs: STATUS_TIMEOUT_MS });
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    if (/did not answer/.test(why)) return { ...none, installed: true, line: { state: "unknown", detail: "Codex did not answer in time. Press \"Check again\"." } };
    return { ...none, line: { state: "missing", detail: `Codex could not be started. ${GET_IT}` } };
  }
  try {
    const account = await server.conn.request<any>("account/read", {}, STATUS_TIMEOUT_MS);
    const kind = account?.account?.type;
    if (kind === "apiKey") return { ...none, installed: true, line: { state: "bad", detail: "Codex on this PC is signed in with a developer key, which is billed per use. Sign in with your ChatGPT account instead." } };
    if (kind !== "chatgpt") return { ...none, installed: true, line: { state: "missing", detail: "Codex is installed, but not signed in. Press \"Sign in to ChatGPT\" and sign in with your ChatGPT account." } };
    const [models, limits] = await Promise.all([
      server.conn.request("model/list", {}, STATUS_TIMEOUT_MS).then(parseCodexModels, () => []),
      server.conn.request("account/rateLimits/read", {}, STATUS_TIMEOUT_MS).then(parseCodexLimits, () => []),
    ]);
    const plan = planName(account.account.planType);
    return {
      installed: true,
      ready: true,
      models,
      allowance: limits,
      line: { state: "ok", detail: `Signed in with ChatGPT${plan ? ` (${plan} plan)` : ""}. ChatGPT can play the Game Master and paint on your plan's own limits; nothing is billed per reply.` },
    };
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    return { ...none, installed: true, line: { state: "unknown", detail: `Codex did not say whether it is signed in (${why.slice(0, 120)}). Press "Check again".` } };
  } finally {
    server.end();
  }
}

/** The program and words that run Codex in a window of its own: its script runs on the Table's Node. */
function consoleCommand(bin: string, args: string[]): { program: string; args: string[]; env: NodeJS.ProcessEnv } {
  return isScript(bin) ? { program: process.execPath, args: [bin, ...args], env: { ...codexEnv(), ELECTRON_RUN_AS_NODE: "1" } } : { program: bin, args, env: codexEnv() };
}

/**
 * Opens a console window in which `codex login` runs, so the owner can sign in with their ChatGPT account (Codex opens
 * the browser). Windows only; the Table never sees the sign-in. onClosed: the window has closed.
 */
export function openCodexSignIn(bin: string, onClosed?: () => void): boolean {
  const c = consoleCommand(bin, ["login"]);
  return openConsole("Sign in to ChatGPT for The Table", c.program, c.args, { env: c.env, onClosed });
}

/**
 * Opens a console window in which OpenAI's own installer for Windows installs Codex (as OpenAI's readme gives it).
 * Windows only. onClosed: the window has closed.
 */
export function openCodexInstall(onClosed?: () => void): boolean {
  return openConsole("Install OpenAI's Codex for The Table", "powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", `iex (irm '${INSTALL_SCRIPT}')`], { onClosed });
}
