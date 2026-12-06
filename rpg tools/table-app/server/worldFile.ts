import fs from "node:fs";
import path from "node:path";

// A campaign may have a world.md in its folder: the world as the table made it up (a game without a world of its
// own writes it down in its first evening). It is the players' to read: the Game Master writes nothing there that
// the players may not know. The Table shows it behind a button and never changes it.

export const WORLD_FILE = "world.md";
/** How much of it is shown: more than this is cut, with a line that says so. */
export const WORLD_MAX = 60_000;
export const WORLD_CUT = "\n\n*(The file goes on: this is its beginning.)*";

/** The campaign's world.md as written, or null when there is none (or nothing in it). */
export function readWorld(campaignDir: string): string | null {
  let text: string;
  try {
    text = fs.readFileSync(path.join(campaignDir, WORLD_FILE), "utf8");
  } catch {
    return null;
  }
  text = text.replace(/^﻿/, "").trim();
  if (!text) return null;
  return text.length > WORLD_MAX ? text.slice(0, WORLD_MAX) + WORLD_CUT : text;
}
