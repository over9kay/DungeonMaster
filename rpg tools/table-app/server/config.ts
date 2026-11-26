import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** The app's own folder: <project>/rpg tools/table-app */
export const APP = path.resolve(import.meta.dirname, "..");
/** The project folder that holds the rulebook and the campaign folders. */
export const PROJECT_ROOT = path.resolve(APP, "..", "..");
export const SKILLS_DIR = path.join(os.homedir(), ".claude", "skills");
export const GM_SKILL = "barbarians-of-lemuria-dungeon-master";
export const PORT = 4747;
export const SPEECH_PORT = 4749;
export const SPEECH_DIR = path.join(APP, "speech");
export const LOCAL_PICTURES_PORT = 4750;
export const LOCAL_PICTURES_DIR = path.join(APP, "pictures-local");
/** Folder under PROJECT_ROOT that is never a campaign and never visible to the GM. */
export const TOOLS_FOLDER = "rpg tools";

export interface Settings {
  model: string | null;
  sendImmediately: boolean;
  /** Where pictures are painted: "auto", "cloudflare" or "local". */
  pictures: "auto" | "cloudflare" | "local";
}

/** Changes one or more settings in settings.json and leaves the rest of the file as it is. */
export function saveSettings(change: Partial<Settings>, file = path.join(APP, "settings.json")): void {
  let current: Record<string, unknown> = {};
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    if (raw && typeof raw === "object" && !Array.isArray(raw)) current = raw;
  } catch {
    // missing or unreadable: start from an empty file
  }
  try {
    fs.writeFileSync(file, JSON.stringify({ ...current, ...change }, null, 2) + "\n");
  } catch (e) {
    console.error("Could not save settings:", e);
  }
}

export function loadSettings(file = path.join(APP, "settings.json")): Settings {
  const defaults: Settings = { model: null, sendImmediately: false, pictures: "auto" };
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    return {
      model: typeof raw.model === "string" && raw.model.trim() ? raw.model.trim() : null,
      sendImmediately: raw.sendImmediately === true,
      pictures: raw.pictures === "cloudflare" || raw.pictures === "local" ? raw.pictures : "auto",
    };
  } catch {
    return defaults;
  }
}
