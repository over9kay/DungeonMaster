// The start of an evening.
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { DescribeHeroArgs, PaintArgs, PictureHooks, PictureOutcome } from "../tools/tableTools.ts";
import { gameSounds, type SceneId } from "../../shared/ambience.ts";
import type { ClientMsg, Lane } from "../../shared/protocol.ts";
import { Cast } from "../voice/cast.ts";
import { createCampaign, listCampaigns } from "../saga/campaigns.ts";
import { EveningStore } from "../saga/eveningStore.ts";
import type { GmSkillSource } from "../gm/skill.ts";
import { PROVIDER_NAME, providerOf } from "../gm/gmProvider.ts";
import { matchLanes, readParty } from "../saga/party.ts";
import { buildTableNote, type NoteGame } from "./round.ts";
import { campaignLook, DEFAULT_SYSTEM, readCampaignFile, type CampaignRead } from "../systems/campaignFile.ts";
import { laterProse, packFor, startProse } from "../systems/registry.ts";
import { notAtHandNote, type EveningBook } from "../rulebooks/rulebooks.ts";
import { loadBoard, saveBoard, withoutFight } from "./fightBoard.ts";
import { untoldLine } from "./untold.ts";
import { gmRolled, onRoll } from "./dice.ts";
import { gmFight } from "./fight.ts";
import type { Evening } from "./evening.ts";
import { describeHero, drawInventory, drawMap, drawPicture, paint, PAINT_FAILED, restoreMap, updateMap } from "./pictures.ts";
import { historyDir, WENT_BACK } from "./goBack.ts";
import { openingFor, otherGmLine, sendToGm, wireGm, type TalkHost } from "./gmTalk.ts";
import { gameInfo } from "./startPage.ts";

type StartMsg = Extract<ClientMsg, { type: "startEvening" }>;

const MAX_LANES = 6;

/** What starting an evening needs from the Table. */
export interface StartHost extends TalkHost {
  /** The running evening is saved and its GM stopped. */
  endEvening(): void;
  /** The evening that is played from now on. */
  adopt(e: Evening): void;
  setScene(e: Evening, scene: SceneId | null, by: "gm" | "players"): void;
}

/**
 * Starts or resumes an evening: which game, who is at the table, the GM with its instructions and tools, and its
 * first words. Nothing is created on disk before all of that is known to work.
 */
export async function startEvening(host: StartHost, msg: StartMsg): Promise<void> {
  const { root } = host.deps;
  const isNewSaga = typeof msg.newSaga === "string" && msg.newSaga.trim().length > 0;
  const known = listCampaigns(root).map((c) => c.folder);

  if (!isNewSaga && (!msg.folder || !known.includes(msg.folder))) {
    return host.refuse("That campaign folder was not found.");
  }
  if (isNewSaga && msg.copyHeroesFrom && !known.includes(msg.copyHeroesFrom)) {
    return host.refuse("The campaign to copy characters from was not found.");
  }

  // Which game is played: a campaign says so itself (one without campaign.json is Barbarians of Lemuria); a new
  // campaign is played with the game chosen for it (none named: Barbarians of Lemuria). Whether this Table has a
  // pack for that game, and whether the pack is sound, is looked up below as for any campaign.
  const chosen = msg.system === undefined ? DEFAULT_SYSTEM : msg.system;
  if (isNewSaga && typeof chosen !== "string") return host.refuse("This campaign cannot be started. No game was chosen for it.");
  const campaignFile: CampaignRead = isNewSaga ? { ok: true, file: { system: chosen }, written: false } : readCampaignFile(path.join(root, msg.folder!));
  if (!campaignFile.ok) return host.refuse(`This campaign cannot be started. ${campaignFile.problem}`);
  const packState = packFor(host.deps.systemsDir, campaignFile.file.system);
  if (!packState.ok) return host.refuse(`This campaign cannot be started. ${packState.problem}`);
  const pack = packState.pack;
  const game: NoteGame = { name: pack.system.name, words: pack.system.words, table: pack.table, sounds: gameSounds(pack.system.sounds) };
  // The GM's instructions: the Table's own core and this game's pack; or, while the skill folder still holds the
  // single Lemuria skill, that skill as before (installed, or the Table's copy when it is not).
  const skill: GmSkillSource = host.deps.gmSkill?.() ?? { from: "installed" };
  if (skill.from !== "core" && pack.id !== DEFAULT_SYSTEM) {
    return host.refuse(`This campaign cannot be started. It is played with ${pack.system.name}, and the Game Master's instructions on this PC still know Barbarians of Lemuria only.`);
  }
  // Which AI plays the GM tonight. Another AI than Claude cannot load a skill installed for Claude.
  const gmModel = host.deps.models ? host.deps.models.current() : host.deps.settings.model;
  const provider = providerOf(gmModel);
  if (provider !== "claude" && skill.from === "installed") {
    return host.refuse(`${PROVIDER_NAME[provider]} cannot play the Game Master with the instructions on this PC (a skill installed for Claude). Choose Claude as the GM in Settings.`);
  }
  // Characters are written in their game's own layout, so they are only brought along within one game.
  if (isNewSaga && msg.copyHeroesFrom) {
    const from = readCampaignFile(path.join(root, msg.copyHeroesFrom));
    if (!from.ok || from.file.system !== pack.id) return host.refuse("Characters can only be brought along from a campaign of the same game.");
  }

  // Work out the table before anything is created on disk.
  const newPlayers = [...new Set(msg.newPlayers.map((p) => p.trim()).filter((p) => p.length > 0))];
  const resumeFolder = !isNewSaga && msg.resume ? msg.folder! : null;
  const saved = resumeFolder ? new EveningStore(path.join(root, resumeFolder), host.deps.now).load() : null;
  if (msg.resume && !saved) return host.refuse("There is no saved evening to resume for this campaign.");

  if (!saved) {
    const sourceFolder = isNewSaga ? msg.copyHeroesFrom : msg.folder;
    const available = sourceFolder ? readParty(path.join(root, sourceFolder)).heroes.map((h) => h.name) : [];
    const chosen = available.filter((name) => msg.heroes.includes(name));
    const total = chosen.length + newPlayers.length;
    if (total === 0) return host.refuse("Nobody is at the table. Pick at least one character or add a player.");
    if (total > MAX_LANES) return host.refuse(`The table seats at most ${MAX_LANES} players.`);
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
    return host.refuse(`This campaign cannot be started. The rules pack "${pack.id}" could not be read. Look at the black window for details and try again.`);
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
    const workFolder = host.deps.workFolder ?? root;
    // The rulebooks chosen for this game whose pages are at hand. Without any, the GM rules from its summary alone.
    let books: EveningBook[] = [];
    try {
      books = host.deps.books?.(pack) ?? [];
      booksNote = notAtHandNote(host.deps.booksNotAtHand?.(pack) ?? []);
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
        if (!e || !host.isCurrent(e)) return { ok: false, message: PAINT_FAILED };
        // One picture at a time, in the order they were asked for.
        const turn = e.painting.then((): Promise<PictureOutcome> | PictureOutcome =>
          host.isCurrent(e) ? run(e, args) : { ok: false, message: PAINT_FAILED },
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
        if (ev) host.setScene(ev, scene, "gm");
      },
    };
    // Pictures are offered only when a painter exists and has its key.
    const canPaint = Boolean(host.deps.painter) && host.deps.painter!.available !== false;
    const gmOptions: Evening["gmOptions"] = {
      projectRoot: workFolder,
      campaignDir: dir,
      // With the Table's own instructions the GM reads this game's pack and nothing of Claude's skills.
      skillsDir: skill.from === "core" ? pack.dir : host.deps.skillsDir,
      // Of the rulebooks, only the pages of the books chosen for this game: never the PDFs, never another game's.
      readOnlyDirs: books.map((b) => b.dir),
      privateDirs: host.deps.privateDirs ?? [],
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
      drawMap: withEvening<unknown>((e, raw) => drawMap(host, e, raw)),
      updateMap: withEvening<unknown>((e, raw) => updateMap(host, e, raw)),
      drawInventory: withEvening<unknown>((e, raw) => drawInventory(host, e, raw)),
      drawPicture: withEvening<unknown>((e, raw) => drawPicture(host, e, raw)),
      // Not through withEvening: rolls and the fight must not wait for a picture being painted.
      dice: pack.system.dice,
      words: pack.system.words,
      sounds: game.sounds,
      onRoll: (result, args) => {
        const ev = holder.evening;
        if (ev && host.isCurrent(ev)) gmRolled(host, ev, result, args);
      },
      sceneDef,
      fight: !sceneDef ? undefined : async (call) => {
        const ev = holder.evening;
        if (!ev || !host.isCurrent(ev)) return { ok: false, text: "The table is not ready." };
        return gmFight(host, ev, call);
      },
      ...soundHook,
      ...(canPaint
        ? {
            paint: withEvening<PaintArgs>((e, args) => paint(host, e, args)),
            describeHero: withEvening<DescribeHeroArgs>((e, args) => describeHero(host, e, args)),
          }
        : {}),
    };
    // The saved conversation belongs to the AI that played it: another AI starts without that memory.
    memoryElsewhere = saved !== null && saved.sessionId !== null && (saved.gmProvider ?? "claude") !== provider;
    const memory = saved && !memoryElsewhere ? saved : null;
    const gm = host.deps.makeGm({ ...gmOptions, sessionId: memory?.sessionId ?? undefined, resumeAt: memory?.resumeAt ?? null, model: gmModel });
    // Only now, with everything in hand, does the running evening give way to the new one.
    host.endEvening();
    const store = new EveningStore(dir, host.deps.now);
    // A new evening starts with nothing to go back to: the copies of the last one are cleared away.
    if (!saved) fs.rmSync(historyDir(host.deps, folder), { recursive: true, force: true });
    store.begin(lanes, saved);
    if (memoryElsewhere) {
      // As when a memory is lost: the points to go back to name places in the other AI's memory.
      store.forgetSession();
      try {
        fs.rmSync(historyDir(host.deps, folder), { recursive: true, force: true });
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
    return host.refuse("The evening could not be started. Look at the black window for details and try again.");
  }
  host.adopt(evening);
  wireGm(host, evening);
  const lanes = evening.lanes;

  host.deps.broadcast(host.snapshot());
  if (skillNote) host.appendItem(evening, { kind: "notice", id: randomUUID(), level: skillNote.startsWith("Neither") ? "error" : "info", text: skillNote });
  if (booksNote) host.appendItem(evening, { kind: "notice", id: randomUUID(), level: "info", text: booksNote });
  if (memoryElsewhere) host.appendItem(evening, { kind: "notice", id: randomUUID(), level: "info", text: otherGmLine(provider, evening.game.words.campaign) });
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
  const opening = openingFor(evening, { resume: saved !== null, noMemory, lastTranscript, isNewSaga });
  // The memory turns out to be gone (Claude keeps a conversation for a limited time): the same opening, as for an evening without memory.
  const withoutMemory = () => (told ? `${told}\n` : "") + openingFor(evening, { resume: true, noMemory: true, lastTranscript, isNewSaga: false });
  await sendToGm(host, evening, back + (told ? `${told}\n` : "") + opening, withoutMemory);
}
