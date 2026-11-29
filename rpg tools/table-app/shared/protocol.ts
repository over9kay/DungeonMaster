// Types shared by the server and the browser window.

export interface Stat {
  current: number;
  max: number;
}

export interface Hero {
  /** Short name, e.g. "Bear" (heading text before " of ", or the whole heading). */
  name: string;
  /** Full heading without the player note, e.g. "Bear of Valgard". */
  title: string;
  /** From "(player: X)" in the heading. */
  player: string | null;
  /** "Attributes" -> "Strength 3 Agility 1 ..." */
  fields: Record<string, string>;
  lifeblood: Stat | null;
  heroPoints: Stat | null;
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
}

export interface RoundEntry {
  laneId: number;
  label: string;
  text: string;
}

export type ChatItem =
  | { kind: "gm"; id: string; text: string; done: boolean }
  | { kind: "players"; id: string; entries: RoundEntry[] }
  | { kind: "notice"; id: string; level: "info" | "error"; text: string }
  /** A painted picture. url is served by the Table from the campaign's pictures folder. */
  | { kind: "picture"; id: string; url: string; caption: string };

export type ClientMsg =
  | { type: "hello" }
  | {
      type: "startEvening";
      folder: string | null;
      newSaga: string | null;
      copyHeroesFrom: string | null;
      heroes: string[];
      newPlayers: string[];
      resume: boolean;
    }
  | { type: "sendRound"; entries: RoundEntry[] }
  | { type: "stopGm" }
  /** Sends a campaign's folder to the recycle bin. The window asks "are you sure?" first. */
  | { type: "deleteCampaign"; folder: string }
  | { type: "setPictureSource"; source: PictureSource }
  | { type: "setVoice"; lang: VoiceLang; voice: string }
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
  /** Signing this PC in to Claude from the window. */
  | { type: "claudeSignIn"; action: "check" | "start" | "cancel" }
  | { type: "claudeSignIn"; action: "code"; code: string }
  /** Puts the end of the Table's log on the clipboard (the window only), to send to whoever helps. */
  | { type: "copyLog" }
  /** Makes a backup now, also when the last one is less than an hour old. Answered with backupDone to this window only. */
  | { type: "backupNow" };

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
/** Every sign-in and key the Table uses. Keys themselves are never part of it. */
export interface AccountsInfo {
  claude: AccountLine;
  chatgpt: AccountLine;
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
}

/** Whether speech (talking and the GM's voice) can be used right now, and if not, why. */
export interface SpeechInfo {
  status: "off" | "loading" | "ready" | "failed";
  reason: string;
}

export type ServerMsg =
  | { type: "campaigns"; campaigns: CampaignInfo[]; settings: { sendImmediately: boolean }; speech: SpeechInfo; pictures: PicturesInfo | null; voices: VoicesInfo | null; model: GmModelInfo | null }
  | {
      type: "evening";
      folder: string;
      saga: string;
      lanes: Lane[];
      chat: ChatItem[];
      party: Party;
      busy: boolean;
      speech: SpeechInfo;
      pictures: PicturesInfo | null;
      voices: VoicesInfo | null;
      model: GmModelInfo | null;
      /** Pictures of earlier evenings, oldest first. */
      gallery?: GalleryItem[];
      /** The points the table can go back to: the chat's length at the end of each finished GM turn. */
      points?: number[];
    }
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
  /** One sentence of GM narration to read aloud. Broadcast live only, never stored or replayed. */
  | { type: "say"; gmId: string; seq: number; text: string; lang: "de" | "en" }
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
  /** Where backups go and when the last one was made: on connecting and after every backup. */
  | { type: "backups"; backups: BackupInfo }
  /** The answer to "Back up now", for the window that asked: where it went, or why not. */
  | { type: "backupDone"; text: string };

/** The automatic backups: their folder, and the newest backup's time (ISO), or null when there is none yet. */
export interface BackupInfo {
  folder: string;
  last: string | null;
}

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
