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
  | { type: "endEvening" };

/** Where pictures are painted: Cloudflare, this PC, or Cloudflare first and this PC when that fails. */
export type PictureSource = "auto" | "cloudflare" | "local" | "chatgpt";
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
    }
  | { type: "speech"; speech: SpeechInfo }
  | { type: "pictures"; pictures: PicturesInfo | null }
  | { type: "voices"; voices: VoicesInfo | null }
  | { type: "model"; model: GmModelInfo | null }
  /** One sentence of GM narration to read aloud. Broadcast live only, never stored or replayed. */
  | { type: "say"; gmId: string; seq: number; text: string; lang: "de" | "en" }
  | { type: "gmDelta"; id: string; text: string }
  | { type: "gmDone"; id: string; text: string }
  | { type: "busy"; busy: boolean }
  | { type: "party"; party: Party; lanes: Lane[] }
  /** Replace the chat item with this id (a map that was redrawn); add it if it is not there. */
  | { type: "itemUpdate"; item: ChatItem }
  /** "Append this chat item", whatever its kind. */
  | { type: "notice"; item: ChatItem };
