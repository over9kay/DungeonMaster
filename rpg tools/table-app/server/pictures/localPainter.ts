import { spawn as nodeSpawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { PicturesInfo, PictureSource } from "../../shared/protocol.ts";
import { PictureError, type PictureRequest } from "./cloudflare.ts";

export type { PictureSource } from "../../shared/protocol.ts";

export interface LocalDeps {
  spawn: (command: string, args: string[], cwd: string, env?: Record<string, string>) => { on(event: "exit", cb: () => void): void; kill(): void };
  fetch: typeof fetch;
  exists: (path: string) => boolean;
  sleep: (ms: number) => Promise<void>;
}

const defaultDeps: LocalDeps = {
  // The service is told this process's id and ends itself when this process ends.
  spawn: (command, args, cwd, extraEnv = {}) => {
    const child = nodeSpawn(command, args, {
      cwd,
      stdio: "ignore",
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: "utf-8", HF_HUB_DISABLE_SYMLINKS_WARNING: "1", HF_HUB_DISABLE_PROGRESS_BARS: "1", ...extraEnv },
    });
    // A program that cannot even be started counts as one that ended; it must never crash the Table.
    return {
      on: (_event, cb) => {
        child.once("exit", cb);
        child.once("error", cb);
      },
      kill: () => void child.kill(),
    };
  },
  fetch: (...args) => fetch(...args),
  exists: (p) => fs.existsSync(p),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

const START_TRIES = 120; // half a second apart: one minute for the service to come up
const PAINT_TIMEOUT_MS = 240_000; // the first picture also loads the model

const MESSAGE = {
  notInstalled: "Pictures on this PC are not installed.",
  noStart: "The picture maker on this PC did not start.",
  failed: "This PC could not paint the picture.",
};

/** The sizes the local model is run at, by shape. */
function localSize(req: PictureRequest): { width: number; height: number } {
  if (req.width > req.height) return { width: 1024, height: 640 };
  if (req.width < req.height) return { width: 640, height: 1024 };
  return { width: 768, height: 768 };
}

/**
 * Paints with the model on this PC's graphics card. The Python service behind it is started
 * the first time a picture is wanted, so it costs nothing while only Cloudflare is used.
 * It cannot use reference portraits: heroes are painted from their written looks alone.
 */
export class LocalPainter {
  private readonly dir: string;
  private readonly base: string;
  private readonly deps: LocalDeps;
  private proc: ReturnType<LocalDeps["spawn"]> | null = null;
  private starting: Promise<void> | null = null;
  private readonly locate: (() => { python: string; codeDir: string; modelsDir?: string } | null) | null;

  /** `locate` finds the installed add-on; without it, the old hand-made `.venv` in `dir` is used. */
  constructor(opts: { dir: string; port: number; deps?: Partial<LocalDeps>; locate?: () => { python: string; codeDir: string; modelsDir?: string } | null }) {
    this.dir = opts.dir;
    this.base = `http://127.0.0.1:${opts.port}`;
    this.deps = { ...defaultDeps, ...opts.deps };
    this.locate = opts.locate ?? null;
  }

  private located(): { python: string; codeDir: string; modelsDir?: string } | null {
    if (this.locate) return this.locate();
    const python = path.win32.join(this.dir, ".venv", "Scripts", "python.exe");
    return this.deps.exists(python) ? { python, codeDir: this.dir } : null;
  }

  get installed(): boolean {
    return this.located() !== null;
  }

  stop(): void {
    this.proc?.kill();
    this.proc = null;
    this.starting = null;
  }

  async generate(req: PictureRequest): Promise<Buffer> {
    if (!this.installed) throw new PictureError(MESSAGE.notInstalled);
    await this.ensureStarted();
    let res: Response;
    try {
      res = await this.deps.fetch(`${this.base}/paint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: req.localPrompt ?? req.prompt, ...localSize(req) }),
        signal: AbortSignal.timeout(PAINT_TIMEOUT_MS),
      });
    } catch {
      throw new PictureError(MESSAGE.failed);
    }
    if (!res.ok) throw new PictureError(MESSAGE.failed);
    return Buffer.from(await res.arrayBuffer());
  }

  private ensureStarted(): Promise<void> {
    if (this.proc && !this.starting) return Promise.resolve();
    this.starting ??= this.start().finally(() => (this.starting = null));
    return this.starting;
  }

  private async start(): Promise<void> {
    const where = this.located();
    if (!where) throw new PictureError(MESSAGE.notInstalled);
    let proc: ReturnType<LocalDeps["spawn"]>;
    try {
      proc = this.deps.spawn(where.python, ["service.py", "--parent-pid", String(process.pid)], where.codeDir, where.modelsDir ? { HF_HOME: where.modelsDir } : {});
    } catch {
      throw new PictureError(MESSAGE.noStart);
    }
    this.proc = proc;
    proc.on("exit", () => {
      if (this.proc === proc) this.proc = null;
    });
    for (let i = 0; i < START_TRIES; i++) {
      try {
        const res = await this.deps.fetch(`${this.base}/health`, { signal: AbortSignal.timeout(3000) });
        if (res.ok) return;
      } catch {
        // not up yet
      }
      if (this.proc !== proc) break; // it died while starting
      await this.deps.sleep(500);
    }
    proc.kill();
    if (this.proc === proc) this.proc = null;
    throw new PictureError(MESSAGE.noStart);
  }
}

// With "claude" the GM draws the scenes itself; only hero portraits still come to a painter, as in automatic.
const SOURCES: PictureSource[] = ["auto", "cloudflare", "cloudflareFine", "local", "chatgpt", "claude"];
const CHAT_WAIT = "ChatGPT is painting this one. It takes a minute or two.";
const CLOUD_PAUSE_MS = 30 * 60 * 1000;

/** Paints with Cloudflare, with this PC, or with Cloudflare first and this PC when that fails. */
export class SwitchingPainter {
  private source: PictureSource;
  private note: string | null = null;
  private readonly cloud: { readonly available: boolean; generate(req: PictureRequest): Promise<Buffer> };
  private readonly local: { readonly installed: boolean; generate(req: PictureRequest): Promise<Buffer> };
  /** The slow, best painter on the ChatGPT sign-in. Absent when it is not installed. */
  private readonly chat: { readonly installed: boolean; generate(req: PictureRequest): Promise<Buffer> } | null;
  private readonly onSource: (source: PictureSource) => void;
  private readonly now: () => number;

  constructor(opts: {
    source: PictureSource;
    cloud: SwitchingPainter["cloud"];
    local: SwitchingPainter["local"];
    chat?: NonNullable<SwitchingPainter["chat"]>;
    onSource?: (source: PictureSource) => void;
    now?: () => number;
  }) {
    this.now = opts.now ?? (() => Date.now());
    this.source = SOURCES.includes(opts.source) ? opts.source : "auto";
    this.cloud = opts.cloud;
    this.local = opts.local;
    this.chat = opts.chat ?? null;
    this.onSource = opts.onSource ?? (() => {});
  }

  get available(): boolean {
    return this.cloud.available || this.local.installed || this.chatInstalled;
  }

  private get chatInstalled(): boolean {
    return this.chat?.installed === true;
  }

  info(): PicturesInfo {
    return { source: this.source, cloudflare: this.cloud.available, local: this.local.installed, chatgpt: this.chatInstalled };
  }

  /** ChatGPT paints everything when it is the chosen source, and the fine pictures in automatic. */
  private usesChat(req: { quality?: string; portrait?: boolean }): boolean {
    if (!this.chatInstalled || req.portrait || this.now() < this.chatPausedUntil) return false;
    return this.source === "chatgpt" || (this.source === "auto" && req.quality === "fine");
  }

  /** Something to tell the players before a picture that will take long. */
  waitNote(req: { quality?: string; portrait?: boolean }): string | null {
    return this.usesChat(req) ? CHAT_WAIT : null;
  }

  private chatPausedUntil = 0;

  setSource(source: PictureSource): void {
    if (!SOURCES.includes(source)) return;
    this.source = source;
    // Choosing again is a fresh start: Cloudflare gets another try.
    this.pausedUntil = 0;
    this.chatPausedUntil = 0;
    this.onSource(source);
  }

  /** In automatic: Cloudflare said its allowance is used up, and is left alone until this time. */
  private pausedUntil = 0;

  private get cloudPaused(): boolean {
    return this.now() < this.pausedUntil;
  }

  /** True when the next picture is expected to come out of Cloudflare's daily allowance. */
  metered(): boolean {
    if (this.source === "chatgpt" && this.usesChat({})) return false;
    return this.source === "cloudflare" || this.source === "cloudflareFine" || (this.source !== "local" && this.cloud.available && !this.cloudPaused);
  }

  /** Something the players should be told about the last picture, once. */
  takeNote(): string | null {
    const note = this.note;
    this.note = null;
    return note;
  }

  async generate(req: PictureRequest): Promise<Buffer> {
    this.note = null;
    if (this.usesChat(req)) {
      try {
        return await this.chat!.generate(req);
      } catch (err) {
        // ChatGPT could not: one of the quick painters takes over, and the players are told.
        if (!(err instanceof PictureError) || !(this.cloud.available || this.local.installed)) throw err;
        if (/used up|signed in/i.test(err.message)) this.chatPausedUntil = this.now() + CLOUD_PAUSE_MS;
        const bytes = await this.quick(req);
        this.note = `${err.message} This one was painted by the quick painter instead.`;
        return bytes;
      }
    }
    if (this.source === "cloudflare") return this.cloud.generate(req);
    // Cloudflare's bigger model for every picture; a hero's portrait stays with the simple one.
    if (this.source === "cloudflareFine") return this.cloud.generate(req.portrait ? req : { ...req, quality: "fine" });
    if (this.source === "local") return this.local.generate(req);
    return this.quick(req);
  }

  /** Cloudflare, and this PC when Cloudflare cannot. */
  private async quick(req: PictureRequest): Promise<Buffer> {
    if (!this.cloud.available || (this.cloudPaused && this.local.installed)) return this.local.generate(req);
    try {
      return await this.cloud.generate(req);
    } catch (err) {
      if (!(err instanceof PictureError) || !this.local.installed) throw err;
      // An empty allowance stays empty: do not ask again (and wait for the answer) before every
      // picture, and do not repeat the note. A passing failure is simply tried again next time.
      if (/used up/i.test(err.message)) this.pausedUntil = this.now() + CLOUD_PAUSE_MS;
      const bytes = await this.local.generate(req);
      this.note = `${err.message} This one was painted on this PC instead.`;
      return bytes;
    }
  }
}
