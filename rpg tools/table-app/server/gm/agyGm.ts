import { createHash, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ChildProcess } from "node:child_process";
import { AcpConnection } from "./acp.ts";
import { spawnAgy, type AgyModel } from "./agy.ts";
import type { GmEvents, GmOptions, GmRunner } from "./gm.ts";
import { googleId, googleModel } from "./gmProvider.ts";
import { isPathAllowed, type GmAccess } from "./permissions.ts";
import { fullPath, joinPath } from "../pathRules.ts";
import { fileToolList } from "../tools/fileTools.ts";
import { LoopbackMcp } from "../tools/mcpHttp.ts";
import { tableToolList } from "../tools/tableTools.ts";

// The Game Master played by Google, through Google's official Antigravity CLI (`agy acp --stdio`, the Agent Client
// Protocol). The CLI runs its own agent on this PC's Google sign-in; the Table hands it the same notes and the same
// tools as Claude (over the loopback MCP server in tools/mcpHttp.ts, its files through the same gate as Claude's) and
// answers its requests for permission: only reading what the GM may read is allowed, nothing else of its own tools.

const NO_CAMPAIGN = "<no campaign>";
const START_TIMEOUT_MS = 30_000;
const SESSION_TIMEOUT_MS = 90_000;
const SETTING_TIMEOUT_MS = 20_000;
/** The name the Table's tools have for the CLI. */
const SERVER = "table";

const NOT_INSTALLED =
  "Google's Antigravity CLI is not installed on this PC, so Google cannot play the Game Master. Install it (Accounts & keys, on the start page) or choose Claude as the GM in Settings.";
const NOT_SIGNED_IN = "Google's Antigravity CLI is not signed in on this PC. Sign in under Accounts & keys on the start page, or choose Claude as the GM in Settings.";
const LIMIT_SENTENCE = "Google's usage limit for your plan is reached. Everything is saved; continue when it resets, or choose Claude as the GM in Settings.";
const LIMIT_PATTERN = /quota|resource[_ ]exhausted|rate.?limit|usage limit|limit (is )?reached|too many requests|\b429\b/i;
const AUTH_PATTERN = /auth|sign.?in|log.?in|credential|unauthori[sz]ed|\b401\b/i;
const LOST_PATTERN = /not found|no such|unknown session|does not exist|invalid session|no session/i;

/**
 * What the CLI's agent is told before the Table's notes: the Table's tools are the only ones it uses. Its own tools
 * for files, commands, the web and the browser are refused at this table (the Table answers no to every request).
 */
export function agyToolsNote(workFolder: string): string {
  return `# How you work at this table

You are the Game Master at the Table, a program on the players' PC. Use only the tools of the MCP server named "${SERVER}" (call them with call_mcp_tool, ServerName "${SERVER}"):
- Read, Write, Edit, Glob and Grep for files. They take a path from the working folder, which here is \`${workFolder}\`, as the notes below give it (the campaign folder, then the file), or a full path. Glob and Grep need \`path\` set to the folder to look in.
- roll_dice, set_sound and the table's other tools (pictures, maps, the fight on screen), as the notes below describe them.
Your own built-in tools for files, commands, the web and the browser are switched off at this table: any call to one is refused, so do not try them. Do not plan or write task lists; just play.

`;
}

/** Which tool call a permission request is about. */
function locations(call: any): string[] {
  const out: string[] = [];
  for (const l of Array.isArray(call?.locations) ? call.locations : []) if (typeof l?.path === "string") out.push(l.path);
  const input = call?.rawInput && typeof call.rawInput === "object" ? call.rawInput : call?.args && typeof call.args === "object" ? call.args : {};
  for (const key of ["path", "Path", "file_path", "filePath", "AbsolutePath", "TargetFile", "SearchPath", "DirectoryPath"]) if (typeof input[key] === "string") out.push(input[key]);
  return out;
}

/** True when the request is the CLI reaching the Table's own tools (or reading their descriptions it keeps on disk). */
function isTableCall(call: any): boolean {
  const name = String(call?.name ?? call?.title ?? "").toLowerCase();
  const input = call?.rawInput && typeof call.rawInput === "object" ? call.rawInput : call?.args && typeof call.args === "object" ? call.args : {};
  const server = input.ServerName ?? input.serverName ?? input.server;
  if (server === SERVER && (name.includes("mcp") || typeof input.ToolName === "string" || typeof input.toolName === "string")) return true;
  // The CLI writes each MCP server's tool descriptions to a file of its own and reads them from there.
  const paths = locations(call);
  return paths.length > 0 && paths.every((p) => new RegExp(`[\\\\/]mcp[\\\\/]${SERVER}[\\\\/]`, "i").test(p) && !p.includes(".."));
}

/**
 * The Table's answer to the CLI asking whether its agent may use one of its own tools. Yes only for the Table's tools
 * and for reading what this evening's GM may read; no for everything else (writing, commands, the web, the browser).
 */
export function permissionFor(call: any, access: GmAccess): "allow" | "reject" {
  if (isTableCall(call)) return "allow";
  const kind = String(call?.kind ?? "");
  if (kind === "read" || kind === "search") {
    const paths = locations(call);
    if (paths.length > 0 && paths.every((p) => isPathAllowed(kind === "read" ? "Read" : "Grep", p, access))) return "allow";
  }
  return "reject";
}

function pick(options: any, want: "allow" | "reject"): { outcome: { outcome: "selected"; optionId: string } | { outcome: "cancelled" } } {
  const list: any[] = Array.isArray(options) ? options : [];
  const kinds = want === "allow" ? ["allow_once", "allow_always"] : ["reject_once", "reject_always"];
  const words = want === "allow" ? /\b(allow|approve|yes|accept)\b/i : /\b(reject|deny|no|decline)\b/i;
  const found = kinds.map((k) => list.find((o) => o?.kind === k)).find(Boolean) ?? list.find((o) => typeof o?.name === "string" && words.test(o.name));
  return found && typeof found.optionId === "string" ? { outcome: { outcome: "selected", optionId: found.optionId } } : { outcome: { outcome: "cancelled" } };
}

export interface AgyGmDeps {
  /** Where `agy` is (looked for afresh when the GM starts). */
  bin: () => string | null;
  /** The models the CLI says the sign-in offers, each time a session is opened. */
  onModels?: (models: AgyModel[]) => void;
  /** The folder that holds the CLI's own working folders, one per saga (the Table's data folder in the app). */
  workBase?: string;
}

/**
 * The CLI's working folder for one saga: an empty folder of the Table's own, the same from evening to evening. The CLI
 * may read its working folder without asking, so it is never the saga's: every file of the saga goes through the
 * Table's gate (the Read tool and the permission answers here), which keeps what the players undid out of reach.
 */
export function agyWorkFolder(base: string, campaignDir: string): string {
  const key = createHash("sha256").update(fullPath(campaignDir).toLowerCase()).digest("hex").slice(0, 16);
  return path.join(base, key);
}

/** One evening's Game Master on Google's Antigravity CLI. One send() is one reply, in the same conversation. */
export class AgyGmSession extends EventEmitter<GmEvents> implements GmRunner {
  readonly provider = "google" as const;
  /** The CLI cannot cut its memory back to an earlier message: going back starts it afresh, with a recap. */
  readonly rewinds = false;
  sessionId: string | undefined;
  private running = false;
  private readonly opts: GmOptions;
  private readonly deps: AgyGmDeps;
  private readonly access: GmAccess;
  private model: string | null;
  private child: ChildProcess | null = null;
  private conn: AcpConnection | null = null;
  private mcp: LoopbackMcp | null = null;
  /** The session open in the running CLI, and the model it was last set to there. */
  private open: string | null = null;
  private modelThere: string | null = null;
  private configOptions: any[] = [];
  private answering = "";
  /** Set while a reply is being written: where the CLI's words go. */
  private turn: { onUpdate: (u: any) => void } | null = null;
  private stopped = false;

  constructor(opts: GmOptions, deps: AgyGmDeps) {
    super();
    this.opts = opts;
    this.deps = deps;
    this.sessionId = opts.sessionId;
    this.model = opts.model ?? null;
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

  /** The CLI's working folder for this saga, made when missing. */
  private workFolder(): string {
    const dir = agyWorkFolder(this.deps.workBase ?? path.join(os.tmpdir(), "lemuria-google-gm"), this.access.campaignDir);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  setModel(model: string | null): void {
    this.model = model;
  }

  /** Its memory cannot be cut: it is started afresh instead (the Table asks for a recap). */
  rewindTo(_at: string): void {
    if (this.running) throw new Error("busy");
    this.sessionId = undefined;
    this.open = null;
  }

  stop(): void {
    if (!this.running) return;
    this.stopped = true;
    if (this.conn && this.open) this.conn.notify("session/cancel", { sessionId: this.open });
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

  private endProgram(): void {
    this.conn?.close();
    this.conn = null;
    this.open = null;
    this.modelThere = null;
    const child = this.child;
    this.child = null;
    if (child && child.exitCode === null) {
      try {
        child.stdin?.end();
        child.kill();
      } catch {
        // already gone
      }
    }
  }

  /** The Table's tools, offered on this PC's loopback address for the CLI to call. */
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

  /** The running CLI, started and greeted when there is none. */
  private async program(bin: string): Promise<AcpConnection> {
    if (this.conn && !this.conn.closed) return this.conn;
    this.endProgram();
    // It works in an empty folder of its own (agyWorkFolder): what it may read there without asking holds nothing.
    const cwd = this.workFolder();
    const child = spawnAgy(bin, ["acp", "--stdio"], { cwd, stdio: ["pipe", "pipe", "pipe"] });
    this.child = child;
    let said = "";
    child.stderr?.on("data", (d: Buffer) => {
      said = (said + d.toString("utf8")).slice(-4000);
    });
    const conn = new AcpConnection(child.stdout!, child.stdin!);
    this.conn = conn;
    child.once("error", (e) => conn.close(e));
    child.once("exit", (code) => {
      const last = said.trim().split(/\r?\n/).slice(-2).join(" ").slice(0, 300);
      conn.close(new Error(`The Antigravity CLI ended${code === null ? "" : ` (code ${code})`}${last ? `: ${last}` : "."}`));
      if (this.conn === conn) {
        this.conn = null;
        this.open = null;
        this.modelThere = null;
      }
    });
    conn.onNotification("session/update", (p) => {
      if (!p || p.sessionId !== this.open || !p.update) return;
      if (p.update.sessionUpdate === "config_option_update" && Array.isArray(p.update.configOptions)) this.configOptions = p.update.configOptions;
      this.turn?.onUpdate(p.update);
    });
    conn.onRequest("session/request_permission", (p) => {
      const answer = permissionFor(p?.toolCall, this.access);
      if (answer === "reject") console.log(`The Google GM was refused: ${String(p?.toolCall?.title ?? p?.toolCall?.kind ?? "a tool").slice(0, 120)}`);
      return pick(p?.options, answer);
    });
    // Asked for a file through the client: the same gate as everything else.
    conn.onRequest("fs/read_text_file", () => {
      throw new Error("Not available at the table.");
    });
    await conn.request(
      "initialize",
      { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }, clientInfo: { name: "the-table", version: "1" } },
      START_TIMEOUT_MS,
    );
    return conn;
  }

  /** The session to prompt: this evening's, opened again after a restart, or a new one. Null when its memory is gone. */
  private async session(conn: AcpConnection): Promise<string | null> {
    if (this.open) return this.open;
    const mcp = await this.tools();
    const where = mcp.address!;
    const mcpServers = [{ type: "http", name: SERVER, url: where.url, headers: where.headers }];
    const cwd = this.workFolder();
    // Never kept with the conversation on purpose: who sits at the table changes from evening to evening.
    const _meta = { antigravity: { systemPrompt: { append: agyToolsNote(this.opts.projectRoot) + this.opts.tableNote } } };
    let opened: any;
    if (this.sessionId) {
      try {
        opened = await conn.request("session/load", { sessionId: this.sessionId, cwd, mcpServers, _meta }, SESSION_TIMEOUT_MS);
      } catch (e) {
        if (LOST_PATTERN.test(e instanceof Error ? e.message : String(e))) return null;
        throw e;
      }
      this.open = this.sessionId;
    } else {
      opened = await conn.request("session/new", { cwd, mcpServers, _meta }, SESSION_TIMEOUT_MS);
      if (!opened || typeof opened.sessionId !== "string" || !opened.sessionId) throw new Error("The Antigravity CLI did not open a conversation.");
      this.open = opened.sessionId;
      this.sessionId = opened.sessionId;
      this.fire("session", opened.sessionId);
    }
    this.modelThere = null;
    this.configOptions = Array.isArray(opened?.configOptions) ? opened.configOptions : [];
    const offered: AgyModel[] = Array.isArray(opened?.models?.availableModels)
      ? opened.models.availableModels.filter((m: any) => typeof m?.modelId === "string").map((m: any) => ({ id: m.modelId, name: typeof m.name === "string" ? m.name : m.modelId }))
      : [];
    const modelOption = this.configOptions.find((o) => o?.id === "model" || o?.category === "model");
    const fromOption: AgyModel[] = Array.isArray(modelOption?.options) ? modelOption.options.filter((o: any) => typeof o?.value === "string").map((o: any) => ({ id: o.value, name: typeof o.name === "string" ? o.name : o.value })) : [];
    if (offered.length || fromOption.length) this.deps.onModels?.(offered.length ? offered : fromOption);
    // Every request of the CLI's agent must come to the Table to be answered: its own "ask first" mode.
    await this.setOption(conn, "mode", "default").catch(() => {});
    return this.open;
  }

  private async setOption(conn: AcpConnection, id: "mode" | "model", value: string): Promise<boolean> {
    const option = this.configOptions.find((o) => o?.id === id || o?.category === id);
    if (option) {
      if (option.currentValue === value) return true;
      if (Array.isArray(option.options) && !option.options.some((o: any) => o?.value === value)) return false;
      const res = await conn.request<any>("session/set_config_option", { sessionId: this.open, configId: option.id, value }, SETTING_TIMEOUT_MS);
      if (Array.isArray(res?.configOptions)) this.configOptions = res.configOptions;
      return true;
    }
    await conn.request(id === "mode" ? "session/set_mode" : "session/set_model", id === "mode" ? { sessionId: this.open, modeId: value } : { sessionId: this.open, modelId: value }, SETTING_TIMEOUT_MS);
    return true;
  }

  /** The model the conversation answers with: the chosen one, or the CLI's own when none is chosen. */
  private async applyModel(conn: AcpConnection): Promise<void> {
    const wanted = googleModel(this.model);
    if (wanted && wanted !== this.modelThere) {
      try {
        if (await this.setOption(conn, "model", wanted)) this.modelThere = wanted;
      } catch (e) {
        console.error("Could not choose the Google model:", e instanceof Error ? e.message : e);
      }
    }
    const option = this.configOptions.find((o) => o?.id === "model" || o?.category === "model");
    const now = typeof option?.currentValue === "string" ? option.currentValue : wanted;
    if (now && now !== this.answering) {
      this.answering = now;
      console.log(`The GM is played by Google's ${now}.`);
      this.fire("model", googleId(now));
    }
  }

  async send(prompt: string): Promise<void> {
    if (this.running) throw new Error("busy");
    this.running = true;
    this.stopped = false;
    this.fire("busy", true);
    let currentId: string | null = null;
    let currentText = "";
    let failure: string | null = null;
    let lost = false;
    /** True once the GM wrote anything or used a tool in this reply. */
    let acted = false;
    let stopReason = "";
    const finishCurrent = () => {
      const id = currentId;
      const text = currentText;
      currentId = null;
      currentText = "";
      if (id !== null && text.length > 0) this.fire("done", id, text);
    };
    let chunkFrom: string | null = null;
    try {
      const bin = this.deps.bin();
      if (!bin) {
        failure = NOT_INSTALLED;
        return;
      }
      const conn = await this.program(bin);
      const sessionId = await this.session(conn);
      if (sessionId === null) {
        lost = true;
        return;
      }
      await this.applyModel(conn);
      if (this.stopped) return;
      this.turn = {
        onUpdate: (u) => {
          const kind = u?.sessionUpdate;
          if (kind === "agent_message_chunk") {
            const text = u.content?.type === "text" && typeof u.content.text === "string" ? u.content.text : "";
            if (!text) return;
            // A new message of the CLI's own is a new message on screen.
            const from = typeof u.messageId === "string" ? u.messageId : null;
            if (currentId !== null && from !== null && chunkFrom !== null && from !== chunkFrom) finishCurrent();
            chunkFrom = from;
            currentId ??= randomUUID();
            currentText += text;
            acted = true;
            this.fire("delta", currentId, text);
          } else if (kind === "tool_call") {
            // Words before a tool call are a message of their own, as with Claude.
            finishCurrent();
            chunkFrom = null;
            acted = true;
          }
        },
      };
      const result = await conn.request<any>("session/prompt", { sessionId, prompt: [{ type: "text", text: prompt }] });
      stopReason = typeof result?.stopReason === "string" ? result.stopReason : "end_turn";
      if (stopReason !== "end_turn" && stopReason !== "cancelled") failure = stopReason === "refusal" ? "Google's model refused to answer that." : `The GM stopped early (${stopReason}).`;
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
          this.fire("lostMemory");
        } else if (failure !== null && !this.stopped) {
          const text =
            failure === NOT_INSTALLED
              ? failure
              : LIMIT_PATTERN.test(failure)
                ? LIMIT_SENTENCE
                : AUTH_PATTERN.test(failure) && !acted
                  ? NOT_SIGNED_IN
                  : `The GM could not answer: ${failure}`;
          this.fire("error", text);
        }
      } finally {
        const complete = !lost && failure === null && !this.stopped && stopReason !== "cancelled";
        this.running = false;
        this.fire("turn", acted ? randomUUID() : null, complete);
        this.fire("busy", false);
      }
    }
  }
}
