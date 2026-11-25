import fs from "node:fs";
import path from "node:path";
import type { ChatItem, Lane } from "../shared/protocol.ts";

export interface EveningState {
  sessionId: string | null;
  lanes: Lane[];
  chat: ChatItem[];
  /** Relative to the campaign folder, with forward slashes. */
  transcriptFile: string;
  startedAt: string;
}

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
        lanes: raw.lanes,
        chat: raw.chat,
        transcriptFile: String(raw.transcriptFile ?? ""),
        startedAt: String(raw.startedAt ?? ""),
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

    const chat: ChatItem[] = (keep?.chat ?? []).map((item) => (item.kind === "gm" && !item.done ? { ...item, done: true } : item));
    this.written.clear();
    for (const item of chat) if (item.kind === "gm") this.written.add(item.id);
    this.state = {
      sessionId: keep?.sessionId ?? null,
      lanes,
      chat,
      transcriptFile: `transcripts/${name}`,
      startedAt: d.toISOString(),
    };
    this.save();
    return this.state;
  }

  setSession(id: string): void {
    if (!this.state) return;
    this.state.sessionId = id;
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

  /** Creates or updates the GM item with this id. The transcript gets it once, when it is done. */
  upsertGm(id: string, text: string, done: boolean): void {
    if (!this.state) return;
    const existing = this.state.chat.find((c) => c.kind === "gm" && c.id === id);
    const item: ChatItem = { kind: "gm", id, text, done };
    if (existing) Object.assign(existing, item);
    else this.state.chat.push(item);
    this.save();
    if (done) this.writeTranscript(item);
  }

  private writeTranscript(item: ChatItem): void {
    if (!this.state) return;
    let block: string;
    if (item.kind === "players") {
      block = item.entries.map((e) => `**${e.label}:** ${e.text}`).join("\n");
    } else if (item.kind === "gm") {
      if (!item.done || this.written.has(item.id)) return;
      this.written.add(item.id);
      block = `**GM:**\n${item.text}`;
    } else {
      block = `> ${item.text}`;
    }
    fs.appendFileSync(path.join(this.campaignDir, this.state.transcriptFile), `\n${block}\n`);
  }

  private save(): void {
    const file = path.join(this.campaignDir, STATE_FILE);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    fs.renameSync(tmp, file);
  }
}
