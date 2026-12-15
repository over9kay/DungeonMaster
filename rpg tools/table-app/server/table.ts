import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PictureRequest } from "./pictures/cloudflare.ts";
import { listGallery } from "./pictures/gallery.ts";
import type { DescribeHeroArgs, PaintArgs, PictureHooks, PictureOutcome } from "./tools/tableTools.ts";
import { gameSounds, isSceneId, type SceneId } from "../shared/ambience.ts";
import { GROUP_LANE, type RoundEntry, type CampaignInfo, type ChatItem, type ClientMsg, type Lane, type PictureSource, type PicturesInfo, type ServerMsg, type AccountsInfo, type SpeechInfo, type GmModelInfo, type StraySagas, type SystemInfo, type VoiceLang, type VoicesInfo } from "../shared/protocol.ts";
import { SpeechStream, type Utterance } from "./voice/speechStream.ts";
import { Cast, castOptions, normalizeName } from "./voice/cast.ts";
import { createCampaign, listCampaigns, setAsideCampaign } from "./saga/campaigns.ts";
import { EveningStore } from "./saga/eveningStore.ts";
import type { GmSkillSource } from "./gm/skill.ts";
import type { GmOptions, GmRunner } from "./gm/gm.ts";
import { PROVIDER_NAME, providerOf, type GmProvider } from "./gm/gmProvider.ts";
import { matchLanes, readParty } from "./saga/party.ts";
import { readWorld } from "./saga/worldFile.ts";
import { blankTracker } from "./sheet/read.ts";
import { statusWords } from "../shared/sheet.ts";
import { statusPattern } from "./voice/speechFilter.ts";
import { buildTableNote, formatRound, openingPrompt, type NoteGame } from "./table/round.ts";
import { campaignLook, DEFAULT_SYSTEM, readCampaignFile, setCampaignLook, type CampaignRead } from "./systems/campaignFile.ts";
import { DEFAULT_LOOK, isLook, type LookId } from "../shared/looks.ts";
import { laterProse, loadPacks, packFor, startProse, type Pack, type PackState } from "./systems/registry.ts";
import { notAtHandNote, type EveningBook } from "./rulebooks/rulebooks.ts";
import { describeBoard, describeStaying, forPlayers, hasAnything, loadBoard, saveBoard, withoutFight } from "./table/fightBoard.ts";
import { scenePage } from "../shared/scene.ts";
import { stepsOf, type Rng } from "./tools/dice.ts";
import { afterFor } from "../shared/dice.ts";
import { untoldLine } from "./table/untold.ts";
import { gmRolled, isNews, onDropRoll, onRoll, onRollAfter } from "./table/dice.ts";
import { gmFight, onFightClick, onTracker } from "./table/fight.ts";
import type { Evening } from "./table/evening.ts";
import { describeHero, drawInventory, drawMap, drawnByGm, drawPicture, NOW_DRAWN, NOW_PAINTED, paint, PAINT_FAILED, restoreMap, updateMap } from "./table/pictures.ts";
import { goBack, historyDir, onTurnEnd, points, WENT_BACK, type GoBackHost } from "./table/goBack.ts";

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

type StartMsg = Extract<ClientMsg, { type: "startEvening" }>;

/** A name cut to what a badge holds: whole words while they fit. */
function shortName(name: string): string {
  let kept = "";
  for (const word of name.split(" ")) {
    if (!kept) kept = word.slice(0, 16);
    else if (`${kept} ${word}`.length <= 16) kept = `${kept} ${word}`;
    else break;
  }
  return kept;
}

/** A game as the start page shows it. A pack that says nothing of its look has the torchlit one and its name as its badge. */
export function gameInfo(pack: Pack): Extract<SystemInfo, { problem?: undefined }> {
  const { system } = pack;
  return {
    id: pack.id,
    name: system.name,
    campaign: system.words.campaign,
    character: system.words.character,
    characters: system.words.characters,
    look: system.look?.theme ?? DEFAULT_LOOK,
    badge: system.look?.badge ?? shortName(system.name),
    ...(system.look ? { about: system.look.about, dice: system.look.dice } : {}),
    box: system.sheet.trackers.flatMap((t) => ("onBox" in t && t.onBox && t.short ? [t.short] : [])),
    version: system.version,
  };
}
/** Said to the players when Claude no longer has its memory of the saved evening. */
export const LOST_MEMORY =
  "The Game Master's memory of the earlier play is no longer on this PC (Claude keeps it for a limited time). It now reads the campaign's record and carries on from there. Nothing of the campaign is lost; going back to an earlier point is possible again from its next reply.";
/** Said to a GM that remembers the campaign's folder at another path. */
const movedLine = (campaignPath: string, campaign: string) =>
  `(Table: the ${campaign}'s folder has moved since we last played. It is now \`${campaignPath}\` inside the working folder, and its old path no longer exists. Use the new path for every file from now on.)`;
const MAX_LANES = 6;
/** Labels that are the narrator speaking, never a character of the story. */
const NARRATOR_LABELS = new Set(["gm", "game master", "narrator", "erzahler", "erzahlerin"]);

/**
 * Reacts to what the browser sends and keeps the one running evening.
 * The GM's picture tools are in table/pictures.ts, going back in table/goBack.ts.
 */
export class Table {
  private evening: Evening | null = null;
  private readonly deps: TableDeps;
  private speech: SpeechInfo = { status: "off", reason: "Speech is not installed on this PC." };
  /** What the picture and going-back parts see of this Table. */
  private readonly host: GoBackHost;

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
    };
  }

  /** Used when no switch is given (tests). */
  private characterVoicesOn = true;

  private characterVoices(): boolean {
    return this.deps.characterVoices ? this.deps.characterVoices.on() : this.characterVoicesOn;
  }

  private voices(): VoicesInfo | null {
    const info = this.deps.voices?.info();
    if (!info) return null;
    return { ...info, cast: this.evening?.cast.entries() ?? null, castOptions: castOptions(this.onlineIds(info)), characterVoices: this.characterVoices() };
  }

  /** The online voices on offer, the only ones a character can be given. */
  private onlineIds(info: VoicesInfo): string[] {
    return info.options.filter((o) => o.online).map((o) => o.id);
  }

  /**
   * The voice a character's sentence is spoken with, or null for the narrator: heroes and the
   * GM are always the narrator, and so is everyone while the switch is off or nothing is on offer.
   */
  private characterVoice(e: Evening, speaker: string, lang: VoiceLang): { voice: string | null; changed: boolean } {
    const info = this.deps.voices?.info();
    if (!info || !this.characterVoices() || this.isNarratorOrHero(e, speaker)) return { voice: null, changed: false };
    return e.cast.voiceFor(speaker, lang, this.onlineIds(info), info.chosen[lang]);
  }

  private isNarratorOrHero(e: Evening, name: string): boolean {
    const key = normalizeName(name);
    if (NARRATOR_LABELS.has(key)) return true;
    // A hero is often named shorter or longer than in the party: "Grimdar" for "Grimdar Ironfist",
    // "Bear of Valgard" for "Bear". Better the narrator reads a stranger than a hero gets a voice.
    const first = (name: string) => name.split(" ")[0];
    return [...e.lanes.map((l) => l.heroName ?? ""), ...e.party.heroes.map((h) => h.name)].some((h) => {
      const hero = normalizeName(h);
      return hero !== "" && (hero === key || first(hero) === key || first(key) === hero);
    });
  }

  /** The narrator changed: a character holding that voice gets another one at once, so the panel is right. */
  private recastAfterNarrator(lang: VoiceLang): void {
    const e = this.evening;
    const info = this.deps.voices?.info();
    if (!e || !info) return;
    for (const c of e.cast.entries()) if (c.voices[lang]) e.cast.voiceFor(c.name, lang, this.onlineIds(info), info.chosen[lang]);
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
      const campaigns = this.campaignsOrNone();
      return {
        type: "campaigns",
        campaigns,
        systems: this.systems(),
        ...(this.deps.version ? { version: this.deps.version } : {}),
        ...this.strays(campaigns.map((c) => c.folder)),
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
        return this.startEvening(msg);
      case "sendRound":
        return this.sendRound(msg.entries, msg.only === true);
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
        return this.deleteCampaign(msg.folder);
      case "setCampaignLook":
        return this.chooseLook(msg.folder, msg.look);
      case "setVoice": {
        if (!this.deps.voices) return;
        if ((msg.lang === "de" || msg.lang === "en") && typeof msg.voice === "string") {
          if (this.deps.voices.choose(msg.lang, msg.voice)) this.recastAfterNarrator(msg.lang);
        } else return;
        // Answered either way, so a refused choice puts the window's menu back.
        this.announceVoices();
        return;
      }
      case "setCharacterVoice":
        return this.setCharacterVoice(msg);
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

  /** The players chose a character's voice, or Automatic (null). Anything else from the browser is ignored. */
  private setCharacterVoice(msg: Extract<ClientMsg, { type: "setCharacterVoice" }>): void {
    const e = this.evening;
    const info = this.deps.voices?.info();
    if (!e || !info) return;
    const { key, lang, voice } = msg;
    const entry = typeof key === "string" ? e.cast.get(key) : undefined;
    if (entry && (lang === "de" || lang === "en")) {
      const offered = this.onlineIds(info);
      if (voice === null) {
        // Automatic: the Table chooses again at once, so the menu shows the new voice.
        if (e.cast.set(key, lang, null)) e.cast.voiceFor(entry.name, lang, offered, info.chosen[lang]);
      } else if (typeof voice === "string" && voice !== info.chosen[lang] && castOptions(offered).some((o) => o.id === voice && o.lang === lang)) {
        e.cast.set(key, lang, voice);
      }
    }
    // Answered either way, so a refused choice puts the window's menu back.
    this.announceVoices();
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

  /** Deletes a campaign: its whole folder is moved out of the way, so a mistake can be undone. */
  private async deleteCampaign(folder: unknown): Promise<void> {
    // Only a folder the Table itself lists as a campaign, named exactly, never a path.
    const known = listCampaigns(this.deps.root).find((c) => c.folder === folder);
    if (!known) return this.refuse("That campaign was not found, so nothing was deleted.");
    if (this.evening?.folder === known.folder) return this.refuse("Leave the table before deleting the campaign you are playing.");
    try {
      // By default the folder is moved into deletedDir, and never lost.
      if (this.deps.trash) await this.deps.trash(path.join(this.deps.root, known.folder));
      else setAsideCampaign(this.deps.root, known.folder, this.deps.deletedDir, (this.deps.now ?? (() => new Date()))());
      // The copies kept for going back belong to the campaign that is gone.
      fs.rmSync(historyDir(this.deps, known.folder), { recursive: true, force: true });
    } catch (err) {
      console.error("delete failed:", err);
      return this.refuse(`Could not delete "${known.folder}". Nothing was removed. Is one of its files open in another program?`);
    }
    this.deps.broadcast(this.snapshot());
  }

  /** A campaign chooses a look of its own, or (null) takes its game's again. Written into its campaign.json; nothing else of it changes. */
  private chooseLook(folder: unknown, look: unknown): void {
    if (look !== null && !isLook(look)) return this.refuse("This Table does not have that look.");
    // Only a folder the Table itself lists as a campaign, named exactly, never a path.
    const known = listCampaigns(this.deps.root).find((c) => c.folder === folder);
    if (!known) return this.refuse("That campaign was not found, so its look stays as it is.");
    if (!setCampaignLook(path.join(this.deps.root, known.folder), look)) return this.refuse(`Could not keep the look of "${known.folder}". Its campaign.json could not be read or written.`);
    const e = this.evening;
    if (e && e.folder === known.folder) {
      e.look = look ?? e.gameLook;
      e.ownLook = look !== null;
      this.deps.broadcast({ type: "look", look: e.look, own: e.ownLook });
    } else if (!e) this.deps.broadcast(this.snapshot());
  }

  /** The campaigns folder may not exist yet (during the welcome) or be on a drive that is gone. */
  private campaignsOrNone(): CampaignInfo[] {
    try {
      // Each campaign with its game's name, or with the reason it cannot be played (its pack is missing or has a mistake).
      const packs = new Map<string, PackState>();
      return listCampaigns(this.deps.root).map((c) => {
        if (c.problem || !c.system) return c;
        const state = packs.get(c.system) ?? packFor(this.deps.systemsDir, c.system);
        packs.set(c.system, state);
        return state.ok ? { ...c, systemName: state.pack.system.name } : { ...c, problem: state.problem };
      });
    } catch {
      return [];
    }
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

  /** The games this Table has a pack for; one with a mistake is listed with what is wrong, so the start page can say so. */
  private systems(): SystemInfo[] {
    return [...loadPacks(this.deps.systemsDir).values()].map((state) =>
      state.ok ? gameInfo(state.pack) : { id: state.id, problem: state.problem },
    );
  }

  /** Sagas lying directly in the working folder while the sagas have a folder of their own: the Table does not list them there. */
  straySagas(): string[] {
    const work = this.deps.workFolder;
    if (!work || path.resolve(work) === path.resolve(this.deps.root)) return [];
    try {
      return listCampaigns(work).map((c) => c.folder);
    } catch {
      return [];
    }
  }

  /** The stray sagas as the start page is told of them: nothing when there are none. */
  private strays(listed: string[]): { strays?: StraySagas } {
    const sagas = this.straySagas();
    if (!sagas.length) return {};
    const names = new Set(listed.map((name) => name.toLowerCase()));
    const taken = sagas.filter((name) => names.has(name.toLowerCase()));
    return { strays: { sagas, moveTo: this.deps.root, ...(taken.length ? { taken } : {}) } };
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
    this.wireGm(e);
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

  private async startEvening(msg: StartMsg): Promise<void> {
    const { root } = this.deps;
    const isNewSaga = typeof msg.newSaga === "string" && msg.newSaga.trim().length > 0;
    const known = listCampaigns(root).map((c) => c.folder);

    if (!isNewSaga && (!msg.folder || !known.includes(msg.folder))) {
      return this.refuse("That campaign folder was not found.");
    }
    if (isNewSaga && msg.copyHeroesFrom && !known.includes(msg.copyHeroesFrom)) {
      return this.refuse("The campaign to copy characters from was not found.");
    }

    // Which game is played: a campaign says so itself (one without campaign.json is Barbarians of Lemuria); a new
    // campaign is played with the game chosen for it (none named: Barbarians of Lemuria). Whether this Table has a
    // pack for that game, and whether the pack is sound, is looked up below as for any campaign.
    const chosen = msg.system === undefined ? DEFAULT_SYSTEM : msg.system;
    if (isNewSaga && typeof chosen !== "string") return this.refuse("This campaign cannot be started. No game was chosen for it.");
    const campaignFile: CampaignRead = isNewSaga ? { ok: true, file: { system: chosen }, written: false } : readCampaignFile(path.join(root, msg.folder!));
    if (!campaignFile.ok) return this.refuse(`This campaign cannot be started. ${campaignFile.problem}`);
    const packState = packFor(this.deps.systemsDir, campaignFile.file.system);
    if (!packState.ok) return this.refuse(`This campaign cannot be started. ${packState.problem}`);
    const pack = packState.pack;
    const game: NoteGame = { name: pack.system.name, words: pack.system.words, table: pack.table, sounds: gameSounds(pack.system.sounds) };
    // The GM's instructions: the Table's own core and this game's pack; or, while the skill folder still holds the
    // single Lemuria skill, that skill as before (installed, or the Table's copy when it is not).
    const skill: GmSkillSource = this.deps.gmSkill?.() ?? { from: "installed" };
    if (skill.from !== "core" && pack.id !== DEFAULT_SYSTEM) {
      return this.refuse(`This campaign cannot be started. It is played with ${pack.system.name}, and the Game Master's instructions on this PC still know Barbarians of Lemuria only.`);
    }
    // Which AI plays the GM tonight. Another AI than Claude cannot load a skill installed for Claude.
    const gmModel = this.deps.models ? this.deps.models.current() : this.deps.settings.model;
    const provider = providerOf(gmModel);
    if (provider !== "claude" && skill.from === "installed") {
      return this.refuse(`${PROVIDER_NAME[provider]} cannot play the Game Master with the instructions on this PC (a skill installed for Claude). Choose Claude as the GM in Settings.`);
    }
    // Characters are written in their game's own layout, so they are only brought along within one game.
    if (isNewSaga && msg.copyHeroesFrom) {
      const from = readCampaignFile(path.join(root, msg.copyHeroesFrom));
      if (!from.ok || from.file.system !== pack.id) return this.refuse("Characters can only be brought along from a campaign of the same game.");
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
      if (total === 0) return this.refuse("Nobody is at the table. Pick at least one character or add a player.");
      if (total > MAX_LANES) return this.refuse(`The table seats at most ${MAX_LANES} players.`);
    }

    // The pack's words are read now, at the start of the evening: a corrected pack needs no restart. They are read
    // before anything is created, so that a pack that cannot be read after all leaves no half-made campaign behind.
    let later: string[];
    let instructions: string | null;
    try {
      later = skill.from === "core" ? laterProse(pack) : [];
      instructions = skill.from === "core" ? `${skill.text}\n\n# The pack for this game: ${pack.system.name}\n\n${startProse(pack)}` : skill.from === "backup" ? skill.text : null;
    } catch (err) {
      console.error("Could not read the rules pack:", err);
      return this.refuse(`This campaign cannot be started. The rules pack "${pack.id}" could not be read. Look at the black window for details and try again.`);
    }

    let evening: Evening;
    let skillNote: string | null = null;
    let booksNote: string | null = null;
    /** How the GM names the campaign's folder: its path from the working folder. */
    let campaignPath = "";
    /** True when the evening was played by another AI than tonight's: its conversation cannot be continued. */
    let memoryElsewhere = false;
    try {
      const folder = isNewSaga ? createCampaign(root, msg.newSaga!, msg.copyHeroesFrom, pack.id) : msg.folder!;
      const dir = path.join(root, folder);
      const workFolder = this.deps.workFolder ?? root;
      // The rulebooks chosen for this game whose pages are at hand. Without any, the GM rules from its summary alone.
      let books: EveningBook[] = [];
      try {
        books = this.deps.books?.(pack) ?? [];
        booksNote = notAtHandNote(this.deps.booksNotAtHand?.(pack) ?? []);
      } catch (err) {
        console.error("Could not look for the rulebooks:", err);
      }
      campaignPath = path.relative(workFolder, dir) || folder;
      const party = readParty(dir, pack.system.sheet);

      let lanes: Lane[];
      if (saved) {
        lanes = matchLanes(saved.lanes, party, true);
      } else {
        const heroes = party.heroes.filter((h) => msg.heroes.includes(h.name));
        lanes = [
          ...heroes.map((h) => ({ label: h.name, heroName: h.name, playerName: h.player })),
          ...newPlayers.map((p) => ({ label: p, heroName: null, playerName: p })),
        ].map((lane, i) => ({ id: i + 1, ...lane }));
      }

      // The picture tools reach the evening through this holder, which is filled in just below.
      const holder: { evening: Evening | null } = { evening: null };
      // The fight board: an earlier evening's fight is over, but what lies on the heroes and the scene stays.
      const sceneDef = pack.system.scene ?? null;
      let board = loadBoard(dir, sceneDef);
      if (!saved && board.fight) {
        board = withoutFight(board);
        try {
          saveBoard(dir, board);
        } catch (err) {
          console.error("Could not clear the last evening's fight:", err);
        }
      }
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
      skillNote =
        skill.from === "backup"
          ? "The GM skill is not installed on this PC, so the GM plays from the Table's backup copy of it."
          : skill.from === "none"
            ? "Neither the GM skill nor the Table's backup copy of it was found. The GM plays without its rules: expect mistakes, and put the skill back before the next evening."
            : null;
      // set_sound: not through withEvening, so the sound never waits for a picture being painted.
      // Spread in, so GmOptions may take it as one of its hooks (gm.ts passes it on to the tool server).
      const soundHook: Pick<PictureHooks, "scene"> = {
        scene: (scene) => {
          const ev = holder.evening;
          if (ev) this.setScene(ev, scene, "gm");
        },
      };
      // Pictures are offered only when a painter exists and has its key.
      const canPaint = Boolean(this.deps.painter) && this.deps.painter!.available !== false;
      const gmOptions: Evening["gmOptions"] = {
        projectRoot: workFolder,
        campaignDir: dir,
        // With the Table's own instructions the GM reads this game's pack and nothing of Claude's skills.
        skillsDir: skill.from === "core" ? pack.dir : this.deps.skillsDir,
        // Of the rulebooks, only the pages of the books chosen for this game: never the PDFs, never another game's.
        readOnlyDirs: books.map((b) => b.dir),
        privateDirs: this.deps.privateDirs ?? [],
        tableNote: buildTableNote({
          campaignFolder: campaignPath,
          lanes,
          pictures: canPaint,
          game,
          ...(campaignFile.file.language ? { language: campaignFile.file.language } : {}),
          ...(instructions !== null ? { skillText: instructions } : {}),
          ...(skill.from === "core" ? { ownSkill: true, ...(later.length ? { later: { folder: pack.dir, files: later } } : {}) } : {}),
          ...(books.length ? { books: books.map((b) => ({ title: b.title, edition: b.edition, folder: path.relative(workFolder, b.dir) })) } : {}),
        }),
        useSkill: skill.from === "installed",
        noSkills: skill.from === "core",
        drawMap: withEvening<unknown>((e, raw) => drawMap(this.host, e, raw)),
        updateMap: withEvening<unknown>((e, raw) => updateMap(this.host, e, raw)),
        drawInventory: withEvening<unknown>((e, raw) => drawInventory(this.host, e, raw)),
        drawPicture: withEvening<unknown>((e, raw) => drawPicture(this.host, e, raw)),
        // Not through withEvening: rolls and the fight must not wait for a picture being painted.
        dice: pack.system.dice,
        words: pack.system.words,
        sounds: game.sounds,
        onRoll: (result, args) => {
          const ev = holder.evening;
          if (ev && this.evening === ev) gmRolled(this.host, ev, result, args);
        },
        sceneDef,
        fight: !sceneDef ? undefined : async (call) => {
          const ev = holder.evening;
          if (!ev || this.evening !== ev) return { ok: false, text: "The table is not ready." };
          return gmFight(this.host, ev, call);
        },
        ...soundHook,
        ...(canPaint
          ? {
              paint: withEvening<PaintArgs>((e, args) => paint(this.host, e, args)),
              describeHero: withEvening<DescribeHeroArgs>((e, args) => describeHero(this.host, e, args)),
            }
          : {}),
      };
      // The saved conversation belongs to the AI that played it: another AI starts without that memory.
      memoryElsewhere = saved !== null && saved.sessionId !== null && (saved.gmProvider ?? "claude") !== provider;
      const memory = saved && !memoryElsewhere ? saved : null;
      const gm = this.deps.makeGm({ ...gmOptions, sessionId: memory?.sessionId ?? undefined, resumeAt: memory?.resumeAt ?? null, model: gmModel });
      // Only now, with everything in hand, does the running evening give way to the new one.
      this.endEvening();
      const store = new EveningStore(dir, this.deps.now);
      // A new evening starts with nothing to go back to: the copies of the last one are cleared away.
      if (!saved) fs.rmSync(historyDir(this.deps, folder), { recursive: true, force: true });
      store.begin(lanes, saved);
      if (memoryElsewhere) {
        // As when a memory is lost: the points to go back to name places in the other AI's memory.
        store.forgetSession();
        try {
          fs.rmSync(historyDir(this.deps, folder), { recursive: true, force: true });
        } catch (err) {
          console.error("The copies for going back could not be removed:", err);
        }
      }
      // A sound saved with the evening that this game no longer offers is not played on (the pack chose its sounds since).
      const keptScene = store.state?.scene ?? null;
      if (keptScene && !gameSounds(game.sounds).includes(keptScene)) store.setScene(null);
      // A conversation that starts now is told today's path from its first words.
      if (!saved || saved.sessionId === null || memoryElsewhere) store.setCampaignPath(campaignPath);
      // The characters' voices. Read here, not with the other files: going back leaves them as they are.
      const cast = Cast.load(dir);
      evening = { folder, dir, sheet: pack.system.sheet, dice: pack.system.dice, scene: sceneDef, lanes, party, store, gm, gmOptions, partial: new Map(), streams: new Map(), lang: "en", cast, saySeq: 0, painting: Promise.resolve(), picturesThisTurn: 0, picturesThisEvening: 0, finePicturesThisEvening: 0, map: null, mapVersion: 0, mapsThisTurn: 0, toldDrawn: saved ? null : false, canPaint, board, lostMemory: false, movedOwed: false, recapOwed: false, campaignPath, game, gameId: pack.id, gameVersion: pack.system.version, badge: gameInfo(pack).badge, gameLook: gameInfo(pack).look, pictures: { character: pack.system.words.character, ...(pack.system.look?.pictures ? { style: pack.system.look.pictures } : {}) }, ...(pack.system.look ? { about: { about: pack.system.look.about, dice: pack.system.look.dice } } : {}), look: campaignLook(campaignFile.file) ?? gameInfo(pack).look, ownLook: campaignLook(campaignFile.file) !== undefined };
      evening.map = restoreMap(evening);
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
    if (booksNote) this.appendItem(evening, { kind: "notice", id: randomUUID(), level: "info", text: booksNote });
    if (memoryElsewhere) this.appendItem(evening, { kind: "notice", id: randomUUID(), level: "info", text: otherGmLine(provider, evening.game.words.campaign) });
    // Resumed after going back (and before the GM answered again): it is told so with the first words.
    const back = saved?.resumeAt ? `${WENT_BACK}
` : "";
    // Changes made with the buttons after the GM's last reply (before the Table was closed).
    const told = untoldLine(evening.store.takeUntold());
    const noMemory = saved !== null && (saved.sessionId === null || memoryElsewhere);
    // The sitting being continued, or the one before it when that one never got as far as play (see recapFrom).
    const lastTranscript = evening.store.state?.recapFrom ?? null;
    // A GM with its memory remembers the campaign's folder by the path it was last told (an evening saved before the
    // sagas got a folder of their own: the folder's name alone). When the folder has moved since, it is told where the
    // folder is now, with every prompt until a reply has gone through whole (see sendToGm).
    evening.movedOwed = saved !== null && !noMemory && (saved.campaignPath ?? evening.folder) !== evening.campaignPath;
    const opening = this.openingFor(evening, { resume: saved !== null, noMemory, lastTranscript, isNewSaga });
    // The memory turns out to be gone (Claude keeps a conversation for a limited time): the same opening, as for an evening without memory.
    const withoutMemory = () => (told ? `${told}\n` : "") + this.openingFor(evening, { resume: true, noMemory: true, lastTranscript, isNewSaga: false });
    await this.sendToGm(evening, back + (told ? `${told}\n` : "") + opening, withoutMemory);
  }

  /** The first words to the GM. One without its memory is also told what is on screen; one with its memory still knows. */
  private openingFor(e: Evening, o: { resume: boolean; noMemory: boolean; lastTranscript: string | null; isNewSaga: boolean }): string {
    const board = e.scene && o.noMemory && hasAnything(e.board, e.scene) ? describeBoard(e.scene, e.board, e.game.words) : null;
    // Otherwise only the hero conditions left from before are named (the board text already has them).
    const conditions = board || !e.scene ? null : describeStaying(e.scene, e.board);
    return openingPrompt({ resume: o.resume, noMemory: o.noMemory, lastTranscript: o.lastTranscript, lanes: e.lanes, isNewSaga: o.isNewSaga, board, conditions, campaign: e.game.words.campaign });
  }

  private wireGm(e: Evening): void {
    const { broadcast } = this.deps;
    const say = (gmId: string, stream: SpeechStream, utterances: Utterance[]) => {
      // A hint comes before the character's first words, so it is taken first.
      let castChanged = false;
      for (const hint of stream.takeHints()) if (!this.isNarratorOrHero(e, hint.name)) castChanged = e.cast.hint(hint) || castChanged;
      for (const u of utterances) {
        e.lang = u.lang;
        // The voice is looked up now, so a narrator chosen a moment ago is never a character's voice.
        const cast = u.speaker ? this.characterVoice(e, u.speaker, u.lang) : { voice: null, changed: false };
        castChanged ||= cast.changed;
        broadcast({ type: "say", gmId, seq: ++e.saySeq, text: u.text, lang: u.lang, ...(u.speaker ? { speaker: u.speaker } : {}), ...(cast.voice ? { voice: cast.voice } : {}) });
      }
      if (castChanged) this.announceVoices();
    };
    const streamFor = (id: string) => {
      let stream = e.streams.get(id);
      if (!stream) e.streams.set(id, (stream = new SpeechStream(e.lang, statusPattern(statusWords(e.sheet)))));
      return stream;
    };
    e.gm.on("delta", (id, text) => {
      const full = (e.partial.get(id) ?? "") + text;
      e.partial.set(id, full);
      e.store.upsertGm(id, full, false);
      broadcast({ type: "gmDelta", id, text });
      const stream = streamFor(id);
      say(id, stream, stream.push(text));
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
      say(id, stream, rest);
    });
    e.gm.on("busy", (busy) => {
      if (busy) e.picturesThisTurn = e.mapsThisTurn = 0;
      broadcast({ type: "busy", busy });
    });
    e.gm.on("session", (id) => e.store.setSession(id, e.gm.provider ?? "claude"));
    // Noted here and acted on in sendToGm, once the failed reply has fully ended.
    e.gm.on("lostMemory", () => {
      e.lostMemory = true;
    });
    e.gm.on("turn", (at, complete) => {
      // The GM wrote something: a request for a recap has reached it, and this run's own transcript now holds play.
      if (at !== null) {
        e.recapOwed = false;
        e.store.clearRecapFrom();
      }
      // A whole reply to a prompt that said where the campaign's folder is now: it need not be told again.
      if (complete && e.movedOwed) {
        e.movedOwed = false;
        e.store.setCampaignPath(e.campaignPath);
      }
      onTurnEnd(this.host, e, at, complete);
    });
    // With "usual" chosen, the GM itself reveals which model that is; the menu then names it.
    e.gm.on("model", (model) => {
      if (this.deps.models?.noteUsual?.(model)) this.announceModels();
    });
    e.gm.on("error", (text) => this.appendItem(e, { kind: "notice", id: randomUUID(), level: "error", text: this.withOtherGm(e, text) }));
  }

  /** When one AI's limit is reached and another can play on this PC, the players are told they may switch. */
  private withOtherGm(e: Evening, text: string): string {
    const provider = e.gm.provider ?? "claude";
    if (provider !== "claude" || !/usage limit/i.test(text)) return text;
    const google = this.deps.models?.info().options.some((o) => providerOf(o.id) === "google" && !o.disabled) ?? false;
    return google ? `${text} Or choose a Google model in the GM menu under Settings to play on now; it starts with a short recap.` : text;
  }

  private appendItem(e: Evening, item: ChatItem): void {
    e.store.append(item);
    this.deps.broadcast({ type: "notice", item });
  }

  /**
   * Sends the GM its next prompt. When Claude turns out to have lost its memory of the evening, the GM is asked
   * again at once, this time to read the saga's record first: `withoutMemory` gives the prompt for that.
   */
  private async sendToGm(e: Evening, prompt: string, withoutMemory?: () => string): Promise<void> {
    // What a GM without its memory is sent instead: the request to read the saga's record, then the prompt itself
    // (an opening has its own words for that). The evening being resumed is named until this run has play of its own.
    const recap = () =>
      withoutMemory?.() ??
      `${this.openingFor(e, { resume: true, noMemory: true, lastTranscript: e.store.state?.recapFrom ?? (e.store.state?.transcriptFile || null), isNewSaga: false })}\n${prompt}`;
    try {
      await e.gm.send(e.recapOwed ? recap() : (e.movedOwed ? `${movedLine(e.campaignPath, e.game.words.campaign)}\n` : "") + prompt);
      if (!e.lostMemory || this.evening !== e) return;
      e.lostMemory = false;
      e.recapOwed = true;
      // The conversation that starts now is told today's path with its first words.
      e.movedOwed = false;
      // The points to go back to belong to the lost memory: none of them can be returned to any more.
      e.store.forgetSession();
      e.store.setCampaignPath(e.campaignPath);
      try {
        fs.rmSync(historyDir(this.deps, e.folder), { recursive: true, force: true });
      } catch (err) {
        // Only tidying: the copies are of no use any more, and the recap must go out whether or not they could be removed.
        console.error("The copies for going back could not be removed:", err);
      }
      this.deps.broadcast({ type: "points", points: points(e) });
      this.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: LOST_MEMORY });
      await e.gm.send(recap());
      // Lost twice in a row cannot happen (the second try resumes nothing); never loop on it.
      e.lostMemory = false;
    } catch (err) {
      if (this.evening !== e) return;
      const reason = err instanceof Error && err.message === "busy" ? "The GM is still answering." : "The GM could not be reached.";
      this.appendItem(e, { kind: "notice", id: randomUUID(), level: "error", text: reason });
    }
  }

  private async sendRound(entries: Extract<ClientMsg, { type: "sendRound" }>["entries"], only = false): Promise<void> {
    const e = this.evening;
    if (!e) return;
    // Labels come from the server's own lanes, never from the browser; so do the dice (each lane's waiting rolls, once).
    const pending = e.store.state?.pendingRolls ?? [];
    const withRolls = new Set<number>();
    const clean = (Array.isArray(entries) ? entries : []).flatMap((entry): RoundEntry[] => {
      const lane = entry?.laneId === GROUP_LANE.id ? GROUP_LANE : e.lanes.find((l) => l.id === entry?.laneId);
      if (!lane) return [];
      const text = typeof entry?.text === "string" ? entry.text.trim() : "";
      // (A roll the GM has read and that still stands open goes again only when something was done to it since.)
      const rolls = lane.id !== GROUP_LANE.id && !withRolls.has(lane.id) ? pending.filter((r) => r.laneId === lane.id && isNews(r)) : [];
      if (rolls.length) withRolls.add(lane.id);
      if (!text && !rolls.length) return [];
      return [{ laneId: lane.id, label: lane.label, text, ...(rolls.length ? { rolls } : {}) }];
    });
    clean.sort((a, b) => a.laneId - b.laneId);
    const prompt = formatRound(clean);
    if (prompt === null) return;
    if (e.gm.busy) {
      // The rolls and the untold changes stay for the next try.
      this.deps.broadcast({
        type: "notice",
        item: { kind: "notice", id: randomUUID(), level: "error", text: "The GM is still answering." },
      });
      return;
    }
    this.appendItem(e, { kind: "players", id: randomUUID(), entries: clean });
    // What stays in the boxes: rolls of players who sent nothing, and, where the game lets something be done to a roll
    // late (an invoke once the GM has named the opposition), the rolls just sent, marked as read. A roll that was read
    // before is gone with this round, changed (it went again) or not. A round sent for one player alone (send at
    // once) leaves the others' read rolls open: their window ends with a round of their own or of the whole table.
    const left = pending.flatMap((r) => {
      if (r.laneId === null || !withRolls.has(r.laneId)) {
        const mine = r.laneId !== null && clean.some((en) => en.laneId === r.laneId);
        return r.sent !== undefined && !isNews(r) && (!only || mine) ? [] : [r];
      }
      if (r.sent !== undefined) return [];
      return afterFor(e.dice, r.roll).some((a) => a.late) ? [{ ...r, sent: stepsOf(r).length }] : [];
    });
    if (left.length !== pending.length || left.some((r, i) => r !== pending[i])) {
      e.store.setPendingRolls(left);
      this.deps.broadcast({ type: "pendingRolls", rolls: e.store.state?.pendingRolls ?? [] });
    }
    // Changes made with the buttons since the GM's last reply.
    const told = untoldLine(e.store.takeUntold());
    // After going back, the GM's memory is cut at its next reply; it is told why the files changed.
    const back = e.store.state?.resumeAt ? `${WENT_BACK}\n` : "";
    // The Pictures switch can change in the middle of an evening: the GM is told once, with the next round.
    const drawn = drawnByGm(this.deps);
    // After resuming, what the GM last heard is not known (the switch may have changed in between): it is said afresh.
    const note = e.canPaint && drawn !== e.toldDrawn ? `${drawn ? NOW_DRAWN : NOW_PAINTED}\n` : "";
    e.toldDrawn = drawn;
    await this.sendToGm(e, back + note + (told ? `${told}\n` : "") + prompt);
  }
}

/** Said when another AI takes over an evening: it has no memory of it yet, and starts with a recap. */
function otherGmLine(provider: GmProvider, campaign: string): string {
  return `The Game Master is now played by ${PROVIDER_NAME[provider]}. It has no memory of this evening yet, so its next reply starts with a short recap from the ${campaign}'s record. Points to go back to before now are gone.`;
}
