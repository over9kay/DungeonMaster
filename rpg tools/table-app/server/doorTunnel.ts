import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { isFile, pathFolders, storedWindowsPath } from "./gm/programs.ts";

/**
 * The tunnel that brings friends to the door (door.ts): Cloudflare's own program, cloudflared, run by the Table
 * for as long as the Table runs. So the door is open exactly while there is a Table behind it, also after the PC
 * was restarted, and nothing of it starts with Windows.
 */

/** Where cloudflared is on this PC, or null. `LEMURIA_CLOUDFLARED` names it outright (the tests' stand-in, or an unusual place). */
export function findCloudflared(env: NodeJS.ProcessEnv = process.env, win: boolean = process.platform === "win32"): string | null {
  const named = env.LEMURIA_CLOUDFLARED?.trim();
  if (named) return isFile(named) ? named : null;
  const P = win ? path.win32 : path.posix;
  const name = win ? "cloudflared.exe" : "cloudflared";
  // Also the PATH Windows has stored by now: cloudflared may have been installed after this Table's PATH was taken.
  const folders = [...pathFolders(env.PATH ?? env.Path ?? "", win), ...(win ? pathFolders(storedWindowsPath(env), win) : [])];
  for (const folder of folders) {
    const file = P.join(folder, name);
    if (isFile(file)) return file;
  }
  return null;
}

export interface DoorTunnel {
  /** Ends the tunnel. Safe to call more than once. */
  stop: () => void;
}

export interface TunnelOptions {
  /** The tunnel's name in the owner's Cloudflare account ("the-table"). */
  name: string;
  /** The cloudflared program. */
  program: string;
  say?: (line: string) => void;
  /** How long to wait before starting it again after it ended by itself, in ms. */
  retryMs?: number;
}

/**
 * Runs `cloudflared tunnel run <name>` until stopped. cloudflared keeps its own connection alive; should the
 * program itself end (a crash, an update), it is started again after a pause, at most once a minute.
 */
export function runTunnel(opts: TunnelOptions): DoorTunnel {
  const say = opts.say ?? ((line: string) => console.log(line));
  const retryMs = opts.retryMs ?? 60_000;
  let child: ChildProcess | null = null;
  let stopped = false;
  let again: NodeJS.Timeout | null = null;
  let saidConnected = false;

  const start = () => {
    again = null;
    if (stopped) return;
    const isScript = /\.[cm]?js$/i.test(opts.program);
    const proc = spawn(isScript ? process.execPath : opts.program, [...(isScript ? [opts.program] : []), "tunnel", "--no-autoupdate", "run", opts.name], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    child = proc;
    // cloudflared writes its log to stderr. Only the first connection is worth a line in the Table's window.
    proc.stderr?.setEncoding("utf8").on("data", (text: string) => {
      if (!saidConnected && /Registered tunnel connection/i.test(text)) {
        saidConnected = true;
        say("The tunnel is connected: friends can reach the door now.");
      }
    });
    proc.on("error", (e) => say(`The tunnel could not be started: ${e.message}`));
    proc.on("close", (code) => {
      if (child === proc) child = null;
      if (stopped) return;
      saidConnected = false;
      say(`The tunnel ended by itself${code === null ? "" : ` (code ${code})`}. Friends cannot come in until it is back; trying again in ${Math.round(retryMs / 1000)} seconds.`);
      again = setTimeout(start, retryMs);
      again.unref();
    });
  };
  start();

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (again) clearTimeout(again);
      child?.kill();
    },
  };
}
