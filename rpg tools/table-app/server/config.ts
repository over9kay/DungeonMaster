import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readChosen, type ChosenBooks } from "../shared/books.ts";
import { mergeJsonObject, readJsonObject } from "./jsonFile.ts";

/** The Table's program folder (read-only once installed). Where data goes is decided in paths.ts. */
export const PROGRAM = path.resolve(import.meta.dirname, "..");
/** The program's version, from its package.json ("2.0.0"); null when it cannot be read. */
export const VERSION: string | null = (() => {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(PROGRAM, "package.json"), "utf8")).version;
    return typeof v === "string" ? v : null;
  } catch {
    return null;
  }
})();
export const SKILLS_DIR = path.join(os.homedir(), ".claude", "skills");
export const PORT = 4747;
export const SPEECH_PORT = 4749;
export const SPEECH_DIR = path.join(PROGRAM, "speech");
export const LOCAL_PICTURES_PORT = 4750;
export const LOCAL_PICTURES_DIR = path.join(PROGRAM, "pictures-local");
/**
 * Folders directly in the GM's working folder that are never a saga and never visible to the GM (lower case).
 * On this PC the working folder is the project folder, which also holds "rpg tools" (the program, docs and
 * skill) and "Installer" (the current Setup.exe), beside "Campaigns" and "Rules".
 */
export const TOOLS_FOLDER = "rpg tools";
export const INSTALLER_FOLDER = "installer";

export interface Settings {
  model: string | null;
  sendImmediately: boolean;
  /** Where pictures come from; "claude" means the GM draws them itself. */
  pictures: "auto" | "cloudflare" | "cloudflareFine" | "local" | "chatgpt" | "claude";
  /** The narrator voice chosen for each language (ids as in server/voice/voices.ts). */
  voices: { de: string; en: string };
  /** False when the story's characters should not speak in voices of their own (on unless switched off). */
  characterVoices: boolean;
  /** Which PDF in the rulebooks folder is which book of a game (see server/rulebooks/rulebooks.ts). */
  books: ChosenBooks;
  /** "Invite friends": the email addresses last invited (server/invite.ts). */
  inviteEmails: string[];
}

/** Changes one or more settings in settings.json and leaves the rest of the file as it is. False when nothing was written. */
export function saveSettings(change: Partial<Settings>, file: string): boolean {
  let saved: boolean;
  try {
    saved = mergeJsonObject(file, change);
  } catch (e) {
    console.error("Could not save settings:", e);
    return false;
  }
  // A file someone edited by hand and left with a typo: never overwrite it and lose their settings.
  if (!saved) console.error(`Settings were not saved: ${file} could not be read. Fix or delete it.`);
  return saved;
}

export function loadSettings(file: string): Settings {
  const defaultVoices = { de: "piper:de_DE-karlsson-low", en: "piper:en_GB-alan-medium" };
  const defaults: Settings = { model: null, sendImmediately: false, pictures: "auto", voices: defaultVoices, characterVoices: true, books: {}, inviteEmails: [] };
  // Missing, unreadable or not an object: the defaults.
  const read = readJsonObject(file);
  if (read.status !== "ok") return defaults;
  const raw = read.value as Record<string, any>;
  return {
    model: typeof raw.model === "string" && raw.model.trim() ? raw.model.trim() : null,
    sendImmediately: raw.sendImmediately === true,
    pictures: raw.pictures === "cloudflare" || raw.pictures === "cloudflareFine" || raw.pictures === "local" || raw.pictures === "chatgpt" || raw.pictures === "claude" ? raw.pictures : "auto",
    voices: {
      de: typeof raw.voices?.de === "string" ? raw.voices.de : defaultVoices.de,
      en: typeof raw.voices?.en === "string" ? raw.voices.en : defaultVoices.en,
    },
    characterVoices: raw.characterVoices !== false,
    books: readChosen(raw.books),
    inviteEmails: Array.isArray(raw.inviteEmails) ? raw.inviteEmails.filter((e: unknown): e is string => typeof e === "string").slice(0, 30) : [],
  };
}
