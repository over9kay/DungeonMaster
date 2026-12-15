import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { listCampaigns, safeFolderName, setAsideCampaign, uniqueFolderName } from "./campaigns.ts";
import { readZip, writeZip, ZipError, type ZipEntry } from "./sagaZip.ts";
import { DEFAULT_SYSTEM, isCampaignFile, readCampaignFile } from "../systems/campaignFile.ts";
import { packFor } from "../systems/registry.ts";
import { SYSTEM_ID } from "../../shared/system.ts";

/** The ending of a saga carried to another PC as one file. */
export const SAGA_EXT = ".lemuria";

/** The entry that says what the file is. It sits beside the saga's own files. */
const MANIFEST = "lemuria-saga.json";
const STATE_FILE = "table-state.json";
const TEMP_PREFIX = ".lemuria-import-";
// As many files as a saga file can hold; the size is what one PC can open at once.
const LIMITS = { maxEntries: 65_535, maxTotalBytes: 1024 * 1024 * 1024 };
/** The largest saga file the Table takes in (the import route has the same limit), so every export can be imported. */
export const MAX_SAGA_FILE = 1024 * 1024 * 1024;
const TOO_BIG_TO_EXPORT = "This campaign is too big to be saved as one file (over 1 GB). Remove some old pictures from it first.";

const NOT_A_SAGA = "This file is not a campaign from the Table.";
const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_STATE_BYTES = 20 * 1024 * 1024;
const MAX_DEPTH = 8;
const MAX_FOLDERS = 5000;

/** Removes hidden ".lemuria-import-…" folders an interrupted import left in the campaigns folder. */
export function sweepUnfinishedImports(root: string): void {
  let names: string[] = [];
  try {
    names = fs.readdirSync(root);
  } catch {
    return;
  }
  for (const name of names) {
    if (!name.startsWith(TEMP_PREFIX)) continue;
    try {
      fs.rmSync(path.join(root, name), { recursive: true, force: true });
    } catch (e) {
      console.error(`Could not remove the unfinished import ${name}:`, e);
    }
  }
}
const ODD_INSIDE = "This file has something odd inside it, so nothing was brought in.";
const NO_HEROES = "This file has no characters in it, so it is not a campaign.";
const PLAYING = "You are playing this campaign right now. Leave the table first, then bring the file in again.";

/** "1.10.0" is newer than "1.9.2": each part compared as a number. */
export function newerVersion(a: string, b: string): boolean {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/**
 * Whether this PC's Table can play a campaign of that game: its pack is here, sound, and not older than the one it
 * was packed with. Null when it can; otherwise the plain sentence that says why not and what to do.
 */
function gameMissing(systemsDir: string, game: SagaGame): string | null {
  const state = packFor(systemsDir, game.system);
  const name = state.ok ? state.pack.system.name : (game.game ?? (SYSTEM_ID.test(game.system) ? game.system : "a game this Table does not know"));
  const fix = "Install the newest Setup of the Table on this PC first, then bring the file in again.";
  if (!state.ok) return `This campaign is played with ${name}, and the Table on this PC does not have that game. ${fix}`;
  if (game.pack && newerVersion(game.pack, state.pack.system.version)) {
    return `This campaign was played with newer ${name} rules (version ${game.pack}) than the Table on this PC has (version ${state.pack.system.version}). ${fix}`;
  }
  return null;
}

/** A short line of plain text from a file, fit for a sentence on the page and in the log; otherwise undefined. */
function plain(x: unknown): string | undefined {
  return typeof x === "string" && x.length > 0 && x.length <= 80 && !/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(x) ? x : undefined;
}

/** The game named by a campaign.json, when it names one in plain words. */
function campaignGame(data: Buffer): string | null {
  try {
    const file = JSON.parse(data.toString("utf8").replace(/^﻿/, ""));
    return (file && typeof file === "object" && plain(file.system)) || null;
  } catch {
    return null;
  }
}

export type ImportResult = { status: "done"; folder: string; replaced?: string } | { status: "exists"; saga: string } | { status: "refused"; reason: string };

/**
 * What the manifest says of the game. A Lemuria campaign keeps format 1, which every Table reads; any other game is
 * format 2, so that a Table from before the rules packs refuses it instead of taking it for a Lemuria saga.
 */
export interface SagaGame {
  /** The pack's id: "shadowrun-5". */
  system: string;
  /** The game's name, for a refusal on the other PC: "Shadowrun". */
  game?: string;
  /** The pack's version on the PC that packed it. */
  pack?: string;
}

/** The game of a campaign folder, as its campaign.json says (none: Lemuria), with the pack's name and version when known. */
function gameOf(dir: string, systemsDir?: string): SagaGame {
  const read = readCampaignFile(dir);
  // A campaign.json the Table cannot read never counts as Lemuria: its game, if it names one, or "unknown" (format 2).
  let system = read.ok ? read.file.system : null;
  if (!system) {
    try {
      system = campaignGame(fs.readFileSync(path.join(dir, "campaign.json"))) ?? "unknown";
    } catch {
      system = "unknown";
    }
  }
  if (!systemsDir) return { system };
  const state = packFor(systemsDir, system);
  return state.ok ? { system, game: state.pack.system.name, pack: state.pack.system.version } : { system };
}

/** Every file of a saga, packed into one file to carry to another PC. */
export function exportSaga(root: string, folder: string, now: Date = new Date(), systemsDir?: string): { fileName: string; data: Buffer } {
  // Only a folder the Table itself lists as a saga, named exactly, never a path.
  if (typeof folder !== "string" || /[\\/]/.test(folder) || !listCampaigns(root).some((c) => c.folder === folder)) {
    throw new Error("not a saga folder");
  }
  const dir = path.join(root, folder);
  const realDir = fs.realpathSync(dir);
  const game = gameOf(dir, systemsDir);
  const format = game.system === DEFAULT_SYSTEM ? 1 : 2;
  const entries: ZipEntry[] = [
    { name: MANIFEST, data: Buffer.from(JSON.stringify({ format, saga: folder, exported: now.toISOString(), app: "The Table", ...game }, null, 2)) },
  ];
  const walk = (abs: string, rel: string) => {
    for (const item of fs.readdirSync(abs, { withFileTypes: true })) {
      const childAbs = path.join(abs, item.name);
      const childRel = rel ? `${rel}/${item.name}` : item.name;
      // Links and junctions could lead anywhere on the PC: they stay behind.
      const stat = fs.lstatSync(childAbs);
      if (stat.isSymbolicLink()) continue;
      let real: string;
      try {
        real = fs.realpathSync(childAbs);
      } catch {
        continue;
      }
      if (!real.startsWith(realDir + path.sep)) continue;
      if (stat.isDirectory()) walk(childAbs, childRel);
      else if (stat.isFile() && childRel !== MANIFEST) entries.push({ name: childRel, data: fs.readFileSync(childAbs) });
    }
  };
  walk(dir, "");
  const data = writeZip(entries.filter((e) => !claudeFile(e.name)));
  if (data.length > MAX_SAGA_FILE) throw new ZipError(TOO_BIG_TO_EXPORT);
  return { fileName: safeFolderName(folder) + SAGA_EXT, data };
}

/** Files Claude would read as its own instructions or settings (CLAUDE.md, a .claude folder): never part of a saga. */
function claudeFile(name: string): boolean {
  const parts = name.toLowerCase().replace(/\/$/, "").split("/");
  return parts.some((p) => p === ".claude") || ["claude.md", "claude.local.md", ".mcp.json"].includes(parts.at(-1) ?? "");
}

/** True when an entry's name is not a plain relative file path inside the saga. */
function badName(name: string): boolean {
  if (!name || name.length > 400) return true;
  if (/[\\:*?"<>|\u0000-\u001f]/.test(name) || name.startsWith("/")) return true;
  const parts = name.replace(/\/$/, "").split("/");
  return parts.some(
    (p) => p === "" || p === "." || p === ".." || /[. ]$/.test(p) || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(p),
  );
}

/** The saved evening without the GM's memory and the undo points: those stay on the other PC. */
function sanitizeState(data: Buffer): Buffer | null {
  // A real saved evening is well under a megabyte; a huge one would only be read into memory to harm the Table.
  if (data.length > MAX_STATE_BYTES) return null;
  try {
    const state = JSON.parse(data.toString("utf8"));
    if (!state || typeof state !== "object" || Array.isArray(state)) return null;
    state.sessionId = null;
    state.resumeAt = null;
    state.checkpoints = [];
    // Written without indenting, so a deeply nested file can not grow when it is written back.
    const out = Buffer.from(JSON.stringify(state));
    return out.length <= data.length + 1024 ? out : null;
  } catch {
    return null;
  }
}

/** Brings a saga file in. Writes nothing outside the new saga's folder and never overwrites a saga. */
export function importSaga(o: {
  root: string;
  deletedDir: string;
  data: Buffer;
  mode: "ask" | "replace" | "keepBoth";
  playing: string | null;
  now?: Date;
  /** The packs of this PC: a campaign of a game this Table does not have (or has older rules for) is refused. */
  systemsDir?: string;
}): ImportResult {
  let entries: ZipEntry[];
  try {
    // A real saga is mostly pictures that hardly shrink, so it never unpacks to far more than the file: a tiny file
    // claiming gigabytes is refused before anything is unpacked.
    entries = readZip(o.data, { ...LIMITS, maxTotalBytes: Math.min(LIMITS.maxTotalBytes, Math.max(64 * 1024 * 1024, o.data.length * 50)) });
  } catch (err) {
    if (err instanceof ZipError) return { status: "refused", reason: err.message };
    throw err;
  }

  // A half-finished import from an earlier crash is cleared away first (imports run one at a time).
  sweepUnfinishedImports(o.root);

  // Everything is checked before anything is written.
  const manifestEntry = entries.find((e) => e.name === MANIFEST);
  if (manifestEntry && manifestEntry.data.length > MAX_MANIFEST_BYTES) return { status: "refused", reason: NOT_A_SAGA };
  // Real sagas nest a few folders deep at most (pictures/<day>/<file>); a file with thousands of deep folders is refused.
  const folders = new Set<string>();
  for (const e of entries) {
    const parts = e.name.replace(/\/$/, "").split("/");
    if (parts.length > MAX_DEPTH) return { status: "refused", reason: ODD_INSIDE };
    for (let i = 1; i < parts.length; i++) folders.add(parts.slice(0, i).join("/").toLowerCase());
  }
  if (folders.size > MAX_FOLDERS) return { status: "refused", reason: ODD_INSIDE };
  let saga: unknown = null;
  let game: SagaGame = { system: DEFAULT_SYSTEM };
  try {
    const manifest = manifestEntry ? JSON.parse(manifestEntry.data.toString("utf8")) : null;
    if (manifest && (manifest.format === 1 || manifest.format === 2)) {
      saga = manifest.saga;
      game = { system: plain(manifest.system) ?? DEFAULT_SYSTEM, game: plain(manifest.game), pack: plain(manifest.pack) };
    }
  } catch {
    saga = null;
  }
  if (typeof saga !== "string" || !saga.trim()) return { status: "refused", reason: NOT_A_SAGA };

  const files: ZipEntry[] = [];
  const fileKeys = new Set<string>();
  const dirKeys = new Set<string>();
  for (const e of entries) {
    if (e.name === MANIFEST) continue;
    if (badName(e.name) || claudeFile(e.name)) return { status: "refused", reason: ODD_INSIDE };
    if (e.name.endsWith("/")) continue; // a folder: made as the files need it
    const key = e.name.toLowerCase();
    // Windows does not tell "A.md" from "a.md", and a name can not be a file and a folder at once.
    if (fileKeys.has(key) || dirKeys.has(key)) return { status: "refused", reason: ODD_INSIDE };
    const parts = key.split("/");
    for (let i = 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join("/");
      if (fileKeys.has(d)) return { status: "refused", reason: ODD_INSIDE };
      dirKeys.add(d);
    }
    fileKeys.add(key);
    if (key === STATE_FILE) {
      const clean = sanitizeState(e.data);
      if (clean) files.push({ name: e.name, data: clean });
    } else files.push(e);
  }
  const party = files.find((f) => f.name.toLowerCase() === "party.md");
  if (!party) return { status: "refused", reason: NO_HEROES };
  // The campaign's own campaign.json says which game it is; the manifest only stands in when it has none.
  const own = files.find((f) => isCampaignFile(f.name));
  const system = own ? campaignGame(own.data) : null;
  if (system && system !== game.system) game = { system };
  // A campaign.json that cannot be read is brought in as it is: the start page then shows it, with the reason, to be put right.
  const damaged = own !== undefined && system === null;
  if (o.systemsDir && !damaged) {
    const missing = gameMissing(o.systemsDir, game);
    if (missing) return { status: "refused", reason: missing };
  }

  // Which folder the saga goes into.
  const wanted = safeFolderName(saga);
  const existing = listCampaigns(o.root).find((c) => c.folder.toLowerCase() === wanted.toLowerCase());
  if (existing && o.mode === "ask") return { status: "exists", saga: existing.saga };
  if (existing && o.mode === "replace" && o.playing !== null && o.playing.toLowerCase() === existing.folder.toLowerCase()) {
    return { status: "refused", reason: PLAYING };
  }
  const replacing = existing && o.mode === "replace" ? existing.folder : null;

  // Written into a hidden folder first, so a half import never shows up as a saga.
  const tmp = path.join(o.root, TEMP_PREFIX + randomBytes(6).toString("hex"));
  let setAside: string | null = null;
  try {
    fs.mkdirSync(tmp);
    // party.md last: until it exists, the folder is not a saga to anyone looking.
    for (const f of [...files.filter((f) => f !== party), party]) {
      const target = path.resolve(tmp, ...f.name.split("/"));
      if (!target.startsWith(tmp + path.sep)) throw new Error("entry outside the saga");
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, f.data, { flag: "wx" });
    }
    let folder: string;
    if (replacing) {
      setAside = setAsideCampaign(o.root, replacing, o.deletedDir, o.now ?? new Date());
      folder = replacing;
    } else {
      folder = uniqueFolderName(o.root, saga);
    }
    try {
      fs.renameSync(tmp, path.join(o.root, folder));
    } catch (err) {
      // The old saga goes back where it was.
      if (setAside && replacing) {
        try {
          fs.renameSync(setAside, path.join(o.root, replacing));
        } catch (backErr) {
          console.error(`The replaced saga stays in ${setAside}:`, backErr);
        }
      }
      throw err;
    }
    return { status: "done", folder, ...(replacing ? { replaced: replacing } : {}) };
  } catch (err) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw err;
  }
}
