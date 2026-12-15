import fs from "node:fs";
import path from "node:path";
import { WORLD_FILE } from "../saga/worldFile.ts";
import type { Table } from "../table.ts";

/**
 * Watches the active campaign's party.md so sheets and lane numbers stay live, and its world.md so the players read
 * it as the Game Master last wrote it. Returns what stops the watching.
 */
export function watchCampaignFiles(table: Table): () => void {
  const watching = [
    { name: "party.md", file: "", stamp: 0, changed: () => table.onPartyFileChanged() },
    { name: WORLD_FILE, file: "", stamp: 0, changed: () => table.onWorldFileChanged() },
  ];
  const watcher = setInterval(() => {
    const dir = table.campaignDir;
    for (const w of watching) {
      if (!dir) {
        w.file = "";
        continue;
      }
      const file = path.join(dir, w.name);
      let stamp = 0;
      try {
        stamp = fs.statSync(file).mtimeMs;
      } catch {
        stamp = 0;
      }
      if (file !== w.file) {
        w.file = file;
        w.stamp = stamp;
        continue;
      }
      if (stamp !== w.stamp) {
        w.stamp = stamp;
        w.changed();
      }
    }
  }, 400);
  return () => clearInterval(watcher);
}
