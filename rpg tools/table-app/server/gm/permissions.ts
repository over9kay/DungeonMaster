import fs from "node:fs";
import type { CanUseTool, HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { CLAUDE_NAMES } from "../saga/campaigns.ts";
import { INSTALLER_FOLDER, TOOLS_FOLDER } from "../config.ts";
import { UNDONE_FILE } from "../saga/history.ts";
import { FIGHT_FILE } from "../table/fightBoard.ts";
import { CAST_FILE } from "../voice/cast.ts";
import { CAMPAIGN_FILE } from "../systems/campaignFile.ts";
import { joinPath, resolveFrom, rulesOf } from "../pathRules.ts";

/** Built-in tools the GM may use. */
export const BUILTIN_TOOLS = ["Skill", "Read", "Write", "Edit", "Glob", "Grep"];
/** Everything the GM may use: the built-ins plus the table's own dice. */
export const ALLOWED_TOOLS = [...BUILTIN_TOOLS, "mcp__table__roll_dice", "mcp__table__set_sound", "mcp__table__paint", "mcp__table__describe_hero", "mcp__table__draw_map", "mcp__table__update_map", "mcp__table__draw_inventory", "mcp__table__draw_picture", "mcp__table__start_fight", "mcp__table__update_fight", "mcp__table__end_fight"];

/** Folders directly under the working folder that the GM may never touch, even if a campaign were ever placed there. */
const PRIVATE_FOLDERS = [TOOLS_FOLDER, INSTALLER_FOLDER, ".claude", ".git"];
const FILE_TOOLS = new Set(["Read", "Write", "Edit"]);
const SEARCH_TOOLS = new Set(["Glob", "Grep"]);
const WRITE_TOOLS = new Set(["Write", "Edit"]);
const DENIED = "Not available at the table.";
/**
 * Names an AI would take for its own instructions or settings: Claude's, and those of Google's Antigravity (which
 * reads AGENTS.md and GEMINI.md, and keeps its settings in .agents and .gemini). The GM never writes one in a saga.
 */
const AGENT_NAMES = [...CLAUDE_NAMES, "agents.md", "gemini.md", ".agents", ".gemini"];
/** The refusal that says how to search. With the Table's own instructions there is no skill, so none is named. */
const searchNeedsFolder = (access: GmAccess) =>
  `Not available at the table. Search inside one folder: pass \`path\` set to the campaign folder${access.noSkills ? "" : " (or the skill's folder)"}${access.readOnlyDirs?.length ? " (or a rulebook's folder)" : ""}, and keep the pattern inside it.`;

// Paths follow Windows' rules (pathRules.ts): on Windows, path.win32 for every path.

/**
 * What the GM may touch during one evening. It works in `workFolder` (where relative paths start), but that
 * folder as such is closed to it: it may read and write the one campaign being played, and read the skills
 * and the rulebooks. Everything else, the other campaigns included, is off limits.
 */
export interface GmAccess {
  /** The GM's working folder (its cwd). */
  workFolder: string;
  /** The folder of the campaign being played (a full path): the only place the GM may write. */
  campaignDir: string;
  /** Where the GM's instructions lie, read only: Claude's skills folder, or the pack of the game being played. */
  skillsDir: string;
  /** True when the GM's instructions are handed to it by the Table: then no skill may be loaded. */
  noSkills?: boolean;
  /** More folders the GM may read and never write: the page folders of the rulebooks at hand, and nothing else (a refused search names them as rulebooks). */
  readOnlyDirs?: string[];
  /** Folders the GM may never touch even when they lie inside the campaign (the Table's program and data). */
  privateDirs?: string[];
}

// Windows takes two names for one when they differ only in the case of their letters, but by a table of its own:
// JavaScript's lower case makes a few look-alike letters equal that Windows keeps apart (the Kelvin sign and K), and
// may keep apart what Windows makes equal. So a name is compared in two ways. Where the answer opens something, only
// the plain letters a-z are compared without their case (surely one name to Windows). Where the answer closes
// something, any folding that makes the names equal counts (possibly one name to Windows).
const plainFold = (s: string) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());
const sameName = (a: string, b: string) => plainFold(a) === plainFold(b);
const maybeSameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase() || a.toUpperCase() === b.toUpperCase();

const segments = (p: string) => {
  const rules = rulesOf(p);
  return rules.resolve(p).split(rules.sep).filter((name) => name !== "");
};
function under(child: string, parent: string, same: (a: string, b: string) => boolean): boolean {
  const c = segments(child);
  const p = segments(parent);
  return p.length <= c.length && p.every((name, i) => same(name, c[i]));
}

/** True when child is surely the same folder as parent or somewhere inside it: the test for what is open. */
function isInside(child: string, parent: string): boolean {
  return under(child, parent, sameName);
}

/** True when Windows might take child for parent or for something inside it: the test for what is closed. */
function mayBeInside(child: string, parent: string): boolean {
  return under(child, parent, maybeSameName);
}

/** True when the file's own name might be this one to Windows (the name is given in lower case). */
const mayBeNamed = (p: string, name: string) => maybeSameName(rulesOf(p).basename(p), name);

/**
 * The path as the disk really knows it: links, junctions and 8.3 short names resolved for the
 * part that exists, with the not-yet-existing rest appended.
 */
function canonical(p: string): string {
  const rules = rulesOf(p);
  let existing = p;
  const rest: string[] = [];
  for (;;) {
    try {
      return joinPath(fs.realpathSync.native(existing), ...rest);
    } catch {
      const parent = rules.dirname(existing);
      if (parent === existing) return p;
      rest.unshift(rules.basename(existing));
      existing = parent;
    }
  }
}

/** Inside `dir` and in none of the folders that are always closed. */
function insideOpen(p: string, dir: string, workFolder: string, privateDirs: string[]): boolean {
  if (!isInside(p, dir)) return false;
  if (PRIVATE_FOLDERS.some((name) => mayBeInside(p, joinPath(workFolder, name)))) return false;
  if (privateDirs.some((d) => mayBeInside(p, d))) return false;
  // An 8.3 short name (RPGTOO~1) is another spelling of a folder; never trust one.
  return !rulesOf(dir).relative(dir, p).split(/[\\/]/).some((segment) => /~\d/.test(segment));
}

export function isPathAllowed(toolName: string, filePath: string, access: GmAccess): boolean {
  // No network shares or device paths.
  if (/^[\\/]{2}/.test(filePath)) return false;
  const privateDirs = access.privateDirs ?? [];
  const rules = rulesOf(access.workFolder);
  const resolved = resolveFrom(access.workFolder, filePath);
  // Windows opens `name.` and `name ` as `name`, and `name:stream` as a part of `name`: other spellings of a file
  // or folder that the checks below know by its name. None of them is ever needed.
  const afterDrive = resolved.slice(rules.parse(resolved).root.length);
  if (afterDrive.includes(":") || afterDrive.split(/[\\/]/).some((segment) => /[. ]$/.test(segment))) return false;
  const real = canonical(resolved);
  // Both the path as written and the path as the disk resolves it must be allowed.
  // What the players undid did not happen: the GM may neither read nor change that record.
  // A file of the Table's own is closed under its name, and so is any path that runs through that name inside the
  // campaign: a folder made where the file belongs would stand in its way for good.
  const below = [rules.relative(access.campaignDir, resolved), rules.relative(canonical(access.campaignDir), real)];
  const tableFile = (name: string) => [resolved, real].some((p) => mayBeNamed(p, name)) || below.some((rel) => rel.split(/[\\/]/).some((segment) => maybeSameName(segment, name)));
  if ((FILE_TOOLS.has(toolName) || SEARCH_TOOLS.has(toolName)) && tableFile(UNDONE_FILE)) return false;
  // The fight on screen is changed only through the fight tools, which check every change; the GM may read it.
  if (WRITE_TOOLS.has(toolName) && tableFile(FIGHT_FILE)) return false;
  // The characters' voices are the players' and the Table's; the GM only labels who speaks.
  if (WRITE_TOOLS.has(toolName) && tableFile(CAST_FILE)) return false;
  // Which game the campaign is played with is the Table's to say, set once when the campaign is made.
  if (WRITE_TOOLS.has(toolName) && tableFile(CAMPAIGN_FILE)) return false;
  const realWork = canonical(access.workFolder);
  const realPrivate = privateDirs.map(canonical);
  const within = (dir: string) => insideOpen(resolved, dir, access.workFolder, privateDirs) && insideOpen(real, canonical(dir), realWork, realPrivate);
  // The campaign must not be the working folder itself, or the whole of it would be open.
  const inCampaign = !mayBeInside(access.workFolder, access.campaignDir) && within(access.campaignDir);
  if (WRITE_TOOLS.has(toolName)) {
    // Files Claude would take for its own instructions or settings are never part of a saga (a saga file refuses
    // them too): a GM talked into writing one would be steered by it on every later evening.
    const planted = below.some((rel) =>
      rel.split(/[\\/]/).some((segment) => AGENT_NAMES.some((name) => maybeSameName(segment, name))),
    );
    return inCampaign && !planted;
  }
  if (toolName === "Read" || SEARCH_TOOLS.has(toolName)) {
    return inCampaign || (isInside(resolved, access.skillsDir) && isInside(real, canonical(access.skillsDir))) || (access.readOnlyDirs ?? []).some(within);
  }
  return false;
}

/** A file pattern that stays inside the folder it is applied to. */
function isContainedPattern(pattern: unknown): boolean {
  if (pattern === undefined || pattern === null) return true;
  if (typeof pattern !== "string") return false;
  return !pattern.includes("..") && !pattern.includes("~") && !/^([a-zA-Z]:|[\\/])/.test(pattern.trim());
}

/**
 * The one decision. Returns null when the call may go ahead, otherwise the reason it may not. Used for Claude's own
 * tools and for the Table's file tools that another AI is given (tools/fileTools.ts), under the same names.
 */
export function denyReason(toolName: string, input: Record<string, unknown>, access: GmAccess): string | null {
  if (!ALLOWED_TOOLS.includes(toolName)) return DENIED;
  if (toolName === "Skill" && access.noSkills) return DENIED;
  if (FILE_TOOLS.has(toolName)) {
    const target = input.file_path;
    if (typeof target !== "string" || target.length === 0) return DENIED;
    return isPathAllowed(toolName, target, access) ? null : DENIED;
  }
  if (SEARCH_TOOLS.has(toolName)) {
    // A search from the working folder would sweep every campaign and the private folders too, so a folder must be named.
    const target = input.path;
    if (typeof target !== "string" || target.length === 0) return searchNeedsFolder(access);
    if (!isPathAllowed(toolName, target, access)) {
      // The working folder, or a folder around the campaign (the sagas' own folder) or around a rulebook's pages:
      // the GM meant well and only named too much. It is told which folder to name; anything else gets the plain refusal.
      const named = resolveFrom(access.workFolder, target);
      const around = [named, canonical(named)].some((p) => mayBeInside(access.campaignDir, p) || (access.readOnlyDirs ?? []).some((d) => mayBeInside(d, p)));
      return around ? searchNeedsFolder(access) : DENIED;
    }
    const filePattern = toolName === "Glob" ? input.pattern : input.glob;
    return isContainedPattern(filePattern) ? null : searchNeedsFolder(access);
  }
  return null;
}

/** Permission callback for the Agent SDK. Only consulted for calls nothing else has decided. */
export function makeCanUseTool(access: GmAccess): CanUseTool {
  return async (toolName, input) => {
    const reason = denyReason(toolName, input, access);
    return reason === null ? { behavior: "allow", updatedInput: input } : { behavior: "deny", message: reason };
  };
}

/**
 * PreToolUse hook: the real gate. It runs before every tool call, including ones that
 * allowedTools would auto-approve without asking canUseTool.
 */
export function makePreToolUseHook(access: GmAccess): HookCallback {
  return async (input) => {
    const call = input as { tool_name?: string; tool_input?: unknown };
    const toolInput = (call.tool_input && typeof call.tool_input === "object" ? call.tool_input : {}) as Record<string, unknown>;
    const reason = denyReason(String(call.tool_name ?? ""), toolInput, access);
    return reason === null
      ? { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" } }
      : { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } };
  };
}
