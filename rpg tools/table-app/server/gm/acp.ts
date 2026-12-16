import type { Readable, Writable } from "node:stream";

// The Agent Client Protocol (ACP): JSON-RPC 2.0, one message a line, over a program's stdin and stdout. Google's
// Antigravity CLI speaks it as `agy acp --stdio`; the Table is the client. Only what the Table needs is here.
// OpenAI's Codex app-server (`codex app-server`) speaks the same, one message a line, only without the "jsonrpc" field.

export class AcpError extends Error {
  constructor(
    message: string,
    readonly code?: number,
  ) {
    super(message);
  }
}

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; timer?: NodeJS.Timeout };

/** Lines longer than this are not JSON-RPC from the program: they are dropped, so memory cannot run away. */
const MAX_LINE = 32 * 1024 * 1024;

export interface ConnectionOptions {
  /** The program's name in sentences ("The Antigravity CLI"). */
  program?: string;
  /** False: messages go out without the "jsonrpc" field (Codex's app-server). */
  jsonrpc?: boolean;
}

export class AcpConnection {
  private nextId = 1;
  private readonly program: string;
  private readonly version: { jsonrpc?: "2.0" };
  private buffer = "";
  private closedWith: Error | null = null;
  private readonly pending = new Map<number, Pending>();
  private readonly notes = new Map<string, (params: any) => void>();
  private readonly asks = new Map<string, (params: any) => unknown>();

  constructor(
    input: Readable,
    private readonly output: Writable,
    opts: ConnectionOptions = {},
  ) {
    this.program = opts.program ?? "The Antigravity CLI";
    this.version = opts.jsonrpc === false ? {} : { jsonrpc: "2.0" };
    input.on("data", (chunk: Buffer | string) => this.take(typeof chunk === "string" ? chunk : chunk.toString("utf8")));
    input.on("close", () => this.close(new AcpError(`${this.program} ended.`)));
    input.on("error", (e: Error) => this.close(e));
    output.on("error", (e: Error) => this.close(e));
  }

  get closed(): boolean {
    return this.closedWith !== null;
  }

  /** Called for every notification with this method. */
  onNotification(method: string, fn: (params: any) => void): void {
    this.notes.set(method, fn);
  }

  /** Answers the program's own requests with this method (an exception is sent back as an error). */
  onRequest(method: string, fn: (params: any) => unknown): void {
    this.asks.set(method, fn);
  }

  request<T = any>(method: string, params: unknown, timeoutMs?: number): Promise<T> {
    if (this.closedWith) return Promise.reject(this.closedWith);
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      const entry: Pending = { resolve: resolve as (v: unknown) => void, reject };
      if (timeoutMs) {
        entry.timer = setTimeout(() => {
          this.pending.delete(id);
          reject(new AcpError(`${this.program} did not answer ${method} in time.`));
        }, timeoutMs);
        entry.timer.unref?.();
      }
      this.pending.set(id, entry);
      this.write({ ...this.version, id, method, params });
    });
  }

  notify(method: string, params: unknown): void {
    if (!this.closedWith) this.write({ ...this.version, method, params });
  }

  close(reason: Error = new AcpError("closed")): void {
    if (this.closedWith) return;
    this.closedWith = reason;
    for (const [id, p] of this.pending) {
      if (p.timer) clearTimeout(p.timer);
      this.pending.delete(id);
      p.reject(reason);
    }
  }

  private write(msg: object): void {
    try {
      this.output.write(`${JSON.stringify(msg)}\n`);
    } catch (e) {
      this.close(e instanceof Error ? e : new AcpError(String(e)));
    }
  }

  private take(text: string): void {
    this.buffer += text;
    if (this.buffer.length > MAX_LINE && !this.buffer.includes("\n")) this.buffer = "";
    let nl: number;
    while ((nl = this.buffer.indexOf("\n")) !== -1) {
      const line = this.buffer.slice(0, nl).trim();
      this.buffer = this.buffer.slice(nl + 1);
      if (line) this.line(line);
    }
  }

  private line(line: string): void {
    let msg: any;
    try {
      msg = JSON.parse(line);
    } catch {
      // The program printed something that is not a message (a log line): passed over.
      return;
    }
    if (!msg || typeof msg !== "object") return;
    const hasId = typeof msg.id === "number" || typeof msg.id === "string";
    if (hasId && typeof msg.method === "string") return void this.answer(msg.id, msg.method, msg.params);
    if (hasId) {
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      if (p.timer) clearTimeout(p.timer);
      if (msg.error) p.reject(new AcpError(typeof msg.error.message === "string" ? msg.error.message : "error", typeof msg.error.code === "number" ? msg.error.code : undefined));
      else p.resolve(msg.result);
      return;
    }
    if (typeof msg.method === "string") {
      try {
        this.notes.get(msg.method)?.(msg.params);
      } catch (e) {
        console.error(`Handling ${msg.method} from ${this.program} failed:`, e);
      }
    }
  }

  private async answer(id: number | string, method: string, params: unknown): Promise<void> {
    const fn = this.asks.get(method);
    if (!fn) return this.write({ ...this.version, id, error: { code: -32601, message: `Method not found: ${method}` } });
    try {
      const result = await fn(params);
      if (!this.closedWith) this.write({ ...this.version, id, result: result ?? null });
    } catch (e) {
      if (!this.closedWith) this.write({ ...this.version, id, error: { code: -32000, message: e instanceof Error ? e.message : String(e) } });
    }
  }
}
