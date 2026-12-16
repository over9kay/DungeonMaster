import fs from "node:fs";
import path from "node:path";
import type { ChatItem, Lane, RollFace, RollStep, TableRoll } from "../../shared/protocol.ts";
import { isSceneId, type SceneId } from "../../shared/ambience.ts";
import { MAX_AFTER, ROLL_TEXT_MAX, MAX_DICE } from "../../shared/dice.ts";
import { rollsText } from "../table/round.ts";
import { mergeUntold, type Untold } from "../table/untold.ts";
import { writeWholeFile } from "../wholeFile.ts";

/** A point the table can go back to: the end of one finished GM turn. */
export interface Checkpoint {
  id: string;
  /** How many chat items there were when the turn ended. */
  chatCount: number;
  /** The GM's own id of its last message of that turn: its memory is cut back to there. */
  sessionAt: string;
  /** The folder (inside the campaign's undo history) holding the campaign files as they were. */
  snapshot: string;
  /**
   * How the GM had been told to reach the campaign's folder when this point was made (see EveningState.campaignPath).
   * Going back to the point cuts the GM's memory to before anything it was told later.
   */
  campaignPath?: string;
}

export interface EveningState {
  sessionId: string | null;
  /**
   * Which AI the conversation in `sessionId` belongs to, when it is not Claude's (absent: Claude, as in every file
   * from before there was a choice). Another AI cannot continue it: the evening then starts its memory afresh.
   */
  gmProvider?: "google" | "chatgpt";
  lanes: Lane[];
  chat: ChatItem[];
  /** Relative to the campaign folder, with forward slashes. */
  transcriptFile: string;
  startedAt: string;
  checkpoints: Checkpoint[];
  /** Set after going back, until the GM has answered again: where its memory must be cut. */
  resumeAt: string | null;
  /** The players' dice rolls not yet sent to the GM. */
  pendingRolls: TableRoll[];
  /** Changes made with the buttons that the GM has not been told about yet. */
  untold: Untold[];
  /** The background sound now, or null for silence. Kept when the evening is resumed. */
  scene: SceneId | null;
  /**
   * How the GM was last told to reach the campaign's folder (its path from the GM's working folder).
   * Absent in files from before the sagas had a folder of their own: the folder's name alone.
   */
  campaignPath?: string;
  /**
   * The transcript of the last sitting that holds play, while this sitting has none of its own yet: the one a GM
   * without its memory is sent to. Every sitting starts a new transcript file, so without this a sitting that ended
   * before the GM wrote a word (a limit, a lost connection) would leave the next recap pointing at an empty file.
   */
  recapFrom?: string;
}

const pathStr = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.length <= 400;
// Six players with six new rolls each, and as many read ones still open (a game with late follow-ups).
const MAX_PENDING = 72;
const MAX_UNTOLD = 50;
const shortStr = (s: unknown): s is string => typeof s === "string" && s.length <= 200;
/** The id of a pack's roll, or its kind ("task", "damage", "d6H"). */
const ROLL_NAME = /^[a-z][A-Za-z0-9]{0,23}$/;
/** A roll's text: long enough for the largest pool (MAX_DICE dice written out). */
const ROLL_TEXT = ROLL_TEXT_MAX;
const wholes = (a: unknown, lo: number, hi: number) => Array.isArray(a) && a.length <= MAX_DICE && a.every((n) => Number.isInteger(n) && n >= lo && n <= hi);

/** The numbers and words a roll shows, also as it stood before a follow-up; null when not well formed. */
function cleanFace(r: any, depth: number): RollFace | null {
  if (!r || typeof r !== "object") return null;
  if (!wholes(r.dice, -1, 100) || !wholes(r.kept, -1, 100) || !Number.isInteger(r.total)) return null;
  if (typeof r.text !== "string" || r.text.length > ROLL_TEXT) return null;
  let after: RollStep | undefined;
  if (r.after !== undefined) {
    const a = r.after;
    if (depth >= MAX_AFTER || !a || typeof a !== "object" || typeof a.id !== "string" || !ROLL_NAME.test(a.id) || typeof a.name !== "string" || a.name.length > 40) return null;
    if (a.paid !== undefined && (typeof a.paid !== "string" || a.paid.length > 80)) return null;
    if (a.since !== undefined && a.since !== null && (typeof a.since !== "string" || a.since.length > 80)) return null;
    const before = cleanFace(a.before, depth + 1);
    if (!before) return null;
    after = { id: a.id, name: a.name, ...(a.paid !== undefined ? { paid: a.paid, since: a.since ?? null } : {}), before };
  }
  return {
    dice: r.dice, kept: r.kept, total: r.total,
    ...(Number.isInteger(r.natural) && r.natural >= 1 && r.natural <= 1000 ? { natural: r.natural } : {}),
    ...(Number.isInteger(r.limit) && r.limit >= 0 && r.limit <= 999 ? { limit: r.limit } : {}),
    ...(r.glitch === "glitch" || r.glitch === "critical" ? { glitch: r.glitch } : {}),
    ...(typeof r.ladder === "string" && r.ladder.length <= 40 ? { ladder: r.ladder } : {}),
    text: r.text, ...(after ? { after } : {}),
  };
}

/** A saved roll from a file anyone could have edited; null when it is not well formed. */
function cleanRoll(r: any): TableRoll | null {
  if (!r || typeof r !== "object") return null;
  if (typeof r.id !== "string" || r.id.length > 80 || !Number.isInteger(r.laneId) || r.laneId < 1 || r.laneId > 6) return null;
  // A player's roll: the kind and the id of a roll of the game's pack, never the GM's.
  const isName = (s: unknown) => typeof s === "string" && ROLL_NAME.test(s);
  if (!isName(r.kind) || r.kind === "gm" || (r.roll !== undefined && !isName(r.roll))) return null;
  // The dice of any engine: a sum's faces, fate dice (-1, 0, 1), a pool with the dice rolled again.
  if (!wholes(r.dice, -1, 100) || !wholes(r.kept, -1, 100) || !Number.isInteger(r.total) || !Number.isInteger(r.modifier)) return null;
  if (typeof r.text !== "string" || r.text.length > ROLL_TEXT || !shortStr(r.label) || !shortStr(r.who) || !shortStr(r.at)) return null;
  if (r.engine !== undefined && r.engine !== "fate" && r.engine !== "pool") return null;
  const face = cleanFace(r, 0);
  if (!face) return null;
  return {
    id: r.id, laneId: r.laneId, who: r.who, kind: r.kind, ...(r.roll !== undefined ? { roll: r.roll } : {}),
    label: r.label, dice: r.dice, kept: r.kept, modifier: r.modifier, total: r.total,
    ...(Number.isInteger(r.natural) && r.natural >= 1 && r.natural <= 1000 ? { natural: r.natural } : {}),
    ...(r.engine !== undefined ? { engine: r.engine } : {}),
    ...(Number.isInteger(r.limit) && r.limit >= 0 && r.limit <= 999 ? { limit: r.limit } : {}),
    ...(r.glitch === "glitch" || r.glitch === "critical" ? { glitch: r.glitch } : {}),
    ...(typeof r.ladder === "string" && r.ladder.length <= 40 ? { ladder: r.ladder } : {}),
    text: r.text, ...(face.after ? { after: face.after } : {}),
    // Paid for when it was made (a paid explode): what was paid, and the point it was paid after.
    ...(typeof r.paid === "string" && r.paid.length <= 80 ? { paid: r.paid, since: typeof r.since === "string" && r.since.length <= 80 ? r.since : null } : {}),
    ...(Number.isInteger(r.sent) && r.sent >= 0 && r.sent <= 6 ? { sent: r.sent } : {}),
    at: r.at,
  };
}

function cleanUntold(u: any): Untold | null {
  if (!u || typeof u !== "object" || !shortStr(u.key) || !shortStr(u.label) || !shortStr(u.from) || !shortStr(u.to)) return null;
  if (u.kind !== "change" && u.kind !== "condition") return null;
  // A change to an opponent's Lifeblood noted before fights became scenes of the pack had a key ending in ":lb".
  return { key: u.key.replace(/^(foe:.+):lb$/, "$1:lifeblood"), label: u.label, from: u.from, to: u.to, kind: u.kind };
}

const kept = <T,>(raw: unknown, clean: (x: unknown) => T | null, max: number): T[] =>
  (Array.isArray(raw) ? raw : []).map(clean).filter((x): x is T => x !== null).slice(-max);

const STATE_FILE = "table-state.json";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Saved state of the current evening (table-state.json) plus the human-readable transcript. */
export class EveningStore {
  state: EveningState | null = null;
  private readonly campaignDir: string;
  private readonly now: () => Date;
  /** Ids of GM items already written to the transcript. */
  private readonly written = new Set<string>();

  constructor(campaignDir: string, now: () => Date = () => new Date()) {
    this.campaignDir = campaignDir;
    this.now = now;
  }

  /** The last saved evening, or null when there is none or it cannot be read. */
  load(): EveningState | null {
    const file = path.join(this.campaignDir, STATE_FILE);
    if (!fs.existsSync(file)) return null;
    try {
      const raw = JSON.parse(fs.readFileSync(file, "utf8"));
      if (!raw || !Array.isArray(raw.chat) || !Array.isArray(raw.lanes)) throw new Error("not an evening");
      return {
        sessionId: typeof raw.sessionId === "string" ? raw.sessionId : null,
        ...(raw.gmProvider === "google" || raw.gmProvider === "chatgpt" ? { gmProvider: raw.gmProvider as "google" | "chatgpt" } : {}),
        lanes: raw.lanes,
        chat: raw.chat,
        transcriptFile: String(raw.transcriptFile ?? ""),
        startedAt: String(raw.startedAt ?? ""),
        // A file anyone could have edited: only well-formed points are kept.
        checkpoints: (Array.isArray(raw.checkpoints) ? raw.checkpoints : [])
          .filter(
            (c: any) =>
              c && typeof c.id === "string" && Number.isInteger(c.chatCount) && c.chatCount >= 0 && c.chatCount <= raw.chat.length &&
              typeof c.sessionAt === "string" && /^[0-9a-f-]{8,64}$/i.test(c.sessionAt) && typeof c.snapshot === "string" && /^[A-Za-z0-9-]{1,60}$/.test(c.snapshot),
          )
          .map((c: any): Checkpoint => ({ id: c.id, chatCount: c.chatCount, sessionAt: c.sessionAt, snapshot: c.snapshot, ...(pathStr(c.campaignPath) ? { campaignPath: c.campaignPath } : {}) })),
        resumeAt: typeof raw.resumeAt === "string" && /^[0-9a-f-]{8,64}$/i.test(raw.resumeAt) ? raw.resumeAt : null,
        pendingRolls: kept(raw.pendingRolls, cleanRoll, MAX_PENDING),
        untold: kept(raw.untold, cleanUntold, MAX_UNTOLD),
        scene: isSceneId(raw.scene) ? raw.scene : null,
        ...(pathStr(raw.campaignPath) ? { campaignPath: raw.campaignPath } : {}),
        ...(pathStr(raw.recapFrom) && /^transcripts\/[^\/\\]+\.md$/.test(raw.recapFrom) ? { recapFrom: raw.recapFrom } : {}),
      };
    } catch {
      const stamp = this.now().toISOString().replace(/[:.]/g, "-");
      fs.renameSync(file, path.join(this.campaignDir, `table-state.broken-${stamp}.json`));
      return null;
    }
  }

  /** Starts an evening. With keep, the earlier chat and GM session continue; the transcript file is always new. */
  begin(lanes: Lane[], keep: EveningState | null): EveningState {
    const d = this.now();
    const transcriptsDir = path.join(this.campaignDir, "transcripts");
    fs.mkdirSync(transcriptsDir, { recursive: true });
    const stem = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    let name = `${stem}.md`;
    for (let n = 2; fs.existsSync(path.join(transcriptsDir, name)); n++) name = `${stem}-${n}.md`;
    const saga = path.basename(this.campaignDir);
    fs.writeFileSync(
      path.join(transcriptsDir, name),
      `# ${saga} – evening of ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}\n`,
    );

    // Starting fresh must not destroy the last evening: set its saved state aside.
    const stateFile = path.join(this.campaignDir, STATE_FILE);
    if (!keep && fs.existsSync(stateFile)) {
      const stamp = d.toISOString().replace(/[:.]/g, "-");
      let aside = `table-state.previous-${stamp}.json`;
      for (let n = 2; fs.existsSync(path.join(this.campaignDir, aside)); n++) aside = `table-state.previous-${stamp}-${n}.json`;
      try {
        fs.renameSync(stateFile, path.join(this.campaignDir, aside));
      } catch (e) {
        console.error("Could not set the previous evening aside:", e);
      }
    }

    const chat: ChatItem[] = (keep?.chat ?? []).map((item) => (item.kind === "gm" && !item.done ? { ...item, done: true } : item));
    this.written.clear();
    for (const item of chat) if (item.kind === "gm") this.written.add(item.id);
    this.state = {
      sessionId: keep?.sessionId ?? null,
      ...(keep?.gmProvider ? { gmProvider: keep.gmProvider } : {}),
      lanes,
      chat,
      transcriptFile: `transcripts/${name}`,
      startedAt: d.toISOString(),
      checkpoints: keep?.checkpoints ?? [],
      resumeAt: keep?.resumeAt ?? null,
      pendingRolls: keep?.pendingRolls ?? [],
      untold: keep?.untold ?? [],
      // A resumed evening keeps its sound; a new one starts silent.
      scene: keep?.scene ?? null,
      ...(keep?.campaignPath ? { campaignPath: keep.campaignPath } : {}),
      // The sitting that is continued; when that one never got as far as play, the one it was itself continuing.
      ...(keep && (keep.recapFrom || keep.transcriptFile) ? { recapFrom: keep.recapFrom || keep.transcriptFile } : {}),
    };
    this.save();
    return this.state;
  }

  /** The GM has written in this sitting: its own transcript now holds the latest play. */
  clearRecapFrom(): void {
    if (!this.state || this.state.recapFrom === undefined) return;
    delete this.state.recapFrom;
    this.save();
  }

  /** The GM's conversation, and which AI holds it (Claude when not said). */
  setSession(id: string, provider: "claude" | "google" | "chatgpt" = "claude"): void {
    if (!this.state) return;
    this.state.sessionId = id;
    if (provider === "claude") delete this.state.gmProvider;
    else this.state.gmProvider = provider;
    this.save();
  }

  /**
   * The GM starts its memory afresh, but the points to go back to stay: going back with an AI that cannot cut its
   * memory (Google's) restores the files and the chat, and the GM is given a recap instead.
   */
  dropSession(): void {
    if (!this.state) return;
    this.state.sessionId = null;
    delete this.state.gmProvider;
    this.save();
  }

  /** Where the GM was told the campaign's folder is. */
  setCampaignPath(campaignPath: string): void {
    if (!this.state || this.state.campaignPath === campaignPath) return;
    this.state.campaignPath = campaignPath;
    this.save();
  }

  /**
   * Claude no longer has its memory of this evening: the next reply starts a new conversation. The points to go
   * back to are dropped with it, since each of them names a place in the lost memory.
   */
  forgetSession(): void {
    if (!this.state) return;
    this.state.sessionId = null;
    delete this.state.gmProvider;
    this.state.resumeAt = null;
    this.state.checkpoints = [];
    this.save();
  }

  setLanes(lanes: Lane[]): void {
    if (!this.state) return;
    this.state.lanes = lanes;
    this.save();
  }

  append(item: ChatItem): void {
    if (!this.state) return;
    this.state.chat.push(item);
    this.save();
    this.writeTranscript(item);
  }

  /**
   * Creates or updates the GM item with this id. While it is being written it only lives in
   * memory (no disk write per word); it is saved, and written to the transcript once, when done.
   */
  upsertGm(id: string, text: string, done: boolean): void {
    if (!this.state) return;
    const existing = this.state.chat.find((c) => c.kind === "gm" && c.id === id);
    const item: ChatItem = { kind: "gm", id, text, done };
    if (existing) Object.assign(existing, item);
    else this.state.chat.push(item);
    if (!done) return;
    this.save();
    this.writeTranscript(item);
  }

  /** Replaces the chat item with the same id (a redrawn map). Returns false when there is none. */
  replace(item: ChatItem): boolean {
    if (!this.state) return false;
    const at = this.state.chat.findIndex((c) => c.id === item.id);
    if (at === -1) return false;
    this.state.chat[at] = item;
    this.save();
    return true;
  }

  addCheckpoint(point: Checkpoint): void {
    if (!this.state) return;
    this.state.checkpoints.push({ ...point, ...(this.state.campaignPath ? { campaignPath: this.state.campaignPath } : {}) });
    this.save();
  }

  /** Every lane's rolls not yet sent to the GM. */
  setPendingRolls(rolls: TableRoll[]): void {
    if (!this.state) return;
    this.state.pendingRolls = rolls;
    this.save();
  }

  /** Notes changes made with the buttons, for the GM's next prompt. */
  addUntold(changes: Untold[]): void {
    if (!this.state || !changes.length) return;
    this.state.untold = mergeUntold(this.state.untold, changes);
    this.save();
  }

  /** The changes the GM has not been told about, now handed over (and forgotten here). */
  takeUntold(): Untold[] {
    if (!this.state || !this.state.untold.length) return [];
    const list = this.state.untold;
    this.state.untold = [];
    this.save();
    return list;
  }

  /** The background sound (set by the GM or the players); null for silence. */
  setScene(scene: SceneId | null): void {
    if (!this.state || this.state.scene === scene) return;
    this.state.scene = scene;
    this.save();
  }

  setResumeAt(at: string | null): void {
    if (!this.state || this.state.resumeAt === at) return;
    this.state.resumeAt = at;
    this.save();
  }

  /**
   * Goes back to a point: the chat is cut to its length and later points are dropped.
   * Returns what was cut off and the dropped points. The transcript, which is only ever
   * added to, gets a line saying so.
   */
  rewind(point: Checkpoint): { undone: ChatItem[]; dropped: Checkpoint[] } {
    if (!this.state) return { undone: [], dropped: [] };
    const undone = this.state.chat.splice(point.chatCount);
    const dropped = this.state.checkpoints.filter((c) => c.chatCount > point.chatCount);
    this.state.checkpoints = this.state.checkpoints.filter((c) => c.chatCount <= point.chatCount);
    this.state.resumeAt = point.sessionAt;
    // The GM's memory ends at the point: what it knows of the campaign's folder is what it knew then.
    if (point.campaignPath) this.state.campaignPath = point.campaignPath;
    else delete this.state.campaignPath;
    // Button changes made after the point are undone with the files; nothing is left to tell.
    this.state.untold = [];
    this.save();
    try {
      fs.appendFileSync(
        path.join(this.campaignDir, this.state.transcriptFile),
        `\n> ⟲ The table went back to an earlier point. The last ${undone.length} message${undone.length === 1 ? "" : "s"} above did not happen; the story continues from before them. (See undone.md.)\n`,
      );
    } catch (e) {
      console.error("Could not write the transcript:", e);
    }
    return { undone, dropped };
  }

  /** Saves the state now, including a half-written GM item. */
  flush(): void {
    if (this.state) this.save();
  }

  private writeTranscript(item: ChatItem): void {
    if (!this.state) return;
    let block: string;
    if (item.kind === "players") {
      block = item.entries.map((e) => `**${e.label}:** ${[e.text, e.rolls?.length ? rollsText(e.rolls) : ""].filter(Boolean).join(" ")}`).join("\n");
    } else if (item.kind === "gm") {
      if (!item.done || this.written.has(item.id)) return;
      this.written.add(item.id);
      block = `**GM:**\n${item.text}`;
    } else if (item.kind === "picture") {
      // Transcripts sit in <campaign>/transcripts, pictures in <campaign>/pictures.
      block = `![${item.caption.replace(/[\[\]]/g, "")}](..${item.url.split("?")[0].replace(/ /g, "%20")})`;
    } else if (item.kind === "roll") {
      block = gmRollText(item.roll);
    } else {
      block = `> ${item.text}`;
    }
    try {
      fs.appendFileSync(path.join(this.campaignDir, this.state.transcriptFile), `\n${block}\n`);
    } catch (e) {
      console.error("Could not write the transcript:", e);
    }
  }

  /** Never throws: a failed save must not interrupt the game. The next save tries again. */
  private save(): void {
    const file = path.join(this.campaignDir, STATE_FILE);
    try {
      writeWholeFile(file, JSON.stringify(this.state, null, 2));
    } catch (e) {
      console.error("Could not save the evening:", e);
    }
  }
}

/** A GM roll in the transcript and in undone.md: "> 🎲 GM – Chief attacks Bear: 2d6 (3,5) = 8", or "> 🎲 The GM rolled in secret". */
export function gmRollText(roll: TableRoll): string {
  // A secret roll has no numbers to show; it never had any outside the GM's own session.
  if (roll.secret) return "> 🎲 The GM rolled in secret";
  return `> 🎲 GM${roll.label ? ` – ${roll.label}` : ""}: ${roll.text}`;
}
