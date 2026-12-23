// Types shared by the server and the browser window.
import type { SceneId } from "./ambience.ts";
import type { DiceDef } from "./dice.ts";
import type { LookId } from "./looks.ts";
import type { Board, FightClick, ScenePage, TagTarget } from "./scene.ts";
import type { RatingGroup, SheetPenalty, SheetValue, Tracker, TrackerChange } from "./sheet.ts";

export type { RatingGroup, SheetPenalty, SheetValue, Tracker, TrackerChange };

export interface Stat {
  current: number;
  max: number;
}

export interface Hero {
  /** Short name, e.g. "Bear" (heading text before " of ", or the whole heading). */
  name: string;
  /** The heading up to the player note, e.g. "Bear of Valgard". */
  title: string;
  /** From "(player: X)" in the heading. */
  player: string | null;
  /** What the heading says after the player note: "troll street samurai". */
  description?: string;
  /** The live numbers the game's pack names, in its order: Lifeblood, Hero Points. One the sheet lacks is there as a dash. */
  trackers: Tracker[];
  /** The groups of named numbers the pack names that this sheet has: Attributes, Combat, Careers. */
  ratings: RatingGroup[];
  /** The lines the pack shows as lists: Boons, Weapons. */
  lists: { name: string; items: string[] }[];
  /** Every other "Key: value" line, in sheet order, as written. */
  rest: { name: string; value: string }[];
  /** Penalties worked out from filled boxes, as the pack says. */
  penalties: SheetPenalty[];
  /** True when the sheet is better shown as it is written (a character still being made, free prose). */
  plain?: true;
  /** The block's original markdown. */
  raw: string;
}

export interface Party {
  tableRules: string;
  heroes: Hero[];
  companions: { title: string; raw: string }[];
}

export interface Lane {
  id: number;
  label: string;
  heroName: string | null;
  playerName: string | null;
}

/** The lane of the whole table speaking as one: what was said into the group microphone or typed for everyone. */
export const GROUP_LANE = { id: 0, label: "Everyone" } as const;

export interface CampaignInfo {
  folder: string;
  saga: string;
  heroes: string[];
  hasSavedEvening: boolean;
  /** When it was last played, in milliseconds since 1970; absent when it never was. */
  played?: number;
  /** The look this campaign chose for itself; absent: its game's own. */
  look?: LookId;
  /** The pack of the game it is played with: "bol". Absent when the campaign's own file cannot be read. */
  system?: string;
  /** That game's name: "Barbarians of Lemuria". Absent when its pack cannot be used. */
  systemName?: string;
  /** Why this campaign cannot be played now, in one plain sentence; absent when it can. */
  problem?: string;
}

/** One game the Table has a pack for, or a pack with a mistake (`problem` then says what is wrong, in one sentence). */
/** The game of a running evening, as the page names it. */
export interface GameNow {
  id: string;
  name: string;
  /** A short name for a badge: "Lemuria". */
  badge: string;
  character: string;
  characters: string;
  campaign: string;
  /** The look that is the game's own. */
  look: LookId;
  /** The game in a sentence, and its dice in a few words; absent when its pack does not say. */
  about?: string;
  dice?: string;
  /** The pack's version: "1.8.0". */
  version?: string;
  /** The background sounds the game offers, for the Scene list. Absent (an older server): the old world's. */
  sounds?: string[];
}

export type SystemInfo =
  | {
      id: string;
      name: string;
      /** What this game calls a campaign: "saga". */
      campaign: string;
      /** What it calls a player's character, one and several: "hero", "heroes". */
      character: string;
      characters: string;
      /** The look that is the game's own. */
      look: LookId;
      /** A short name for a badge: "Lemuria". */
      badge: string;
      /** The game in a sentence, and its dice in a few words; absent when its pack does not say. */
      about?: string;
      dice?: string;
      /** The live numbers every player's box carries, by their short names: "LB", "HP". */
      box: string[];
      /** The pack's version: "1.8.0". */
      version?: string;
      problem?: undefined;
    }
  | { id: string; problem: string };

/** A character played by a guest (a friend who came through the door), and the guest's name at the table. */
export interface Seat {
  laneId: number;
  name: string;
}

/** "Invite friends": the Table's own door for an owner without an address of their own (server/invite.ts). */
export interface InviteInfo {
  status: "off" | "starting" | "on" | "failed";
  /** Whether Cloudflare's tunnel program is on this PC. */
  installed: boolean;
  /** The friends who may come in (their email addresses), as last typed. */
  emails: string[];
  /** The address to send to the friends, while the invitation is open. */
  link?: string;
  /** Why it is not open, in plain words. */
  problem?: string;
}

export interface RoundEntry {
  laneId: number;
  label: string;
  text: string;
  /** The Table's dice this player rolled for this round. Attached by the server only; anything the browser sends here is ignored. */
  rolls?: TableRoll[];
}

// ---- dice ----
/**
 * What a player's dice button asks for: one of the rolls of the game's pack (shared\dice.ts), by its id. The server
 * rolls; dice never come from the browser.
 */
export interface RollRequest {
  /** The pack's roll: "task". */
  roll: string;
  /** A sum with extra dice: +n bonus dice, -n penalty dice. */
  extra?: number;
  /**
   * A sum or fate dice with a modifier: the number added. A pool with one: the dice the player adds to its size or
   * takes off it. Never the sheet's penalties (the pack's `modifier.penalties`): the Table adds those itself.
   */
  modifier?: number;
  /** A roll that takes the sheet's penalties: true when the player leaves them out (damage resistance). */
  waived?: boolean;
  /** A pool: how many dice (before its modifier). */
  dice?: number;
  /** A pool with a limit: at most this many hits count. */
  limit?: number;
  /**
   * A pool whose limit is read from the sheet (`limit.from`): the name of the value used ("Physical"). The Table reads
   * the number off the character's sheet. Not with `limit`.
   */
  limitUse?: string;
  /** A pool that may: every die showing its highest face is rolled again. Paid for, where the pack says so, when the roll is made. */
  explode?: boolean;
  /**
   * The character's sheet values the player picked, one or two names as the pack's roll allows ("Strength", "Melee").
   * The server checks the names against the character's sheet and then labels the roll "Task Roll: Strength + Melee,
   * +6"; names that do not fit are left out of the label. The number rolled with is still the one sent.
   */
  use?: string[];
}

/** What a roll showed: the part of a roll a follow-up changes. */
export interface RollFace {
  dice: number[];
  kept: number[];
  total: number;
  natural?: number;
  limit?: number;
  glitch?: "glitch" | "critical";
  ladder?: string;
  text: string;
  after?: RollStep;
}

/** One follow-up on a roll (the pack's `dice.after`): an invoke, a reroll. */
export interface RollStep {
  /** The follow-up's id in the pack. */
  id: string;
  /** "Invoke" */
  name: string;
  /** What the Table took from the sheet for it: "1 Fate Point". */
  paid?: string;
  /** Paid ones: the id of the newest point to go back to when it was paid (null: there was none yet). Going back to that point or an earlier one undoes the payment, and this step with it. */
  since?: string | null;
  /** The roll as it stood before this step. */
  before: RollFace;
}

/** One roll of the Table's dice: a player's dice button, or the GM's roll_dice. */
export interface TableRoll {
  id: string;
  /** null = the GM. */
  laneId: number | null;
  /** The lane's label ("Bear"), or "GM". */
  who: string;
  /** "gm", or the kind of the pack's roll: "task" | "damage". */
  kind: string;
  /** A player's roll: the id of the pack's roll. (Rolls saved before packs named their dice have none.) */
  roll?: string;
  /** "Task Roll, 1 bonus die" | "Damage d6H" | the GM's `for` text ("" if none). */
  label: string;
  /** Every die rolled (a halved die: the die rolled; fate dice: -1, 0 or 1; a pool: with the dice rolled again). */
  dice: number[];
  /** The dice that count (a halved die: its half; a pool: the hits). */
  kept: number[];
  /** The number added (a pool: 0). */
  modifier: number;
  /** The sum; a pool: the hits that count. */
  total: number;
  /** A sum's special result, where the pack names one: the sum of the kept dice when all show their highest face or all show 1 (12, 2). */
  natural?: number;
  /** Fate dice or a pool; a sum has none. */
  engine?: "fate" | "pool";
  /** A pool: the limit that was set. */
  limit?: number;
  /** A pool: more than half of its dice showed 1; "critical" when there was no hit either. */
  glitch?: "glitch" | "critical";
  /** Fate dice: the total's word on the pack's ladder ("Great"). */
  ladder?: string;
  /** "3d6 (2,5,6) keep highest 2 = 11 +2 = 13" (the style of the engines' text). */
  text: string;
  /** What the player did to the roll after seeing it (an invoke, a reroll): the last such step, with the roll as it stood before. */
  after?: RollStep;
  /** What the Table took from the sheet when the roll was made (a paid explode: "1 Edge"). Such a roll cannot be taken back. */
  paid?: string;
  /** With `paid`: the id of the newest point to go back to when it was paid (null: none yet). Going back to it or before takes the roll away. */
  since?: string | null;
  /**
   * The Game Master has read this roll: it went out with a round, with this many steps. It still stands in the box
   * because something can be done to it late (the pack's `late` follow-ups). With more steps than this it goes to
   * the Game Master once more, with the next round; then, or unchanged, it is gone.
   */
  sent?: number;
  /** ISO time. */
  at: string;
  /**
   * A roll the GM made in secret (roll_dice with secret: true). Only the GM knows the result: the roll that reaches the
   * windows, the saved evening and the transcripts has label "", dice [], kept [], modifier 0, total 0, text "" and no
   * natural. Show it as "The GM rolled in secret", without numbers.
   */
  secret?: true;
}

// ---- fight ----
// The fight on screen, the tags and the scene's counters: shared\scene.ts.
export type { Board, Fight, FightClick, Fighter, ScenePage, Tag, TagOn, TagTarget, TrackValue } from "./scene.ts";

export type ChatItem =
  | { kind: "gm"; id: string; text: string; done: boolean }
  | { kind: "players"; id: string; entries: RoundEntry[] }
  | { kind: "notice"; id: string; level: "info" | "error"; text: string }
  /** A painted picture. url is served by the Table from the campaign's pictures folder. */
  | { kind: "picture"; id: string; url: string; caption: string }
  /** A roll the GM made with roll_dice, shown to everyone (a secret one only as "The GM rolled in secret", see TableRoll.secret). */
  | { kind: "roll"; id: string; roll: TableRoll };

/** A PDF in the rulebooks folder. */
export interface RulebookFile {
  /** Its path inside the rulebooks folder. */
  path: string;
  /** Its size in megabytes, at least 1. */
  mb: number;
}

/** A rulebook a pack names, and how it stands on this PC. */
export interface RulebookInfo {
  /** The pack's folder name, and the game's name. */
  system: string;
  systemName: string;
  id: string;
  title: string;
  edition: string;
  /** How to tell the right printing, in a sentence. */
  printing: string;
  /** The file chosen for it (its path inside the rulebooks folder), or null. */
  file: string | null;
  /** True when its text copy is made and right: the Game Master can look things up in it. */
  ready: boolean;
  /** Why the chosen file cannot be used as things stand. */
  problem?: string;
  /** True while the Table is reading the file. */
  working?: boolean;
}

export interface RulebooksInfo {
  /** The rulebooks folder (a full path), or null when there is none. */
  folder: string | null;
  /** Where the rulebooks folder is looked for. */
  expected: string;
  books: RulebookInfo[];
  /** The PDFs in the rulebooks folder and its subfolders. */
  files: RulebookFile[];
  /** True when there are more PDFs than are listed. */
  more?: boolean;
}

export type ClientMsg =
  | { type: "hello" }
  | {
      type: "startEvening";
      folder: string | null;
      newSaga: string | null;
      /** The game of a new campaign (a pack's id). Absent: Barbarians of Lemuria. */
      system?: string;
      copyHeroesFrom: string | null;
      heroes: string[];
      newPlayers: string[];
      resume: boolean;
    }
  /** `only`: sent for one player at once (send-immediately); the other players' read rolls stay open for them. */
  | { type: "sendRound"; entries: RoundEntry[]; only?: boolean }
  | { type: "stopGm" }
  /** A campaign chooses a look of its own; null gives it back its game's look. */
  | { type: "setCampaignLook"; folder: string; look: LookId | null }
  /** Sends a campaign's folder to the recycle bin. The window asks "are you sure?" first. */
  | { type: "deleteCampaign"; folder: string }
  | { type: "setPictureSource"; source: PictureSource }
  | { type: "setVoice"; lang: VoiceLang; voice: string }
  /** The players' voice for one character of the story; null gives it back to the Table's own choice. */
  | { type: "setCharacterVoice"; key: string; lang: VoiceLang; voice: string | null }
  /** Whether the story's characters speak in their own voices or everything is the narrator's. */
  | { type: "setCharacterVoices"; on: boolean }
  /** The players pick the background sound (shared by every window); null for silence. Checked with isSceneId. */
  | { type: "setScene"; scene: string | null }
  /** Which Claude model plays the GM, from the next reply on. */
  | { type: "setModel"; model: string }
  /** Asks for the state of every account and key the Table uses. */
  | { type: "getAccounts" }
  /** Stores a key on this PC. The value travels only from the window to the Table, never back. */
  | { type: "saveKey"; service: "cloudflare"; accountId: string; token: string }
  | { type: "saveKey"; service: "azure"; key: string; region: string }
  | { type: "removeKey"; service: KeyService }
  | { type: "endEvening" }
  /** Goes back to the point of this chat message: everything after it is undone. */
  | { type: "goBack"; itemId: string }
  /** Stops the whole Table: every window says goodbye and the program ends. */
  | { type: "quit" }
  /** Speech or pictures on this PC: install from the internet, or remove. */
  | { type: "installAddon"; id: AddonInfo["id"] }
  | { type: "removeAddon"; id: AddonInfo["id"] }
  /** The welcome on a new PC: choosing the campaigns folder (suggested, picked in a dialog, typed in the browser, or looked for again). */
  | { type: "welcomeFolder"; choice: "suggested" }
  | { type: "welcomeFolder"; choice: "pick" }
  | { type: "welcomeFolder"; choice: "typed"; folder: string }
  | { type: "welcomeFolder"; choice: "retry" }
  | { type: "welcomeStep"; step: "folder" | "claude" | "addons" | "done" }
  /** Google as Game Master: a console window on this PC for signing in to Google, or for installing the Antigravity CLI. */
  | { type: "googleSignIn" }
  | { type: "googleInstall" }
  /** ChatGPT as Game Master and painter: a console window on this PC for signing in to ChatGPT, or for installing OpenAI's Codex. */
  | { type: "chatgptSignIn" }
  | { type: "chatgptInstall" }
  /** Signing this PC in to Claude from the window. */
  | { type: "claudeSignIn"; action: "check" | "start" | "cancel" }
  | { type: "claudeSignIn"; action: "code"; code: string }
  /** Puts the end of the Table's log on the clipboard (the window only), to send to whoever helps. */
  | { type: "copyLog" }
  /** Asks what the Rulebooks page shows. Answered with rulebooks to this window only. */
  | { type: "getRulebooks" }
  /** Says which PDF in the rulebooks folder is a book a pack names. The Table reads it and makes its text copy. */
  | { type: "chooseBook"; system: string; book: string; file: string }
  /** Takes a book away from the Game Master again. The PDF is not touched. */
  | { type: "removeBook"; system: string; book: string }
  /** A player's dice button: the server rolls, shows it and sends it to the GM with the round. */
  | { type: "roll"; laneId: number; request: RollRequest }
  /** The ✕ on a roll still waiting in a player's box: takes it back. Only that lane's waiting rolls; the GM is never told. */
  | { type: "dropRoll"; laneId: number; rollId: string }
  /** A follow-up on a roll still waiting in a player's box (the pack's `dice.after`: an invoke, a reroll). The server changes that roll and takes what it costs from the character's sheet. */
  /** `tag`: for a follow-up paid from a tag's count, the tag that pays (as a click on its count names it). */
  | { type: "rollAfter"; laneId: number; rollId: string; after: string; tag?: { target: TagTarget; text: string } }
  /** A click on one of a character's live numbers: one step up or down, or one box ticked or cleared. It changes that number in party.md. `tracker` is the id the pack gives it: "lifeblood". */
  | { type: "tracker"; laneId: number; tracker: string; change: TrackerChange }
  /** A click on the fight overview. */
  | { type: "fightClick"; click: FightClick }
  /** A guest sits down as one of the evening's characters, or (null) stands up to choose again. Guests only. */
  | { type: "sit"; laneId: number | null }
  /** The host takes a character back from the guest who plays it: the seat is free again. The host only. */
  | { type: "unseat"; laneId: number }
  /** A guest who came by an invitation says what they are called at the table. Guests only. */
  | { type: "name"; name: string }
  /** "Invite friends": asks how it stands, opens it for these addresses (as typed), ends it, or installs Cloudflare's tunnel program. The host only. */
  | { type: "invite"; action: "get" | "stop" | "install" }
  | { type: "invite"; action: "start"; emails: string };

/**
 * Where pictures come from: Cloudflare, this PC, ChatGPT, Cloudflare first with the others as
 * helpers ("auto"), or "claude": the GM draws them itself from basic shapes.
 */
export type PictureSource = "auto" | "cloudflare" | "cloudflareFine" | "local" | "chatgpt" | "claude";

/** A picture, map or drawing made on an earlier evening of this campaign. */
export interface GalleryItem {
  url: string;
  caption: string;
}

export type KeyService = "cloudflare" | "azure";
/** How one account or key stands: fine, missing, refused, or not known (no answer). */
export type AccountState = "ok" | "missing" | "bad" | "unknown";
export interface AccountLine {
  state: AccountState;
  /** One plain sentence for the window. Never holds a key. */
  detail: string;
}
/** Speech or pictures on this PC, installed from the window (or by hand, the old way). */
export interface AddonInfo {
  id: "speech" | "pictures";
  label: string;
  size: string;
  status: "missing" | "installing" | "installed" | "failed";
  /** "addon": installed from the window and removable there; "program": made by hand. */
  where: "addon" | "program" | null;
  /** Null when it can be installed on this PC, otherwise why not. */
  unavailable: string | null;
  /** While installing: the step under way. */
  step: string | null;
  /** After a failed install: what went wrong. */
  error: string | null;
  /** The terms of what the install downloads, shown before Install (each from its original source). */
  licences: AddonLicence[];
}
/** One downloaded part and its licence, in a plain sentence with a link to the licence itself. */
export interface AddonLicence {
  part: string;
  terms: string;
  url: string;
}
/**
 * How much of a plan's included use is left in one of its windows, as the AI's own program tells it (a Google AI
 * plan through the Antigravity CLI, a ChatGPT plan through Codex).
 */
export interface PlanAllowance {
  /** Which models it is for, where the plan has more than one allowance of the same kind. */
  group?: string;
  /** "week", "day", "month", "5h" (a window of so many hours), or the program's own words. */
  window: string;
  /** Percent left, 0 to 100. */
  left: number;
  /** When it is full again (ISO time), if known. */
  resets?: string;
}
/** Every sign-in and key the Table uses. Keys themselves are never part of it. */
export interface AccountsInfo {
  claude: AccountLine;
  /** Google's Antigravity CLI, through which Google can play the Game Master. Absent on a Table without it. */
  google?: AccountLine & { installed: boolean; allowance?: PlanAllowance[] };
  /** OpenAI's Codex, through which ChatGPT plays the Game Master and paints the best pictures. */
  chatgpt: AccountLine & { installed?: boolean; allowance?: PlanAllowance[] };
  cloudflare: AccountLine;
  azure: AccountLine & { used?: number; limit?: number };
  thisPc: { pictures: boolean; speech: boolean };
  /** What the last save or removal did. */
  said?: { ok: boolean; text: string } | null;
}
/** The current choice, and which of the two painters can be used at all. */
export interface PicturesInfo {
  source: PictureSource;
  cloudflare: boolean;
  local: boolean;
  /** The slow, best painter on this PC's ChatGPT sign-in. */
  chatgpt?: boolean;
}

/** One Claude model that can play the Game Master. */
export interface GmModelOption {
  id: string;
  label: string;
  note: string;
  /** The AI it belongs to, when it is not Claude ("Google"): the menu shows each AI's models together. */
  group?: string;
  /** Shown but not choosable: a line that says what is missing (not installed, not signed in). */
  disabled?: true;
}
/** The models on offer and the one in use. */
export interface GmModelInfo {
  options: GmModelOption[];
  chosen: string;
}

export type VoiceLang = "de" | "en";
/** One narrator voice the players can choose. */
export interface VoiceOption {
  id: string;
  label: string;
  lang: VoiceLang;
  /** True for a voice that is made over the internet (Microsoft Azure) instead of on this PC. */
  online?: true;
}
/** The voices on offer and the one chosen for each language. */
export interface VoicesInfo {
  options: VoiceOption[];
  chosen: { de: string; en: string };
  /** Characters the online voices have spoken this month and the monthly allowance; null when they are not set up. */
  online?: { used: number; limit: number } | null;
  /** The characters of the running saga and their voices; null when no evening is open. */
  cast?: CastEntry[] | null;
  /** The voices characters can be given (online ones only), with labels such as "Klaus (male)". */
  castOptions?: VoiceOption[];
  /** False when every sentence is the narrator's. */
  characterVoices?: boolean;
}
/** One character of the story who has spoken, and the voice it speaks each language with. */
export interface CastEntry {
  key: string;
  name: string;
  voices: { de?: string; en?: string };
  byPlayers: { de?: boolean; en?: boolean };
}

/** Whether speech (talking and the GM's voice) can be used right now, and if not, why. */
export interface SpeechInfo {
  status: "off" | "loading" | "ready" | "failed";
  reason: string;
}

/** Sagas found directly in the working folder although the sagas have a folder of their own: not listed, not playable there. */
export interface StraySagas {
  /** Their folder names. */
  sagas: string[];
  /** The campaigns folder they belong in (a full path). */
  moveTo: string;
  /** Those of them whose name a saga in the campaigns folder already has: a second folder, never to be moved over that saga. */
  taken?: string[];
}

export type ServerMsg =
  | {
      type: "campaigns";
      campaigns: CampaignInfo[];
      /** The games' packs on this PC. */
      systems: SystemInfo[];
      /** The program's version ("2.0.0"); absent when it cannot be read. */
      version?: string;
      settings: { sendImmediately: boolean };
      speech: SpeechInfo;
      pictures: PicturesInfo | null;
      voices: VoicesInfo | null;
      model: GmModelInfo | null;
      /** Sagas lying outside the campaigns folder, which are therefore not in the list; absent when there are none. */
      strays?: StraySagas;
    }
  | {
      type: "evening";
      folder: string;
      saga: string;
      /** The game being played: its name, its short name, and what it calls a character. */
      game?: GameNow;
      /** The program's version ("2.0.0"); absent when it cannot be read. */
      version?: string;
      /** The look of this evening: the campaign's own choice, or its game's. `ownLook` says which. */
      look?: LookId;
      ownLook?: boolean;
      lanes: Lane[];
      chat: ChatItem[];
      party: Party;
      /** The game's dice, from its pack: what the dice buttons offer. */
      dice: DiceDef;
      /** The game's fights and scenes, as its pack describes them; null when the game has none. */
      sceneDef?: ScenePage | null;
      /** The live numbers every character of this game has, as dashes: what a player's box shows before there is a character. */
      blankTrackers: Tracker[];
      busy: boolean;
      speech: SpeechInfo;
      pictures: PicturesInfo | null;
      voices: VoicesInfo | null;
      model: GmModelInfo | null;
      /** Pictures of earlier evenings, oldest first. */
      gallery?: GalleryItem[];
      /** The points the table can go back to: the chat's length at the end of each finished GM turn. */
      points?: number[];
      /** Every lane's dice rolls that have not been sent to the GM yet. */
      pendingRolls?: TableRoll[];
      /** The fight on screen and the heroes' conditions. */
      board?: Board;
      /** The background sound now, or null for silence. */
      scene?: SceneId | null;
      /** The campaign's world.md, for the players to read; null when it has none. */
      world?: string | null;
    }
  /** The campaign's world.md changed (the Game Master wrote it), or came, or went. */
  /** Said first to a window that came through the door: it is a guest's, with the email Cloudflare Access checked. */
  /** `lane`: the character this guest plays, once chosen. `waiting`: what they said that the host has not sent to the GM yet. */
  /** `askName`: this guest came by an invitation and has not said what they are called yet (`guest` is empty until then). */
  | { type: "you"; guest: string; lane?: number | null; waiting?: string | null; askName?: boolean }
  /** To the host's windows: how "Invite friends" stands. Null on a Table that has an address of its own. */
  | { type: "invite"; invite: InviteInfo | null }
  /** Which characters guests play, after every change. */
  | { type: "seats"; seats: Seat[] }
  /** To the host's windows only: what a guest said for their character. It goes into that character's box, and to the GM with the round. */
  | { type: "guestLine"; laneId: number; text: string }
  | { type: "world"; world: string | null }
  /** The look of the evening changed (the campaign chose another). */
  | { type: "look"; look: LookId; own: boolean }
  | { type: "speech"; speech: SpeechInfo }
  | { type: "pictures"; pictures: PicturesInfo | null }
  | { type: "voices"; voices: VoicesInfo | null }
  | { type: "model"; model: GmModelInfo | null }
  | { type: "accounts"; accounts: AccountsInfo }
  | { type: "points"; points: number[] }
  /** After going back to before a players' message: their words are put back into their boxes. */
  | { type: "roundText"; entries: RoundEntry[] }
  /** The Table is shutting down because Quit was pressed. */
  | { type: "bye" }
  /**
   * One sentence of GM narration to read aloud. Broadcast live only, never stored or replayed.
   * `speaker` is the character who says it; `voice` is set only when that character has a voice of its own.
   */
  | { type: "say"; gmId: string; seq: number; text: string; lang: "de" | "en"; speaker?: string; voice?: string }
  | { type: "gmDelta"; id: string; text: string }
  | { type: "gmDone"; id: string; text: string }
  | { type: "busy"; busy: boolean }
  | { type: "party"; party: Party; lanes: Lane[] }
  /** Replace the chat item with this id (a map that was redrawn); add it if it is not there. */
  | { type: "itemUpdate"; item: ChatItem }
  /** "Append this chat item", whatever its kind. */
  | { type: "notice"; item: ChatItem }
  | { type: "addons"; addons: AddonInfo[] }
  /** Null when no welcome is pending. */
  | { type: "welcome"; welcome: WelcomeInfo | null }
  | { type: "signIn"; signIn: SignInInfo }
  /** The answer to "Copy log", for the window that asked. */
  | { type: "logCopied"; text: string }
  /** What the Rulebooks page shows, for the window that asked; `said` is the answer to choosing or removing a book. */
  | { type: "rulebooks"; rulebooks: RulebooksInfo; said?: { ok: boolean; text: string } }
  /** All lanes' rolls not yet sent, after every change. */
  | { type: "pendingRolls"; rolls: TableRoll[] }
  /** After every change to the fight (a GM tool or a click). */
  | { type: "board"; board: Board }
  /** The background sound changed (set by the GM or the players); null for silence. */
  | { type: "scene"; scene: SceneId | null };

/** The welcome shown on a new PC's first start (or when the campaigns folder cannot be found). */
export interface WelcomeInfo {
  step: "folder" | "claude" | "addons";
  /** The campaigns folder was chosen before but cannot be found (a drive not plugged in). */
  repair: boolean;
  /** The folder chosen in this welcome, once there is one (in repair mode: the folder that is missing). */
  chosen: string | null;
  /** The folder offered: Documents\Lemuria Table. */
  suggested: string;
  /** True when a folder dialog can be opened (the Table's own window); false in the browser (the path is typed). */
  canPick: boolean;
  /** The sagas found in the chosen folder. */
  sagas: string[];
  /** Why the last choice was refused, in a sentence. */
  problem: string | null;
  /** A folder dialog is open or a choice is being checked. */
  busy: boolean;
}

/** Whether this PC is signed in to Claude, and a sign-in under way. */
export interface SignInInfo {
  state: "checking" | "ok" | "missing" | "bad" | "unknown" | "signingIn" | "failed";
  detail: string;
  /** While signing in: the sign-in page, as a fallback link when the browser did not open by itself. */
  url: string | null;
}
