import { createHash, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AcpConnection } from "./acp.ts";
import { agyWorkFolder } from "./agyGm.ts";
import { openAppServer, type CodexModel, parseCodexModels } from "./codex.ts";
import type { GmEvents, GmOptions, GmRunner } from "./gm.ts";
import { chatgptId, chatgptModel } from "./gmProvider.ts";
import type { GmAccess } from "./permissions.ts";
import { joinPath } from "../pathRules.ts";
import { fileToolList } from "../tools/fileTools.ts";
import { LoopbackMcp } from "../tools/mcpHttp.ts";
import { tableToolList } from "../tools/tableTools.ts";

// The Game Master played by ChatGPT, through OpenAI's official Codex program (`codex app-server`). Codex runs its own
// agent on this PC's ChatGPT sign-in; the Table hands it the same notes and the same tools as Claude (over the loopback
// MCP server in tools/mcpHttp.ts, its files through the same gate as Claude's). Everything else of Codex's own is
// switched off for this conversation (commands, the web, pictures of its own, plugins, the owner's other MCP servers),
// and anything it still asks permission for is refused.

const NO_CAMPAIGN = "<no campaign>";
const START_TIMEOUT_MS = 30_000;
const THREAD_TIMEOUT_MS = 90_000;
/** How long a stopped reply may take to end before Codex is ended. */
const STOP_GRACE_MS = 20_000;
/** The name the Table's tools have for Codex. */
const SERVER = "table";
/** Remembers which notes each conversation was given, in the GM's working folder for the saga. */
const NOTES_FILE = "notes.json";
/** Codex's own tools that have nothing to do at the table. */
const FEATURES_OFF = [
  "shell_tool",
  "unified_exec",
  "view_image",
  "image_generation",
  "apps",
  "plugins",
  "multi_agent",
  "hooks",
  "goals",
  "tool_suggest",
  "browser_use",
  "browser_use_external",
  "computer_use",
  "in_app_browser",
  "code_mode",
  "memories",
  "request_permissions_tool",
  "sleep_tool",
];
/** A thinking effort the owner may have set for programming: too slow for a table that waits. */
const SLOW_EFFORT = new Set(["high", "xhigh", "max", "ultra"]);

const NOT_INSTALLED =
  "OpenAI's Codex is not installed on this PC, so ChatGPT cannot play the Game Master. Install it (Accounts & keys, on the start page) or choose another GM in Settings.";
const NOT_SIGNED_IN = "Codex is not signed in with ChatGPT on this PC. Sign in under Accounts & keys on the start page, or choose another GM in Settings.";
const LIMIT_SENTENCE = "ChatGPT's usage limit for your plan is reached. Everything is saved; continue when it resets, or choose another GM in Settings.";
const NO_MODEL = "That ChatGPT model is not available on your plan. Choose another one in the GM menu under Settings.";
const LIMIT_PATTERN = /usage ?limit|rate.?limit|limit (is |has been )?reached|too many requests|\b429\b/i;
const AUTH_PATTERN = /unauthori[sz]ed|\b401\b|not (signed|logged) in|log ?in again|sign ?in again|authenticat|token (has )?expired/i;
const LOST_PATTERN = /not found|no rollout|no such|does not exist|unknown thread|invalid thread|invalid session|no thread/i;

/**
 * What ChatGPT is told before the Table's notes, in place of Codex's own instructions for programming: who it is here,
 * and that the Table's tools are the only ones it has.
 */
export function codexToolsNote(workFolder: string): string {
  return `# How you work at this table

You are the Game Master at the Table, a program on the players' PC. Everything you write is shown to the players as the Game Master's words, so write only what they should read.
Your tools are those of the MCP server named "${SERVER}":
- Read, Write, Edit, Glob and Grep for files. They take a path from the working folder, which here is \`${workFolder}\`, as the notes below give it (the campaign folder, then the file), or a full path. Glob and Grep need \`path\` set to the folder to look in.
- roll_dice, set_sound and the table's other tools (pictures, maps, the fight on screen), as the notes below describe them.
There is no shell, no web search and no other way to files at this table: use only these tools. Do not plan or write task lists; just play.
`;
}

/** A short code for the notes a conversation was given. */
const noteKey = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 32);

/** Why a turn failed, as Codex says it (its message, and the kind of failure where it names one). */
function failureOf(error: any): string {
  if (!error || typeof error !== "object") return "unknown error";
  const info = error.codexErrorInfo;
  const kind = typeof info === "string" ? info : info && typeof info === "object" ? Object.keys(info)[0] ?? "" : "";
  const message = typeof error.message === "string" ? error.message : "";
  const more = typeof error.additionalDetails === "string" ? error.additionalDetails : "";
  return [kind, message, more].filter(Boolean).join(": ").slice(0, 400) || "unknown error";
}

/** The players' sentence for a failed reply. */
function sentenceFor(failure: string, acted: boolean): string {
  if (failure === NOT_INSTALLED) return failure;
  if (/^(usageLimitExceeded|rateLimitExceeded)\b/.test(failure) || LIMIT_PATTERN.test(failure)) return LIMIT_SENTENCE;
  if (/^modelNotFound\b/.test(failure)) return NO_MODEL;
  if (!acted && (/^unauthorized\b/.test(failure) || AUTH_PATTERN.test(failure))) return NOT_SIGNED_IN;
  return `The GM could not answer: ${failure}`;
}

export interface CodexGmDeps {
  /** Where Codex is (looked for afresh when the GM starts). */
  bin: () => string | null;
  /** The models Codex says the sign-in offers, each time the program is started. */
  onModels?: (models: CodexModel[]) => void;
  /** The folder that holds Codex's working folders for the GM, one per saga (the Table's data folder in the app). */
  workBase?: string;
  /** How long a stopped reply may take to end before Codex is ended (the tests' is short). */
  stopGraceMs?: number;
}

type TurnHandlers = {
  delta: (itemId: string, text: string) => void;
  started: (item: any) => void;
  completed: (item: any) => void;
  error: (error: any) => void;
  ended: (turn: any) => void;
  broken: (e: Error) => void;
};

/** One evening's Game Master on ChatGPT through Codex. One send() is one reply (one turn), in the same conversation. */
export class CodexGmSession extends EventEmitter<GmEvents> implements GmRunner {
  readonly provider = "chatgpt" as const;
  /** Codex can cut a conversation back to an earlier turn (thread/revert). */
  readonly rewinds = true;
  sessionId: string | undefined;
  private running = false;
  private readonly opts: GmOptions;
  private readonly deps: CodexGmDeps;
  private readonly access: GmAccess;
  private model: string | null;
  private server: Awaited<ReturnType<typeof openAppServer>> | null = null;
  private mcp: LoopbackMcp | null = null;
  /** The conversation loaded in the running program, and the model it answers with there. */
  private open: string | null = null;
  private modelThere: string | null = null;
  private effort: string | null = null;
  /** The model Codex answers with when none is asked for: the owner's own setting, or else the sign-in's usual one. */
  private usual: string | null = null;
  /** Counts the replies, so a late look at a stopped one cannot touch the next. */
  private replies = 0;
  /** After the players went back: the turn the conversation must end with before the next reply. */
  private keepUpTo: string | null;
  private turnId: string | null = null;
  private turn: TurnHandlers | null = null;
  private stopped = false;
  private answering = "";

  constructor(opts: GmOptions, deps: CodexGmDeps) {
    super();
    this.opts = opts;
    this.deps = deps;
    this.sessionId = opts.sessionId;
    this.model = opts.model ?? null;
    this.keepUpTo = opts.resumeAt ?? null;
    this.access = {
      workFolder: opts.projectRoot,
      campaignDir: opts.campaignDir ?? joinPath(opts.projectRoot, NO_CAMPAIGN),
      skillsDir: opts.skillsDir,
      noSkills: opts.noSkills === true,
      readOnlyDirs: opts.readOnlyDirs ?? [],
      privateDirs: opts.privateDirs ?? [],
    };
  }

  get busy(): boolean {
    return this.running;
  }

  setModel(model: string | null): void {
    this.model = model;
  }

  /** The conversation is cut back to this turn before the next reply. */
  rewindTo(at: string): void {
    if (this.running) throw new Error("busy");
    this.keepUpTo = at;
  }

  stop(): void {
    if (!this.running) return;
    this.stopped = true;
    void this.interrupt();
    // A Codex that does not stop is ended (the reply then ends as stopped); the next reply starts it again.
    const reply = this.replies;
    setTimeout(() => {
      if (this.running && this.stopped && this.replies === reply) this.endProgram();
    }, this.deps.stopGraceMs ?? STOP_GRACE_MS).unref?.();
  }

  close(): void {
    this.stop();
    this.endProgram();
    void this.mcp?.stop();
    this.mcp = null;
  }

  private fire<K extends keyof GmEvents>(event: K, ...args: GmEvents[K]): void {
    try {
      (this.emit as (event: K, ...args: GmEvents[K]) => boolean)(event, ...args);
    } catch (e) {
      console.error(`table listener for "${event}" failed:`, e);
    }
  }

  /** Codex's working folder for this saga: an empty folder of the Table's own, the same from evening to evening. */
  private workFolder(): string {
    const dir = agyWorkFolder(this.deps.workBase ?? path.join(os.tmpdir(), "lemuria-chatgpt-gm"), this.access.campaignDir);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  private endProgram(): void {
    const server = this.server;
    this.server = null;
    this.open = null;
    this.modelThere = null;
    server?.end();
  }

  /** Asks Codex to stop the turn. Right after it began Codex may not know it yet: then it is asked again. */
  private async interrupt(): Promise<void> {
    for (let i = 0; i < 6 && this.running; i++) {
      const conn = this.server?.conn;
      if (conn && this.open && this.turnId) {
        try {
          await conn.request("turn/interrupt", { threadId: this.open, turnId: this.turnId }, 10_000);
          return;
        } catch {
          // not running yet (or already over): looked at again below
        }
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  /** The Table's tools, offered on this PC's loopback address for Codex to call. */
  private async tools(): Promise<LoopbackMcp> {
    if (this.mcp) return this.mcp;
    const o = this.opts;
    const mcp = new LoopbackMcp(SERVER, [
      ...tableToolList({
        paint: o.paint,
        describeHero: o.describeHero,
        drawMap: o.drawMap,
        updateMap: o.updateMap,
        drawInventory: o.drawInventory,
        drawPicture: o.drawPicture,
        onRoll: o.onRoll,
        dice: o.dice,
        fight: o.fight,
        sceneDef: o.sceneDef,
        scene: o.scene,
        words: o.words,
        sounds: o.sounds,
      }),
      ...fileToolList(this.access),
    ]);
    await mcp.start();
    this.mcp = mcp;
    return mcp;
  }

  /** The running program, started and greeted when there is none. */
  private async program(bin: string): Promise<AcpConnection> {
    if (this.server && !this.server.conn.closed) return this.server.conn;
    this.endProgram();
    const server = await openAppServer(bin, { cwd: this.workFolder(), timeoutMs: START_TIMEOUT_MS });
    this.server = server;
    const { conn, child } = server;
    child.once("exit", () => {
      if (this.server === server) {
        this.server = null;
        this.open = null;
        this.modelThere = null;
      }
      this.turn?.broken(new Error("Codex ended before the reply was finished."));
    });
    const mine = (p: any) => p && (p.threadId === undefined || p.threadId === this.open);
    conn.onNotification("item/agentMessage/delta", (p) => mine(p) && typeof p.delta === "string" && this.turn?.delta(String(p.itemId ?? ""), p.delta));
    conn.onNotification("item/started", (p) => mine(p) && this.turn?.started(p.item));
    conn.onNotification("item/completed", (p) => mine(p) && this.turn?.completed(p.item));
    conn.onNotification("error", (p) => mine(p) && p.willRetry !== true && this.turn?.error(p.error));
    conn.onNotification("turn/completed", (p) => mine(p) && (!this.turnId || p.turn?.id === this.turnId) && this.turn?.ended(p.turn));
    conn.onNotification("model/rerouted", (p) => console.log("Codex answers with another model:", JSON.stringify(p).slice(0, 200)));
    // Whatever Codex still asks permission for is refused: the Table's tools need no permission (see config()).
    const refuse = (what: string) => console.log(`The ChatGPT GM was refused: ${what}`);
    conn.onRequest("item/commandExecution/requestApproval", () => (refuse("a command"), { decision: "decline" }));
    conn.onRequest("item/fileChange/requestApproval", () => (refuse("a file change"), { decision: "decline" }));
    conn.onRequest("item/permissions/requestApproval", () => (refuse("more permissions"), { permissions: {}, scope: "turn" }));
    conn.onRequest("execCommandApproval", () => (refuse("a command"), { decision: { denied: { rejection: "Not at this table." } } }));
    conn.onRequest("applyPatchApproval", () => (refuse("a file change"), { decision: { denied: { rejection: "Not at this table." } } }));
    conn.onRequest("item/tool/requestUserInput", () => ({ answers: {} }));
    conn.onRequest("item/tool/call", () => ({ contentItems: [{ type: "inputText", text: "That tool is not available at this table." }], success: false }));
    // An MCP server's own questions: the Table's server asks none, so one from it can only be Codex asking whether a tool may run.
    conn.onRequest("mcpServer/elicitation/request", (p) => (p?.serverName === SERVER ? { action: "accept", content: {}, _meta: null } : (refuse("a question of another tool server"), { action: "decline", content: null, _meta: null })));
    return conn;
  }

  /**
   * How this conversation is set up, every time it is opened: the Table's tools; the owner's own MCP servers, Codex's
   * plugins, apps, commands, the web, its own pictures, skills and memories off.
   */
  private async config(conn: AcpConnection, mcp: LoopbackMcp, cwd: string): Promise<Record<string, unknown>> {
    const where = mcp.address!;
    const headers = Object.fromEntries(where.headers.map((h) => [h.name, h.value]));
    const servers: Record<string, unknown> = {};
    try {
      const read = await conn.request<any>("config/read", { cwd }, START_TIMEOUT_MS);
      const theirs = read?.config?.mcp_servers;
      if (theirs && typeof theirs === "object") for (const name of Object.keys(theirs)) if (name !== SERVER) servers[name] = { enabled: false };
      const effort = read?.config?.model_reasoning_effort;
      this.effort = typeof effort === "string" && SLOW_EFFORT.has(effort) ? "medium" : null;
      const own = read?.config?.model;
      this.usual = typeof own === "string" && own.trim() ? own.trim() : null;
    } catch (e) {
      console.error("Could not read Codex's settings:", e instanceof Error ? e.message : e);
    }
    servers[SERVER] = { url: where.url, http_headers: headers, default_tools_approval_mode: "approve", required: true, startup_timeout_sec: 30, tool_timeout_sec: 600 };
    return {
      mcp_servers: servers,
      features: Object.fromEntries(FEATURES_OFF.map((f) => [f, false])),
      web_search: "disabled",
      project_doc_max_bytes: 0,
      skills: { include_instructions: false, bundled: { enabled: false } },
    };
  }

  /** The notes each conversation of this saga was last given. */
  private notesGiven(cwd: string): Record<string, string> {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(cwd, NOTES_FILE), "utf8"));
      return raw && typeof raw === "object" ? raw : {};
    } catch {
      return {};
    }
  }

  private noteGiven(cwd: string, threadId: string, key: string): void {
    try {
      const all = this.notesGiven(cwd);
      all[threadId] = key;
      fs.writeFileSync(path.join(cwd, NOTES_FILE), JSON.stringify(all, null, 1));
    } catch (e) {
      console.error("Could not note which notes the ChatGPT GM has:", e instanceof Error ? e.message : e);
    }
  }

  /** The conversation to answer in: this evening's, opened again after a restart, or a new one. Null when its memory is gone. */
  private async thread(conn: AcpConnection): Promise<string | null> {
    if (this.open) return this.open;
    const mcp = await this.tools();
    const cwd = this.workFolder();
    const base = codexToolsNote(this.opts.projectRoot);
    const note = this.opts.tableNote;
    const key = noteKey(`${base}\n${note}`);
    const wanted = chatgptModel(this.model);
    const params = {
      cwd,
      approvalPolicy: "untrusted",
      sandbox: "read-only",
      config: await this.config(conn, mcp, cwd),
      baseInstructions: base,
      developerInstructions: note,
      ...(wanted ? { model: wanted } : {}),
    };
    let opened: any;
    const saved = this.sessionId;
    const isNew = !saved;
    if (saved) {
      try {
        opened = await conn.request("thread/resume", { threadId: saved, ...params, excludeTurns: true }, THREAD_TIMEOUT_MS);
      } catch (e) {
        if (LOST_PATTERN.test(e instanceof Error ? e.message : String(e))) return null;
        throw e;
      }
      this.open = saved;
      // A conversation keeps the notes it began with: tonight's, when they differ, are added as the newest.
      if (this.notesGiven(cwd)[saved] !== key) {
        try {
          const text = `The Table's notes for this evening. They take the place of the notes given before.\n\n${base}\n${note}`;
          await conn.request("thread/inject_items", { threadId: saved, items: [{ type: "message", role: "developer", content: [{ type: "input_text", text }] }] }, THREAD_TIMEOUT_MS);
          this.noteGiven(cwd, saved, key);
        } catch (e) {
          console.error("Could not give the ChatGPT GM tonight's notes:", e instanceof Error ? e.message : e);
        }
      }
    } else {
      opened = await conn.request("thread/start", { ...params, ephemeral: false }, THREAD_TIMEOUT_MS);
      const id = opened?.thread?.id;
      if (typeof id !== "string" || !id) throw new Error("Codex did not open a conversation.");
      this.open = id;
      this.sessionId = id;
      this.noteGiven(cwd, id, key);
      this.fire("session", id);
      // So the owner knows it in the Codex app, where Codex lists its conversations.
      void conn.request("thread/name/set", { threadId: id, name: "The Table: Game Master" }, THREAD_TIMEOUT_MS).catch(() => {});
    }
    this.modelThere = typeof opened?.model === "string" ? opened.model : null;
    // A new conversation with no model asked for answers with the usual one: the truest word on which that is.
    if (isNew && !wanted && this.modelThere) this.usual = this.modelThere;
    // The models of the sign-in, for the menu; and which of them is the usual one, unless that is known by now.
    const models = await conn.request("model/list", {}, THREAD_TIMEOUT_MS).then(parseCodexModels, () => []);
    if (models.length) this.deps.onModels?.(models);
    this.usual ??= models.find((m) => m.usual)?.id ?? null;
    return this.open;
  }

  /**
   * Cuts the conversation back to the turn the players went back to (every later turn is taken out). False when that
   * turn is not in it: its memory must then start afresh.
   */
  private async cut(conn: AcpConnection, threadId: string): Promise<boolean> {
    const keep = this.keepUpTo;
    if (!keep) return true;
    let after: string | null = null;
    let found = false;
    let cursor: string | null = null;
    for (let page = 0; page < 40 && !found; page++) {
      const res: any = await conn.request("thread/turns/list", { threadId, limit: 50, sortDirection: "desc", itemsView: "notLoaded", ...(cursor ? { cursor } : {}) }, THREAD_TIMEOUT_MS);
      for (const t of Array.isArray(res?.data) ? res.data : []) {
        if (t?.id === keep) {
          found = true;
          break;
        }
        if (typeof t?.id === "string") after = t.id;
      }
      cursor = typeof res?.nextCursor === "string" ? res.nextCursor : null;
      if (!cursor) break;
    }
    if (!found) return false;
    if (after) await conn.request("thread/revert", { threadId, beforeTurnId: after }, THREAD_TIMEOUT_MS);
    this.keepUpTo = null;
    return true;
  }

  async send(prompt: string): Promise<void> {
    if (this.running) throw new Error("busy");
    this.running = true;
    this.stopped = false;
    this.turnId = null;
    this.replies++;
    this.fire("busy", true);
    let currentId: string | null = null;
    let currentItem: string | null = null;
    let currentText = "";
    let failure: string | null = null;
    let lastError: any = null;
    let lost = false;
    /** True once the GM wrote anything or used a tool in this reply. */
    let acted = false;
    let status = "";
    const finishCurrent = () => {
      const id = currentId;
      const text = currentText;
      currentId = null;
      currentItem = null;
      currentText = "";
      if (id !== null && text.length > 0) this.fire("done", id, text);
    };
    try {
      const bin = this.deps.bin();
      if (!bin) {
        failure = NOT_INSTALLED;
        return;
      }
      const conn = await this.program(bin);
      const threadId = await this.thread(conn);
      if (threadId === null || !(await this.cut(conn, threadId))) {
        lost = true;
        return;
      }
      if (this.stopped) return;
      const ended = new Promise<any>((resolve, reject) => {
        this.turn = {
          delta: (itemId, text) => {
            if (!text) return;
            // A new message of Codex's own is a new message on screen.
            if (currentId !== null && currentItem !== itemId) finishCurrent();
            currentItem = itemId;
            currentId ??= randomUUID();
            currentText += text;
            acted = true;
            this.fire("delta", currentId, text);
          },
          started: (item) => {
            const kind = typeof item?.type === "string" ? item.type : "";
            // Words before a tool call are a message of their own, as with Claude. Thinking and the prompt itself are not shown.
            if (kind && !["agentMessage", "userMessage", "reasoning", "plan", "hookPrompt", "contextCompaction"].includes(kind)) {
              finishCurrent();
              acted = true;
            }
          },
          completed: (item) => {
            if (item?.type !== "agentMessage" || typeof item.text !== "string" || !item.text) return;
            if (item.id === currentItem) {
              currentText = item.text;
              return;
            }
            // A message that came whole, without being written out bit by bit.
            finishCurrent();
            currentItem = item.id;
            currentId = randomUUID();
            currentText = item.text;
            acted = true;
            this.fire("delta", currentId, item.text);
          },
          error: (error) => {
            lastError = error;
          },
          ended: (turn) => resolve(turn),
          broken: (e) => reject(e),
        };
      });
      // A model asked for stays the conversation's model: with "usual" chosen again, the usual one is asked for.
      const wanted = chatgptModel(this.model) ?? this.usual;
      const started = await conn.request<any>("turn/start", {
        threadId,
        input: [{ type: "text", text: prompt, text_elements: [] }],
        ...(wanted && wanted !== this.modelThere ? { model: wanted } : {}),
        ...(this.effort ? { effort: this.effort } : {}),
      });
      if (wanted) this.modelThere = wanted;
      this.turnId = typeof started?.turn?.id === "string" ? started.turn.id : null;
      if (this.modelThere && this.modelThere !== this.answering) {
        this.answering = this.modelThere;
        console.log(`The GM is played by ChatGPT's ${this.modelThere}.`);
        this.fire("model", chatgptId(this.modelThere));
      }
      if (this.stopped) void this.interrupt();
      const turn = await ended;
      status = typeof turn?.status === "string" ? turn.status : "completed";
      if (status === "failed") failure = failureOf(turn?.error ?? lastError);
    } catch (e) {
      const said = e instanceof Error ? e.message : String(e);
      if (!this.stopped) failure = said || "unknown error";
    } finally {
      this.turn = null;
      try {
        finishCurrent();
        if (lost) {
          this.sessionId = undefined;
          this.open = null;
          this.keepUpTo = null;
          this.fire("lostMemory");
        } else if (failure !== null && !this.stopped) {
          this.fire("error", sentenceFor(failure, acted));
        }
      } finally {
        const complete = !lost && failure === null && !this.stopped && status !== "interrupted";
        const at = acted ? this.turnId : null;
        this.running = false;
        this.fire("turn", at, complete);
        this.fire("busy", false);
      }
    }
  }
}
