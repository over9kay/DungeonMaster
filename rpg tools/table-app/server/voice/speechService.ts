import { spawn as nodeSpawn } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import path from "node:path";

export type SpeechStatus = "off" | "loading" | "ready" | "failed";

/** Where the speech helper runs from: its Python, its code, and its voices folder. */
export interface SpeechPlace {
  python: string;
  codeDir: string;
  voicesDir?: string;
  /** Where its models are downloaded to (an add-on's own folder); absent: the usual Hugging Face cache. */
  modelsDir?: string;
}

export interface SpeechDeps {
  spawn: (command: string, args: string[], cwd: string, env?: Record<string, string>) => { on(event: "exit", cb: (code: number | null) => void): void; kill(): void };
  fetch: typeof fetch;
  exists: (path: string) => boolean;
  setTimeout: (cb: () => void, ms: number) => unknown;
}

const HEALTH_EVERY_MS = 1000;
const RESTART_AFTER_MS = 5000;
const MAX_STARTS = 3;
const MAX_HINTS = 300;
const REQUEST_TIMEOUT_MS = 30_000;

const REASON = {
  off: "Speech is not installed on this PC.",
  loading: "Speech is warming up…",
  retrying: "Speech stopped working. The Table is trying to bring it back.",
  gaveUp: "Speech could not be started. You can keep playing by typing.",
};

const defaultDeps: SpeechDeps = {
  spawn: (command, args, cwd, env = {}) =>
    // The service is told this process's id and ends itself when this process ends, so no
    // speech process is ever left behind.
    {
      const child = nodeSpawn(command, args, {
        cwd,
        stdio: "ignore",
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: "utf-8", HF_HUB_DISABLE_SYMLINKS_WARNING: "1", ...env },
      });
      // A program that cannot even be started counts as one that ended; it must never crash the Table.
      return {
        on: (_event: "exit", cb: (code: number | null) => void) => {
          child.once("exit", cb);
          child.once("error", () => cb(null));
        },
        kill: () => void child.kill(),
      };
    },
  fetch: (...args) => fetch(...args),
  exists: (p) => fs.existsSync(p),
  setTimeout: (cb, ms) => setTimeout(cb, ms),
};

/** Starts the local Python speech service, watches it, and passes requests on to it. */
export class SpeechService extends EventEmitter<{ status: [status: SpeechStatus, reason: string] }> {
  status: SpeechStatus = "off";
  reason: string = REASON.off;
  private readonly dir: string;
  private readonly base: string;
  private readonly deps: SpeechDeps;
  private proc: ReturnType<SpeechDeps["spawn"]> | null = null;
  /** Starts in a row that did not reach "ready". */
  private failedStarts = 0;
  private stopped = false;
  /** Increases with every process, so an old process's timers and exits are ignored. */
  private generation = 0;

  private readonly locate: (() => SpeechPlace | null) | null;

  /** `locate` finds the installed add-on; without it, the old hand-made `.venv` in `dir` is used. */
  constructor(opts: { dir: string; port: number; deps?: Partial<SpeechDeps>; locate?: () => SpeechPlace | null }) {
    super();
    this.dir = opts.dir;
    this.locate = opts.locate ?? null;
    this.base = `http://127.0.0.1:${opts.port}`;
    this.deps = { ...defaultDeps, ...opts.deps };
  }

  start(): void {
    this.stopped = false;
    const where = this.locate ? this.locate() : this.oldPlace();
    if (!where) return this.set("off", REASON.off);
    this.launch(where);
  }

  stop(): void {
    this.stopped = true;
    this.generation++;
    this.proc?.kill();
    this.proc = null;
    this.set("off", REASON.off);
  }

  /** The standard voices found in the service's voices folder. */
  async listVoices(): Promise<{ name: string; lang: "de" | "en"; speakers: string[] }[]> {
    this.requireReady();
    const res = await this.request("/voices", { method: "GET" });
    const body = (await res.json().catch(() => null)) as { voices?: unknown } | null;
    const list = Array.isArray(body?.voices) ? body.voices : [];
    return list.flatMap((v: any) =>
      typeof v?.name === "string" && (v.lang === "de" || v.lang === "en")
        ? [{ name: v.name, lang: v.lang, speakers: Array.isArray(v.speakers) ? v.speakers.filter((s: unknown) => typeof s === "string") : [] }]
        : [],
    );
  }

  /** Speaks with the default voice of the language, or with one particular voice (and mood). */
  async speak(text: string, lang: "de" | "en", voice?: { name: string; speaker: string | null }): Promise<Uint8Array> {
    this.requireReady();
    const res = await this.request("/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(voice ? { text, lang, voice: voice.name, speaker: voice.speaker } : { text, lang }),
    });
    return new Uint8Array(await res.arrayBuffer());
  }

  async transcribe(audio: Uint8Array, contentType: string, hints: string[]): Promise<{ text: string; language: string }> {
    this.requireReady();
    const form = new FormData();
    form.append("hints", hints.join(", ").slice(0, MAX_HINTS));
    form.append("audio", new Blob([audio as BlobPart], { type: contentType }), "speech");
    const res = await this.request("/transcribe", { method: "POST", body: form });
    const body = (await res.json().catch(() => null)) as { text?: unknown; language?: unknown } | null;
    return {
      text: typeof body?.text === "string" ? body.text : "",
      language: typeof body?.language === "string" ? body.language : "",
    };
  }

  private requireReady(): void {
    if (this.status !== "ready") throw new Error("speech not ready");
  }

  private async request(route: string, init: RequestInit): Promise<Response> {
    let res: Response;
    try {
      // A service that hangs instead of crashing must not hold a lane on "Working it out…" forever.
      res = await this.deps.fetch(this.base + route, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch {
      throw new Error("speech failed");
    }
    if (!res.ok) throw new Error("speech failed");
    return res;
  }

  private set(status: SpeechStatus, reason: string): void {
    if (status === this.status && reason === this.reason) return;
    this.status = status;
    this.reason = reason;
    try {
      this.emit("status", status, reason);
    } catch (e) {
      console.error("speech status listener failed:", e);
    }
  }

  private oldPlace(): SpeechPlace | null {
    const python = path.join(this.dir, ".venv", "Scripts", "python.exe");
    return this.deps.exists(python) ? { python, codeDir: this.dir } : null;
  }

  private launch(where: SpeechPlace): void {
    const generation = ++this.generation;
    this.set("loading", REASON.loading);
    let proc: ReturnType<SpeechDeps["spawn"]>;
    try {
      proc = this.deps.spawn(where.python, ["service.py", "--parent-pid", String(process.pid)], where.codeDir, {
        ...(where.voicesDir ? { LEMURIA_VOICES: where.voicesDir } : {}),
        ...(where.modelsDir ? { HF_HOME: where.modelsDir } : {}),
      });
    } catch {
      return this.onExit(generation, where);
    }
    this.proc = proc;
    proc.on("exit", () => this.onExit(generation, where));
    this.pollHealth(generation);
  }

  private onExit(generation: number, where: SpeechPlace): void {
    if (generation !== this.generation || this.stopped) return;
    this.proc = null;
    this.failedStarts++;
    if (this.failedStarts >= MAX_STARTS) return this.set("failed", REASON.gaveUp);
    this.set("failed", REASON.retrying);
    this.deps.setTimeout(() => {
      if (generation === this.generation && !this.stopped) this.launch(where);
    }, RESTART_AFTER_MS);
  }

  private pollHealth(generation: number): void {
    this.deps.setTimeout(async () => {
      if (generation !== this.generation || this.stopped) return;
      let ready = false;
      try {
        const res = await this.deps.fetch(`${this.base}/health`);
        ready = res.ok && ((await res.json()) as { status?: string }).status === "ready";
      } catch {
        ready = false;
      }
      if (generation !== this.generation || this.stopped) return;
      if (ready) {
        this.failedStarts = 0;
        this.set("ready", "");
        return;
      }
      this.pollHealth(generation);
    }, HEALTH_EVERY_MS);
  }
}
