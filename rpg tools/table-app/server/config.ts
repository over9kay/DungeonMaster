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
  /** Where pictures come from; "claude" means the GM draws them itself. */
  pictures: "auto" | "cloudflare" | "cloudflareFine" | "local" | "chatgpt" | "claude";
  /** The narrator voice chosen for each language (ids as in server/voices.ts). */
  voices: { de: string; en: string };
}

/** Changes one or more settings in settings.json and leaves the rest of the file as it is. */
export function saveSettings(change: Partial<Settings>, file = path.join(APP, "settings.json")): void {
  let current: Record<string, unknown> = {};
  if (fs.existsSync(file)) {
    try {
      const raw = JSON.parse(readText(file));
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("not a settings object");
      current = raw;
    } catch {
      // A file someone edited by hand and left with a typo: never overwrite it and lose their settings.
      console.error(`Settings were not saved: ${file} could not be read. Fix or delete it.`);
      return;
    }
  }
  try {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ ...current, ...change }, null, 2) + "\n");
    fs.renameSync(tmp, file);
  } catch (e) {
    console.error("Could not save settings:", e);
  }
}

/** Reads a text file, without the invisible mark Notepad may put at its start. */
function readText(file: string): string {
  return fs.readFileSync(file, "utf8").replace(/^﻿/, "");
}

export function loadSettings(file = path.join(APP, "settings.json")): Settings {
  const defaultVoices = { de: "piper:de_DE-karlsson-low", en: "piper:en_GB-alan-medium" };
  const defaults: Settings = { model: null, sendImmediately: false, pictures: "auto", voices: defaultVoices };
  try {
    const raw = JSON.parse(readText(file));
    return {
      model: typeof raw.model === "string" && raw.model.trim() ? raw.model.trim() : null,
      sendImmediately: raw.sendImmediately === true,
      pictures: raw.pictures === "cloudflare" || raw.pictures === "cloudflareFine" || raw.pictures === "local" || raw.pictures === "chatgpt" || raw.pictures === "claude" ? raw.pictures : "auto",
      voices: {
        de: typeof raw.voices?.de === "string" ? raw.voices.de : defaultVoices.de,
        en: typeof raw.voices?.en === "string" ? raw.voices.en : defaultVoices.en,
      },
    };
  } catch {
    return defaults;
  }
}
