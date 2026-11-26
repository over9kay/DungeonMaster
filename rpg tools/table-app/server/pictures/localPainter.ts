import { spawn as nodeSpawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { PicturesInfo, PictureSource } from "../../shared/protocol.ts";
import { PictureError, type PictureRequest } from "./cloudflare.ts";

export type { PictureSource } from "../../shared/protocol.ts";

export interface LocalDeps {
  spawn: (command: string, args: string[], cwd: string) => { on(event: "exit", cb: () => void): void; kill(): void };
  fetch: typeof fetch;
  exists: (path: string) => boolean;
  sleep: (ms: number) => Promise<void>;
}

const defaultDeps: LocalDeps = {
  // stdin stays a pipe on purpose: the service exits when it closes, i.e. when the Table stops.
  spawn: (command, args, cwd) =>
    nodeSpawn(command, args, {
      cwd,
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: "utf-8", HF_HUB_DISABLE_SYMLINKS_WARNING: "1", HF_HUB_DISABLE_PROGRESS_BARS: "1" },
    }),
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

  constructor(opts: { dir: string; port: number; deps?: Partial<LocalDeps> }) {
    this.dir = opts.dir;
    this.base = `http://127.0.0.1:${opts.port}`;
    this.deps = { ...defaultDeps, ...opts.deps };
  }

  private get python(): string {
    return path.win32.join(this.dir, ".venv", "Scripts", "python.exe");
  }

  get installed(): boolean {
    return this.deps.exists(this.python);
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
        body: JSON.stringify({ prompt: req.prompt, ...localSize(req) }),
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
    let proc: ReturnType<LocalDeps["spawn"]>;
    try {
      proc = this.deps.spawn(this.python, ["service.py", "--exit-with-parent"], this.dir);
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

const SOURCES: PictureSource[] = ["auto", "cloudflare", "local"];

/** Paints with Cloudflare, with this PC, or with Cloudflare first and this PC when that fails. */
export class SwitchingPainter {
  private source: PictureSource;
  private note: string | null = null;
  private readonly cloud: { readonly available: boolean; generate(req: PictureRequest): Promise<Buffer> };
  private readonly local: { readonly installed: boolean; generate(req: PictureRequest): Promise<Buffer> };
  private readonly onSource: (source: PictureSource) => void;

  constructor(opts: {
    source: PictureSource;
    cloud: SwitchingPainter["cloud"];
    local: SwitchingPainter["local"];
    onSource?: (source: PictureSource) => void;
  }) {
    this.source = SOURCES.includes(opts.source) ? opts.source : "auto";
    this.cloud = opts.cloud;
    this.local = opts.local;
    this.onSource = opts.onSource ?? (() => {});
  }

  get available(): boolean {
    return this.cloud.available || this.local.installed;
  }

  info(): PicturesInfo {
    return { source: this.source, cloudflare: this.cloud.available, local: this.local.installed };
  }

  setSource(source: PictureSource): void {
    if (!SOURCES.includes(source)) return;
    this.source = source;
    this.onSource(source);
  }

  /** True when the next picture is expected to come out of Cloudflare's daily allowance. */
  metered(): boolean {
    return this.source === "cloudflare" || (this.source === "auto" && this.cloud.available);
  }

  /** Something the players should be told about the last picture, once. */
  takeNote(): string | null {
    const note = this.note;
    this.note = null;
    return note;
  }

  async generate(req: PictureRequest): Promise<Buffer> {
    this.note = null;
    if (this.source === "cloudflare") return this.cloud.generate(req);
    if (this.source === "local") return this.local.generate(req);
    if (!this.cloud.available) return this.local.generate(req);
    try {
      return await this.cloud.generate(req);
    } catch (err) {
      if (!(err instanceof PictureError) || !this.local.installed) throw err;
      const bytes = await this.local.generate(req);
      this.note = `${err.message} This one was painted on this PC instead.`;
      return bytes;
    }
  }
}
