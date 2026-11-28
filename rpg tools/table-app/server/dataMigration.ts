import fs from "node:fs";
import path from "node:path";
import { TOOLS_FOLDER } from "./config.ts";
import { readConfig, writeConfig, type AppPaths } from "./paths.ts";

/**
 * One-time move to the data folder: copies what the old layout kept beside the program
 * (settings, keys, Azure usage) and in "rpg tools" (undo copies, deleted campaigns).
 * Never overwrites anything already in the data folder and never removes an original.
 * Returns the names of what was copied.
 */
export function migrateToAppData(paths: AppPaths, legacyRoot: string | null, today: Date = new Date()): string[] {
  const config = readConfig(paths.configFile);
  if (config.migrated) return [];
  fs.mkdirSync(paths.appData, { recursive: true });
  const copied: string[] = [];

  const files: [string, string][] = [
    ["settings.json", paths.settingsFile],
    ["cloudflare.env", paths.cloudflareEnv],
    ["azure.env", paths.azureEnv],
    ["azure-usage.json", paths.azureUsage],
  ];
  for (const [name, to] of files) {
    const from = path.join(paths.program, name);
    if (!fs.existsSync(from) || fs.existsSync(to)) continue;
    fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
    copied.push(name);
  }

  if (legacyRoot) {
    const folders: [string, string][] = [
      ["undo-history", paths.undoHistory],
      ["deleted campaigns", paths.deletedCampaigns],
    ];
    for (const [name, to] of folders) {
      const from = path.join(legacyRoot, TOOLS_FOLDER, name);
      if (!fs.existsSync(from) || fs.existsSync(to)) continue;
      // Copied under a temporary name first, so a copy cut off halfway is never taken for a whole one.
      const partial = `${to}.partial`;
      fs.rmSync(partial, { recursive: true, force: true });
      fs.cpSync(from, partial, { recursive: true, errorOnExist: true, force: false });
      fs.renameSync(partial, to);
      copied.push(name);
    }
  }

  writeConfig(paths.configFile, {
    ...(legacyRoot && !config.campaignsFolder ? { campaignsFolder: legacyRoot } : {}),
    migrated: today.toISOString().slice(0, 10),
  });
  return copied;
}
