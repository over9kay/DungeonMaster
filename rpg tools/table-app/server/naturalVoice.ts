import { spawn as nodeSpawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export interface NaturalDeps {
  spawn: (command: string, args: string[], cwd: string) => { on(event: "exit", cb: () => void): void; kill(): void };
  fetch: typeof fetch;
  exists: (path: string) => boolean;
  sleep: (ms: number) => Promise<void>;
}

const defaultDeps: NaturalDeps = {
  // The service is told this process's id and ends itself when this process ends.
  spawn: (command, args, cwd) => {
    const child = nodeSpawn(command, args, {
      cwd,
      stdio: "ignore",
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: "utf-8", HF_HUB_DISABLE_SYMLINKS_WARNING: "1", HF_HUB_DISABLE_PROGRESS_BARS: "1" },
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

const START_TRIES = 120;
/** The first sentence also loads the model, which takes a while. */
const SPEAK_TIMEOUT_MS = 180_000;

/**
 * The natural-sounding voice (Chatterbox) on this PC's graphics card. Its Python service is
 * started the first time the voice is used and stopped when no language uses it any more,
 * because it holds a good part of the video memory while it runs.
 */
export class NaturalVoice {
  private readonly dir: string;
  private readonly base: string;
  private readonly deps: NaturalDeps;
  private proc: ReturnType<NaturalDeps["spawn"]> | null = null;
  private starting: Promise<void> | null = null;

  constructor(opts: { dir: string; port: number; deps?: Partial<NaturalDeps> }) {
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

  async speak(text: string, lang: "de" | "en"): Promise<Uint8Array> {
    if (!this.installed) throw new Error("natural voice not installed");
    await this.ensureStarted();
    const res = await this.deps.fetch(`${this.base}/speak`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang }),
      signal: AbortSignal.timeout(SPEAK_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error("natural voice failed");
    return new Uint8Array(await res.arrayBuffer());
  }

  private ensureStarted(): Promise<void> {
    if (this.proc && !this.starting) return Promise.resolve();
    this.starting ??= this.start().finally(() => (this.starting = null));
    return this.starting;
  }

  private async start(): Promise<void> {
    const proc = this.deps.spawn(this.python, ["service.py", "--parent-pid", String(process.pid)], this.dir);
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
      if (this.proc !== proc) break; // it ended, or was stopped, while starting
      await this.deps.sleep(500);
    }
    proc.kill();
    if (this.proc === proc) this.proc = null;
    throw new Error("natural voice did not start");
  }
}
