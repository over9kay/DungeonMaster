import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mergeJsonObject, readJsonObject } from "./jsonFile.ts";

// Where everything lives. The program folder is only read; what the Table writes goes into the
// app-data folder, and the campaigns live in a folder of their own that the GM may roam.
const win = path.win32;

export interface AppPaths {
  /** The Table's own files (read-only once installed). */
  program: string;
  /** Settings, keys, undo copies and deleted campaigns: %APPDATA%\Lemuria Table. */
  appData: string;
  /**
   * The GM's working folder: the folder chosen in the welcome (config.json's campaignsFolder). Claude keeps its
   * memory of every evening under this folder's name, so it must not change when the sagas move inside it.
   */
  workFolder: string;
  /** The folder whose subfolders are the campaigns: `Campaigns` inside the working folder when that exists, otherwise the working folder itself. */
  campaigns: string;
  /** The owner's rulebooks (`Rules` inside the working folder), which the GM may read and never write; null when there are none. */
  rulebooks: string | null;
  /** Speech and pictures on this PC, installed from the window: %LOCALAPPDATA%\Lemuria Table\addons. */
  addons: string;
  configFile: string;
  settingsFile: string;
  cloudflareEnv: string;
  azureEnv: string;
  azureUsage: string;
  /** Tells the launcher window that Quit was pressed. */
  quitFlag: string;
  undoHistory: string;
  deletedCampaigns: string;
  /** The Table's own skill folder: SKILL.md, and the games' packs in its "systems" folder. */
  skillBackup: string;
  /** Folders the GM may never touch, even when they lie inside the campaign it plays. */
  privateDirs: string[];
}

export interface TableConfig {
  campaignsFolder?: string;
  /** Written by the one-time move into app data (since removed). Still read, so old files stay valid; nothing depends on it. */
  migrated?: string;
  /** The welcome step to resume at on the next start; absent when no welcome is pending. */
  welcome?: "claude" | "addons";
  /** Where the automatic backups go (a full path). Absent: Documents\Lemuria Table Backups. */
  backupFolder?: string;
}

const APP_NAME = "Lemuria Table";
const SYSTEM_FOLDERS = ["windows", "program files", "program files (x86)", "programdata"];

function same(a: string, b: string): boolean {
  return win.resolve(a).toLowerCase() === win.resolve(b).toLowerCase();
}

/** True when child is parent itself or somewhere inside it (Windows rules, ignoring case). */
function within(child: string, parent: string): boolean {
  const rel = win.relative(win.resolve(parent).toLowerCase(), win.resolve(child).toLowerCase());
  return rel === "" || (!rel.startsWith("..") && !win.isAbsolute(rel));
}

/** Reads app data's config.json. A missing or unreadable file counts as empty. */
export function readConfig(file: string): TableConfig {
  const read = readJsonObject(file);
  if (read.status !== "ok") return {};
  const raw = read.value;
  const out: TableConfig = {};
  if (typeof raw.campaignsFolder === "string") out.campaignsFolder = raw.campaignsFolder;
  if (typeof raw.migrated === "string") out.migrated = raw.migrated;
  if (raw.welcome === "claude" || raw.welcome === "addons") out.welcome = raw.welcome;
  if (typeof raw.backupFolder === "string") out.backupFolder = raw.backupFolder;
  return out;
}

/** Whether config.json is there and readable. A damaged file is never overwritten, so the welcome cannot save into it. */
export function readConfigStatus(file: string): "missing" | "ok" | "damaged" {
  return readJsonObject(file).status;
}

/** Changes keys in config.json and keeps the rest. A file that cannot be read is left alone. */
export function writeConfig(file: string, change: TableConfig): boolean {
  if (mergeJsonObject(file, change)) return true;
  console.error(`${file} could not be read, so it was not changed. Fix or delete it.`);
  return false;
}

/** The project folder of the old layout, when the program sits at <project>\rpg tools\table-app. */
export function legacyCampaignsFolder(program: string): string | null {
  const tools = win.dirname(win.resolve(program));
  if (win.basename(tools).toLowerCase() !== "rpg tools") return null;
  return win.dirname(tools);
}

/** This PC's own names and network addresses. */
function thisPc(): { names: string[]; addresses: string[] } {
  const addresses = Object.values(os.networkInterfaces())
    .flatMap((list) => list ?? [])
    .map((a) => a.address);
  return { names: [os.hostname()], addresses };
}

/** True when a \\server\share\… path points at this PC itself, or at an administrative share (C$, ADMIN$). */
function leadsBackHere(folder: string, here: { names: string[]; addresses: string[] }): boolean {
  const [server = "", share = ""] = folder.slice(2).split("\\");
  const host = server.toLowerCase().replace(/^\[|\]$/g, "");
  const name = host.split(".")[0];
  if (share.endsWith("$")) return true;
  if (host === "localhost" || host === "::1" || /^127\./.test(host)) return true;
  if (here.names.some((n) => n.toLowerCase() === host || n.toLowerCase() === name)) return true;
  return here.addresses.some((a) => a.toLowerCase() === host);
}

/** Null when the GM may have this folder as its world, otherwise the plain reason it may not. */
export function validateCampaignsFolder(
  folder: string,
  opts: { home: string; program: string; appData: string; claudeDir?: string; thisPc?: { names: string[]; addresses: string[] } },
  /** True for where a folder really leads (realpath): a mapped network drive then shows as \\server\share\…, which is fine. */
  real = false,
): string | null {
  const unc = real && /^\\\\[^\\?.]/.test(folder);
  if (!unc && !/^[a-zA-Z]:[\\/]/.test(folder)) return "The campaigns folder must be a full path on a drive of this PC, like D:\\Sagas.";
  // A network path back to this PC (\\localhost\C$\…) would be a second spelling of a local folder that the checks below compare by drive letter.
  if (unc && leadsBackHere(folder, opts.thisPc ?? thisPc())) return "That network folder leads back to this PC. Choose the folder by its own drive path, like D:\\Sagas.";
  const full = win.resolve(folder);
  // Claude's own settings and sign-in live here; the GM must never be able to touch them.
  const claudeDir = opts.claudeDir ?? process.env.CLAUDE_CONFIG_DIR ?? win.join(opts.home, ".claude");
  if (within(full, claudeDir)) return "Claude's own settings folder cannot be the campaigns folder.";
  if (same(full, win.parse(full).root)) return "A whole drive cannot be the campaigns folder. Choose a folder on it.";
  if (within(opts.home, full)) return "Your user folder (or a folder above it) cannot be the campaigns folder. Choose a folder inside it.";
  const first = win.relative(win.parse(full).root, full).split("\\")[0].toLowerCase();
  if (SYSTEM_FOLDERS.includes(first)) return "Windows' own folders cannot be the campaigns folder.";
  if (within(full, opts.program)) return "The Table's program folder cannot be the campaigns folder.";
  if (within(full, opts.appData)) return "The Table's own data folder cannot be the campaigns folder.";
  return null;
}

/** The folder inside the working folder that holds the sagas since the project was tidied up. */
export const CAMPAIGNS_FOLDER = "Campaigns";
/** The folder inside the working folder that holds the owner's rulebooks. */
export const RULEBOOKS_FOLDER = "Rules";

function isDir(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Where the sagas of a working folder are: its `Campaigns` folder when there is one, otherwise the working
 * folder itself (every PC set up before the sagas got a folder of their own). A folder called Campaigns that
 * is itself a saga (it holds party.md) is a saga, not the campaigns place.
 */
export function campaignsPlace(workFolder: string, probe: { isDir: (p: string) => boolean; exists: (p: string) => boolean } = { isDir, exists: fs.existsSync }): string {
  const inside = win.join(workFolder, CAMPAIGNS_FOLDER);
  return probe.isDir(inside) && !probe.exists(win.join(inside, "party.md")) ? inside : workFolder;
}

/**
 * The rulebooks of a working folder: its `Rules` folder, or null when there is none. A folder called Rules that is
 * itself a saga (it holds party.md) is a saga and never the rulebooks: the GM of another saga must not read it.
 */
export function rulebooksPlace(workFolder: string, probe: { isDir: (p: string) => boolean; exists: (p: string) => boolean } = { isDir, exists: fs.existsSync }): string | null {
  const inside = win.join(workFolder, RULEBOOKS_FOLDER);
  return probe.isDir(inside) && !probe.exists(win.join(inside, "party.md")) ? inside : null;
}

/** The three places of a working folder: itself, where its sagas are, and its rulebooks. */
export function placesOf(workFolder: string, probe: { isDir: (p: string) => boolean; exists: (p: string) => boolean } = { isDir, exists: fs.existsSync }): Pick<AppPaths, "workFolder" | "campaigns" | "rulebooks"> {
  return { workFolder, campaigns: campaignsPlace(workFolder, probe), rulebooks: rulebooksPlace(workFolder, probe) };
}

/** Decides every folder the Table uses. Pure apart from reading config.json and looking for the two folders above. */
export function resolvePaths(opts: { program: string; env: Record<string, string | undefined>; home: string; exists?: (p: string) => boolean; isDir?: (p: string) => boolean }): AppPaths {
  const exists = opts.exists ?? fs.existsSync;
  // A caller that says what exists (the tests) is asked about folders too.
  const probe = { isDir: opts.isDir ?? (opts.exists ? opts.exists : isDir), exists };
  const program = win.resolve(opts.program);
  const appData = win.resolve(opts.env.LEMURIA_DATA || win.join(opts.env.APPDATA || win.join(opts.home, "AppData", "Roaming"), APP_NAME));
  const configFile = win.join(appData, "config.json");
  const addons = win.resolve(opts.env.LEMURIA_ADDONS || win.join(opts.env.LOCALAPPDATA || win.join(opts.home, "AppData", "Local"), APP_NAME, "addons"));
  const check = (f: string | undefined) => (f && validateCampaignsFolder(f, { home: opts.home, program, appData }) === null ? win.resolve(f) : null);

  const fromConfig = readConfig(configFile).campaignsFolder;
  if (fromConfig !== undefined && check(fromConfig) === null) {
    console.error(`The campaigns folder in ${configFile} cannot be used: ${validateCampaignsFolder(fromConfig, { home: opts.home, program, appData })}`);
  }
  const workFolder =
    check(opts.env.LEMURIA_CAMPAIGNS) ?? check(fromConfig) ?? check(legacyCampaignsFolder(program) ?? undefined) ?? win.join(opts.home, "Documents", APP_NAME);

  // The source the owner edits (rpg tools\GMSkill, beside this checkout) wins; the copy bundled into the installer is the fallback.
  // LEMURIA_SKILL names another skill folder, for trying out a changed skill on throwaway folders.
  const sourceSkill = win.join(win.dirname(program), "GMSkill");
  const skillBackup = opts.env.LEMURIA_SKILL ? win.resolve(opts.env.LEMURIA_SKILL) : exists(win.join(sourceSkill, "SKILL.md")) ? sourceSkill : win.join(program, "gm-skill");

  return {
    program,
    appData,
    ...placesOf(workFolder, probe),
    addons,
    configFile,
    settingsFile: win.join(appData, "settings.json"),
    cloudflareEnv: win.join(appData, "cloudflare.env"),
    azureEnv: win.join(appData, "azure.env"),
    azureUsage: win.join(appData, "azure-usage.json"),
    quitFlag: win.join(appData, "quit.flag"),
    undoHistory: win.join(appData, "undo-history"),
    deletedCampaigns: win.join(appData, "deleted campaigns"),
    skillBackup,
    // Claude's own settings folder too, in case it lies inside the campaigns folder.
    privateDirs: [program, appData, addons, win.resolve(opts.env.CLAUDE_CONFIG_DIR || win.join(opts.home, ".claude"))],
  };
}
