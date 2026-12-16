import os from "node:os";
import path from "node:path";
import type { BackupInfo, ServerMsg } from "../../shared/protocol.ts";
import { PROGRAM } from "../config.ts";
import { readConfig, within, type AppPaths } from "../paths.ts";
import { SHUTDOWN_LIMIT_MS, backupFolderFor, lastBackupTime, makeBackup, type BackupResult } from "../saga/backup.ts";

export interface TableBackups {
  folder: string;
  /** Where backups go and when the last one was made. */
  info: () => BackupInfo;
  /** One backup at a time; a second ask while one runs gets that one's answer. */
  run: (force: boolean, timeLimitMs?: number) => Promise<BackupResult>;
  /**
   * The backup at closing: at most once an hour, after the evening is saved and before another Table may start. It
   * never holds the closing up for more than about 30 seconds, and a failed backup never stops it.
   */
  atClosing: () => Promise<void>;
}

/**
 * Backups: config.json's backupFolder, otherwise Documents\Lemuria Table Backups (see backup.ts). They hold every
 * saga, so the GM may never look into them, even when the folder lies inside the campaigns folder: the folder is
 * added to `paths.privateDirs`.
 */
export function tableBackups(opts: { paths: AppPaths; documentsDir?: string; broadcast: (msg: ServerMsg) => void }): TableBackups {
  const { paths } = opts;
  const backupFolder = backupFolderFor(readConfig(paths.configFile), opts.documentsDir ?? path.join(os.homedir(), "Documents"));
  // (Not when the backup folder holds the campaigns folder itself: that would shut the GM out of every saga.)
  const holdsCampaigns = within(paths.campaigns, backupFolder);
  if (holdsCampaigns) console.error(`The backup folder ${backupFolder} holds the campaigns folder; choose another one in config.json.`);
  else paths.privateDirs.push(backupFolder);
  console.log(`Backups: ${backupFolder}`);
  const backupInfo = () => ({ folder: backupFolder, last: lastBackupTime(backupFolder)?.toISOString() ?? null });
  let backupRunning: Promise<BackupResult> | null = null;
  function runBackup(force: boolean, timeLimitMs?: number): Promise<BackupResult> {
    if (backupRunning) return backupRunning;
    const run = makeBackup({ folder: backupFolder, campaigns: paths.campaigns, workFolder: paths.workFolder, appData: paths.appData, program: PROGRAM, force, timeLimitMs })
      .catch((e): BackupResult => {
        console.error("The backup failed:", e);
        return { status: "failed", text: "The backup could not be made. The Table's log says why." };
      })
      .then((result) => {
        console.log(result.text);
        opts.broadcast({ type: "backups", backups: backupInfo() });
        return result;
      })
      .finally(() => {
        backupRunning = null;
      });
    backupRunning = run;
    return run;
  }
  async function atClosing(): Promise<void> {
    try {
      const deadline = Date.now() + SHUTDOWN_LIMIT_MS;
      const wait = (ms: number) => new Promise<void>((r) => void setTimeout(r, Math.max(0, ms)).unref());
      // "Back up now" still running: that one is waited for (within the same limit).
      const alreadyRunning = backupRunning !== null;
      if (backupRunning) await Promise.race([backupRunning, wait(deadline - Date.now())]);
      // The Table quits at the deadline at the latest, even if a slow drive is still being written to.
      if (!backupRunning && Date.now() < deadline) await Promise.race([runBackup(false, deadline - Date.now()), wait(deadline - Date.now())]);
      // Said in the log, so a backup that never finished at closing is not mistaken for one that did.
      if (backupRunning) {
        console.error(
          alreadyRunning
            ? "The backup that was still running when the Table closed did not finish in time: no backup was saved. Let it finish before closing the Table next time."
            : "The backup at closing was not finished in time and was left behind. Press \"Back up now\" while the Table is open to make one.",
        );
      }
    } catch (e) {
      console.error("The backup at closing failed:", e);
    }
  }
  return { folder: backupFolder, info: backupInfo, run: runBackup, atClosing };
}
