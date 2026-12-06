import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { isLook, type LookId } from "../../shared/looks.ts";
import { SYSTEM_ID } from "../../shared/system.ts";

// campaign.json: the small file in a campaign's folder that says which game it is played with. It is the Table's
// file: the Game Master may read it and never write it, and going back leaves it alone.

export const CAMPAIGN_FILE = "campaign.json";
/** A campaign folder without the file is from before the packs existed: Barbarians of Lemuria. */
export const DEFAULT_SYSTEM = "bol";

export const isCampaignFile = (name: string) => name.toLowerCase() === CAMPAIGN_FILE;

// Entries this Table does not know are kept as they are: a later Table may have written them.
const campaignSchema = z.looseObject({
  /** The pack's folder name. Set once, when the campaign is made. */
  system: z.string().regex(SYSTEM_ID),
  /** The language the Game Master starts in, as its English name ("German"). Without it: English, then the players' own. */
  language: z
    .string()
    .trim()
    // One or two words, each with a capital first: a language's name and nothing that reads as a sentence.
    .regex(/^\p{Lu}\p{Ll}{2,19}(?:[ -]\p{Lu}\p{Ll}{2,19})?$/u)
    .optional(),
});

export type CampaignFile = z.infer<typeof campaignSchema>;

export type CampaignRead =
  /** `written` is false when the folder has no campaign.json and the default stands in for it. */
  | { ok: true; file: CampaignFile; written: boolean }
  /** The file is there and cannot be understood. It never counts as any game: one plain sentence says so. */
  | { ok: false; problem: string };

export function readCampaignFile(campaignDir: string): CampaignRead {
  const file = path.join(campaignDir, CAMPAIGN_FILE);
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8").replace(/^﻿/, "");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { ok: true, file: { system: DEFAULT_SYSTEM }, written: false };
    return { ok: false, problem: `Its ${CAMPAIGN_FILE} cannot be opened, so the Table does not know which game this is.` };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, problem: `Its ${CAMPAIGN_FILE} is damaged (not valid JSON), so the Table does not know which game this is.` };
  }
  const parsed = campaignSchema.safeParse(raw);
  if (!parsed.success) {
    const what = parsed.error.issues[0]?.path[0] === "language" ? "names a language the Table cannot read" : "does not name its game (\"system\")";
    return { ok: false, problem: `Its ${CAMPAIGN_FILE} ${what}, so the Table does not know how to run this campaign.` };
  }
  return { ok: true, file: parsed.data, written: true };
}

/**
 * The look a campaign chose for itself ("look" in its file). A look this Table does not have (a later Table's) or
 * anything else that is not one counts as none: the campaign then has its game's look, and stays playable.
 */
export function campaignLook(file: CampaignFile): LookId | undefined {
  const look = (file as { look?: unknown }).look;
  return isLook(look) ? look : undefined;
}

/**
 * Writes a campaign's choice of look into its file, or takes it out (null). Everything else in the file stays as
 * it is. A campaign from before the packs has no file: it gets one that names Barbarians of Lemuria, which is what
 * it counts as anyway. Returns false when the file is there and cannot be read: then nothing is written.
 */
export function setCampaignLook(campaignDir: string, look: LookId | null): boolean {
  const read = readCampaignFile(campaignDir);
  if (!read.ok) return false;
  if (!read.written && look === null) return true;
  const next: Record<string, unknown> = { ...read.file };
  if (look === null) delete next.look;
  else next.look = look;
  const file = path.join(campaignDir, CAMPAIGN_FILE);
  const tmp = `${file}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n");
    fs.renameSync(tmp, file);
    return true;
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    console.error("Could not write the campaign's look:", err);
    return false;
  }
}

/** Writes the file for a campaign that has none yet. Never replaces one that is there. */
export function writeCampaignFile(campaignDir: string, file: CampaignFile): void {
  fs.writeFileSync(path.join(campaignDir, CAMPAIGN_FILE), JSON.stringify(file, null, 2) + "\n", { flag: "wx" });
}
