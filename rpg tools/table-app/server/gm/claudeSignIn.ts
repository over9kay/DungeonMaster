import { spawn as nodeSpawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { AccountLine, SignInInfo } from "../../shared/protocol.ts";

/** The parts of a started program this file uses, so tests can hand in a fake one. */
export interface SignInChild {
  stdout: NodeJS.ReadableStream | null;
  stderr: NodeJS.ReadableStream | null;
  stdin: NodeJS.WritableStream | null;
  once(event: "exit" | "close", cb: (code: number | null) => void): unknown;
  once(event: "error", cb: (e: Error) => void): unknown;
  kill(): boolean;
}
export type SpawnFn = (command: string, args: string[], opts: { windowsHide: boolean; stdio: "pipe"; env: NodeJS.ProcessEnv }) => SignInChild;

const defaultSpawn: SpawnFn = (command, args, opts) => nodeSpawn(command, args, opts);

/** Signing in may take a while (a password manager, two-step codes), but not for ever. */
const SIGN_IN_TIMEOUT_MS = 600_000;
const STATUS_TIMEOUT_MS = 15_000;
/** Only the start of what claude.exe prints is needed: the sign-in page's address is near the top. */
const KEEP = 16 * 1024;
/** What the Claude page hands out to paste back. Anything else (spaces, line breaks) could send more than one line. */
const CODE_RE = /^[A-Za-z0-9#_.~-]{1,500}$/;

const TEXT = {
  missingExe: "The Claude part of the Table is missing. Please install the Table again.",
  notFinished: "Sign-in did not finish. Press Try again.",
  stopped: "Sign-in stopped.",
  tooLong: "Signing in took too long, so it was stopped. Press Try again.",
  badCode: "That code does not look right. Copy it again from the Claude page.",
  noAnswer: "Claude did not answer. If the GM does not reply either, sign in to Claude on this PC again.",
};

/** The claude.exe that comes with the Claude Agent SDK inside the program. */
export function claudeExe(program: string): string {
  return path.win32.join(program, "node_modules", "@anthropic-ai", "claude-agent-sdk-win32-x64", "claude.exe");
}

/** This process's surroundings without a developer key, so Claude can only use the subscription sign-in. */
function envWithoutKey(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  return env;
}

/** A broken pipe (claude.exe ended while it was written to) must never crash the Table; its exit says what happened. */
function quiet(child: SignInChild): void {
  for (const s of [child.stdin, child.stdout, child.stderr]) s?.on("error", () => {});
}

/** Runs "claude auth status --json" and gives back what it printed, read as JSON. */
export function claudeAuthStatus(exe: string, spawnFn: SpawnFn = defaultSpawn, timeoutMs = STATUS_TIMEOUT_MS): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let out = "";
    let done = false;
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      fn();
    };
    const child = spawnFn(exe, ["auth", "status", "--json"], { windowsHide: true, stdio: "pipe", env: envWithoutKey() });
    const timer = setTimeout(() => finish(() => (child.kill(), reject(new Error("claude auth status did not answer in time")))), timeoutMs);
    timer.unref?.();
    quiet(child);
    child.stdout?.on("data", (d: Buffer | string) => {
      out = (out + d.toString()).slice(0, 64 * 1024);
    });
    child.stdin?.end();
    child.once("error", (e: Error) => finish(() => reject(e)));
    // "Not signed in" may end with code 1, so the answer is read whatever the code.
    child.once("close", () =>
      finish(() => {
        try {
          resolve(JSON.parse(out.trim()));
        } catch {
          reject(new Error("claude auth status did not print JSON"));
        }
      }),
    );
  });
}

/** Claude's sign-in pages: the older address on claude.ai, and the one the current claude.exe has built in. */
const SIGN_IN_PAGES: { host: string; path: string }[] = [
  { host: "claude.ai", path: "/oauth/authorize" },
  { host: "claude.com", path: "/cai/oauth/authorize" },
];

/** The first Claude sign-in page in what claude.exe printed; only Claude's own sign-in pages are trusted. */
export function signInUrl(text: string): string | null {
  for (const match of text.matchAll(/https?:\/\/[^\s"'<>]+/g)) {
    let url: URL;
    try {
      url = new URL(match[0]);
    } catch {
      continue;
    }
    const page = url.protocol === "https:" && !url.username && !url.password && SIGN_IN_PAGES.some((p) => url.host === p.host && url.pathname.startsWith(p.path));
    if (page) return url.href;
  }
  return null;
}

export interface ClaudeSignInDeps {
  exe: string;
  spawn?: SpawnFn;
  exists?: (file: string) => boolean;
  /** Whether this PC is signed in now (checkClaude on claudeAuthStatus). */
  status: () => Promise<AccountLine>;
  /** Told every change, to broadcast. Never carries a pasted code. */
  onChange: (info: SignInInfo) => void;
  /** Someone has just signed in: the GM's model list can be fetched again. */
  onSignedIn: () => void;
  timeoutMs?: number;
}

/** Signs this PC in to Claude from the window, by running "claude auth login" without a terminal. */
export class ClaudeSignIn {
  private readonly deps: ClaudeSignInDeps;
  private state: SignInInfo = { state: "checking", detail: "", url: null };
  private child: SignInChild | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Whether a check has answered "not signed in"; ok after that counts as a new sign-in. */
  private wasOut = false;
  /** The login program has ended and its result is being asked; a check meanwhile would only answer twice. */
  private settling = false;

  constructor(deps: ClaudeSignInDeps) {
    this.deps = deps;
  }

  info(): SignInInfo {
    return { ...this.state };
  }

  private set(info: SignInInfo): void {
    this.state = info;
    this.deps.onChange(this.info());
  }

  /** Asks whether this PC is signed in. A local call; it does not use the model. */
  async check(): Promise<void> {
    if (this.child || this.settling) return;
    this.set({ state: "checking", detail: "Checking…", url: null });
    let line: AccountLine;
    try {
      line = await this.deps.status();
    } catch {
      line = { state: "unknown", detail: TEXT.noAnswer };
    }
    // A sign-in started while this check waited has the last word.
    if (this.child || this.settling) return;
    this.set({ state: line.state, detail: line.detail, url: null });
    if (line.state === "ok") {
      if (this.wasOut) this.deps.onSignedIn();
      this.wasOut = false;
    } else {
      this.wasOut = true;
    }
  }

  start(): void {
    if (this.child) return;
    const exists = this.deps.exists ?? fs.existsSync;
    if (!exists(this.deps.exe)) return this.set({ state: "failed", detail: TEXT.missingExe, url: null });
    const spawn = this.deps.spawn ?? defaultSpawn;
    let child: SignInChild;
    try {
      child = spawn(this.deps.exe, ["auth", "login", "--claudeai"], { windowsHide: true, stdio: "pipe", env: envWithoutKey() });
    } catch {
      return this.set({ state: "failed", detail: TEXT.missingExe, url: null });
    }
    this.child = child;
    quiet(child);
    this.set({ state: "signingIn", detail: "", url: null });

    // claude.exe opens the browser itself; its address is kept only as a fallback link.
    let printed = "";
    const read = (d: Buffer | string) => {
      if (this.child !== child || printed.length >= KEEP) return;
      printed = (printed + d.toString()).slice(0, KEEP);
      // Looked for again on every piece: an address cut in two must not stay cut.
      const url = signInUrl(printed);
      if (url && url !== this.state.url) this.set({ ...this.state, url });
    };
    child.stdout?.on("data", read);
    child.stderr?.on("data", read);

    this.timer = setTimeout(() => {
      if (this.child !== child) return;
      this.end();
      child.kill();
      this.set({ state: "failed", detail: TEXT.tooLong, url: null });
    }, this.deps.timeoutMs ?? SIGN_IN_TIMEOUT_MS);
    this.timer.unref?.();

    child.once("error", () => {
      if (this.child !== child) return;
      this.end();
      this.set({ state: "failed", detail: TEXT.missingExe, url: null });
    });
    child.once("exit", () => void this.exited(child));
  }

  /** The login program ended: whether it worked is asked, whatever its exit code. */
  private async exited(child: SignInChild): Promise<void> {
    if (this.child !== child) return;
    this.end();
    this.settling = true;
    let line: AccountLine | null = null;
    try {
      line = await this.deps.status();
    } catch {
      // said below
    } finally {
      this.settling = false;
    }
    if (this.child) return;
    if (line?.state === "ok") {
      this.wasOut = false;
      this.set({ state: "ok", detail: line.detail, url: null });
      this.deps.onSignedIn();
    } else {
      this.wasOut = true;
      this.set({ state: "failed", detail: TEXT.notFinished, url: null });
    }
  }

  /** Stops the sign-in. Only claude.exe is ended, never a browser it opened. */
  cancel(): void {
    const child = this.child;
    if (!child) return;
    this.end();
    child.kill();
    this.set({ state: "missing", detail: TEXT.stopped, url: null });
  }

  /** Passes a code from the Claude page to claude.exe. The code is never logged or sent to the window. */
  sendCode(code: string): void {
    const child = this.child;
    if (!child) return;
    const clean = typeof code === "string" ? code.trim() : "";
    if (!CODE_RE.test(clean)) return this.set({ ...this.state, detail: TEXT.badCode });
    try {
      child.stdin?.write(`${clean}\n`);
    } catch {
      // the program has just ended; its exit says what happened
    }
    if (this.state.detail) this.set({ ...this.state, detail: "" });
  }

  /** The Table is closing: no claude.exe is left behind. */
  stop(): void {
    const child = this.child;
    this.end();
    child?.kill();
  }

  private end(): void {
    this.child = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
