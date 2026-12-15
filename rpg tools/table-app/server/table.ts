import { randomUUID } from "node:crypto";
import fs from "node:fs";
import type { PictureRequest } from "./pictures/cloudflare.ts";
import { listGallery } from "./pictures/gallery.ts";
import { gameSounds, isSceneId, type SceneId } from "../shared/ambience.ts";
import type { ChatItem, ClientMsg, PictureSource, PicturesInfo, ServerMsg, AccountsInfo, SpeechInfo, GmModelInfo, VoiceLang, VoicesInfo } from "../shared/protocol.ts";
import type { GmSkillSource } from "./gm/skill.ts";
import type { GmOptions, GmRunner } from "./gm/gm.ts";
import { PROVIDER_NAME, providerOf } from "./gm/gmProvider.ts";
import { matchLanes, readParty } from "./saga/party.ts";
import { readWorld } from "./saga/worldFile.ts";
import { blankTracker } from "./sheet/read.ts";
import { setCampaignLook } from "./systems/campaignFile.ts";
import type { Pack } from "./systems/registry.ts";
import type { EveningBook } from "./rulebooks/rulebooks.ts";
import { forPlayers } from "./table/fightBoard.ts";
import { scenePage } from "../shared/scene.ts";
import type { Rng } from "./tools/dice.ts";
import { onDropRoll, onRoll, onRollAfter } from "./table/dice.ts";
import { onFightClick, onTracker } from "./table/fight.ts";
import type { Evening } from "./table/evening.ts";
import { goBack, historyDir, points } from "./table/goBack.ts";
import { campaignsOrNone, chooseLook, deleteCampaign, straySagas, strays, systems } from "./table/startPage.ts";
import { recastAfterNarrator, setCharacterVoice, voicesInfo } from "./table/voices.ts";
import { otherGmLine, sendRound, wireGm } from "./table/gmTalk.ts";
import { startEvening, type StartHost } from "./table/start.ts";

export { gameInfo } from "./table/startPage.ts";
export { LOST_MEMORY } from "./table/gmTalk.ts";

export interface TableDeps {
  /** The program's version, shown on the start page and under Help. */
  version?: string;
  /** The campaigns folder: its subfolders are the sagas. */
  root: string;
  /**
   * The GM's working folder, when it is not the campaigns folder itself (the sagas then lie in a folder inside it).
   * Claude keeps its memory of an evening under this folder, so it stays the same wherever the sagas are.
   */
  workFolder?: string;
  /**
   * The rulebooks of a game that are at hand as text right now (the owner chose them on the Rulebooks page): the GM
   * may read their pages and never write them. Without it there are none.
   */
  books?: (pack: Pack) => EveningBook[];
  /** The titles of the books chosen for a game that are not at hand right now (there is no up-to-date text copy of them): said at the start of the evening. */
  booksNotAtHand?: (pack: Pack) => string[];
  /** Where the copies for going back are kept, one folder per campaign (in app data, where the GM never looks). */
  undoDir: string;
  /** Where a deleted campaign's folder is moved (in app data). */
  deletedDir: string;
  /** Folders the GM may never touch even when they lie inside the campaign it plays (the program, the data folder). */
  privateDirs?: string[];
  skillsDir: string;
  /** The folder of the games' packs ("systems" in the Table's skill folder). */
  systemsDir: string;
  settings: { model: string | null; sendImmediately: boolean };
  /** Makes the Game Master: Claude, or another AI when the chosen model is one of its (see gmProvider.ts). */
  makeGm: (opts: GmOptions) => GmRunner;
  broadcast: (msg: ServerMsg) => void;
  now?: () => Date;
  /** The Table's dice (tests give fixed ones). */
  rng?: Rng;
  /** The narrator voices on offer and the choice per language. Without it there is nothing to choose. */
  voices?: { info: () => VoicesInfo; choose: (lang: VoiceLang, id: string) => boolean };
  /** The "Characters speak in their own voices" switch, remembered in settings.json. Without it the switch is on and not remembered. */
  characterVoices?: { on: () => boolean; set: (on: boolean) => void };
  /** The Claude models that can play the GM and the one in use. Without it, settings.model is used. */
  models?: { info: () => GmModelInfo; choose: (id: string) => boolean; current: () => string | null; noteUsual?: (model: string) => boolean };
  /** The sign-ins and keys the Table uses. Keys go in through it and never come out. */
  accounts?: {
    info: () => Promise<AccountsInfo>;
    save: (msg: Extract<ClientMsg, { type: "saveKey" }>) => Promise<AccountsInfo>;
    remove: (service: unknown) => Promise<AccountsInfo>;
  };
  /** Where the GM's instructions come from: the Table's own core and pack, or the single skill of before. Without it the installed single skill is assumed. */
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

/**
 * Reacts to what the browser sends and keeps the one running evening.
 * Its parts are in table\: the start of an evening (start.ts), talking to the GM (gmTalk.ts), the start page
 * (startPage.ts), voices (voices.ts), dice, fights, pictures and going back.
 */
export class Table {
  private evening: Evening | null = null;
  private readonly deps: TableDeps;
  private speech: SpeechInfo = { status: "off", reason: "Speech is not installed on this PC." };
  /** What the picture and going-back parts see of this Table. */
  private readonly host: StartHost;

  constructor(deps: TableDeps) {
    this.deps = deps;
    this.host = {
      deps,
      isCurrent: (e) => this.evening === e,
      appendItem: (e, item) => this.appendItem(e, item),
      snapshot: () => this.snapshot(),
      tell: (text) => this.tell(text),
      refuse: (text) => this.refuse(text),
      partyChanged: (e) => this.partyChanged(e),
      characterVoices: () => this.characterVoices(),
      announceVoices: () => this.announceVoices(),
      announceModels: () => this.announceModels(),
      endEvening: () => this.endEvening(),
      adopt: (e) => {
        this.evening = e;
      },
      setScene: (e, scene, by) => this.setScene(e, scene, by),
    };
  }

  /** Used when no switch is given (tests). */
  private characterVoicesOn = true;

  private characterVoices(): boolean {
    return this.deps.characterVoices ? this.deps.characterVoices.on() : this.characterVoicesOn;
  }

  private voices(): VoicesInfo | null {
    return voicesInfo(this.deps, this.evening, this.characterVoices());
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

  /** True while an evening is being played. */
  get playing(): boolean {
    return this.evening !== null;
  }

  snapshot(): ServerMsg {
    const e = this.evening;
    if (!e) {
      const campaigns = campaignsOrNone(this.deps);
      return {
        type: "campaigns",
        campaigns,
        systems: systems(this.deps),
        ...(this.deps.version ? { version: this.deps.version } : {}),
        ...strays(this.deps, campaigns.map((c) => c.folder)),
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
      ...(this.deps.version ? { version: this.deps.version } : {}),
      game: { id: e.gameId, version: e.gameVersion, name: e.game.name, badge: e.badge, character: e.game.words.character, characters: e.game.words.characters, campaign: e.game.words.campaign, look: e.gameLook, sounds: [...gameSounds(e.game.sounds)], ...e.about },
      look: e.look,
      ownLook: e.ownLook,
      lanes: e.lanes,
      chat: e.store.state?.chat ?? [],
      party: e.party,
      blankTrackers: e.sheet.trackers.filter((t) => !t.optional).map(blankTracker),
      dice: e.dice,
      sceneDef: e.scene ? scenePage(e.scene) : null,
      busy: e.gm.busy,
      speech: this.speech,
      pictures: this.pictures(),
      voices: this.voices(),
      model: this.model(),
      gallery: listGallery(e.dir),
      points: points(e),
      pendingRolls: e.store.state?.pendingRolls ?? [],
      board: forPlayers(e.board, e.scene),
      scene: e.store.state?.scene ?? null,
      world: readWorld(e.dir),
    };
  }

  async handle(msg: ClientMsg): Promise<void> {
    switch (msg.type) {
      case "hello":
        this.deps.broadcast(this.snapshot());
        return;
      case "startEvening":
        return startEvening(this.host, msg);
      case "sendRound":
        return sendRound(this.host, this.evening, msg.entries, msg.only === true);
      case "stopGm":
        this.evening?.gm.stop();
        return;
      case "endEvening":
        this.endEvening();
        this.deps.broadcast(this.snapshot());
        return;
      case "goBack":
        return goBack(this.host, this.evening, msg.itemId);
      case "roll":
        if (this.evening) onRoll(this.host, this.evening, msg.laneId, msg.request);
        return;
      case "dropRoll":
        if (this.evening) onDropRoll(this.host, this.evening, msg.laneId, msg.rollId);
        return;
      case "rollAfter":
        if (this.evening) onRollAfter(this.host, this.evening, msg.laneId, msg.rollId, msg.after, msg.tag);
        return;
      case "tracker":
        if (this.evening) onTracker(this.host, this.evening, msg);
        return;
      case "fightClick":
        if (this.evening) onFightClick(this.host, this.evening, msg.click);
        return;
      case "setScene":
        // Allowed while the GM is answering: it touches no saga file, and the GM is not told.
        if (this.evening && (msg.scene === null || (isSceneId(msg.scene) && gameSounds(this.evening.game.sounds).includes(msg.scene)))) this.setScene(this.evening, msg.scene, "players");
        return;
      case "quit":
        // The evening is saved before anything ends.
        this.endEvening();
        this.deps.broadcast({ type: "bye" });
        this.deps.quit?.();
        return;
      case "deleteCampaign":
        return deleteCampaign(this.host, this.evening, msg.folder);
      case "setCampaignLook":
        return chooseLook(this.host, this.evening, msg.folder, msg.look);
      case "setVoice": {
        if (!this.deps.voices) return;
        if ((msg.lang === "de" || msg.lang === "en") && typeof msg.voice === "string") {
          if (this.deps.voices.choose(msg.lang, msg.voice)) recastAfterNarrator(this.deps, this.evening, msg.lang);
        } else return;
        // Answered either way, so a refused choice puts the window's menu back.
        this.announceVoices();
        return;
      }
      case "setCharacterVoice":
        if (setCharacterVoice(this.deps, this.evening, msg)) this.announceVoices();
        return;
      case "setCharacterVoices": {
        if (typeof msg.on !== "boolean") return;
        if (this.deps.characterVoices) this.deps.characterVoices.set(msg.on);
        else this.characterVoicesOn = msg.on;
        this.announceVoices();
        return;
      }
      case "setModel": {
        const models = this.deps.models;
        if (!models) return;
        const e = this.evening;
        const target = typeof msg.model === "string" ? providerOf(msg.model) : null;
        // Another AI takes over only between replies: the one answering now finishes first.
        if (e && target && target !== (e.gm.provider ?? "claude") && e.gm.busy) {
          this.refuse("The GM is still answering. Change the Game Master when it has finished, or press Stop first.");
          this.announceModels();
          return;
        }
        // Tonight's instructions are a skill installed for Claude, which no other AI can load (as at the start).
        if (e && target && target !== "claude" && e.gmOptions.useSkill) {
          this.refuse(`${PROVIDER_NAME[target]} cannot play the Game Master with the instructions on this PC (a skill installed for Claude). Keep Claude as the GM tonight.`);
          this.announceModels();
          return;
        }
        // The running evening keeps its story; only who tells it changes, from the next reply on.
        if (models.choose(msg.model) && e) {
          const model = models.current();
          if (providerOf(model) !== (e.gm.provider ?? "claude")) this.changeGm(e, model);
          else e.gm.setModel(model);
        }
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

  /**
   * The background sound every window plays: stored with the evening and shown to everyone.
   * `by` says who chose it; either way the GM hears nothing of it.
   */
  setScene(e: Evening, scene: SceneId | null, _by: "gm" | "players"): void {
    if (this.evening !== e || !e.store.state) return;
    e.store.setScene(scene);
    this.deps.broadcast({ type: "scene", scene });
  }

  onPartyFileChanged(): void {
    if (this.evening) this.partyChanged(this.evening);
  }

  /** The campaign's world.md was written, changed or removed: every window is shown it as it is now. */
  onWorldFileChanged(): void {
    if (this.evening) this.deps.broadcast({ type: "world", world: readWorld(this.evening.dir) });
  }

  /** party.md changed (the GM, the +/- buttons, or by hand): read again and shown to every window. */
  private partyChanged(e: Evening): void {
    e.party = readParty(e.dir, e.sheet);
    const lanes = matchLanes(e.lanes, e.party);
    if (JSON.stringify(lanes) !== JSON.stringify(e.lanes)) {
      e.lanes = lanes;
      e.store.setLanes(lanes);
    }
    this.deps.broadcast({ type: "party", party: e.party, lanes: e.lanes });
  }

  /**
   * The campaigns folder chosen in the welcome. Only between evenings: a running GM keeps the
   * folder it started with. Every later evening (and its GM's file access) uses the new one.
   */
  setRoot(dir: string, workFolder: string = dir): boolean {
    if (this.evening) return false;
    this.deps.root = dir;
    this.deps.workFolder = workFolder;
    return true;
  }

  /** Sagas lying directly in the working folder while the sagas have a folder of their own: the Table does not list them there. */
  straySagas(): string[] {
    return straySagas(this.deps);
  }

  /** The program is closing: the running evening is saved and its GM stopped. */
  close(): void {
    this.endEvening();
  }

  private endEvening(): void {
    if (!this.evening) return;
    this.evening.store.flush();
    this.retire(this.evening.gm);
    this.evening = null;
  }

  /** A GM that no longer plays: stopped, unheard, and its helper program (if it has one) ended. */
  private retire(gm: GmRunner): void {
    gm.stop();
    gm.removeAllListeners();
    // A stopped GM still reports an error event after its listeners are gone; never let that throw.
    gm.on("error", () => {});
    try {
      gm.close?.();
    } catch (err) {
      console.error("Could not end the GM's helper program:", err);
    }
  }

  /**
   * Another AI takes over the running evening. The story, the files and the screen stay; the new GM has no memory of
   * the evening, so its next reply starts with a recap from the saga's record (as after a lost memory).
   */
  private changeGm(e: Evening, model: string | null): void {
    this.retire(e.gm);
    e.gm = this.deps.makeGm({ ...e.gmOptions, model });
    wireGm(this.host, e);
    e.lostMemory = false;
    e.recapOwed = true;
    e.movedOwed = false;
    e.store.forgetSession();
    e.store.setCampaignPath(e.campaignPath);
    try {
      fs.rmSync(historyDir(this.deps, e.folder), { recursive: true, force: true });
    } catch (err) {
      console.error("The copies for going back could not be removed:", err);
    }
    this.deps.broadcast({ type: "points", points: points(e) });
    this.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: otherGmLine(e.gm.provider ?? "claude", e.game.words.campaign) });
  }

  /** Shows every window a short message that is not part of the story (and is not saved). */
  tell(text: string): void {
    this.deps.broadcast({ type: "notice", item: { kind: "notice", id: randomUUID(), level: "info", text } });
  }

  /** Says a line that belongs to the evening being played, and keeps it in the evening's record: a window that reloads still shows it. Without an evening it is only said. */
  note(text: string): void {
    if (this.evening) this.appendItem(this.evening, { kind: "notice", id: randomUUID(), level: "info", text });
    else this.tell(text);
  }

  refuse(text: string): void {
    this.deps.broadcast({ type: "notice", item: { kind: "notice", id: randomUUID(), level: "error", text } });
  }

  private appendItem(e: Evening, item: ChatItem): void {
    e.store.append(item);
    this.deps.broadcast({ type: "notice", item });
  }

}
