// Automatic backups: every saga, the Table's settings, the program's history (git) and the owner's notes,
// packed into one zip file in a folder of their own, when the Table shuts down (at most once an hour)
// and when "Back up now" is pressed. Never the keys (*.env), the log or the window's own files.

import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listCampaigns } from "./campaigns.ts";
import type { TableConfig } from "../paths.ts";
import { exportSaga as realExportSaga } from "./sagaTransfer.ts";
import { writeZip, zipNameOk, ZipError, type ZipEntry } from "./sagaZip.ts";
import { fullPath, joinPath, rulesOf, sameRules } from "../pathRules.ts";

// Paths follow Windows' rules (pathRules.ts).

/** "Lemuria backup 2026-11-29 2105.zip": the only files this code ever makes or removes in the backup folder. */
const NAME = /^Lemuria backup (\d{4})-(\d{2})-(\d{2}) (\d{2})(\d{2})\.zip$/;
const PARTIAL = /^Lemuria backup \d{4}-\d{2}-\d{2} \d{4}\.zip\.partial$/;
export const BACKUP_EVERY_MS = 60 * 60 * 1000;
/** How many of the newest backups are always kept. Older ones: the newest of each month. */
export const KEEP_NEWEST = 20;
/** The shutdown waits at most this long for a backup. */
export const SHUTDOWN_LIMIT_MS = 30_000;
const DEFAULT_FOLDER = "Lemuria Table Backups";

/** Files beside the program in a dev checkout ("rpg tools"), backed up as they are. */
const TOOLS_FILES = ["CLAUDE.md", "Playing at a friend's place.md", "Start the Table.cmd"];
/** Folders beside the program that are taken whole: the Game Master's skill with the games' packs, and the docs. */
const TOOLS_FOLDERS = ["GMSkill", "docs"];
/** The only files taken from the data folder. Never the keys (*.env), the log or the window's state. */
const DATA_FILES = ["config.json", "settings.json"];

/** Runs git with these arguments in this folder; rejects when git fails or is not installed. */
export type GitRunner = (args: string[], cwd: string, timeoutMs: number) => Promise<void>;

export interface BackupOptions {
  /** Where backups go. Made when missing. */
  folder: string;
  campaigns: string;
  /** The GM's working folder, when the sagas have a folder of their own inside it: sagas still lying directly in it are packed too. */
  workFolder?: string;
  appData: string;
  program: string;
  /** True for "Back up now": the once-an-hour rule does not apply. */
  force?: boolean;
  /** The time used for the file name and the once-an-hour rule. */
  now?: () => Date;
  /** Milliseconds, for the time limit only. */
  clock?: () => number;
  /** Stops a backup that takes longer (the shutdown must not wait for long). */
  timeLimitMs?: number;
  git?: GitRunner;
  exportSaga?: (root: string, folder: string) => { fileName: string; data: Buffer };
  writeFile?: (file: string, data: Buffer) => Promise<void>;
  log?: (line: string) => void;
}

export type BackupResult = { status: "done"; file: string; text: string } | { status: "skipped"; text: string } | { status: "failed"; text: string };

/** The folder from config.json when it is a full path; otherwise Documents\Lemuria Table Backups. */
export function backupFolderFor(config: TableConfig, documentsDir: string): string {
  const chosen = config.backupFolder?.trim();
  // (Off Windows, the tests' real folders are /-paths: full paths of that system.)
  if (chosen && (/^[a-zA-Z]:[\\/]/.test(chosen) || /^\\\\[^\\?.]/.test(chosen) || rulesOf(chosen) !== path.win32)) return fullPath(chosen);
  return joinPath(documentsDir, DEFAULT_FOLDER);
}

const two = (n: number) => String(n).padStart(2, "0");

/** The file name of a backup made at this (local) time. */
export function backupFileName(d: Date): string {
  return `Lemuria backup ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}${two(d.getMinutes())}.zip`;
}

/** The time in a backup's file name; null for any other name. */
export function backupTime(name: string): Date | null {
  const m = NAME.exec(name);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const date = new Date(y, mo - 1, d, h, mi);
  // "2026-13-01" would roll over into another date: not a name this code makes.
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d || date.getHours() !== h || date.getMinutes() !== mi) return null;
  return date;
}

/** The backups in the folder (files only, by name), newest first. */
function listBackups(folder: string): { name: string; time: Date }[] {
  let items: fs.Dirent[];
  try {
    items = fs.readdirSync(folder, { withFileTypes: true });
  } catch {
    return [];
  }
  const out: { name: string; time: Date }[] = [];
  for (const item of items) {
    if (!item.isFile()) continue;
    const time = backupTime(item.name);
    if (time) out.push({ name: item.name, time });
  }
  return out.sort((a, b) => b.time.getTime() - a.time.getTime() || b.name.localeCompare(a.name));
}

/** When the newest backup in the folder was made; null when there is none (or no folder). */
export function lastBackupTime(folder: string): Date | null {
  return listBackups(folder)[0]?.time ?? null;
}

/**
 * Keeps the 20 newest backups and the newest backup of every month (so one per earlier month stays for good);
 * removes the rest.
 * Only files named like a backup are ever removed. Returns the names removed.
 */
export function pruneBackups(folder: string, log: (line: string) => void = console.log): string[] {
  const all = listBackups(folder);
  const keep = new Set(all.slice(0, KEEP_NEWEST).map((b) => b.name));
  const months = new Set<string>();
  for (const b of all) {
    const month = `${b.time.getFullYear()}-${b.time.getMonth()}`;
    if (!months.has(month)) {
      months.add(month);
      keep.add(b.name);
    }
  }
  const removed: string[] = [];
  for (const b of all) {
    if (keep.has(b.name)) continue;
    try {
      fs.rmSync(joinPath(folder, b.name));
      removed.push(b.name);
    } catch (e) {
      log(`Could not remove the old backup ${b.name}: ${e instanceof Error ? e.message : e}`);
    }
  }
  return removed;
}

/** Runs git without a shell and without a window. */
export const runGit: GitRunner = (args, cwd, timeoutMs) =>
  new Promise((resolve, reject) => {
    execFile("git", args, { cwd, windowsHide: true, timeout: Math.max(1000, timeoutMs) }, (err) => (err ? reject(err) : resolve()));
  });

class OutOfTime extends Error {}

/** Every file under dir (no links), as paths with "/" relative to dir. */
function filesUnder(dir: string): string[] {
  const out: string[] = [];
  const walk = (abs: string, rel: string, depth: number) => {
    if (depth > 12) return;
    let items: fs.Dirent[];
    try {
      items = fs.readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const item of items) {
      const r = rel ? `${rel}/${item.name}` : item.name;
      if (item.isSymbolicLink()) continue;
      if (item.isDirectory()) walk(path.join(abs, item.name), r, depth + 1);
      else if (item.isFile()) out.push(r);
    }
  };
  walk(dir, "", 0);
  return out.sort();
}

const neverTaken = (name: string) => /\.env$/i.test(name) || name.toLowerCase().split("/").some((p) => p === ".env");

/**
 * The folder whose git history holds the program: the program folder itself (an old checkout of table-app alone),
 * or the project folder two levels above it (the whole project in one repository, the program in "rpg tools").
 * Null when neither is a git working copy.
 */
export function gitRootFor(program: string, exists: (p: string) => boolean = fs.existsSync): { root: string; whole: boolean } | null {
  const rules = rulesOf(program);
  const own = rules.resolve(program);
  if (exists(joinPath(own, ".git"))) return { root: own, whole: false };
  const tools = rules.dirname(own);
  if (rules.basename(tools).toLowerCase() !== "rpg tools") return null;
  const project = rules.dirname(tools);
  return exists(joinPath(project, ".git")) ? { root: project, whole: true } : null;
}

/** Inside a backup's sagas folder: the sagas that lay outside the campaigns folder. */
const STRAYS_FOLDER = "outside the campaigns folder";

function readme(o: { when: Date; sagas: string[]; strays: string[]; skipped: string[]; code: string | null; bundle: string; whole: boolean; project: string; tools: boolean; data: string[] }): string {
  const lines = [
    "The Table - backup",
    `Made on ${o.when.toLocaleString("en-GB")}.`,
    "",
    "WHAT IS INSIDE",
    "",
    o.sagas.length ? `sagas\\  Every saga, one file each: ${o.sagas.join(", ")}.` : "sagas\\  No sagas were found.",
  ];
  if (o.strays.length) lines.push(`        Of these, ${o.strays.join(", ")} lay outside the campaigns folder (directly in the working folder) when the backup was made. Their files are in sagas\\${STRAYS_FOLDER}.`);
  if (o.skipped.length) lines.push(`        These sagas could NOT be packed and are missing from this backup: ${o.skipped.join(", ")}.`);
  lines.push(
    o.code === null
      ? `code\\   The ${o.whole ? "whole project's" : "program's"} history (a git bundle of all branches): ${o.bundle}.`
      : `code\\   The program's code was not included: ${o.code}`,
  );
  lines.push(
    o.tools
      ? "rpg-tools\\  The Game Master's skill with the games' rule packs (GMSkill), the docs, CLAUDE.md, \"Playing at a friend's place.md\" and \"Start the Table.cmd\"."
      : "rpg-tools\\  Not included: this is an installed copy of the Table, not the working copy in \"rpg tools\".",
  );
  lines.push(
    o.data.length
      ? `data\\   The Table's settings: ${o.data.join(", ")}. Your keys (*.env files) are NOT in the backup; type them in again under Accounts & keys.`
      : "data\\   No settings files were found.",
  );
  lines.push(
    "",
    "HOW TO RESTORE",
    "",
    "Campaigns: open the Table, and on the start page use \"Import a campaign\" with the .lemuria file from the sagas folder. A campaign of a game the Table there does not have (or has older rules for) is refused: install the newest Setup first.",
    ...(o.code !== null
      ? ["Code: not in this backup. Take it from an earlier backup that has a code folder, or install the Table again from its Setup."]
      : o.whole
      ? [
          `Code: where the project folder should go, run:  git clone "<path to>\\code\\${o.bundle}" "${o.project}"`,
          "       then run \"npm install\" and \"npm run build\" in its folder rpg tools\\table-app (see rpg tools\\docs\\DEVELOPING.md).",
          "       The sagas inside that copy are as they were when last committed; the saga files in this backup are newer.",
        ]
      : [
          `Code: in the folder where the program should go, run:  git clone "<path to>\\code\\${o.bundle}" table-app`,
          "       then run \"npm install\" and \"npm run build\" in table-app (see docs\\DEVELOPING.md).",
        ]),
    "The rest: copy the files from rpg-tools back into the \"rpg tools\" folder, and the files from data back into",
    "       %APPDATA%\\Lemuria Table (with the Table closed).",
    "",
  );
  return lines.join("\r\n");
}

/** Makes one backup. Never throws: every problem comes back as a plain sentence. */
export async function makeBackup(o: BackupOptions): Promise<BackupResult> {
  const now = (o.now ?? (() => new Date()))();
  const clock = o.clock ?? Date.now;
  const started = clock();
  const limit = o.timeLimitMs ?? Infinity;
  const left = () => limit - (clock() - started);
  const checkTime = () => {
    if (left() <= 0) throw new OutOfTime();
  };
  const log = o.log ?? console.log;
  const git = o.git ?? runGit;
  const exportSaga = o.exportSaga ?? realExportSaga;
  const writeFile = o.writeFile ?? ((file: string, data: Buffer) => fs.promises.writeFile(file, data));
  const folder = o.folder;
  const fileName = backupFileName(now);
  const target = joinPath(folder, fileName);
  const partial = `${target}.partial`;
  const cantWrite = `The backup could not be saved: the folder ${folder} can not be written to. Is the drive plugged in?`;

  try {
    fs.mkdirSync(folder, { recursive: true });
  } catch {
    return { status: "failed", text: cantWrite };
  }
  // A backup cut off earlier (the PC was switched off) leaves a partial file: never a whole backup, so it goes.
  try {
    for (const name of fs.readdirSync(folder)) {
      if (PARTIAL.test(name)) fs.rmSync(joinPath(folder, name), { force: true });
    }
  } catch {
    // only tidying
  }
  if (!o.force) {
    const last = lastBackupTime(folder);
    const since = last ? now.getTime() - last.getTime() : Infinity;
    if (since >= 0 && since < BACKUP_EVERY_MS) return { status: "skipped", text: `No backup was made: the last one is less than an hour old (in ${folder}).` };
  }

  let tmp: string | null = null;
  try {
    const entries: ZipEntry[] = [];
    const yieldNow = () => new Promise<void>((r) => setImmediate(r));

    // The sagas, each as a saga file that "Import a saga..." takes back.
    const sagasOf = (root: string): string[] => {
      try {
        return listCampaigns(root).map((c) => c.folder);
      } catch {
        return [];
      }
    };
    // Sagas still lying directly in the working folder, beside the campaigns folder: the Table does not list them,
    // but a backup that left them out would say "every saga" and not hold them.
    const outside = o.workFolder && !(sameRules(o.workFolder, o.campaigns) && fullPath(o.workFolder).toLowerCase() === fullPath(o.campaigns).toLowerCase()) ? o.workFolder : null;
    const sagas = [...sagasOf(o.campaigns).map((saga) => ({ root: o.campaigns, saga, stray: false })), ...(outside ? sagasOf(outside).map((saga) => ({ root: outside, saga, stray: true })) : [])];
    // A backup is for the sagas. With none to pack (none yet, or the Table looks in the wrong folder) no file is
    // made: an empty backup would look like a good one and, twenty of them later, push the good ones out.
    if (sagas.length === 0) {
      return { status: "skipped", text: `No backup was made: no campaigns were found in ${o.campaigns}. Earlier backups are untouched.` };
    }
    const packed: string[] = [];
    const strays: string[] = [];
    const skipped: string[] = [];
    const used = new Set<string>();
    for (const { root, saga, stray } of sagas) {
      checkTime();
      try {
        const { fileName: sagaFile, data } = exportSaga(root, saga);
        // Strays go into a folder of their own: a stray may have the name of a saga in the campaigns folder.
        const into = stray ? `sagas/${STRAYS_FOLDER}` : "sagas";
        let name = `${into}/${sagaFile}`;
        for (let n = 2; used.has(name.toLowerCase()); n++) name = `${into}/${sagaFile.replace(/\.lemuria$/, "")} (${n}).lemuria`;
        used.add(name.toLowerCase());
        entries.push({ name, data, store: true });
        packed.push(saga);
        if (stray) strays.push(saga);
      } catch (e) {
        skipped.push(saga);
        log(`The saga "${saga}" could not be packed for the backup: ${e instanceof Error ? e.message : e}`);
      }
      await yieldNow();
    }

    if (packed.length === 0) {
      return { status: "failed", text: `The backup was not made: none of the campaigns could be packed (${skipped.join(", ")}). The Table's log says why. Earlier backups are untouched.` };
    }

    // The program's history, when this is the git working copy and git is installed.
    checkTime();
    let codeProblem: string | null = "the program folder is not a git working copy.";
    const repo = gitRootFor(o.program);
    const bundleName = repo?.whole ? "project.bundle" : "table-app.bundle";
    if (repo) {
      try {
        tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-backup-"));
        const bundle = path.join(tmp, bundleName);
        await git(["bundle", "create", bundle, "--all"], repo.root, Math.min(left(), 20_000));
        entries.push({ name: `code/${bundleName}`, data: fs.readFileSync(bundle), store: true });
        codeProblem = null;
      } catch (e) {
        const missing = (e as NodeJS.ErrnoException)?.code === "ENOENT";
        codeProblem = missing ? "git is not installed on this PC." : "git could not pack it.";
        log(`The program's code was not put into the backup: ${missing ? "git is not installed" : e instanceof Error ? e.message : e}`);
      }
    }

    // The owner's notes beside the program, only in the working copy ("rpg tools\table-app").
    checkTime();
    const programRules = rulesOf(o.program);
    const tools = programRules.dirname(programRules.resolve(o.program));
    const isDevCopy = programRules.basename(tools).toLowerCase() === "rpg tools";
    if (isDevCopy) {
      const wanted = [...TOOLS_FILES, ...TOOLS_FOLDERS.flatMap((folder) => filesUnder(joinPath(tools, folder)).map((f) => `${folder}/${f}`))];
      for (const rel of wanted) {
        if (neverTaken(rel) || !zipNameOk(`rpg-tools/${rel}`)) continue;
        const abs = joinPath(tools, ...rel.split("/"));
        try {
          if (!fs.lstatSync(abs).isFile()) continue;
          entries.push({ name: `rpg-tools/${rel}`, data: fs.readFileSync(abs) });
        } catch {
          // a missing file is simply not there
        }
      }
    }

    // The Table's settings, by name only.
    const data: string[] = [];
    for (const name of DATA_FILES) {
      const abs = joinPath(o.appData, name);
      try {
        if (!fs.lstatSync(abs).isFile()) continue;
        entries.push({ name: `data/${name}`, data: fs.readFileSync(abs) });
        data.push(name);
      } catch {
        // not there
      }
    }

    entries.unshift({ name: "README.txt", data: Buffer.from(readme({ when: now, sagas: packed, strays, skipped, code: codeProblem, bundle: bundleName, whole: repo?.whole ?? false, project: repo ? rulesOf(repo.root).basename(repo.root) : "", tools: isDevCopy, data })) });

    checkTime();
    let zip: Buffer;
    try {
      zip = writeZip(entries, { date: now });
    } catch (e) {
      if (e instanceof ZipError) return { status: "failed", text: "The backup was not made: everything together is too big for one backup file (4 GB or more)." };
      throw e;
    }
    checkTime();
    try {
      await writeFile(partial, zip);
      // Once the file is fully written it is kept, even if that took longer than planned: a whole backup is worth it.
      fs.renameSync(partial, target);
    } catch (e) {
      fs.rmSync(partial, { force: true });
      if (e instanceof OutOfTime) throw e;
      log(`The backup could not be written: ${e instanceof Error ? e.message : e}`);
      return { status: "failed", text: `The backup could not be saved in ${folder}. Is the drive full or unplugged?` };
    }
    pruneBackups(folder, log);
    const mb = (zip.length / (1024 * 1024)).toFixed(1);
    const missing = skipped.length ? ` These campaigns could not be packed and are missing from it: ${skipped.join(", ")}.` : "";
    const outsideToo = strays.length ? ` It also holds ${strays.join(", ")}, which ${strays.length === 1 ? "lies" : "lie"} outside the campaigns folder (in the backup: sagas\\${STRAYS_FOLDER}).` : "";
    return { status: "done", file: target, text: `The backup was saved as ${target} (${mb} MB).${outsideToo}${missing}` };
  } catch (e) {
    try {
      fs.rmSync(partial, { force: true });
    } catch {
      // nothing more to do
    }
    if (e instanceof OutOfTime) return { status: "failed", text: "The backup took too long and was stopped. Press \"Back up now\" while the Table is open to make one." };
    log(`The backup failed: ${e instanceof Error ? e.stack ?? e.message : e}`);
    return { status: "failed", text: `The backup could not be made. The Table's log says why.` };
  } finally {
    if (tmp) {
      try {
        fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
      } catch {
        // a leftover in the temp folder, cleared by Windows in time
      }
    }
  }
}
