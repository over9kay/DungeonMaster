import fs from "node:fs";
import os from "node:os";
import { PROGRAM } from "../config.ts";
import { AlreadyRunning, acquireInstance, instancePipe } from "../instance.ts";
import { readConfig, readConfigStatus, resolvePaths, type AppPaths } from "../paths.ts";
import { sweepUnfinishedImports } from "../saga/sagaTransfer.ts";
import { startupFolderPlan, welcomeStart, type WelcomeStart } from "../saga/welcome.ts";

export interface OpenFolders {
  paths: AppPaths;
  /** Frees the lock, so that another Table may start. */
  releaseLock: () => void;
  configStatus: ReturnType<typeof readConfigStatus>;
  /** The welcome that comes first on a new PC (or when the campaigns folder cannot be found); null: none. */
  start: WelcomeStart | null;
}

/**
 * Where the program, the Table's own data and the campaigns are (see paths.ts), and the lock that keeps a second
 * Table out: two Tables at once would write the same campaign files. Throws AlreadyRunning when one is running.
 */
export async function openFolders(): Promise<OpenFolders> {
  const paths = resolvePaths({ program: PROGRAM, env: process.env, home: os.homedir() });
  const releaseLock = await acquireInstance(instancePipe(paths.appData));
  if (!releaseLock) throw new AlreadyRunning("The Table is already running on this PC.");
  // A new PC (or a campaigns folder that cannot be found) gets the welcome first; see welcome.ts.
  const configStatus = readConfigStatus(paths.configFile);
  const start = welcomeStart({
    config: readConfig(paths.configFile),
    status: configStatus,
    env: process.env,
    exists: fs.existsSync,
    home: os.homedir(),
    program: PROGRAM,
    appData: paths.appData,
  });
  const plan = startupFolderPlan(start);
  console.log(`Campaigns: ${paths.campaigns}${start ? ` (welcome: ${start.repair ? "the folder cannot be found" : start.step})` : ""}`);
  // The GM's working folder is where Claude files its memory of each evening; the sagas may lie in a folder inside it.
  if (paths.workFolder !== paths.campaigns) console.log(`The GM works in: ${paths.workFolder}`);
  if (paths.rulebooks) console.log(`Rulebooks: ${paths.rulebooks}`);
  console.log(`The Table's own data: ${paths.appData}`);
  if (plan.mkdir) {
    try {
      fs.mkdirSync(paths.workFolder, { recursive: true });
    } catch (e) {
      console.error("Could not make the campaigns folder:", e);
    }
  }
  // A saga import cut off by a crash leaves a hidden folder; it is cleared at every start.
  if (!start) sweepUnfinishedImports(paths.campaigns);
  return { paths, releaseLock, configStatus, start };
}
