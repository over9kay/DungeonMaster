import type { PictureGame } from "../pictures/looks.ts";
import type { LookId } from "../../shared/looks.ts";
import type { Board, ChatItem, Lane, Party } from "../../shared/protocol.ts";
import type { MapData } from "../../shared/map.ts";
import type { Lang } from "../language.ts";
import type { Cast } from "../voice/cast.ts";
import type { SpeechStream } from "../voice/speechStream.ts";
import type { EveningStore } from "../saga/eveningStore.ts";
import type { GmOptions, GmRunner } from "../gm/gm.ts";
import type { TableDeps } from "../table.ts";
import type { NoteGame } from "./round.ts";
import type { DiceDef } from "../../shared/dice.ts";
import type { SceneDef } from "../../shared/scene.ts";
import type { SheetDef } from "../../shared/sheet.ts";

/** The one running evening the Table keeps. */
export interface Evening {
  folder: string;
  dir: string;
  /** The campaign folder's path from the GM's working folder, as the GM is told it. */
  campaignPath: string;
  /** The game being played, as the Table's notes and prompts name it. */
  game: NoteGame;
  /** The game as the page names it: its pack, its short name, and the look that is its own. */
  gameId: string;
  badge: string;
  gameLook: LookId;
  /** The version of the game's pack. */
  gameVersion: string;
  /** The game in a sentence and its dice in a few words, when its pack says. */
  about?: { about: string; dice: string };
  /** The look of this evening: the campaign's own choice, or its game's. */
  look: LookId;
  /** What the campaign's pictures take from its game: the style line and the word for a character. */
  pictures: PictureGame;
  /** True when the campaign chose that look itself. */
  ownLook: boolean;
  /** What the game's pack says about its character sheets, as read when the evening started. */
  sheet: SheetDef;
  /** What the game's pack says about its dice, as read when the evening started. */
  dice: DiceDef;
  lanes: Lane[];
  party: Party;
  store: EveningStore;
  gm: GmRunner;
  /** What the GM was made with (without its model and memory), so that another AI can take over the evening. */
  gmOptions: Omit<GmOptions, "model" | "sessionId" | "resumeAt">;
  /** Text so far of GM messages that are still being written. */
  partial: Map<string, string>;
  /** One sentence stream per GM message that is still being written. */
  streams: Map<string, SpeechStream>;
  /** Language of the last sentence spoken this evening. */
  lang: Lang;
  /** The saga's characters and their voices (cast.json). */
  cast: Cast;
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
  /** The game's fights and scenes, as its pack describes them; null when the game has none. */
  scene: SceneDef | null;
  /** The fight on screen, the tags and the scene's counters, as in fight.json. */
  board: Board;
  /** Set when the GM turned out to have lost its memory of this evening, until the Table has asked the GM again. */
  lostMemory: boolean;
  /**
   * The GM's conversation still knows the campaign's folder by an earlier path: every prompt begins with where it
   * is now, until a reply has gone through whole.
   */
  movedOwed: boolean;
  /**
   * The memory was lost and the GM has not yet answered the request to read the saga's record: every prompt begins
   * with that request until it has.
   */
  recapOwed: boolean;
}

/** What the picture and going-back parts need from the Table that runs the evening. */
export interface TableHost {
  /** The Table's own deps (the same object, so a changed campaigns folder is seen at once). */
  readonly deps: TableDeps;
  /** False once the evening has ended or another one has started. */
  isCurrent(e: Evening): boolean;
  /** Adds an item to the chat and shows it to every window. */
  appendItem(e: Evening, item: ChatItem): void;
  /** party.md changed: it is read again and every window is shown the new numbers. */
  partyChanged(e: Evening): void;
  /** Shows every window an error notice that is not part of the story (and is not saved). */
  refuse(text: string): void;
}
