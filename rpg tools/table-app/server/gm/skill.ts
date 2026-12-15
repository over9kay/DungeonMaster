import fs from "node:fs";
import path from "node:path";

/** The single skill for Barbarians of Lemuria, from before the games became packs. */
export const LEGACY_SKILL = "barbarians-of-lemuria-dungeon-master";
/** The skill for every game: a core, with one pack per game beside it. */
export const CORE_SKILL = "tabletop-game-master";

/** Where the Game Master's instructions come from this evening. */
export type GmSkillSource =
  /**
   * The Table's own skill folder holds the core for every game. Its text and the pack's are handed to the GM
   * directly, so the GM and the screen always go by the same pack; Claude's installed skills play no part.
   */
  | { from: "core"; text: string }
  /** The Table's folder still holds the single Lemuria skill, and that skill is installed for Claude on this PC: the GM loads it itself. */
  | { from: "installed" }
  /** The single Lemuria skill, not installed: the Table's copy of its text is handed to the GM directly. */
  | { from: "backup"; text: string }
  | { from: "none" };

interface SkillFile {
  /** The name in the few lines at the top, between "---". */
  name: string | null;
  body: string;
}

function readSkill(file: string): SkillFile | null {
  try {
    const text = fs.readFileSync(file, "utf8").replace(/^﻿/, "");
    const front = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
    // The few lines at the top between "---" are for Claude's skill list, not instructions.
    const body = text.slice(front ? front[0].length : 0).trim();
    if (body.length <= 200) return null;
    // The name may stand in quotes or have a comment after it: both are fine for Claude's skill list.
    return { name: front ? (/^name:[ \t]*["']?([^\s"'#]+)["']?[ \t]*(?:#.*)?$/m.exec(front[1])?.[1] ?? null) : null, body };
  } catch {
    return null;
  }
}

/**
 * Looks at the Table's own skill folder first. When that holds the core for every game, the core is used. While it
 * still holds the single Lemuria skill, things are as they always were: the skill installed for Claude is preferred,
 * and the Table's copy stands in when it is not installed. Called at the start of every evening, so a change needs
 * no restart.
 */
export function findGmSkill(skillsDir: string, skillDir: string): GmSkillSource {
  const own = readSkill(path.join(skillDir, "SKILL.md"));
  if (own?.name === CORE_SKILL) return { from: "core", text: own.body };
  if (readSkill(path.join(skillsDir, LEGACY_SKILL, "SKILL.md")) !== null) return { from: "installed" };
  return own !== null ? { from: "backup", text: own.body } : { from: "none" };
}
