import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { query } from "@anthropic-ai/claude-agent-sdk";
import path from "node:path";
import { ALLOWED_TOOLS, BUILTIN_TOOLS, makeCanUseTool, makePreToolUseHook, type GmAccess } from "./permissions.ts";
import { LEGACY_SKILL } from "./skill.ts";
import { makeTableToolServer, type PictureHooks } from "../tools/tableTools.ts";
import type { GmProvider } from "./gmProvider.ts";

export type QueryFn = typeof query;

const win = path.win32;
/** Stands in for the campaign folder when none was given: a name no folder can have, so nothing matches it. */
const NO_CAMPAIGN = "<no campaign>";

export interface GmEvents {
  /** Incremental text of the GM message with this id. */
  delta: [id: string, text: string];
  /** The GM message with this id is finished; fullText is its complete text. */
  done: [id: string, fullText: string];
  busy: [busy: boolean];
  session: [sessionId: string];
  /** The id of the Claude model that is really answering. */
  model: [model: string];
  /** One plain sentence for the players. */
  error: [message: string];
  /**
   * Claude no longer has its memory of this evening (the saved conversation is gone from this PC, or was made
   * in another working folder). Nothing was answered; the session is forgotten and the next send starts afresh.
   */
  lostMemory: [];
  /**
   * A turn is over. `at` is the GM's own id of the last message of the turn (null when it
   * wrote none); `complete` is false when the turn was stopped or failed.
   */
  turn: [at: string | null, complete: boolean];
}

/**
 * What the Table needs of a Game Master, whichever AI plays it: Claude (GmSession, below) or Google
 * (AgyGmSession in agyGm.ts). Each send() is one reply; the events say what it wrote.
 */
export interface GmRunner extends EventEmitter<GmEvents> {
  /** Which AI this is. Absent: Claude (the fakes in the tests). */
  readonly provider?: GmProvider;
  /**
   * False when this AI cannot cut its memory back to an earlier message: going back then starts its memory afresh,
   * with a recap from the saga's record. Absent: it can.
   */
  readonly rewinds?: boolean;
  sessionId: string | undefined;
  readonly busy: boolean;
  send(prompt: string): Promise<void>;
  stop(): void;
  setModel(model: string | null): void;
  rewindTo(at: string): void;
  /** The evening is over: anything the GM keeps running (a helper program) is ended. */
  close?(): void;
}

export interface GmOptions {
  /** The GM's working folder (its cwd). Claude files its memory of the evening under this folder, so it must stay the same from evening to evening. */
  projectRoot: string;
  /** The folder of the campaign being played (a full path): the only place the GM may write. Absent: `projectRoot` is closed entirely. */
  campaignDir?: string;
  skillsDir: string;
  /** Folders the GM may read and never write: the page folders of the rulebooks at hand, and nothing else. */
  readOnlyDirs?: string[];
  /** Folders the GM may never touch even inside the campaign (the Table's program and data folders). */
  privateDirs?: string[];
  tableNote: string;
  /** False when the GM skill is not installed: its text is then part of tableNote, and no skill is asked for. */
  useSkill?: boolean;
  /**
   * True when the GM's instructions are the Table's own (the core and the game's pack, in tableNote): Claude's
   * installed skills are then switched off for the GM, so it can neither see nor load one.
   */
  noSkills?: boolean;
  sessionId?: string;
  /** The players went back in time: the session is resumed only up to this message. */
  resumeAt?: string | null;
  model?: string | null;
  queryFn?: QueryFn;
  /** Paints a picture for the players. Absent when the table has no pictures. */
  paint?: PictureHooks["paint"];
  describeHero?: PictureHooks["describeHero"];
  /** Draws a map from data, exactly. */
  drawMap?: PictureHooks["drawMap"];
  updateMap?: PictureHooks["updateMap"];
  /** Draws a sheet of what the heroes carry. */
  drawInventory?: PictureHooks["drawInventory"];
  drawPicture?: PictureHooks["drawPicture"];
  /** Shows the GM's rolls to the players. */
  onRoll?: PictureHooks["onRoll"];
  /** The game's dice, for the GM's dice tool. */
  dice?: PictureHooks["dice"];
  /** The fight on the players' screen (start_fight, update_fight, end_fight). */
  fight?: PictureHooks["fight"];
  /** What the game calls a player's character, for the words of the GM's tools. */
  words?: PictureHooks["words"];
  /** The background sounds the game offers (set_sound takes only these). */
  sounds?: PictureHooks["sounds"];
  /** What the game's pack says about its fights; the fight tools are made from it. */
  sceneDef?: PictureHooks["sceneDef"];
  /** Sets the background sound the players hear (set_sound). */
  scene?: PictureHooks["scene"];
}

const LIMIT_SENTENCE = "The Claude usage limit is reached. Everything is saved; continue when the limit resets.";
const PAID_KEY_SENTENCE =
  "The Table stopped because Claude would have run on a paid API key instead of this PC's Claude login. Nothing was sent.";
const LIMIT_PATTERN = /usage limit|rate limit|limit reached|hit your limit|limit will reset/i;
const SDK_ERROR_PREFIX = /^Claude Code returned an error result:\s*/i;
/** What Claude says when the conversation to resume is not on this PC (deleted after its keeping time) or belongs to another folder. */
const LOST_MEMORY_PATTERN = /no conversation found with session id|this session is from a different directory/i;

/**
 * One Game Master conversation. Each send() is one Agent SDK query that resumes the same session.
 * Only the GM's finished words leave this class: thinking, tool calls and tool results never do.
 */
export class GmSession extends EventEmitter<GmEvents> implements GmRunner {
  readonly provider = "claude" as const;
  readonly rewinds = true;
  sessionId: string | undefined;
  private running = false;
  private abort: AbortController | null = null;
  private readonly opts: GmOptions;
  private readonly queryFn: QueryFn;
  private model: string | null;
  private answering = "";
  /** Where the GM's memory must be cut at the next reply, after the players went back. */
  private resumeAt: string | null;

  constructor(opts: GmOptions) {
    super();
    this.opts = opts;
    this.model = opts.model ?? null;
    this.sessionId = opts.sessionId;
    this.resumeAt = opts.resumeAt ?? null;
    this.queryFn = opts.queryFn ?? query;
  }

  /** Changes which Claude model answers, from the next reply on. null is the PC's usual one. */
  setModel(model: string | null): void {
    this.model = model;
  }

  /**
   * The players went back to an earlier point: from its next reply on the GM remembers
   * nothing after the message with this id. Only between turns.
   */
  rewindTo(at: string): void {
    if (this.running) throw new Error("busy");
    this.resumeAt = at;
  }

  get busy(): boolean {
    return this.running;
  }

  stop(): void {
    this.abort?.abort();
  }

  /** Emits an event; a listener that throws (e.g. a failed save) must never break the GM. */
  private fire<K extends keyof GmEvents>(event: K, ...args: GmEvents[K]): void {
    try {
      (this.emit as (event: K, ...args: GmEvents[K]) => boolean)(event, ...args);
    } catch (e) {
      console.error(`table listener for "${event}" failed:`, e);
    }
  }

  async send(prompt: string): Promise<void> {
    if (this.running) throw new Error("busy");
    this.running = true;
    this.fire("busy", true);

    const abort = new AbortController();
    this.abort = abort;
    let currentId: string | null = null;
    let currentText = "";
    let limitHit = false;
    let paidKey = false;
    let failure: string | null = null;
    /** The id of the last message of this turn, as the session stores it. */
    let lastAt: string | null = null;
    const cutAt = this.sessionId ? this.resumeAt : null;
    const resumed = this.sessionId;
    /** True once the GM wrote anything in this turn: then its memory was clearly there. */
    let answered = false;
    const access: GmAccess = {
      workFolder: this.opts.projectRoot,
      // Without a campaign nothing in the working folder is open.
      campaignDir: this.opts.campaignDir ?? win.join(this.opts.projectRoot, NO_CAMPAIGN),
      skillsDir: this.opts.skillsDir,
      noSkills: this.opts.noSkills === true,
      readOnlyDirs: this.opts.readOnlyDirs ?? [],
      privateDirs: this.opts.privateDirs ?? [],
    };

    const finishCurrent = (text?: string) => {
      const full = text ?? currentText;
      const id = currentId;
      currentId = null;
      currentText = "";
      if (id !== null || full.length > 0) {
        answered = true;
        this.fire("done", id ?? randomUUID(), full);
      }
    };

    try {
      const options: Record<string, unknown> = {
        cwd: this.opts.projectRoot,
        settingSources: ["user", "project"],
        // No hooks from the PC's own Claude settings, and none of Claude's automatic notes: the working folder is also where
        // the Table is developed, and the GM must neither read a developer's notes nor leave its own there.
        settings: { disableAllHooks: true, autoMemoryEnabled: false, includeGitInstructions: false },
        // An empty list is "no skill at all"; leaving the option out would let Claude's usual ones through.
        ...(this.opts.noSkills ? { skills: [] } : this.opts.useSkill === false ? {} : { skills: [LEGACY_SKILL] }),
        tools: this.opts.noSkills ? BUILTIN_TOOLS.filter((t) => t !== "Skill") : BUILTIN_TOOLS,
        allowedTools: this.opts.noSkills ? ALLOWED_TOOLS.filter((t) => t !== "Skill") : ALLOWED_TOOLS,
        canUseTool: makeCanUseTool(access),
        hooks: { PreToolUse: [{ hooks: [makePreToolUseHook(access)] }] },
        mcpServers: {
          table: makeTableToolServer({
            paint: this.opts.paint,
            describeHero: this.opts.describeHero,
            drawMap: this.opts.drawMap,
            updateMap: this.opts.updateMap,
            drawInventory: this.opts.drawInventory,
            drawPicture: this.opts.drawPicture,
            onRoll: this.opts.onRoll,
            dice: this.opts.dice,
            fight: this.opts.fight,
            sceneDef: this.opts.sceneDef,
            scene: this.opts.scene,
            words: this.opts.words,
            sounds: this.opts.sounds,
          }),
        },
        strictMcpConfig: true,
        // Never recorded with the conversation: who sits at the table (and where the campaign's folder is) changes
        // from evening to evening, and a resumed evening must get today's note, not the one it started with.
        systemPrompt: { type: "preset", preset: "claude_code", append: this.opts.tableNote, snapshot: false },
        includePartialMessages: true,
        abortController: abort,
      };
      if (this.sessionId) options.resume = this.sessionId;
      if (cutAt) options.resumeSessionAt = cutAt;
      if (this.model) options.model = this.model;

      const stream = this.queryFn({ prompt, options } as Parameters<QueryFn>[0]) as AsyncIterable<any>;
      for await (const m of stream) {
        // The Table is free to run: it must be on this PC's Claude login, never a billed API key.
        if (m?.type === "system" && m.subtype === "init" && typeof m.apiKeySource === "string" && m.apiKeySource !== "none") {
          paidKey = true;
          abort.abort();
          break;
        }
        // For checking what the GM is really offered (LEMURIA_TRACE=1): its tools, skills, commands and plugins, once per reply.
        if (m?.type === "system" && m.subtype === "init" && process.env.LEMURIA_TRACE === "1") {
          console.log(`The GM is offered: ${JSON.stringify({ tools: m.tools, skills: m.skills, slash_commands: m.slash_commands, plugins: m.plugins, agents: m.agents })}`);
        }
        // Shown in the launcher window, so it can be seen which model is really answering.
        if (m?.type === "system" && m.subtype === "init" && typeof m.model === "string" && m.model !== this.answering) {
          this.answering = m.model;
          console.log(`The GM is played by ${m.model}.`);
          this.fire("model", m.model);
        }
        // A reply that failed outright names a session of its own (one that holds nothing): it never replaces the evening's.
        const failedResult = m?.type === "result" && Boolean(m.is_error || (m.subtype && m.subtype !== "success"));
        if (!failedResult && typeof m?.session_id === "string" && m.session_id !== this.sessionId) {
          this.sessionId = m.session_id;
          this.fire("session", m.session_id);
        }
        // Only the GM's own chain of messages counts, not what a helper inside a tool wrote.
        if ((m?.type === "assistant" || m?.type === "user") && typeof m.uuid === "string" && !m.parent_tool_use_id) lastAt = m.uuid;
        if (m?.type === "stream_event") {
          const ev = m.event;
          if (ev?.type === "content_block_delta" && ev.delta?.type === "text_delta" && typeof ev.delta.text === "string") {
            currentId ??= randomUUID();
            currentText += ev.delta.text;
            this.fire("delta", currentId, ev.delta.text);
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
      // The conversation to resume could not be found: nothing was said, and asking again cannot help.
      const lost = resumed !== undefined && !answered && currentId === null && failure !== null && !abort.signal.aborted && !paidKey && LOST_MEMORY_PATTERN.test(failure);
      try {
        finishCurrent();
        if (paidKey) {
          this.fire("error", PAID_KEY_SENTENCE);
        } else if (lost) {
          // Not an error for the players to read: the Table says it in its own words and asks again with a recap.
          this.sessionId = undefined;
          this.resumeAt = null;
          this.fire("lostMemory");
        } else {
          // A reply that failed or was stopped before the GM did anything at all changed nothing: the evening keeps the
          // conversation it had, whatever session that start reported (else the next try would look for one that
          // does not exist).
          if (resumed !== undefined && lastAt === null && this.sessionId !== resumed && (failure !== null || abort.signal.aborted)) {
            this.sessionId = resumed;
            this.fire("session", resumed);
          }
          if (failure !== null && !abort.signal.aborted) this.fire("error", limitHit || LIMIT_PATTERN.test(failure) ? LIMIT_SENTENCE : `The GM could not answer: ${failure}`);
        }
      } finally {
        const complete = !paidKey && failure === null && !abort.signal.aborted;
        // Once the GM has written on from the earlier point, that cut is done for good. Until
        // then (a reply stopped before its first word) the next reply cuts at the same place.
        if (cutAt && lastAt && this.resumeAt === cutAt) this.resumeAt = null;
        this.abort = null;
        this.running = false;
        this.fire("turn", lastAt, complete);
        this.fire("busy", false);
      }
    }
  }
}
