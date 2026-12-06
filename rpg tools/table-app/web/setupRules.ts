import type { CampaignInfo, SystemInfo } from "../shared/protocol.ts";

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

export function setupOffer({ campaigns, systems, choice, seats, newName }: SetupChoice): SetupOffer {
  const picked = choice === null ? undefined : campaigns.find((c) => c.folder === choice);
  const reason = picked && campaignReason(picked, systems);
  const problem = reason
    ? `This campaign cannot be started. ${reason}`
    : seats > MAX_LANES
      ? `The table seats at most ${MAX_LANES} players.`
      : seats === 0
        ? "Pick at least one hero or add a player."
        : choice === null && !newName.trim()
          ? "Give the new saga a name."
          : null;
  return {
    problem,
    unplayable: !!reason,
    canResume: !!picked && !reason && picked.hasSavedEvening,
    bringFrom: campaigns.filter((c) => !c.problem),
  };
}
