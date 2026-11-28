import fs from "node:fs";
import path from "node:path";

export const GM_SKILL = "barbarians-of-lemuria-dungeon-master";

/** Where the Game Master's instructions come from this evening. */
export type GmSkillSource =
  /** The skill is installed for Claude on this PC: the GM loads it itself. */
  | { from: "installed" }
  /** Not installed: the backup copy's text is handed to the GM directly. */
  | { from: "backup"; text: string }
  | { from: "none" };

function readSkill(file: string): string | null {
  try {
    const text = fs.readFileSync(file, "utf8").replace(/^﻿/, "");
    // The few lines at the top between "---" are for Claude's skill list, not instructions.
    const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
    return body.length > 200 ? body : null;
  } catch {
    return null;
  }
}

/**
 * Looks for the installed GM skill first and for the backup copy second. Called at the start
 * of every evening, so installing or removing the skill needs no restart.
 */
export function findGmSkill(skillsDir: string, backupDir: string): GmSkillSource {
  if (readSkill(path.join(skillsDir, GM_SKILL, "SKILL.md")) !== null) return { from: "installed" };
  const text = readSkill(path.join(backupDir, "SKILL.md"));
  return text !== null ? { from: "backup", text } : { from: "none" };
}
