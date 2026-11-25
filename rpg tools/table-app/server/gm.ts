import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { ALLOWED_TOOLS, BUILTIN_TOOLS, makeCanUseTool, makePreToolUseHook } from "./permissions.ts";
import { tableToolServer } from "./tools/dice.ts";

export type QueryFn = typeof query;

export interface GmEvents {
  /** Incremental text of the GM message with this id. */
  delta: [id: string, text: string];
  /** The GM message with this id is finished; fullText is its complete text. */
  done: [id: string, fullText: string];
  busy: [busy: boolean];
  session: [sessionId: string];
  /** One plain sentence for the players. */
  error: [message: string];
}

export interface GmOptions {
  projectRoot: string;
  skillsDir: string;
  tableNote: string;
  sessionId?: string;
  model?: string | null;
  queryFn?: QueryFn;
}

const GM_SKILL = "barbarians-of-lemuria-dungeon-master";
const LIMIT_SENTENCE = "The Claude usage limit is reached. Everything is saved; continue when the limit resets.";
const LIMIT_PATTERN = /usage limit|rate limit|limit reached|hit your limit|limit will reset/i;
const SDK_ERROR_PREFIX = /^Claude Code returned an error result:\s*/i;

/**
 * One Game Master conversation. Each send() is one Agent SDK query that resumes the same session.
 * Only the GM's finished words leave this class: thinking, tool calls and tool results never do.
 */
export class GmSession extends EventEmitter<GmEvents> {
  sessionId: string | undefined;
  private running = false;
  private abort: AbortController | null = null;
  private readonly opts: GmOptions;
  private readonly queryFn: QueryFn;

  constructor(opts: GmOptions) {
    super();
    this.opts = opts;
    this.sessionId = opts.sessionId;
    this.queryFn = opts.queryFn ?? query;
  }

  get busy(): boolean {
    return this.running;
  }

  stop(): void {
    this.abort?.abort();
  }

  async send(prompt: string): Promise<void> {
    if (this.running) throw new Error("busy");
    this.running = true;
    this.emit("busy", true);

    const abort = new AbortController();
    this.abort = abort;
    let currentId: string | null = null;
    let currentText = "";
    let limitHit = false;
    let failure: string | null = null;

    const finishCurrent = (text?: string) => {
      const full = text ?? currentText;
      if (currentId !== null || full.length > 0) {
        this.emit("done", currentId ?? randomUUID(), full);
      }
      currentId = null;
      currentText = "";
    };

    try {
      const options: Record<string, unknown> = {
        cwd: this.opts.projectRoot,
        settingSources: ["user", "project"],
        settings: { disableAllHooks: true },
        skills: [GM_SKILL],
        tools: BUILTIN_TOOLS,
        allowedTools: ALLOWED_TOOLS,
        canUseTool: makeCanUseTool(this.opts.projectRoot, this.opts.skillsDir),
        hooks: { PreToolUse: [{ hooks: [makePreToolUseHook(this.opts.projectRoot, this.opts.skillsDir)] }] },
        mcpServers: { table: tableToolServer },
        strictMcpConfig: true,
        systemPrompt: { type: "preset", preset: "claude_code", append: this.opts.tableNote },
        includePartialMessages: true,
        abortController: abort,
      };
      if (this.sessionId) options.resume = this.sessionId;
      if (this.opts.model) options.model = this.opts.model;

      const stream = this.queryFn({ prompt, options } as Parameters<QueryFn>[0]) as AsyncIterable<any>;
      for await (const m of stream) {
        if (typeof m?.session_id === "string" && m.session_id !== this.sessionId) {
          this.sessionId = m.session_id;
          this.emit("session", m.session_id);
        }
        if (m?.type === "stream_event") {
          const ev = m.event;
          if (ev?.type === "content_block_delta" && ev.delta?.type === "text_delta" && typeof ev.delta.text === "string") {
            currentId ??= randomUUID();
            currentText += ev.delta.text;
            this.emit("delta", currentId, ev.delta.text);
          }
        } else if (m?.type === "assistant") {
          const blocks: any[] = Array.isArray(m.message?.content) ? m.message.content : [];
          const text = blocks
            .filter((b) => b?.type === "text" && typeof b.text === "string")
            .map((b) => b.text)
            .join("");
          if (text.length > 0) finishCurrent(text);
        } else if (m?.type === "rate_limit_event") {
          const status = m.rate_limit_info?.status;
          if (typeof status === "string" && status !== "allowed" && status !== "allowed_warning") limitHit = true;
        } else if (m?.type === "result" && (m.is_error || (m.subtype && m.subtype !== "success"))) {
          failure = typeof m.result === "string" && m.result ? m.result : Array.isArray(m.errors) ? m.errors.join("; ") : "unknown error";
        }
      }
    } catch (e) {
      if (!abort.signal.aborted) {
        const thrown = (e instanceof Error ? e.message : String(e)).replace(SDK_ERROR_PREFIX, "");
        failure = thrown || failure || "unknown error";
      }
    } finally {
      finishCurrent();
      if (failure !== null && !abort.signal.aborted) {
        this.emit("error", limitHit || LIMIT_PATTERN.test(failure) ? LIMIT_SENTENCE : `The GM could not answer: ${failure}`);
      }
      this.abort = null;
      this.running = false;
      this.emit("busy", false);
    }
  }
}
