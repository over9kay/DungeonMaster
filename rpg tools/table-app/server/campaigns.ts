import fs from "node:fs";
import path from "node:path";
import type { CampaignInfo } from "../shared/protocol.ts";
import { TOOLS_FOLDER } from "./config.ts";
import { parseParty } from "./party.ts";

const STATE_FILE = "table-state.json";

/** Names Claude reads as its own instructions or settings when they sit in the campaigns folder: never a saga. */
export const CLAUDE_NAMES = ["claude.md", "claude.local.md", ".claude", ".mcp.json"];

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
  // "campaign" is the old layout's folder (moved away on start) and the tools folder is never a saga.
  const taken = new Set(["campaign", TOOLS_FOLDER, ...CLAUDE_NAMES, ...fs.readdirSync(root).map((n) => n.toLowerCase())]);
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base} (${n})`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

/** A campaign is a direct subfolder of root (not the tools folder) that contains party.md. */
export function listCampaigns(root: string): CampaignInfo[] {
  const out: { info: CampaignInfo; played: number }[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.toLowerCase() === TOOLS_FOLDER) continue;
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
    out.push({
      info: { folder: entry.name, saga: entry.name, heroes, hasSavedEvening: fs.existsSync(path.join(dir, STATE_FILE)) },
      played,
    });
  }
  // Most recently played first, so the start screen offers the saga the group is in the middle of.
  return out.sort((a, b) => b.played - a.played || a.info.saga.localeCompare(b.info.saga)).map((c) => c.info);
}

/** Creates a new campaign folder and returns its name. Never touches an existing folder. */
export function createCampaign(root: string, saga: string, copyHeroesFrom: string | null): string {
  const folder = uniqueFolderName(root, saga);
  const dir = path.join(root, folder);
  fs.mkdirSync(path.join(dir, "pictures"), { recursive: true });
  fs.mkdirSync(path.join(dir, "transcripts"), { recursive: true });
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
  return folder;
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

/**
 * One-time move of the original layout (root/campaign + root/session-01-transcript.md)
 * into a named campaign folder. Returns the folder name, or null if there was nothing to move.
 */
export function migrateLegacy(root: string, saga: string): string | null {
  const legacy = path.join(root, "campaign");
  if (!fs.existsSync(path.join(legacy, "party.md"))) return null;
  const folder = uniqueFolderName(root, saga);
  const dir = path.join(root, folder);
  fs.mkdirSync(dir, { recursive: true });
  for (const name of fs.readdirSync(legacy)) {
    fs.renameSync(path.join(legacy, name), path.join(dir, name));
  }
  fs.mkdirSync(path.join(dir, "pictures"), { recursive: true });
  fs.mkdirSync(path.join(dir, "transcripts"), { recursive: true });
  const transcript = path.join(root, "session-01-transcript.md");
  if (fs.existsSync(transcript)) {
    fs.renameSync(transcript, path.join(dir, "transcripts", "session-01-transcript.md"));
  }
  fs.rmdirSync(legacy);
  return folder;
}
