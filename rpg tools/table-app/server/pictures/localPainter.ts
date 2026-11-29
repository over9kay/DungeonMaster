import { spawn as nodeSpawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PictureError, type PictureRequest } from "./cloudflare.ts";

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
