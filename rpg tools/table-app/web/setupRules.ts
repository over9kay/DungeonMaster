import { DEFAULT_LOOK, type LookId } from "../shared/looks.ts";
import type { CampaignInfo, SystemInfo } from "../shared/protocol.ts";
import { wordsOf, type GameWords } from "./words.ts";

// What the start page offers for the campaign that is picked. Kept apart from the page so that it can be tested.

export const MAX_LANES = 6;

/** The campaign picked at first: the one played last that can be played now. */
export const firstCampaign = (campaigns: CampaignInfo[]): CampaignInfo | undefined => campaigns.find((c) => !c.problem) ?? campaigns[0];

/** True when the campaign cannot be played because its game's pack has a mistake: the pack's line says what. */
const packIsBroken = (c: CampaignInfo, systems: SystemInfo[]) => !!c.problem && systems.some((s) => s.id === c.system && s.problem === c.problem);

/**
 * Why a campaign cannot be played, for its own row. A pack's mistake stands once, at the top of the page, however
 * many campaigns are played with that pack.
 */
export function campaignReason(c: CampaignInfo, systems: SystemInfo[]): string | undefined {
  if (!c.problem) return undefined;
  return packIsBroken(c, systems) ? "Its rules pack cannot be used (see above)." : c.problem;
}

/**
 * True when the page shows something the owner may have put right meanwhile: then it offers to look again. A
 * campaign whose game simply has no pack on this PC is not such a thing: looking again would not change it.
 */
export const somethingToPutRight = (campaigns: CampaignInfo[], systems: SystemInfo[]) =>
  systems.some((s) => s.problem) || campaigns.some((c) => c.problem && (!c.system || systems.some((s) => s.id === c.system)));

export interface SetupChoice {
  campaigns: CampaignInfo[];
  systems: SystemInfo[];
  /** The folder of the campaign that is picked, or null for a new one. */
  choice: string | null;
  /** How many characters and new players are to sit down. */
  seats: number;
  /** The name typed for a new campaign. */
  newName: string;
  /** The game chosen for a new campaign (a pack's id), or null while none is chosen. */
  system?: string | null;
}

/** A game this Table can play: its pack is whole. */
export type Game = Extract<SystemInfo, { problem?: undefined }>;
export const playable = (systems: SystemInfo[]): Game[] => systems.filter((s): s is Game => !s.problem);
/** The game a campaign is played with, when this Table can play it. */
export const gameOf = (c: CampaignInfo | undefined, systems: SystemInfo[]): Game | undefined => (c?.system ? playable(systems).find((s) => s.id === c.system) : undefined);
/** The look a campaign's card and its evenings wear: its own choice, else its game's, else the Table's plain one. */
export const lookOf = (c: CampaignInfo | undefined, systems: SystemInfo[]): LookId => c?.look ?? gameOf(c, systems)?.look ?? DEFAULT_LOOK;
/** The words of the game in hand: the picked campaign's, or the one chosen for a new campaign; the plain words otherwise. */
export const wordsFor = (game: Game | undefined): GameWords => wordsOf(game);

const DAY = 24 * 60 * 60 * 1000;
/** When a campaign was last played, as its card says it. Days are counted by the calendar, not by 24 hours. */
export function playedText(played: number | undefined, now: Date): string {
  if (!played) return "Not played yet";
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(new Date(played))) / DAY);
  if (days <= 0) return "Played today";
  if (days === 1) return "Played yesterday";
  if (days < 7) return `Played ${days} days ago`;
  if (days < 14) return "Played last week";
  if (days < 60) return `Played ${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return `Played ${Math.floor(days / 30)} months ago`;
  return "Played over a year ago";
}

/** The campaigns the cards show: all of them, or those of one game (a campaign whose game cannot be told belongs to none). */
export const shownCampaigns = (campaigns: CampaignInfo[], filter: string | null): CampaignInfo[] => (filter === null ? campaigns : campaigns.filter((c) => c.system === filter));

/** The games that have a campaign or a pack here, for the filter above the cards: shown only when there is more than one. */
export function filterGames(campaigns: CampaignInfo[], systems: SystemInfo[]): { id: string; badge: string }[] {
  const ids = [...new Set([...playable(systems).map((s) => s.id), ...campaigns.flatMap((c) => (c.system ? [c.system] : []))])];
  const games = ids.map((id) => ({ id, badge: playable(systems).find((s) => s.id === id)?.badge ?? id }));
  return games.length > 1 ? games : [];
}

export interface SetupOffer {
  /** Why nothing can be started as things stand, or null when it can. */
  problem: string | null;
  /** True when the picked campaign cannot be played at all: Start stays off and Resume is not offered. */
  unplayable: boolean;
  /** Whether "Resume last evening" is offered. */
  canResume: boolean;
  /** The campaigns whose characters may be brought along into a new one. */
  bringFrom: CampaignInfo[];
}

export function setupOffer({ campaigns, systems, choice, seats, newName, system = null }: SetupChoice): SetupOffer {
  const picked = choice === null ? undefined : campaigns.find((c) => c.folder === choice);
  const reason = picked && campaignReason(picked, systems);
  const game = choice === null ? playable(systems).find((s) => s.id === system) : gameOf(picked, systems);
  const words = wordsFor(game);
  const problem = reason
    ? `This campaign cannot be started. ${reason}`
    : seats > MAX_LANES
      ? `The table seats at most ${MAX_LANES} players.`
      : seats === 0
        ? `Pick at least one ${words.character} or add a player.`
        : choice === null && !newName.trim()
          ? `Give the new ${words.campaign} a name.`
          : choice === null && !game
            ? "Choose the rule system for the new campaign."
            : null;
  return {
    problem,
    unplayable: !!reason,
    canResume: !!picked && !reason && picked.hasSavedEvening,
    // Characters are written in their game's own layout: into a new campaign they come only from one of the same game.
    bringFrom: campaigns.filter((c) => !c.problem && (choice !== null || !game || c.system === game.id)),
  };
}
