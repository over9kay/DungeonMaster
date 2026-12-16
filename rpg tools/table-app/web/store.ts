import { isLook, type LookId } from "../shared/looks.ts";
import { isNews } from "./dice.ts";
import type { DiceDef } from "../shared/dice.ts";
import type { GameNow } from "../shared/protocol.ts";
import type { ScenePage } from "../shared/scene.ts";
import { isSceneId, type SceneId } from "../shared/ambience.ts";
import { GROUP_LANE, type CampaignInfo, type ChatItem, type Lane, type Party, type Tracker, type RoundEntry, type Seat, type InviteInfo, type PicturesInfo, type ServerMsg, type SpeechInfo, type VoicesInfo, type GmModelInfo, type AccountsInfo, type GalleryItem, type AddonInfo, type WelcomeInfo, type SignInInfo, type BackupInfo, type Board, type TableRoll, type StraySagas, type SystemInfo, type RulebooksInfo } from "../shared/protocol.ts";

export interface UiState {
  screen: "connecting" | "setup" | "table" | "closed";
  /** Set when this page came through the door: the guest's email. A guest plays in the evening and has none of the host's pages. */
  guest: string | null;
  /** A guest's own character (its lane), once they have chosen one this evening. */
  seat: number | null;
  /** What this guest said for their character that the host has not sent to the GM yet. */
  waiting: string | null;
  /** Which characters guests play, and the guests' names. */
  seats: Seat[];
  /** This page came by an invitation and its guest has not said a name yet: only the name step is shown. */
  askName: boolean;
  /** "Invite friends" on this Table; null where it is not offered (a guest's page, or a Table with an address of its own). */
  invite: InviteInfo | null;
  campaigns: CampaignInfo[];
  /** The games' packs on this PC; one with a `problem` cannot be played until it is put right. */
  systems: SystemInfo[];
  /** The program's version ("2.0.0"), when the server said it. */
  version: string | null;
  sendImmediately: boolean;
  setupError: string | null;
  /** Changes with every refusal, even when the text is the same. */
  setupErrorId: string | null;
  /** Something worth knowing on the start page that is not a refusal (a voice that fell back). */
  setupNote: string | null;
  /** Sagas lying outside the campaigns folder (so not in the list), or null. Said on the start page for as long as it is so. */
  strays: StraySagas | null;
  /** The accounts and keys, once asked for. */
  accounts: AccountsInfo | null;
  /** Speech and pictures on this PC: installed or not, and an install under way. */
  addons: AddonInfo[] | null;
  /** What the Table said about the last "Copy log". */
  logNote: { text: string; seq: number } | null;
  /** Where backups go and when the last one was made; null until the server says. */
  backups: BackupInfo | null;
  /** What the Table said about the last "Back up now". */
  backupNote: { text: string; seq: number } | null;
  /** What the Rulebooks page shows; null until it was asked for. */
  rulebooks: RulebooksInfo | null;
  /** The answer to the last choice on the Rulebooks page; seq counts up so the same answer twice still shows as new. */
  rulebooksSaid: { ok: boolean; text: string; seq: number } | null;
  /** The welcome on a new PC (or the repair screen); null when none is pending. */
  welcome: WelcomeInfo | null;
  /** Whether this PC is signed in to Claude, and a sign-in under way; null until the server says. */
  signIn: SignInInfo | null;
  /** Pictures of earlier evenings of the running campaign, oldest first. */
  gallery: GalleryItem[];
  /** The points the table can go back to (chat lengths at the end of finished GM turns). */
  points: number[];
  /** True while the players look at an older picture: a map that moves does not pull them away. */
  browsing: boolean;
  saga: string;
  /** The game of the running evening as the page names it; null before an evening (and with a Table from before the looks). */
  game: GameNow | null;
  /** The look of the running evening; null before one. */
  look: LookId | null;
  /** True when the campaign chose that look itself, and does not just have its game's. */
  ownLook: boolean;
  lanes: Lane[];
  chat: ChatItem[];
  party: Party | null;
  /** The game's live numbers as dashes, for a player's box without a character. */
  blankTrackers: Tracker[];
  /** The game's dice, from its pack; null before an evening. */
  dice: DiceDef | null;
  busy: boolean;
  /** laneId -> text typed so far this round */
  round: Record<number, string>;
  /** laneId whose character sheet is open */
  openSheet: number | null;
  /** Id of the picture or map shown in the side panel: the newest, or the map that just changed. */
  focusPicture: string | null;
  speech: SpeechInfo;
  /** Where pictures are painted; null when the table has no pictures at all. */
  pictures: PicturesInfo | null;
  /** The narrator voices on offer and the chosen ones; null when there is nothing to choose. */
  voices: VoicesInfo | null;
  /** The AIs and models that can play the GM, and the one in use. */
  model: GmModelInfo | null;
  /** The lane that is talking or whose words are being worked out. */
  talk: { laneId: number; phase: "listening" | "working" } | null;
  /** A short message under one lane, e.g. "Nothing understood." */
  talkNote: { laneId: number; text: string } | null;
  /** The players' dice-button rolls not yet sent to the GM, all lanes (the Table keeps them). */
  pendingRolls: TableRoll[];
  /** The fight on screen, the tags and the scene's counters; null until the Table says. */
  board: Board | null;
  /** The game's fights and scenes, as its pack describes them; null when the game has none. */
  sceneDef: ScenePage | null;
  /** The background sound of the scene (shared by every window); null for silence. */
  scene: SceneId | null;
  /** The campaign's world.md, for the players to read; null when it has none. */
  world: string | null;
}

export const initialState: UiState = {
  screen: "connecting",
  guest: null,
  seat: null,
  waiting: null,
  seats: [],
  askName: false,
  invite: null,
  campaigns: [],
  systems: [],
  version: null,
  sendImmediately: false,
  setupError: null,
  setupErrorId: null,
  setupNote: null,
  strays: null,
  accounts: null,
  addons: null,
  logNote: null,
  backups: null,
  backupNote: null,
  rulebooks: null,
  rulebooksSaid: null,
  welcome: null,
  signIn: null,
  gallery: [],
  points: [],
  browsing: false,
  saga: "",
  game: null,
  look: null,
  ownLook: false,
  lanes: [],
  chat: [],
  party: null,
  blankTrackers: [],
  dice: null,
  busy: false,
  round: {},
  openSheet: null,
  focusPicture: null,
  speech: { status: "off", reason: "" },
  pictures: null,
  voices: null,
  model: null,
  talk: null,
  talkNote: null,
  pendingRolls: [],
  board: null,
  sceneDef: null,
  scene: null,
  world: null,
};

function upsertGm(chat: ChatItem[], id: string, change: (old: string) => string, done: boolean): ChatItem[] {
  const index = chat.findIndex((c) => c.kind === "gm" && c.id === id);
  if (index === -1) return [...chat, { kind: "gm", id, text: change(""), done }];
  const old = chat[index] as Extract<ChatItem, { kind: "gm" }>;
  const next = [...chat];
  next[index] = { ...old, text: change(old.text), done };
  return next;
}

/** How many answers the Rulebooks page has had. Counted here and not in the state, so that a number never comes back after the Table was closed and started again: the page tells a new answer from one it has shown by its number. */
let rulebooksAnswers = 0;

export function applyServer(state: UiState, msg: ServerMsg): UiState {
  switch (msg.type) {
    case "campaigns": {
      // The snapshot also answers "Look again" and a return to the window. While it shows the same campaigns and
      // packs as before, what the start page was saying still holds; once they differ, it may have been put right.
      const unchanged = state.screen === "setup" && JSON.stringify([state.campaigns, state.systems]) === JSON.stringify([msg.campaigns, msg.systems]);
      return {
        ...initialState,
        screen: "setup",
        guest: state.guest,
        invite: state.invite,
        campaigns: msg.campaigns,
        systems: msg.systems,
        version: typeof msg.version === "string" ? msg.version : null,
        strays: msg.strays && msg.strays.sagas.length ? msg.strays : null,
        sendImmediately: msg.settings.sendImmediately,
        speech: msg.speech,
        pictures: msg.pictures,
        voices: msg.voices,
        model: msg.model,
        accounts: state.accounts,
        addons: state.addons,
        // The snapshot follows the welcome on connect and after every folder choice: the welcome stays.
        welcome: state.welcome,
        signIn: state.signIn,
        // What the Accounts panel was told is not the snapshot's to forget.
        backups: state.backups,
        backupNote: state.backupNote,
        logNote: state.logNote,
        rulebooks: state.rulebooks,
        rulebooksSaid: state.rulebooksSaid,
        ...(unchanged ? { setupError: state.setupError, setupErrorId: state.setupErrorId, setupNote: state.setupNote } : {}),
      };
    }
    case "evening":
      return {
        ...state,
        screen: "table",
        setupError: null,
        version: typeof msg.version === "string" ? msg.version : state.version,
        saga: msg.saga,
        game: msg.game && isLook(msg.game.look) ? msg.game : null,
        look: isLook(msg.look) ? msg.look : null,
        ownLook: msg.ownLook === true,
        lanes: msg.lanes,
        chat: msg.chat,
        party: msg.party,
        blankTrackers: msg.blankTrackers ?? [],
        dice: msg.dice ?? null,
        busy: msg.busy,
        speech: msg.speech,
        pictures: msg.pictures,
        voices: msg.voices,
        model: msg.model,
        gallery: Array.isArray(msg.gallery) ? msg.gallery : [],
        points: Array.isArray(msg.points) ? msg.points : [],
        pendingRolls: Array.isArray(msg.pendingRolls) ? msg.pendingRolls : [],
        board: msg.board ?? null,
        sceneDef: msg.sceneDef ?? null,
        scene: isSceneId(msg.scene) ? msg.scene : null,
        world: typeof msg.world === "string" && msg.world ? msg.world : null,
        browsing: false,
        // After a reload: the current map if there is one, else the newest picture.
        focusPicture:
          (msg.chat.findLast((c) => c.kind === "picture" && c.url.split("?")[0].toLowerCase().endsWith(".svg")) ??
            msg.chat.findLast((c) => c.kind === "picture"))?.id ?? null,
      };
    case "gmDelta":
      return { ...state, chat: upsertGm(state.chat, msg.id, (old) => old + msg.text, false) };
    case "gmDone":
      return { ...state, chat: upsertGm(state.chat, msg.id, () => msg.text, true) };
    case "busy":
      return { ...state, busy: msg.busy };
    case "look":
      return isLook(msg.look) ? { ...state, look: msg.look, ownLook: msg.own === true } : state;
    case "world":
      return { ...state, world: typeof msg.world === "string" && msg.world ? msg.world : null };
    case "speech":
      return { ...state, speech: msg.speech };
    case "pictures":
      return { ...state, pictures: msg.pictures };
    case "voices":
      return { ...state, voices: msg.voices };
    case "model":
      return { ...state, model: msg.model };
    case "points":
      return { ...state, points: msg.points };
    case "pendingRolls":
      return { ...state, pendingRolls: Array.isArray(msg.rolls) ? msg.rolls : [] };
    case "board":
      return { ...state, board: msg.board };
    case "scene":
      // Only the table has a sound; a late message must not follow the players to the start page.
      if (state.screen !== "table") return state;
      return { ...state, scene: isSceneId(msg.scene) ? msg.scene : null };
    case "roundText": {
      // Words put back into their boxes after going back; a box someone has typed into since is left alone.
      const round = { ...state.round };
      for (const e of msg.entries) {
        if (!(round[e.laneId] ?? "").trim()) round[e.laneId] = e.text;
      }
      return { ...state, round };
    }
    case "bye":
      return { ...initialState, screen: "closed", guest: state.guest };
    case "you":
      return { ...state, askName: msg.askName === true, guest: typeof msg.guest === "string" && msg.guest ? msg.guest : null, seat: Number.isInteger(msg.lane) ? (msg.lane as number) : null, waiting: typeof msg.waiting === "string" ? msg.waiting : null };
    case "invite":
      return { ...state, invite: msg.invite ?? null };
    case "seats":
      return { ...state, seats: Array.isArray(msg.seats) ? msg.seats : [] };
    case "guestLine":
      // A guest's words for their character go into that character's box, where the host sees them and can send them.
      return Number.isInteger(msg.laneId) && typeof msg.text === "string" ? setRoundText(state, msg.laneId, msg.text) : state;
    case "accounts":
      return { ...state, accounts: msg.accounts };
    case "addons":
      return { ...state, addons: msg.addons };
    case "logCopied":
      return { ...state, logNote: { text: msg.text, seq: (state.logNote?.seq ?? 0) + 1 } };
    case "rulebooks":
      return { ...state, rulebooks: msg.rulebooks, rulebooksSaid: msg.said ? { ...msg.said, seq: ++rulebooksAnswers } : state.rulebooksSaid };
    case "backups":
      return { ...state, backups: msg.backups };
    case "backupDone":
      return { ...state, backupNote: { text: msg.text, seq: (state.backupNote?.seq ?? 0) + 1 } };
    case "welcome":
      return { ...state, welcome: msg.welcome };
    case "signIn":
      return { ...state, signIn: msg.signIn };
    case "say":
      // Spoken by the voice player, not part of what is shown.
      return state;
    case "party":
      return { ...state, party: msg.party, lanes: msg.lanes };
    case "notice":
      if (state.screen !== "table") {
        if (msg.item.kind !== "notice") return state;
        // Only a refusal is shown as a problem; anything else is a quiet note.
        if (msg.item.level !== "error") return { ...state, setupNote: msg.item.text };
        return { ...state, setupError: msg.item.text, setupErrorId: msg.item.id };
      }
      if (state.chat.some((c) => c.id === msg.item.id)) return state;
      return {
        ...state,
        chat: [...state.chat, msg.item],
        focusPicture: msg.item.kind === "picture" ? msg.item.id : state.focusPicture,
        // A new picture is news: it is shown, whatever was being looked at.
        browsing: msg.item.kind === "picture" ? false : state.browsing,
      };
    case "itemUpdate": {
      if (state.screen !== "table") return state;
      const item = msg.item;
      const known = state.chat.some((c) => c.id === item.id);
      return {
        ...state,
        chat: known ? state.chat.map((c) => (c.id === item.id ? item : c)) : [...state.chat, item],
        focusPicture: item.kind === "picture" && !state.browsing ? item.id : state.focusPicture,
      };
    }
  }
}

/** What the start page says about sagas that lie outside the campaigns folder. */
export function straysText(strays: StraySagas): string {
  const taken = new Set((strays.taken ?? []).map((name) => name.toLowerCase()));
  const free = strays.sagas.filter((name) => !taken.has(name.toLowerCase()));
  const copies = strays.sagas.filter((name) => taken.has(name.toLowerCase()));
  const parts: string[] = [];
  if (free.length) {
    const one = free.length === 1;
    parts.push(
      `${one ? "A campaign lies" : "Campaigns lie"} outside the campaigns folder and ${one ? "is" : "are"} not shown here: ${free.join(", ")}. To play ${one ? "it" : "them"}, close the Table and move ${one ? "that folder" : "those folders"} into ${strays.moveTo}. Until then ${one ? "it is" : "they are"} still part of every backup.`,
    );
  }
  if (copies.length) {
    // A folder of that name is already in the campaigns folder: moving this one there would mix the two.
    const one = copies.length === 1;
    parts.push(
      `${one ? "A second folder" : "Second folders"} named ${copies.join(", ")} ${one ? "lies" : "lie"} outside the campaigns folder (${strays.moveTo}). The ${one ? "campaign" : "campaigns"} shown here ${one ? "is the one" : "are the ones"} inside it. Do not move the other ${one ? "folder" : "folders"} in on top: rename or remove ${one ? "it" : "them"} when you are sure which is which. ${one ? "It is" : "They are"} still part of every backup.`,
    );
  }
  return parts.join(" ");
}

/** What the welcome says about the sagas found in the chosen folder. */
export function sagasFoundText(sagas: string[]): string {
  if (sagas.length === 0) return "No campaigns here yet. Your first campaign will be made here.";
  return `Found ${sagas.length} ${sagas.length === 1 ? "campaign" : "campaigns"} here: ${sagas.join(", ")}.`;
}

export function setRoundText(state: UiState, laneId: number, text: string): UiState {
  return { ...state, round: { ...state.round, [laneId]: text } };
}

/**
 * What would be sent to the GM now, in lane order: lanes with words, and player lanes with dice rolled
 * (their text may be empty). The rolls themselves are not put in: the Table attaches them.
 */
export function roundEntries(state: UiState): RoundEntry[] {
  const rolled = new Set(state.pendingRolls.filter(isNews).map((r) => r.laneId));
  // What the whole table said comes first, then each hero's own line.
  // A guest sends their own character's line, nobody else's.
  const lanes = state.guest ? state.lanes.filter((lane) => lane.id === state.seat) : [GROUP_LANE, ...state.lanes];
  return lanes
    .map((lane) => ({ laneId: lane.id, label: lane.label, text: (state.round[lane.id] ?? "").trim() }))
    .filter((e) => e.text.length > 0 || (e.laneId !== GROUP_LANE.id && rolled.has(e.laneId)));
}

export function canSend(state: UiState): boolean {
  return !state.busy && roundEntries(state).length > 0;
}

/** Empties the lanes whose text was sent. Text a player has changed since is kept. */
export function clearSent(state: UiState, sent: RoundEntry[]): UiState {
  const round = { ...state.round };
  for (const entry of sent) {
    if ((round[entry.laneId] ?? "").trim() === entry.text) round[entry.laneId] = "";
  }
  return { ...state, round };
}

/** Adds recognised speech to a lane, after whatever is already there. */
export function appendSpoken(state: UiState, laneId: number, text: string): UiState {
  const spoken = text.trim();
  if (!spoken) return state;
  const existing = (state.round[laneId] ?? "").trim();
  return setRoundText(state, laneId, existing ? `${existing} ${spoken}` : spoken);
}

export function setTalk(state: UiState, talk: UiState["talk"]): UiState {
  return { ...state, talk };
}

export function setTalkNote(state: UiState, talkNote: UiState["talkNote"]): UiState {
  return { ...state, talkNote };
}

export function openSheet(state: UiState, laneId: number): UiState {
  return { ...state, openSheet: laneId };
}

export function closeSheet(state: UiState): UiState {
  return { ...state, openSheet: null };
}

/** One entry of the Map & pictures history. */
export interface HistoryEntry {
  id: string;
  url: string;
  caption: string;
  /** The day it was made ("2026-11-26"), "heroes" for portraits, or "" when unknown. */
  group: string;
}

const plainAddress = (url: string) => url.split("?")[0];
function groupOf(url: string): string {
  const parts = plainAddress(url).split("/");
  // "/pictures/<day or heroes>/<file>"
  return parts.length >= 4 ? decodeURIComponent(parts[2]) : "";
}

/** Everything posted so far, oldest first: earlier evenings, then this evening's chat. Nothing twice. */
export function pictureHistory(state: Pick<UiState, "gallery" | "chat">): HistoryEntry[] {
  const now = state.chat.filter((c): c is Extract<ChatItem, { kind: "picture" }> => c.kind === "picture");
  // A portrait that was repainted, or a map that is in the chat: the chat's copy is the current one.
  const latestById = new Map<string, HistoryEntry>();
  const order: string[] = [];
  for (const g of state.gallery) {
    const key = plainAddress(g.url);
    if (!latestById.has(key)) order.push(key);
    latestById.set(key, { id: `file:${key}`, url: g.url, caption: g.caption, group: groupOf(g.url) });
  }
  for (const c of now) {
    const key = plainAddress(c.url);
    // Shown where it was posted this evening, not where the file sorts.
    const at = order.indexOf(key);
    if (at !== -1) order.splice(at, 1);
    order.push(key);
    latestById.set(key, { id: c.id, url: c.url, caption: c.caption, group: groupOf(c.url) });
  }
  return order.map((key) => latestById.get(key)!);
}

/** The players chose a picture in the history (null: back to the newest). */
export function choosePicture(state: UiState, id: string | null): UiState {
  const history = pictureHistory(state);
  const newest = history.at(-1)?.id ?? null;
  const chosen = id !== null && history.some((h) => h.id === id) ? id : newest;
  return { ...state, focusPicture: chosen, browsing: chosen !== newest };
}

/**
 * The history entry for a picture clicked in the chat. A portrait painted twice is two chat
 * pictures of one file; the history keeps one, and either click leads to it.
 */
export function historyIdFor(state: Pick<UiState, "gallery" | "chat">, id: string): string | null {
  const history = pictureHistory(state);
  if (history.some((h) => h.id === id)) return id;
  const item = state.chat.find((c) => c.id === id);
  if (item?.kind !== "picture") return null;
  return history.find((h) => plainAddress(h.url) === plainAddress(item.url))?.id ?? null;
}
