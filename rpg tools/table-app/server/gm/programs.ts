import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// What the Table needs to work with the AIs' own programs on this PC (Google's Antigravity CLI, OpenAI's Codex):
// finding them, also right after they were installed; opening a console window of their own (to sign in, or to
// install); and putting a plan's allowance in plain words.

/** True when this is a file (a program, or a link to one). */
export function isFile(p: string): boolean {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

/** The entries of a folder, or none. */
export function entries(dir: string): string[] {
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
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
export function pathFolders(value: string, win: boolean): string[] {
  const P = win ? path.win32 : path.posix;
  return value
    .split(win ? ";" : ":")
    .map((dir) => dir.trim().replace(/^"(.*)"$/, "$1"))
    .filter((d) => d && P.isAbsolute(d) && (!win || /^[A-Za-z]:[\\/]/.test(d)));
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

/**
 * Opens a console window of its own (Windows only) in which a program runs, and calls onClosed once that window has
 * closed. When the program fails, the window waits for a key, so what it said can be read. The program's path and
 * its words are checked first, and each is quoted: nothing in them may be taken by Windows' command line for a
 * command of its own.
 */
export function openConsole(title: string, program: string, args: string[], opts: { env?: NodeJS.ProcessEnv; onClosed?: () => void } = {}): boolean {
  const comspec = process.env.ComSpec || "C:\\Windows\\System32\\cmd.exe";
  const unsafe = /["%^&|<>!\r\n]/;
  if (process.platform !== "win32" || [title, program, comspec, ...args].some((w) => unsafe.test(w))) return false;
  try {
    // start "<title>" /wait cmd /d /c ""<program>" "<word>" ... || pause": a window of its own, which this hidden cmd waits for.
    const run = `""${program}" ${args.map((a) => `"${a}"`).join(" ")} || pause"`;
    const child = spawn(comspec, ["/d", "/c", `start "${title}" /wait "${comspec}" /d /c ${run}`], {
      windowsVerbatimArguments: true,
      windowsHide: true,
      detached: true,
      stdio: "ignore",
      env: opts.env ?? process.env,
    });
    child.on("error", () => {});
    child.once("exit", () => opts.onClosed?.());
    child.unref();
    return true;
  } catch {
    return false;
  }
}
