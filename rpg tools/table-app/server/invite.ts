import { execFile, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { InviteInfo } from "../shared/protocol.ts";
import { findCloudflared } from "./doorTunnel.ts";
import { openConsole } from "./gm/programs.ts";

/**
 * "Invite friends": the door for a Table whose owner has no address of their own on the internet.
 *
 * Cloudflare's own program opens a tunnel that needs no account and no domain (a Quick Tunnel). It gives the Table
 * an address under trycloudflare.com for as long as the program runs, and lets in only the email addresses named
 * to it: a friend types theirs and gets a code by mail. The Table never sees a password, and nothing is stored at
 * Cloudflare. The address is new at every start.
 *
 * This is the second door. The first (door.ts, doorTunnel.ts) is for an owner with their own address and their own
 * Cloudflare Access list; a Table that has that one does not offer this one.
 */

/** The first cloudflared that knows --allowed-mail (Cloudflare's docs, "Quick Tunnels", read 2026-12-17). */
export const NEEDS_VERSION = [2026, 9, 2] as const;
export const WINGET_ID = "Cloudflare.cloudflared";
const MAX_FRIENDS = 30;

/** The friends' addresses as typed (one a line, or with commas or spaces): lower case, each once; `bad` are the words that are no address. */
export function readEmails(text: string): { emails: string[]; bad: string[] } {
  const emails: string[] = [];
  const bad: string[] = [];
  for (const word of text.split(/[\s,;]+/).map((w) => w.trim().toLowerCase()).filter(Boolean)) {
    // Plain addresses only: nothing cloudflared could read as a pattern for many people ("*@gmail.com"), or as an option.
    if (/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(word) && word.length <= 254) {
      if (!emails.includes(word)) emails.push(word);
    } else if (!bad.includes(word)) bad.push(word.slice(0, 60));
  }
  return { emails, bad };
}

/** True when `cloudflared --version` names a version that knows --allowed-mail. */
export function newEnough(versionText: string): boolean {
  const m = /(\d{4})\.(\d{1,2})\.(\d{1,3})/.exec(versionText);
  if (!m) return false;
  const have = [Number(m[1]), Number(m[2]), Number(m[3])];
  for (let i = 0; i < 3; i++) if (have[i] !== NEEDS_VERSION[i]) return have[i] > NEEDS_VERSION[i];
  return true;
}

/** The address a Quick Tunnel was given, from what cloudflared writes; null while it has not said. */
export function tunnelAddress(text: string): string | null {
  return /https:\/\/([a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com)\b/.exec(text)?.[1] ?? null;
}

/** A guest's name at the table, as they typed it: one line, no odd signs, not long. Null when nothing is left. */
export function guestNameFrom(typed: unknown): string | null {
  if (typeof typed !== "string") return null;
  const name = typed.replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 24).trim();
  return name || null;
}

export interface InviteDeps {
  /** The port the Table listens on. */
  port: () => number;
  /** Where this tunnel's own settings file goes (in the Table's data folder). */
  settingsFile: () => string;
  /** The friends' addresses remembered from last time. */
  remembered: () => string[];
  remember: (emails: string[]) => void;
  /** Tells the host's windows whenever something changed. */
  onChange: (info: InviteInfo) => void;
  /** Everyone who came in by the invitation is shown out (it ended). */
  onClosed: () => void;
  /** The cloudflared program, or null; replaceable in tests. */
  find?: () => string | null;
  /** What `cloudflared --version` says; replaceable in tests. */
  version?: (program: string) => Promise<string>;
  say?: (line: string) => void;
}

const askVersion = (program: string) =>
  new Promise<string>((resolve) => {
    const isScript = /\.[cm]?js$/i.test(program);
    execFile(isScript ? process.execPath : program, [...(isScript ? [program] : []), "--version"], { windowsHide: true, timeout: 10_000 }, (_err, out, err) => resolve(`${out}${err}`));
  });

/**
 * The invitation's tunnel gets a settings file of its own. Without one, cloudflared reads the PC's usual one
 * (`.cloudflared\config.yml`), and a PC that has a named tunnel has one there: its rules then send every address
 * but that tunnel's to "404", so invited friends signed in and saw an empty page (found on the owner's PC, 2026-12-17).
 * Cloudflare's docs say the same: Quick Tunnels do not work while that file is there.
 */
export const OWN_SETTINGS = "# The Table's \"Invite friends\" tunnel. Its own settings, so that .cloudflared\\config.yml (another tunnel's) is not read.\nno-autoupdate: true\n";

export class Invite {
  private child: ChildProcess | null = null;
  private status: InviteInfo["status"] = "off";
  private host: string | null = null;
  private problem: string | null = null;
  private emails: string[];
  private readonly deps: InviteDeps;
  private readonly find: () => string | null;

  constructor(deps: InviteDeps) {
    this.deps = deps;
    this.find = deps.find ?? (() => findCloudflared());
    this.emails = deps.remembered();
  }

  /** The address guests come to while the invitation is open ("calm-river-toast.trycloudflare.com"), else null. */
  get hostname(): string | null {
    return this.status === "on" ? this.host : null;
  }

  info(): InviteInfo {
    return {
      status: this.status,
      installed: this.find() !== null,
      emails: [...this.emails],
      ...(this.hostname ? { link: `https://${this.hostname}/` } : {}),
      ...(this.problem ? { problem: this.problem } : {}),
    };
  }

  private set(status: InviteInfo["status"], problem: string | null = null): void {
    const wasOpen = this.status === "on";
    this.status = status;
    this.problem = problem;
    if (status !== "on" && status !== "starting") this.host = null;
    if (wasOpen && status !== "on") this.deps.onClosed();
    this.deps.onChange(this.info());
  }

  /** Opens the invitation for these friends. Ends one that is open first: the list is fixed when the tunnel starts. */
  async start(typed: string): Promise<void> {
    const { emails, bad } = readEmails(typed);
    if (bad.length) return this.set(this.status === "on" ? "on" : "failed", `Not an email address: ${bad.join(", ")}`);
    if (emails.length === 0) return this.set(this.status === "on" ? "on" : "failed", "Type at least one friend's email address. Without one, anybody who had the link could come in.");
    if (emails.length > MAX_FRIENDS) return this.set(this.status === "on" ? "on" : "failed", `That is more than ${MAX_FRIENDS} addresses.`);
    this.emails = emails;
    this.deps.remember(emails);
    this.end();
    const program = this.find();
    if (!program) return this.set("failed", "Cloudflare's tunnel program (cloudflared) is not installed on this PC yet.");
    this.set("starting");
    if (!newEnough(await (this.deps.version ?? askVersion)(program))) {
      return this.set("failed", `Cloudflare's tunnel program on this PC is too old to check email addresses (it needs ${NEEDS_VERSION.join(".")} or newer). Press Install to update it.`);
    }
    if (this.status !== "starting" || this.child) return;
    const settings = this.deps.settingsFile();
    try {
      fs.mkdirSync(path.dirname(settings), { recursive: true });
      fs.writeFileSync(settings, OWN_SETTINGS);
    } catch (e) {
      return this.set("failed", `The tunnel's settings could not be written: ${(e as Error).message}`);
    }
    const isScript = /\.[cm]?js$/i.test(program);
    // Each address is a word of its own, and only plain addresses get here (readEmails): none can be read as an option.
    const args = ["tunnel", "--config", settings, "--no-autoupdate", "--url", `http://127.0.0.1:${this.deps.port()}`, ...emails.flatMap((email) => ["--allowed-mail", email])];
    const proc = spawn(isScript ? process.execPath : program, [...(isScript ? [program] : []), ...args], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    this.child = proc;
    let heard = "";
    proc.stderr?.setEncoding("utf8").on("data", (text: string) => {
      if (this.child !== proc || this.status !== "starting") return;
      heard = (heard + text).slice(-8000);
      const host = tunnelAddress(heard);
      if (!host) return;
      this.host = host;
      (this.deps.say ?? console.log)(`Friends are invited: ${emails.length} ${emails.length === 1 ? "address" : "addresses"} may come in at https://${host}/`);
      this.set("on");
    });
    proc.on("error", (e) => this.child === proc && ((this.child = null), this.set("failed", `The tunnel could not be started: ${e.message}`)));
    proc.on("close", () => {
      if (this.child !== proc) return;
      this.child = null;
      this.set("failed", this.status === "on" ? "The tunnel ended by itself. Start the invitation again; the link will be a new one." : "The tunnel did not start. Is this PC online?");
    });
    // An address should come within seconds.
    setTimeout(() => this.child === proc && this.status === "starting" && (this.end(), this.set("failed", "Cloudflare gave no address. Is this PC online? Try again in a minute.")), 45_000).unref();
  }

  private end(): void {
    const proc = this.child;
    this.child = null;
    proc?.kill();
  }

  /** Ends the invitation: the address stops working and every guest is shown out. */
  stop(): void {
    this.end();
    this.set("off");
  }

  /** Opens the window in which winget installs (or updates) cloudflared. False when it cannot be opened here. */
  install(): boolean {
    return openConsole("Install Cloudflare's tunnel program for The Table", "winget", ["install", "--id", WINGET_ID, "--exact", "--source", "winget"], { onClosed: () => this.deps.onChange(this.info()) });
  }
}
