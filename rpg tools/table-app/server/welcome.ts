import fs from "node:fs";
import path from "node:path";
import type { ClientMsg, ServerMsg, WelcomeInfo } from "../shared/protocol.ts";
import { listCampaigns } from "./campaigns.ts";
import { readConfig, readConfigStatus, validateCampaignsFolder, writeConfig, type TableConfig } from "./paths.ts";

// The welcome on a new PC: where the sagas are kept, signing in to Claude, and the add-ons.
// Nothing here ever moves, renames or deletes a player's file; only the pointer in config.json changes.
const win = path.win32;

export interface WelcomeStart {
  step: "folder" | "claude" | "addons";
  /** The campaigns folder was chosen before but cannot be found (a drive not plugged in). */
  repair: boolean;
}

interface Where {
  home: string;
  program: string;
  appData: string;
}

const NO_PARENT = "That folder does not exist, and neither does the folder around it. Check the path.";
const SAGA_FOLDER = "This is one saga's folder. Choose the folder that holds your sagas.";
const CANNOT_WRITE = "The Table cannot write in this folder. Choose another one.";
const NOT_SAVED = "The Table could not save its settings. Nothing was changed.";
// Not worded in the design: the two cases below had no sentence of their own.
const STILL_MISSING = "The campaigns folder still cannot be found.";
const EVENING_RUNNING = "An evening is running. End it first, then choose the folder.";

/** The notice sent on every connection when config.json is damaged (no welcome can save into it). */
export function damagedConfigNotice(folder: string): string {
  return `The Table's settings file is damaged, so a folder cannot be chosen. Sagas are read from ${folder} for now.`;
}

function same(a: string, b: string): boolean {
  return win.resolve(a).toLowerCase() === win.resolve(b).toLowerCase();
}

/** Whether a welcome is pending, and at which step. Runs after migrateToAppData; the rules are tried in order. */
export function welcomeStart(o: {
  config: TableConfig;
  status: "missing" | "ok" | "damaged";
  env: Record<string, string | undefined>;
  exists: (p: string) => boolean;
  home: string;
  program: string;
  appData: string;
}): WelcomeStart | null {
  // A folder given by hand is the developer's choice; the welcome must not argue with it.
  if (o.env.LEMURIA_CAMPAIGNS) return null;
  // A damaged config.json is never overwritten, so a chosen folder could not be saved.
  if (o.status === "damaged") return null;
  // The developer's switch, to see the welcome from this checkout.
  if (o.env.LEMURIA_WELCOME === "1") return { step: "folder", repair: false };
  const folder = o.config.campaignsFolder;
  if (folder === undefined || validateCampaignsFolder(folder, o) !== null) return { step: "folder", repair: false };
  if (!o.exists(win.resolve(folder))) {
    // Chosen in a welcome left half-way and gone since: choose again, and carry on with the welcome.
    if (o.config.welcome) return { step: "folder", repair: false };
    // Chosen before but gone (an unplugged drive): ask, instead of making an empty folder there.
    return { step: "folder", repair: true };
  }
  // The welcome was left half-way: resume where it stopped.
  if (o.config.welcome) return { step: o.config.welcome, repair: false };
  return null;
}

/** What the start may do to the campaigns folder: make it, and move the old layout's campaign\ into a saga. */
export function startupFolderPlan(start: WelcomeStart | null, campaigns: string, legacyRoot: string | null): { mkdir: boolean; migrateLegacy: boolean } {
  // While the folder is still to be chosen (or cannot be found), nothing is made or moved.
  if (start?.step === "folder") return { mkdir: false, migrateLegacy: false };
  // Only this PC's old layout is tidied; a folder chosen in the welcome is never touched.
  return { mkdir: true, migrateLegacy: legacyRoot !== null && same(campaigns, legacyRoot) };
}

/** Writes a small file and deletes it again; throws when the folder cannot be written. */
function writeProbe(dir: string): void {
  const file = win.join(dir, ".lemuria-write-test");
  try {
    fs.writeFileSync(file, "");
  } finally {
    fs.rmSync(file, { force: true });
  }
}

/**
 * Checks a folder the players chose and makes it ready to be the campaigns folder.
 * A missing folder is made only when the folder around it exists. It never renames or moves anything.
 */
export function prepareCampaignsFolder(
  folder: string,
  o: Where & { realpath?: (p: string) => string; probe?: (dir: string) => void; create?: boolean },
): { dir: string; sagas: string[] } | { problem: string } {
  const realpath = o.realpath ?? fs.realpathSync.native;
  const probe = o.probe ?? writeProbe;
  // Windows' "Copy as path" puts quotes around the path.
  const cleaned = folder.trim().replace(/^"+|"+$/g, "").trim();
  const refused = validateCampaignsFolder(cleaned, o);
  if (refused) return { problem: refused };
  const dir = win.resolve(cleaned);

  if (!fs.existsSync(dir)) {
    if (o.create === false) return { problem: STILL_MISSING };
    const parent = win.dirname(dir);
    if (!fs.existsSync(parent)) return { problem: NO_PARENT };
    // The folder around it may itself be a link into a place the GM must never roam.
    try {
      const refusedParent = validateCampaignsFolder(win.join(realpath(parent), win.basename(dir)), o, true);
      if (refusedParent) return { problem: refusedParent };
      fs.mkdirSync(dir);
    } catch {
      return { problem: CANNOT_WRITE };
    }
  }

  // A junction or link is judged by where it really leads.
  let real: string;
  try {
    real = realpath(dir);
  } catch {
    return { problem: CANNOT_WRITE };
  }
  const refusedReal = validateCampaignsFolder(real, o, true);
  if (refusedReal) return { problem: refusedReal };

  if (fs.existsSync(win.join(dir, "party.md"))) return { problem: SAGA_FOLDER };
  try {
    probe(dir);
    return { dir, sagas: listCampaigns(dir).map((c) => c.saga) };
  } catch {
    // Also a file chosen instead of a folder: it cannot hold sagas either.
    return { problem: CANNOT_WRITE };
  }
}

export interface WelcomeDeps {
  configFile: string;
  home: string;
  program: string;
  appData: string;
  /** The folder offered: Documents\Lemuria Table. */
  suggested: string;
  /** The campaigns folder in use now (in repair: the one that cannot be found). */
  campaigns: string;
  /** From welcomeStart; null when no welcome is pending. */
  start: WelcomeStart | null;
  /** Opens a folder dialog; resolves to null when cancelled. Absent in the browser, where the path is typed. */
  pickFolder?: (start: string) => Promise<string | null>;
  /** Points the Table (and paths.campaigns) at the new folder; false while an evening runs. */
  setRoot: (dir: string) => boolean;
  broadcast: (msg: ServerMsg) => void;
  /** Sends every window the Table's snapshot, so the new folder's sagas show. */
  announceSnapshot: () => void;
}

type WelcomeMsg = Extract<ClientMsg, { type: "welcomeFolder" } | { type: "welcomeStep" }>;

/** The welcome's state on the server, shared by every window and broadcast on each change. */
export class Welcome {
  private readonly deps: WelcomeDeps;
  private step: WelcomeStart["step"];
  private readonly repair: boolean;
  private done: boolean;
  private chosen: string | null;
  private sagas: string[] = [];
  private problem: string | null = null;
  private busy = false;

  constructor(deps: WelcomeDeps) {
    this.deps = deps;
    this.done = deps.start === null;
    this.step = deps.start?.step ?? "folder";
    this.repair = deps.start?.repair ?? false;
    // Resuming at step 2 or 3 (or repairing): the folder was chosen before.
    this.chosen = deps.start && (deps.start.step !== "folder" || deps.start.repair) ? deps.campaigns : null;
    if (this.chosen && !this.repair) this.sagas = sagasIn(this.chosen);
  }

  get active(): boolean {
    return !this.done;
  }

  info(): WelcomeInfo | null {
    if (this.done) return null;
    return {
      step: this.step,
      repair: this.repair,
      chosen: this.chosen,
      suggested: this.deps.suggested,
      canPick: this.deps.pickFolder !== undefined,
      sagas: [...this.sagas],
      problem: this.problem,
      busy: this.busy,
    };
  }

  /** Never rejects: it runs outside the Table's message queue. */
  async handle(msg: WelcomeMsg): Promise<void> {
    // Once the welcome is over, a window left open cannot change the folder.
    if (this.done) return;
    try {
      if (msg.type === "welcomeFolder") await this.choose(msg);
      else this.goTo(msg.step);
    } catch (e) {
      console.error("The welcome failed:", e);
      this.busy = false;
      this.problem = NOT_SAVED;
      this.changed();
    }
  }

  private async choose(msg: Extract<ClientMsg, { type: "welcomeFolder" }>): Promise<void> {
    // One choice at a time, so only one folder dialog ever opens.
    if (this.busy) return;
    if (msg.choice === "pick" && !this.deps.pickFolder) return;
    if (msg.choice === "retry" && !this.repair) return;
    this.busy = true;
    try {
      let folder: string | null;
      if (msg.choice === "pick") {
        this.changed();
        try {
          folder = await this.deps.pickFolder!(this.chosen ?? this.deps.suggested);
        } catch (e) {
          console.error("The folder dialog failed:", e);
          folder = null;
        }
        if (folder === null) return;
      } else if (msg.choice === "typed") folder = msg.folder;
      else if (msg.choice === "retry") folder = this.deps.campaigns;
      else folder = this.deps.suggested;
      this.commit(folder, msg.choice !== "retry");
    } finally {
      this.busy = false;
      this.changed();
    }
  }

  /** Checks the folder, saves it in config.json, then points the Table at it. */
  private commit(folder: string, create: boolean): void {
    // A damaged config.json is never overwritten; say so before anything is made on disk.
    if (readConfigStatus(this.deps.configFile) === "damaged") {
      this.problem = NOT_SAVED;
      return;
    }
    const ready = prepareCampaignsFolder(folder, { home: this.deps.home, program: this.deps.program, appData: this.deps.appData, create });
    if ("problem" in ready) {
      this.problem = ready.problem;
      return;
    }
    const before = readConfig(this.deps.configFile);
    // Saved first: after a crash the next start reads the new folder and resumes at step 2.
    if (!save(this.deps.configFile, { campaignsFolder: ready.dir, welcome: this.repair ? undefined : "claude" })) {
      this.problem = NOT_SAVED;
      return;
    }
    if (!this.deps.setRoot(ready.dir)) {
      // The Table still plays from the old folder, so the old pointer is put back.
      save(this.deps.configFile, { campaignsFolder: before.campaignsFolder, welcome: before.welcome });
      this.problem = EVENING_RUNNING;
      return;
    }
    this.problem = null;
    this.chosen = ready.dir;
    this.sagas = ready.sagas;
    // The folder is back (or another was chosen): the repair screen is done.
    if (this.repair) this.done = true;
    this.deps.announceSnapshot();
  }

  private goTo(step: Extract<ClientMsg, { type: "welcomeStep" }>["step"]): void {
    // Steps 2 and 3 need a folder first, and the repair screen has no steps.
    if (this.repair || this.chosen === null || this.busy) return;
    if (step === "folder") {
      this.step = "folder";
      this.problem = null;
    } else if (step === "done") {
      if (!save(this.deps.configFile, { welcome: undefined })) {
        this.problem = NOT_SAVED;
      } else this.done = true;
    } else if (save(this.deps.configFile, { welcome: step })) {
      this.step = step;
      this.problem = null;
    } else this.problem = NOT_SAVED;
    this.changed();
  }

  private changed(): void {
    try {
      this.deps.broadcast({ type: "welcome", welcome: this.info() });
    } catch (e) {
      console.error("welcome listener failed:", e);
    }
  }
}

/** writeConfig, with a disk error counted as not saved. */
function save(file: string, change: TableConfig): boolean {
  try {
    return writeConfig(file, change);
  } catch (e) {
    console.error(`${file} could not be saved:`, e);
    return false;
  }
}

/** The sagas in a folder; none when it cannot be read. */
function sagasIn(dir: string): string[] {
  try {
    return listCampaigns(dir).map((c) => c.saga);
  } catch {
    return [];
  }
}
