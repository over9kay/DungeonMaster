import { randomUUID } from "node:crypto";
import path from "node:path";
import type { ChatItem, ClientMsg, Lane, Party, ServerMsg } from "../shared/protocol.ts";
import { createCampaign, listCampaigns } from "./campaigns.ts";
import { EveningStore } from "./eveningStore.ts";
import type { GmOptions, GmSession } from "./gm.ts";
import { matchLanes, readParty } from "./party.ts";
import { buildTableNote, formatRound, openingPrompt } from "./round.ts";

export interface TableDeps {
  root: string;
  skillsDir: string;
  settings: { model: string | null; sendImmediately: boolean };
  makeGm: (opts: GmOptions) => GmSession;
  broadcast: (msg: ServerMsg) => void;
  now?: () => Date;
}

type StartMsg = Extract<ClientMsg, { type: "startEvening" }>;
const MAX_LANES = 6;

interface Evening {
  folder: string;
  dir: string;
  lanes: Lane[];
  party: Party;
  store: EveningStore;
  gm: GmSession;
  /** Text so far of GM messages that are still being written. */
  partial: Map<string, string>;
}

/** Reacts to what the browser sends and keeps the one running evening. */
export class Table {
  private evening: Evening | null = null;
  private readonly deps: TableDeps;

  constructor(deps: TableDeps) {
    this.deps = deps;
  }

  get campaignDir(): string | null {
    return this.evening?.dir ?? null;
  }

  snapshot(): ServerMsg {
    const e = this.evening;
    if (!e) {
      return {
        type: "campaigns",
        campaigns: listCampaigns(this.deps.root),
        settings: { sendImmediately: this.deps.settings.sendImmediately },
      };
    }
    return {
      type: "evening",
      folder: e.folder,
      saga: e.folder,
      lanes: e.lanes,
      chat: e.store.state?.chat ?? [],
      party: e.party,
      busy: e.gm.busy,
    };
  }

  async handle(msg: ClientMsg): Promise<void> {
    switch (msg.type) {
      case "hello":
        this.deps.broadcast(this.snapshot());
        return;
      case "startEvening":
        return this.startEvening(msg);
      case "sendRound":
        return this.sendRound(msg.entries);
      case "stopGm":
        this.evening?.gm.stop();
        return;
      case "endEvening":
        this.endEvening();
        this.deps.broadcast(this.snapshot());
        return;
    }
  }

  onPartyFileChanged(): void {
    const e = this.evening;
    if (!e) return;
    e.party = readParty(e.dir);
    const lanes = matchLanes(e.lanes, e.party);
    if (JSON.stringify(lanes) !== JSON.stringify(e.lanes)) {
      e.lanes = lanes;
      e.store.setLanes(lanes);
    }
    this.deps.broadcast({ type: "party", party: e.party, lanes: e.lanes });
  }

  private endEvening(): void {
    if (!this.evening) return;
    this.evening.store.flush();
    this.evening.gm.stop();
    this.evening.gm.removeAllListeners();
    // A stopped GM still reports an error event after its listeners are gone; never let that throw.
    this.evening.gm.on("error", () => {});
    this.evening = null;
  }

  private refuse(text: string): void {
    this.deps.broadcast({ type: "notice", item: { kind: "notice", id: randomUUID(), level: "error", text } });
  }

  private async startEvening(msg: StartMsg): Promise<void> {
    const { root } = this.deps;
    const isNewSaga = typeof msg.newSaga === "string" && msg.newSaga.trim().length > 0;
    const known = listCampaigns(root).map((c) => c.folder);

    if (!isNewSaga && (!msg.folder || !known.includes(msg.folder))) {
      return this.refuse("That campaign folder was not found.");
    }
    if (isNewSaga && msg.copyHeroesFrom && !known.includes(msg.copyHeroesFrom)) {
      return this.refuse("The campaign to copy heroes from was not found.");
    }

    // Work out the table before anything is created on disk.
    const newPlayers = [...new Set(msg.newPlayers.map((p) => p.trim()).filter((p) => p.length > 0))];
    const resumeFolder = !isNewSaga && msg.resume ? msg.folder! : null;
    const saved = resumeFolder ? new EveningStore(path.join(root, resumeFolder), this.deps.now).load() : null;
    if (msg.resume && !saved) return this.refuse("There is no saved evening to resume for this campaign.");

    if (!saved) {
      const sourceFolder = isNewSaga ? msg.copyHeroesFrom : msg.folder;
      const available = sourceFolder ? readParty(path.join(root, sourceFolder)).heroes.map((h) => h.name) : [];
      const chosen = available.filter((name) => msg.heroes.includes(name));
      const total = chosen.length + newPlayers.length;
      if (total === 0) return this.refuse("Nobody is at the table. Pick at least one hero or add a player.");
      if (total > MAX_LANES) return this.refuse(`The table seats at most ${MAX_LANES} players.`);
    }

    let evening: Evening;
    try {
      const folder = isNewSaga ? createCampaign(root, msg.newSaga!, msg.copyHeroesFrom) : msg.folder!;
      const dir = path.join(root, folder);
      const party = readParty(dir);

      let lanes: Lane[];
      if (saved) {
        lanes = matchLanes(saved.lanes, party);
      } else {
        const heroes = party.heroes.filter((h) => msg.heroes.includes(h.name));
        lanes = [
          ...heroes.map((h) => ({ label: h.name, heroName: h.name, playerName: h.player })),
          ...newPlayers.map((p) => ({ label: p, heroName: null, playerName: p })),
        ].map((lane, i) => ({ id: i + 1, ...lane }));
      }

      const gm = this.deps.makeGm({
        projectRoot: root,
        skillsDir: this.deps.skillsDir,
        tableNote: buildTableNote({ campaignFolder: folder, lanes }),
        sessionId: saved?.sessionId ?? undefined,
        model: this.deps.settings.model,
      });
      // Only now, with everything in hand, does the running evening give way to the new one.
      this.endEvening();
      const store = new EveningStore(dir, this.deps.now);
      store.begin(lanes, saved);
      evening = { folder, dir, lanes, party, store, gm, partial: new Map() };
    } catch (err) {
      console.error("Could not start the evening:", err);
      return this.refuse("The evening could not be started. Look at the black window for details and try again.");
    }
    this.evening = evening;
    this.wireGm(evening);
    const lanes = evening.lanes;

    this.deps.broadcast(this.snapshot());
    await this.sendToGm(evening, openingPrompt({ resume: saved !== null, lanes, isNewSaga }));
  }

  private wireGm(e: Evening): void {
    const { broadcast } = this.deps;
    e.gm.on("delta", (id, text) => {
      const full = (e.partial.get(id) ?? "") + text;
      e.partial.set(id, full);
      e.store.upsertGm(id, full, false);
      broadcast({ type: "gmDelta", id, text });
    });
    e.gm.on("done", (id, text) => {
      e.partial.delete(id);
      e.store.upsertGm(id, text, true);
      broadcast({ type: "gmDone", id, text });
    });
    e.gm.on("busy", (busy) => broadcast({ type: "busy", busy }));
    e.gm.on("session", (id) => e.store.setSession(id));
    e.gm.on("error", (text) => this.appendItem(e, { kind: "notice", id: randomUUID(), level: "error", text }));
  }

  private appendItem(e: Evening, item: ChatItem): void {
    e.store.append(item);
    this.deps.broadcast({ type: "notice", item });
  }

  private async sendToGm(e: Evening, prompt: string): Promise<void> {
    try {
      await e.gm.send(prompt);
    } catch (err) {
      if (this.evening !== e) return;
      const reason = err instanceof Error && err.message === "busy" ? "The GM is still answering." : "The GM could not be reached.";
      this.appendItem(e, { kind: "notice", id: randomUUID(), level: "error", text: reason });
    }
  }

  private async sendRound(entries: Extract<ClientMsg, { type: "sendRound" }>["entries"]): Promise<void> {
    const e = this.evening;
    if (!e) return;
    // Labels come from the server's own lanes, never from the browser.
    const clean = (Array.isArray(entries) ? entries : []).flatMap((entry) => {
      const lane = e.lanes.find((l) => l.id === entry?.laneId);
      const text = typeof entry?.text === "string" ? entry.text.trim() : "";
      return lane && text ? [{ laneId: lane.id, label: lane.label, text }] : [];
    });
    clean.sort((a, b) => a.laneId - b.laneId);
    const prompt = formatRound(clean);
    if (prompt === null) return;
    if (e.gm.busy) {
      this.deps.broadcast({
        type: "notice",
        item: { kind: "notice", id: randomUUID(), level: "error", text: "The GM is still answering." },
      });
      return;
    }
    this.appendItem(e, { kind: "players", id: randomUUID(), entries: clean });
    await this.sendToGm(e, prompt);
  }
}
