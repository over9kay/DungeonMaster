import fs from "node:fs";
import path from "node:path";
import type { CampaignInfo } from "../../shared/protocol.ts";
import { INSTALLER_FOLDER, TOOLS_FOLDER } from "../config.ts";
import { parseParty } from "./party.ts";
import { campaignLook, DEFAULT_SYSTEM, readCampaignFile, writeCampaignFile } from "../systems/campaignFile.ts";

const STATE_FILE = "table-state.json";

/** Names Claude reads as its own instructions or settings when they sit in the campaigns folder: never a saga. */
export const CLAUDE_NAMES = ["claude.md", "claude.local.md", ".claude", ".mcp.json"];

/** The project's own folders beside the sagas (lower case): never listed as a saga, never a new saga's name. */
const RESERVED_FOLDERS = [TOOLS_FOLDER, INSTALLER_FOLDER];
/** Names with a meaning of their own in the working folder (the sagas' folder, the rulebooks): never a new saga's name. */
const RESERVED_NAMES = ["campaigns", "rules"];

/** Turns a saga name into a folder name Windows accepts. */
export function safeFolderName(saga: string): string {
  const cleaned = Array.from(
    saga
      // A lone half of an emoji can not be a file name.
      .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
      // "~" followed by digits is how Windows writes short names (RPGTOO~1): never part of a saga's folder name.
      .replace(/~/g, "-")
      .replace(/[:?*"<>|/\\]/g, " ")
      .replace(/[\u0000-\u001f]/g, " ")
      .replace(/\s+/g, " "),
  )
    // Cut by whole characters, so an emoji at the cut is not split in half.
    .slice(0, 80)
    .join("")
    .replace(/[. ]+$/g, "")
    // A leading dot would make a hidden folder, such as ".claude", which Claude reads as its own settings.
    .replace(/^[. ]+/g, "")
    .trim();
  if (!cleaned) return "Untitled Saga";
  // Windows keeps these names (with or without an extension) for devices.
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(cleaned)) return `${cleaned} Saga`;
  return cleaned;
}

/** A safe folder name that does not clash (ignoring case) with anything already in root. */
export function uniqueFolderName(root: string, saga: string): string {
  const base = safeFolderName(saga);
  // The project's own folders are never a saga, even before they exist.
  const taken = new Set([...RESERVED_FOLDERS, ...RESERVED_NAMES, ...CLAUDE_NAMES, ...fs.readdirSync(root).map((n) => n.toLowerCase())]);
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base} (${n})`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

/** A campaign is a direct subfolder of root (not a reserved folder) that contains party.md. */
export function listCampaigns(root: string): CampaignInfo[] {
  const out: { info: CampaignInfo; played: number }[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || RESERVED_FOLDERS.includes(entry.name.toLowerCase())) continue;
    const dir = path.join(root, entry.name);
    const partyFile = path.join(dir, "party.md");
    if (!fs.existsSync(partyFile)) continue;
    let heroes: string[] = [];
    try {
      heroes = parseParty(fs.readFileSync(partyFile, "utf8")).heroes.map((h) => h.name);
    } catch {
      heroes = [];
    }
    // When the campaign was last played, judged by its record and its saved evening.
    let played = 0;
    for (const name of ["party.md", "chronicle.md", STATE_FILE]) {
      try {
        played = Math.max(played, fs.statSync(path.join(dir, name)).mtimeMs);
      } catch {
        // that file does not exist in this campaign
      }
    }
    // Which game it is played with. A campaign.json that cannot be read is said so: it never counts as any game.
    const game = readCampaignFile(dir);
    const look = game.ok ? campaignLook(game.file) : undefined;
    // What the card says: when an evening was last played. A campaign nobody played yet says nothing.
    let playedAt = 0;
    for (const name of ["chronicle.md", STATE_FILE]) {
      try {
        playedAt = Math.max(playedAt, Math.round(fs.statSync(path.join(dir, name)).mtimeMs));
      } catch {
        // not there
      }
    }
    out.push({
      info: {
        folder: entry.name,
        saga: entry.name,
        heroes,
        hasSavedEvening: fs.existsSync(path.join(dir, STATE_FILE)),
        ...(playedAt ? { played: playedAt } : {}),
        ...(look ? { look } : {}),
        ...(game.ok ? { system: game.file.system } : { problem: game.problem }),
      },
      played,
    });
  }
  // Most recently played first, so the start screen offers the saga the group is in the middle of.
  return out.sort((a, b) => b.played - a.played || a.info.saga.localeCompare(b.info.saga)).map((c) => c.info);
}

/** Creates a new campaign folder for the game `system` (a pack's name) and returns its name. Never touches an existing folder. */
export function createCampaign(root: string, saga: string, copyHeroesFrom: string | null, system: string = DEFAULT_SYSTEM): string {
  const folder = uniqueFolderName(root, saga);
  const dir = path.join(root, folder);
  fs.mkdirSync(root, { recursive: true });
  // Made here and nowhere else: if a folder of that name appeared meanwhile this fails, and nothing of it is touched.
  fs.mkdirSync(dir);
  try {
    fs.mkdirSync(path.join(dir, "pictures"), { recursive: true });
    fs.mkdirSync(path.join(dir, "transcripts"), { recursive: true });
    // The campaign says itself which game it is: set once, here, and never changed. Written before party.md, which
    // is what makes a folder a campaign: a campaign is never listed without it.
    writeCampaignFile(dir, { system });
    fillCampaign(root, dir, copyHeroesFrom);
  } catch (err) {
    // The folder is new and holds nothing of anyone's yet: a campaign that could not be made leaves nothing behind.
    fs.rmSync(dir, { recursive: true, force: true });
    throw err;
  }
  return folder;
}

function fillCampaign(root: string, dir: string, copyHeroesFrom: string | null): void {
  let party = "# Party\n";
  if (copyHeroesFrom) {
    const source = path.join(root, copyHeroesFrom, "party.md");
    if (fs.existsSync(source)) party = fs.readFileSync(source, "utf8");
    // The heroes' looks and portraits travel with them, so they look the same in the new saga.
    const looks = path.join(root, copyHeroesFrom, "looks.json");
    if (fs.existsSync(looks)) fs.copyFileSync(looks, path.join(dir, "looks.json"));
    const portraits = path.join(root, copyHeroesFrom, "pictures", "heroes");
    if (fs.existsSync(portraits)) fs.cpSync(portraits, path.join(dir, "pictures", "heroes"), { recursive: true });
  }
  fs.writeFileSync(path.join(dir, "party.md"), party);
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "Deletes" a campaign by moving its whole folder into `bin` (the Table's "deleted campaigns"),
 * where it no longer shows up at the table but can be brought back by moving it out again.
 * Only a folder the Table itself lists as a campaign, named exactly, is accepted.
 * Returns where the folder went.
 */
export function setAsideCampaign(root: string, folder: string, bin: string, at: Date = new Date(), rename: (from: string, to: string) => void = fs.renameSync): string {
  const known = listCampaigns(root).some((c) => c.folder === folder);
  if (!known || /[\\/]/.test(folder)) throw new Error("not a campaign folder");
  fs.mkdirSync(bin, { recursive: true });
  const stamp = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}${pad(at.getMinutes())}`;
  const base = `${folder} (deleted ${stamp})`;
  let name = base;
  for (let n = 2; fs.existsSync(path.join(bin, name)); n++) name = `${base} (${n})`;
  const dest = path.join(bin, name);
  const source = path.join(root, folder);
  try {
    // A rename within the same drive: instant, and the folder is never half-moved.
    rename(source, dest);
  } catch (err) {
    // The campaigns and the Table's data are on different drives: copy first, remove only once the copy is whole.
    if ((err as NodeJS.ErrnoException).code !== "EXDEV") throw err;
    try {
      fs.cpSync(source, dest, { recursive: true, errorOnExist: true, force: false });
    } catch (copyErr) {
      fs.rmSync(dest, { recursive: true, force: true });
      throw copyErr;
    }
    fs.rmSync(source, { recursive: true, force: true });
  }
  return dest;
}
