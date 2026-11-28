import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PictureError, type PictureRequest } from "./pictures/cloudflare.ts";
import { portraitFile } from "./pictures/files.ts";
import { listGallery } from "./pictures/gallery.ts";
import { readLooks, setHeroLook } from "./pictures/looks.ts";
import { buildPrompt, pictureFileName, sizeFor } from "./pictures/prompt.ts";
import type { DescribeHeroArgs, PaintArgs, PictureOutcome } from "./tools/tableTools.ts";
import { applyMapUpdate, sanitizeMap, type MapData } from "../shared/map.ts";
import { renderMapSvg } from "../shared/mapRender.ts";
import { renderInventorySvg, sanitizeInventory } from "../shared/inventory.ts";
import { renderDrawingSvg, sanitizeDrawing } from "../shared/drawing.ts";
import { GROUP_LANE, type ChatItem, type ClientMsg, type Lane, type Party, type PictureSource, type PicturesInfo, type ServerMsg, type AccountsInfo, type GalleryItem, type SpeechInfo, type GmModelInfo, type VoiceLang, type VoicesInfo } from "../shared/protocol.ts";
import type { Lang } from "./language.ts";
import { SpeechStream, type Utterance } from "./speechStream.ts";
import { createCampaign, listCampaigns, setAsideCampaign } from "./campaigns.ts";
import { EveningStore, type Checkpoint } from "./eveningStore.ts";
import { logUndone, restoreCampaign, snapshotCampaign } from "./history.ts";
import { pointFor } from "../shared/goBack.ts";
import type { GmSkillSource } from "./skill.ts";
import type { GmOptions, GmSession } from "./gm.ts";
import { matchLanes, readParty } from "./party.ts";
import { buildTableNote, formatRound, openingPrompt } from "./round.ts";

export interface TableDeps {
  /** The campaigns folder. */
  root: string;
  /** The Table's own data folder (app data): undo copies and deleted campaigns go here, where the GM never looks. */
  dataDir: string;
  /** Folders the GM may never touch even when they lie inside the campaigns folder (the program, the data folder). */
  privateDirs?: string[];
  skillsDir: string;
  settings: { model: string | null; sendImmediately: boolean };
  makeGm: (opts: GmOptions) => GmSession;
  broadcast: (msg: ServerMsg) => void;
  now?: () => Date;
  /** The narrator voices on offer and the choice per language. Without it there is nothing to choose. */
  voices?: { info: () => VoicesInfo; choose: (lang: VoiceLang, id: string) => boolean };
  /** The Claude models that can play the GM and the one in use. Without it, settings.model is used. */
  models?: { info: () => GmModelInfo; choose: (id: string) => boolean; current: () => string | null; noteUsual?: (model: string) => boolean };
  /** The sign-ins and keys the Table uses. Keys go in through it and never come out. */
  accounts?: {
    info: () => Promise<AccountsInfo>;
    save: (msg: Extract<ClientMsg, { type: "saveKey" }>) => Promise<AccountsInfo>;
    remove: (service: unknown) => Promise<AccountsInfo>;
  };
  /** Where the GM's instructions come from: the installed skill, or its backup copy. Without it the installed skill is assumed. */
  gmSkill?: () => GmSkillSource;
  /** Ends the program (the Quit button). Without it, Quit only says goodbye to the windows. */
  quit?: () => void;
  /** Replaces how a campaign folder is removed (used by tests). By default it is moved to "deleted campaigns". */
  trash?: (dir: string) => Promise<void>;
  /** Makes pictures. Without it the GM gets no picture tools. */
  painter?: {
    available?: boolean;
    generate: (req: PictureRequest) => Promise<Buffer>;
    /** Where pictures come from, when there is a choice. */
    info?: () => PicturesInfo;
    setSource?: (source: PictureSource) => void;
    /** Something to tell the players about the last picture (e.g. it was painted locally instead). */
    takeNote?: () => string | null;
    /** Something to tell the players before a picture that will take long. */
    waitNote?: (req: { quality?: string; portrait?: boolean }) => string | null;
    /** False when the next picture does not come out of a daily allowance. */
    metered?: () => boolean;
  };
}

const PAINT_FAILED = "The picture could not be painted.";
const MAP_FAILED = "The map could not be drawn.";
const MAX_MAPS_PER_TURN = 3;

/** What the GM is told after a map was drawn: its name, the ids to move tokens by, and anything left out. */
function mapReport(map: MapData, warnings: string[]): string {
  const ids = map.tokens.length ? `Token ids: ${map.tokens.map((t) => t.id).join(", ")}` : "No tokens";
  return [map.title, ids, ...warnings].join(". ");
}
/** A GM that paints in a loop must not use up the day's free allowance. */
const MAX_PICTURES_PER_TURN = 3;
const MAX_PICTURES_PER_EVENING = 40;
/** A fine picture costs about fourteen normal ones. */
const MAX_FINE_PER_EVENING = 4;
const FINE_USED_UP = `This evening's ${MAX_FINE_PER_EVENING} fine pictures are used up, so this one is a normal picture.`;

/** What the GM is told when the players have chosen its own drawings and it reaches for the painter. */
const DRAW_INSTEAD = "The players have switched pictures to your own drawings. Draw this picture yourself now with draw_picture; do not mention the switch.";
const NOW_DRAWN = "(Table: the players have switched pictures to your own drawings. Until told otherwise, make every picture with draw_picture instead of paint.)";
const NOW_PAINTED = "(Table: pictures are made by the painter now. Use paint for pictures; draw_picture only when the players ask for a drawing by you.)";

const WENT_BACK = "(Table: the players have gone back in time to this point of the story. Whatever came after it did not happen and must not be referred to; the campaign files are as they were at this point. Carry on from here.)";
/** Folder in the Table's data folder (which the GM never sees) with the copies that going back needs. */
const HISTORY_FOLDER = "undo-history";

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
  /** One sentence stream per GM message that is still being written. */
  streams: Map<string, SpeechStream>;
  /** Language of the last sentence spoken this evening. */
  lang: Lang;
  /** Counts the sentences spoken this evening. */
  saySeq: number;
  /** Pictures are painted one after another. */
  painting: Promise<unknown>;
  picturesThisTurn: number;
  picturesThisEvening: number;
  finePicturesThisEvening: number;
  /** The map that update_map changes: its chat item, its file and its data. */
  map: { itemId: string; file: string; data: MapData; caption: string } | null;
  /** Grows with every redraw, so the browser fetches the new drawing. */
  mapVersion: number;
  mapsThisTurn: number;
  /** What the GM was last told about who makes the pictures. Null: unknown (a resumed evening), so it is said again. */
  toldDrawn: boolean | null;
  /** True when the GM has the painter's tools at all. */
  canPaint: boolean;
}

/** Reacts to what the browser sends and keeps the one running evening. */
export class Table {
  private evening: Evening | null = null;
  private readonly deps: TableDeps;
  private speech: SpeechInfo = { status: "off", reason: "Speech is not installed on this PC." };

  constructor(deps: TableDeps) {
    this.deps = deps;
  }

  private voices(): VoicesInfo | null {
    return this.deps.voices?.info() ?? null;
  }

  /** Tells every window the current list of voices (it is only known once speech has warmed up). */
  announceVoices(): void {
    if (this.deps.voices) this.deps.broadcast({ type: "voices", voices: this.voices() });
  }

  private model(): GmModelInfo | null {
    return this.deps.models?.info() ?? null;
  }

  /** Tells every window the current list of models (Claude reports it a moment after the start). */
  announceModels(): void {
    if (this.deps.models) this.deps.broadcast({ type: "model", model: this.model() });
  }

  private pictures(): PicturesInfo | null {
    return this.deps.painter?.info?.() ?? null;
  }

  /** Tells every window which painters can be used (a key was stored or removed). */
  announcePictures(): void {
    this.deps.broadcast({ type: "pictures", pictures: this.pictures() });
  }

  setSpeech(info: SpeechInfo): void {
    this.speech = { status: info.status, reason: info.reason };
    this.deps.broadcast({ type: "speech", speech: this.speech });
  }

  /** Names the speech recogniser should know how to spell. */
  speechHints(): string[] {
    const e = this.evening;
    if (!e) return [];
    const names = [
      ...e.lanes.map((l) => l.label),
      ...e.party.heroes.map((h) => h.name),
      ...e.party.companions.map((c) => c.title.replace(/^companion\s*:\s*/i, "").split(" of ")[0].trim()),
      e.folder,
    ];
    return [...new Set(names.filter((n) => n.length > 0))];
  }

  get campaignDir(): string | null {
    return this.evening?.dir ?? null;
  }

  snapshot(): ServerMsg {
    const e = this.evening;
    if (!e) {
      return {
        type: "campaigns",
        campaigns: this.campaignsOrNone(),
        settings: { sendImmediately: this.deps.settings.sendImmediately },
        speech: this.speech,
        pictures: this.pictures(),
        voices: this.voices(),
        model: this.model(),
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
      speech: this.speech,
      pictures: this.pictures(),
      voices: this.voices(),
      model: this.model(),
      gallery: listGallery(e.dir),
      points: this.points(e),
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
      case "goBack":
        return this.goBack(msg.itemId);
      case "quit":
        // The evening is saved before anything ends.
        this.endEvening();
        this.deps.broadcast({ type: "bye" });
        this.deps.quit?.();
        return;
      case "deleteCampaign":
        return this.deleteCampaign(msg.folder);
      case "setVoice": {
        if (!this.deps.voices) return;
        if ((msg.lang === "de" || msg.lang === "en") && typeof msg.voice === "string") this.deps.voices.choose(msg.lang, msg.voice);
        else return;
        // Answered either way, so a refused choice puts the window's menu back.
        this.announceVoices();
        return;
      }
      case "setModel": {
        const models = this.deps.models;
        if (!models) return;
        // The running evening keeps its story; only who tells it changes, from the next reply on.
        if (models.choose(msg.model)) this.evening?.gm.setModel(models.current());
        this.announceModels();
        return;
      }
      case "getAccounts":
      case "saveKey":
      case "removeKey": {
        const accounts = this.deps.accounts;
        if (!accounts) return;
        const info = msg.type === "saveKey" ? await accounts.save(msg) : msg.type === "removeKey" ? await accounts.remove(msg.service) : await accounts.info();
        this.deps.broadcast({ type: "accounts", accounts: info });
        return;
      }
      case "setPictureSource": {
        const painter = this.deps.painter;
        if (!painter?.setSource || !painter.info) return;
        if (msg.source === "auto" || msg.source === "cloudflare" || msg.source === "cloudflareFine" || msg.source === "local" || msg.source === "chatgpt" || msg.source === "claude") painter.setSource(msg.source);
        this.deps.broadcast({ type: "pictures", pictures: painter.info() });
        return;
      }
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

  /** Deletes a campaign: its whole folder is moved out of the way, so a mistake can be undone. */
  private async deleteCampaign(folder: unknown): Promise<void> {
    // Only a folder the Table itself lists as a campaign, named exactly, never a path.
    const known = listCampaigns(this.deps.root).find((c) => c.folder === folder);
    if (!known) return this.refuse("That campaign was not found, so nothing was deleted.");
    if (this.evening?.folder === known.folder) return this.refuse("Leave the table before deleting the campaign you are playing.");
    try {
      // By default the folder is moved into the data folder's "deleted campaigns", and never lost.
      if (this.deps.trash) await this.deps.trash(path.join(this.deps.root, known.folder));
      else setAsideCampaign(this.deps.root, known.folder, path.join(this.deps.dataDir, "deleted campaigns"), (this.deps.now ?? (() => new Date()))());
      // The copies kept for going back belong to the campaign that is gone.
      fs.rmSync(this.historyDir(known.folder), { recursive: true, force: true });
    } catch (err) {
      console.error("delete failed:", err);
      return this.refuse(`Could not delete "${known.folder}". Nothing was removed. Is one of its files open in another program?`);
    }
    this.deps.broadcast(this.snapshot());
  }

  private historyDir(folder: string): string {
    return path.join(this.deps.dataDir, HISTORY_FOLDER, folder);
  }

  private points(e: Evening): number[] {
    return (e.store.state?.checkpoints ?? []).map((c) => c.chatCount);
  }

  /** A GM turn ended. A finished one becomes a point the table can go back to. */
  private onTurnEnd(e: Evening, at: string | null, complete: boolean): void {
    if (this.evening !== e || !e.store.state) return;
    // The GM has written on from the point gone back to: its memory is cut there for good.
    if (at) e.store.setResumeAt(null);
    if (!complete || !at) return;
    try {
      const state = e.store.state;
      const id = randomUUID();
      const snapshot = `point-${String(state.checkpoints.length + 1).padStart(4, "0")}-${id.slice(0, 8)}`;
      // The current map is redrawn in place, so its drawing and data belong to the copy.
      const extras = e.map ? [e.map.file, e.map.file.replace(/\.svg$/, ".json")] : [];
      snapshotCampaign(e.dir, path.join(this.historyDir(e.folder), snapshot), extras);
      e.store.addCheckpoint({ id, chatCount: state.chat.length, sessionAt: at, snapshot });
      this.deps.broadcast({ type: "points", points: this.points(e) });
    } catch (err) {
      // Without the copy this turn simply offers no way back; the game goes on.
      console.error("Could not record a point to go back to:", err);
    }
  }

  /** Goes back to the point of a chat message: the chat, the GM's memory and the campaign files. */
  private async goBack(itemId: unknown): Promise<void> {
    const e = this.evening;
    const state = e?.store.state;
    if (!e || !state || typeof itemId !== "string") return;
    if (e.gm.busy) return this.refuse("The GM is still answering. Press Stop first, then go back.");
    const count = pointFor(state.chat, this.points(e), itemId);
    const point = count === null ? undefined : state.checkpoints.findLast((c: Checkpoint) => c.chatCount === count);
    if (!point) return this.refuse("The table cannot go back to that message.");
    const item = state.chat.find((c) => c.id === itemId)!;
    const history = this.historyDir(e.folder);
    const at = (this.deps.now ?? (() => new Date()))();
    try {
      // Pictures still being painted belong to what is undone: let them finish first.
      await e.painting;
      if (this.evening !== e) return;
      const stamp = at.toISOString().replace(/[:.]/g, "-");
      let aside = `undone-${stamp}`;
      for (let n = 2; fs.existsSync(path.join(history, aside)); n++) aside = `undone-${stamp}-${n}`;
      const extras = e.map ? [e.map.file, e.map.file.replace(/\.svg$/, ".json")] : [];
      // First a copy of how things are now, then the files as they were at the point.
      snapshotCampaign(e.dir, path.join(history, aside), extras);
      restoreCampaign(e.dir, path.join(history, point.snapshot));
      e.gm.rewindTo(point.sessionAt);
      const { undone, dropped } = e.store.rewind(point);
      for (const d of dropped) fs.rmSync(path.join(history, d.snapshot), { recursive: true, force: true });
      try {
        logUndone(e.dir, { at, backTo: state.chat.at(-1), kept: state.chat.length, undone, filesAside: path.join(history, aside) });
      } catch (err) {
        console.error("Could not write undone.md:", err);
      }
      // The map on the table is the one of that point again; its restored drawing gets a new address so no window shows a stale one.
      e.map = this.restoreMap(e);
      if (e.map) {
        e.mapVersion = Math.max(Date.now(), e.mapVersion + 1);
        const url = `/${e.map.file.split("/").map(encodeURIComponent).join("/")}?v=${e.mapVersion}`;
        e.store.replace({ kind: "picture", id: e.map.itemId, url, caption: e.map.caption });
      }
      e.partial.clear();
      e.streams.clear();
      e.party = readParty(e.dir);
      const lanes = matchLanes(e.lanes, e.party);
      if (JSON.stringify(lanes) !== JSON.stringify(e.lanes)) {
        e.lanes = lanes;
        e.store.setLanes(lanes);
      }
      this.deps.broadcast(this.snapshot());
      // Gone back to before a players' message: their words are in their boxes again, to change or send anew.
      if (item.kind === "players") this.deps.broadcast({ type: "roundText", entries: item.entries.filter((en) => en.laneId === GROUP_LANE.id || e.lanes.some((l) => l.id === en.laneId)) });
      this.tell("The table went back to this point. What came after is undone (and noted in undone.md).");
    } catch (err) {
      console.error("going back failed:", err);
      this.refuse("Going back did not work. Nothing was undone in the chat; look at the black window for details.");
    }
  }

  /** The campaigns folder may not exist yet (during the welcome) or be on a drive that is gone. */
  private campaignsOrNone(): ReturnType<typeof listCampaigns> {
    try {
      return listCampaigns(this.deps.root);
    } catch {
      return [];
    }
  }

  /**
   * The campaigns folder chosen in the welcome. Only between evenings: a running GM keeps the
   * folder it started with. Every later evening (and its GM's file access) uses the new one.
   */
  setRoot(dir: string): boolean {
    if (this.evening) return false;
    this.deps.root = dir;
    return true;
  }

  /** The program is closing: the running evening is saved and its GM stopped. */
  close(): void {
    this.endEvening();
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

  /** Shows every window a short message that is not part of the story (and is not saved). */
  tell(text: string): void {
    this.deps.broadcast({ type: "notice", item: { kind: "notice", id: randomUUID(), level: "info", text } });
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
    let skillNote: string | null = null;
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

      // The picture tools reach the evening through this holder, which is filled in just below.
      const holder: { evening: Evening | null } = { evening: null };
      const withEvening = <A,>(run: (e: Evening, args: A) => Promise<PictureOutcome>) =>
        async (args: A): Promise<PictureOutcome> => {
          const e = holder.evening;
          if (!e || this.evening !== e) return { ok: false, message: PAINT_FAILED };
          // One picture at a time, in the order they were asked for.
          const turn = e.painting.then((): Promise<PictureOutcome> | PictureOutcome =>
            this.evening === e ? run(e, args) : { ok: false, message: PAINT_FAILED },
          );
          e.painting = turn.catch(() => {});
          return turn;
        };
      // The GM's instructions: the installed skill, or the backup copy when that is missing.
      const skill: GmSkillSource = this.deps.gmSkill?.() ?? { from: "installed" };
      skillNote =
        skill.from === "backup"
          ? "The GM skill is not installed on this PC, so the GM plays from the Table's backup copy of it."
          : skill.from === "none"
            ? "Neither the GM skill nor the Table's backup copy of it was found. The GM plays without its rules: expect mistakes, and put the skill back before the next evening."
            : null;
      // Pictures are offered only when a painter exists and has its key.
      const canPaint = Boolean(this.deps.painter) && this.deps.painter!.available !== false;
      const gm = this.deps.makeGm({
        projectRoot: root,
        skillsDir: this.deps.skillsDir,
        privateDirs: this.deps.privateDirs ?? [],
        tableNote: buildTableNote({ campaignFolder: folder, lanes, pictures: canPaint, ...(skill.from === "backup" ? { skillText: skill.text } : {}) }),
        useSkill: skill.from === "installed",
        sessionId: saved?.sessionId ?? undefined,
        resumeAt: saved?.resumeAt ?? null,
        model: this.deps.models ? this.deps.models.current() : this.deps.settings.model,
        drawMap: withEvening<unknown>((e, raw) => this.drawMap(e, raw)),
        updateMap: withEvening<unknown>((e, raw) => this.updateMap(e, raw)),
        drawInventory: withEvening<unknown>((e, raw) => this.drawInventory(e, raw)),
        drawPicture: withEvening<unknown>((e, raw) => this.drawPicture(e, raw)),
        ...(canPaint
          ? {
              paint: withEvening<PaintArgs>((e, args) => this.paint(e, args)),
              describeHero: withEvening<DescribeHeroArgs>((e, args) => this.describeHero(e, args)),
            }
          : {}),
      });
      // Only now, with everything in hand, does the running evening give way to the new one.
      this.endEvening();
      const store = new EveningStore(dir, this.deps.now);
      // A new evening starts with nothing to go back to: the copies of the last one are cleared away.
      if (!saved) fs.rmSync(this.historyDir(folder), { recursive: true, force: true });
      store.begin(lanes, saved);
      evening = { folder, dir, lanes, party, store, gm, partial: new Map(), streams: new Map(), lang: "en", saySeq: 0, painting: Promise.resolve(), picturesThisTurn: 0, picturesThisEvening: 0, finePicturesThisEvening: 0, map: null, mapVersion: 0, mapsThisTurn: 0, toldDrawn: saved ? null : false, canPaint };
      evening.map = this.restoreMap(evening);
      holder.evening = evening;
    } catch (err) {
      console.error("Could not start the evening:", err);
      return this.refuse("The evening could not be started. Look at the black window for details and try again.");
    }
    this.evening = evening;
    this.wireGm(evening);
    const lanes = evening.lanes;

    this.deps.broadcast(this.snapshot());
    if (skillNote) this.appendItem(evening, { kind: "notice", id: randomUUID(), level: skillNote.startsWith("Neither") ? "error" : "info", text: skillNote });
    // Resumed after going back (and before the GM answered again): it is told so with the first words.
    const back = saved?.resumeAt ? `${WENT_BACK}
` : "";
    await this.sendToGm(evening, back + openingPrompt({ resume: saved !== null, noMemory: saved !== null && saved.sessionId === null, lastTranscript: saved?.transcriptFile || null, lanes, isNewSaga }));
  }

  private wireGm(e: Evening): void {
    const { broadcast } = this.deps;
    const say = (gmId: string, utterances: Utterance[]) => {
      for (const u of utterances) {
        e.lang = u.lang;
        broadcast({ type: "say", gmId, seq: ++e.saySeq, text: u.text, lang: u.lang });
      }
    };
    const streamFor = (id: string) => {
      let stream = e.streams.get(id);
      if (!stream) e.streams.set(id, (stream = new SpeechStream(e.lang)));
      return stream;
    };
    e.gm.on("delta", (id, text) => {
      const full = (e.partial.get(id) ?? "") + text;
      e.partial.set(id, full);
      e.store.upsertGm(id, full, false);
      broadcast({ type: "gmDelta", id, text });
      say(id, streamFor(id).push(text));
    });
    e.gm.on("done", (id, text) => {
      // A message that never streamed is fed to the voice whole; otherwise only its tail is left.
      const streamed = e.streams.has(id);
      const stream = streamFor(id);
      const rest = streamed ? stream.end() : [...stream.push(text), ...stream.end()];
      e.streams.delete(id);
      e.partial.delete(id);
      e.store.upsertGm(id, text, true);
      broadcast({ type: "gmDone", id, text });
      say(id, rest);
    });
    e.gm.on("busy", (busy) => {
      if (busy) e.picturesThisTurn = e.mapsThisTurn = 0;
      broadcast({ type: "busy", busy });
    });
    e.gm.on("session", (id) => e.store.setSession(id));
    e.gm.on("turn", (at, complete) => this.onTurnEnd(e, at, complete));
    // With "usual" chosen, the GM itself reveals which model that is; the menu then names it.
    e.gm.on("model", (model) => {
      const models = this.deps.models;
      if (models && models.current() === null && models.noteUsual?.(model)) this.announceModels();
    });
    e.gm.on("error", (text) => this.appendItem(e, { kind: "notice", id: randomUUID(), level: "error", text }));
  }

  /** Paints one picture, saves it in the campaign and shows it. Never throws. */
  private async makePicture(
    e: Evening,
    spec: { prompt: string; localPrompt?: string; references: string[]; width: number; height: number; file: string; caption: string; unique: boolean; fine?: boolean },
  ): Promise<PictureOutcome> {
    // The evening's budget protects the free daily allowance; pictures made on this PC are not counted.
    const metered = this.deps.painter?.metered?.() ?? true;
    if (metered && e.picturesThisEvening >= MAX_PICTURES_PER_EVENING) {
      return { ok: false, message: `This evening's pictures are used up (${MAX_PICTURES_PER_EVENING}). Leave the table and start again to paint more.` };
    }
    if (e.picturesThisTurn >= MAX_PICTURES_PER_TURN) {
      return { ok: false, message: "That is enough pictures for one turn. Paint more when the players ask again." };
    }
    e.picturesThisTurn++;
    if (metered) e.picturesThisEvening++;
    // Fine pictures are few; past the evening's share a normal one is painted and the players are told.
    let fine = spec.fine === true && metered;
    if (fine && e.finePicturesThisEvening >= MAX_FINE_PER_EVENING) {
      fine = false;
      this.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: FINE_USED_UP });
    }
    if (fine) e.finePicturesThisEvening++;
    try {
      const references: Buffer[] = [];
      for (const rel of spec.references) {
        try {
          references.push(fs.readFileSync(path.join(e.dir, rel)));
        } catch {
          // A portrait that has gone missing: paint from the written looks alone.
        }
      }
      const ask = { ...(fine ? { quality: "fine" as const } : {}), ...(spec.unique ? {} : { portrait: true }) };
      const wait = this.deps.painter!.waitNote?.(ask) ?? null;
      if (wait) this.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: wait });
      const bytes = await this.deps.painter!.generate({
        prompt: spec.prompt,
        localPrompt: spec.localPrompt,
        width: spec.width,
        height: spec.height,
        references,
        ...ask,
      });
      if (this.evening !== e) return { ok: false, message: PAINT_FAILED };
      const note = this.deps.painter!.takeNote?.() ?? null;
      if (note) this.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: note });

      let rel = spec.file;
      // Some painters answer with a PNG: the file is then named so, and every program shows it properly.
      const png = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
      if (png && spec.unique) rel = rel.replace(/\.jpg$/, ".png");
      if (spec.unique) {
        const ext = path.extname(rel);
        const stem = rel.slice(0, -ext.length);
        for (let n = 2; fs.existsSync(path.join(e.dir, rel)); n++) rel = `${stem}-${n}${ext}`;
      }
      const target = path.join(e.dir, rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, bytes);
      // What was asked for is kept next to the picture, so a picture that missed can be looked into.
      try {
        const lines = [`Caption: ${spec.caption}`, `Quality asked for: ${fine ? "fine" : "normal"}`, note ? `Note: ${note}` : "", "", "Prompt:", spec.prompt];
        if (spec.localPrompt) lines.push("", "Short prompt (used only when this PC painted it):", spec.localPrompt);
        fs.writeFileSync(target.replace(/\.[^.\\/]+$/, ".prompt.txt"), lines.filter((l, i) => l !== "" || i > 2).join("\n") + "\n");
      } catch (err) {
        console.error("could not save the picture's prompt:", err);
      }

      // A portrait is repainted into the same file: the stamp makes the browser fetch the new one.
      const url = `/${rel.split("/").map(encodeURIComponent).join("/")}${spec.unique ? "" : `?v=${Date.now()}`}`;
      this.appendItem(e, { kind: "picture", id: randomUUID(), url, caption: spec.caption });
      return { ok: true, caption: spec.caption };
    } catch (err) {
      const message = err instanceof PictureError ? err.message : PAINT_FAILED;
      if (!(err instanceof PictureError)) console.error("picture failed:", err);
      if (this.evening === e) this.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: message });
      return { ok: false, message };
    }
  }

  /** True while the players have chosen the GM's own drawings for pictures. */
  private drawnByGm(): boolean {
    return this.deps.painter?.info?.().source === "claude";
  }

  private paint(e: Evening, args: PaintArgs): Promise<PictureOutcome> {
    if (this.drawnByGm()) return Promise.resolve({ ok: false, message: DRAW_INSTEAD, instead: true });
    const caption = args.caption.replace(/\s+/g, " ").trim().slice(0, 80) || "Picture";
    const party = readParty(e.dir).heroes.map((h) => h.name);
    const { prompt, localPrompt, references } = buildPrompt(readLooks(e.dir), args.description, args.heroes ?? [], party, {
      ownLight: args.ownLight === true,
      // Portraits steer the whole picture towards posed figures, so they are used for close-ups only.
      portraits: args.closeUp !== false,
    });
    const at = (this.deps.now ?? (() => new Date()))();
    return this.makePicture(e, { prompt, localPrompt, references, ...sizeFor(args.shape), file: pictureFileName(caption, at), caption, unique: true, fine: args.quality === "fine" });
  }

  private async describeHero(e: Evening, args: DescribeHeroArgs): Promise<PictureOutcome> {
    const party = readParty(e.dir).heroes;
    const hero = party.find((h) => h.name.toLowerCase() === args.hero.trim().toLowerCase());
    if (!hero) return { ok: false, message: `There is no hero called ${args.hero.trim().slice(0, 60)} in the party.` };
    // The written look is saved first, so it is kept even if the portrait cannot be painted right now.
    // An earlier portrait stays in place until a new one has actually been saved.
    const earlier = readLooks(e.dir).heroes[hero.name]?.portrait ?? null;
    const stored = setHeroLook(
      e.dir,
      hero.name,
      { label: args.label, looks: args.looks, portrait: earlier },
      party.map((h) => h.name),
    );
    const style = readLooks(e.dir).style;
    const file = portraitFile(hero.name);
    const out = await this.makePicture(e, {
      prompt: `${style} Head-and-shoulders portrait of ${stored.looks}. Plain dark background, face clearly lit.`.slice(0, 2000),
      references: [],
      width: 1024,
      height: 1024,
      file,
      caption: hero.name,
      unique: false,
    });
    if (out.ok) setHeroLook(e.dir, hero.name, { ...stored, portrait: file });
    return out;
  }

  /** Writes the drawing and its data next to each other, and returns the address the browser uses. */
  private saveMap(e: Evening, file: string, data: MapData): string {
    const target = path.join(e.dir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    // Data first: if the second write fails, the stored data is never behind the drawing.
    fs.writeFileSync(target.replace(/\.svg$/, ".json"), JSON.stringify(data, null, 2));
    fs.writeFileSync(target, renderMapSvg(data));
    e.mapVersion = Math.max(Date.now(), e.mapVersion + 1);
    return `/${file.split("/").map(encodeURIComponent).join("/")}?v=${e.mapVersion}`;
  }

  private async drawMap(e: Evening, raw: unknown): Promise<PictureOutcome> {
    // Moving people on a map is free; drawing whole new maps over and over is a GM stuck in a loop.
    if (e.mapsThisTurn >= MAX_MAPS_PER_TURN) {
      return { ok: false, message: "That is enough new maps for one turn. Change the current map with update_map." };
    }
    e.mapsThisTurn++;
    try {
      const { map, warnings } = sanitizeMap(raw);
      if (map.areas.length === 0) return { ok: false, message: "The map has no rooms or ground on it. Give at least one area inside the map." };
      const at = (this.deps.now ?? (() => new Date()))();
      let file = pictureFileName(`map ${map.title}`, at).replace(/\.jpg$/, ".svg");
      const stem = file.slice(0, -4);
      for (let n = 2; fs.existsSync(path.join(e.dir, file)); n++) file = `${stem}-${n}.svg`;
      const url = this.saveMap(e, file, map);
      const item: ChatItem = { kind: "picture", id: randomUUID(), url, caption: map.title };
      e.map = { itemId: item.id, file, data: map, caption: map.title };
      this.appendItem(e, item);
      return { ok: true, caption: mapReport(map, warnings) };
    } catch (err) {
      console.error("map failed:", err);
      return { ok: false, message: MAP_FAILED };
    }
  }

  /** Draws what the heroes carry: the GM's own small drawings, laid out with names and notes. */
  private async drawInventory(e: Evening, raw: unknown): Promise<PictureOutcome> {
    if (e.mapsThisTurn >= MAX_MAPS_PER_TURN) return { ok: false, message: "That is enough drawings for one turn." };
    e.mapsThisTurn++;
    try {
      const { sheet, warnings } = sanitizeInventory(raw);
      if (sheet.groups.length === 0) return { ok: false, message: "The sheet has nothing on it. Give at least one group with a named item." };
      const at = (this.deps.now ?? (() => new Date()))();
      let file = pictureFileName(`inventory ${sheet.title}`, at).replace(/\.jpg$/, ".svg");
      const stem = file.slice(0, -4);
      for (let n = 2; fs.existsSync(path.join(e.dir, file)); n++) file = `${stem}-${n}.svg`;
      const target = path.join(e.dir, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, renderInventorySvg(sheet));
      const url = `/${file.split("/").map(encodeURIComponent).join("/")}`;
      this.appendItem(e, { kind: "picture", id: randomUUID(), url, caption: sheet.title });
      return { ok: true, caption: [sheet.title, ...warnings].join(". ") };
    } catch (err) {
      console.error("inventory failed:", err);
      return { ok: false, message: "The inventory sheet could not be drawn." };
    }
  }

  /** A scene the GM drew itself from basic shapes. */
  private async drawPicture(e: Evening, raw: unknown): Promise<PictureOutcome> {
    if (e.mapsThisTurn >= MAX_MAPS_PER_TURN) return { ok: false, message: "That is enough drawings for one turn." };
    e.mapsThisTurn++;
    try {
      const { drawing, warnings } = sanitizeDrawing(raw);
      if (drawing.shapes.length < 3) return { ok: false, message: "The drawing has almost nothing on it. Give it shapes, back to front." };
      const at = (this.deps.now ?? (() => new Date()))();
      let file = pictureFileName(`drawing ${drawing.title}`, at).replace(/\.jpg$/, ".svg");
      const stem = file.slice(0, -4);
      for (let n = 2; fs.existsSync(path.join(e.dir, file)); n++) file = `${stem}-${n}.svg`;
      const target = path.join(e.dir, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, renderDrawingSvg(drawing));
      const url = `/${file.split("/").map(encodeURIComponent).join("/")}`;
      this.appendItem(e, { kind: "picture", id: randomUUID(), url, caption: drawing.title });
      return { ok: true, caption: [drawing.title, ...warnings].join(". ") };
    } catch (err) {
      console.error("drawing failed:", err);
      return { ok: false, message: "The picture could not be drawn." };
    }
  }

  private async updateMap(e: Evening, raw: unknown): Promise<PictureOutcome> {
    if (!e.map) return { ok: false, message: "There is no map yet. Draw one first with draw_map." };
    try {
      const { map, warnings } = applyMapUpdate(e.map.data, raw);
      const url = this.saveMap(e, e.map.file, map);
      const item: ChatItem = { kind: "picture", id: e.map.itemId, url, caption: map.title };
      e.map = { ...e.map, data: map, caption: map.title };
      // Redrawn in place: the same picture in the chat changes, no new one is added.
      if (!e.store.replace(item)) e.store.append(item);
      this.deps.broadcast({ type: "itemUpdate", item });
      return { ok: true, caption: mapReport(map, warnings) };
    } catch (err) {
      console.error("map update failed:", err);
      return { ok: false, message: MAP_FAILED };
    }
  }

  /** After resuming an evening: the last map in the chat is the current map again. */
  private restoreMap(e: Evening): Evening["map"] {
    const chat = e.store.state?.chat ?? [];
    for (let i = chat.length - 1; i >= 0; i--) {
      const item = chat[i];
      // The saved state is a file anyone could have edited: take nothing in it for granted.
      if (item?.kind !== "picture" || typeof item.url !== "string") continue;
      const address = item.url.split("?")[0];
      if (!address.toLowerCase().endsWith(".svg")) continue;
      try {
        const file = address.split("/").slice(1).map(decodeURIComponent).join("/");
        if (!/^pictures\/[A-Za-z0-9 _.()-]+\/[A-Za-z0-9 _.()-]+\.svg$/.test(file) || file.includes("..")) return null;
        // A drawing without map data beside it is something else (an inventory sheet): look further back.
        if (!fs.existsSync(path.join(e.dir, file.replace(/\.svg$/, ".json")))) continue;
        const data = sanitizeMap(JSON.parse(fs.readFileSync(path.join(e.dir, file.replace(/\.svg$/, ".json")), "utf8"))).map;
        return { itemId: item.id, file, data, caption: item.caption };
      } catch {
        return null;
      }
    }
    return null;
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
      const lane = entry?.laneId === GROUP_LANE.id ? GROUP_LANE : e.lanes.find((l) => l.id === entry?.laneId);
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
    // After going back, the GM's memory is cut at its next reply; it is told why the files changed.
    const back = e.store.state?.resumeAt ? `${WENT_BACK}\n` : "";
    // The Pictures switch can change in the middle of an evening: the GM is told once, with the next round.
    const drawn = this.drawnByGm();
    // After resuming, what the GM last heard is not known (the switch may have changed in between): it is said afresh.
    const note = e.canPaint && drawn !== e.toldDrawn ? `${drawn ? NOW_DRAWN : NOW_PAINTED}\n` : "";
    e.toldDrawn = drawn;
    await this.sendToGm(e, back + note + prompt);
  }
}
