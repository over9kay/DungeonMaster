import fs from "node:fs";
import path from "node:path";
import type { CanUseTool, HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { INSTALLER_FOLDER, TOOLS_FOLDER } from "./config.ts";
import { UNDONE_FILE } from "./history.ts";
import { FIGHT_FILE } from "./fightBoard.ts";
import { CAST_FILE } from "./cast.ts";

/** Built-in tools the GM may use. */
export const BUILTIN_TOOLS = ["Skill", "Read", "Write", "Edit", "Glob", "Grep"];
/** Everything the GM may use: the built-ins plus the table's own dice. */
export const ALLOWED_TOOLS = [...BUILTIN_TOOLS, "mcp__table__roll_dice", "mcp__table__set_sound", "mcp__table__paint", "mcp__table__describe_hero", "mcp__table__draw_map", "mcp__table__update_map", "mcp__table__draw_inventory", "mcp__table__draw_picture", "mcp__table__start_fight", "mcp__table__update_fight", "mcp__table__end_fight"];

/** Folders directly under the project root that the GM may never touch. */
const PRIVATE_FOLDERS = [TOOLS_FOLDER, INSTALLER_FOLDER, ".claude"];
const FILE_TOOLS = new Set(["Read", "Write", "Edit"]);
const SEARCH_TOOLS = new Set(["Glob", "Grep"]);
const WRITE_TOOLS = new Set(["Write", "Edit"]);
const DENIED = "Not available at the table.";
const SEARCH_NEEDS_FOLDER =
  "Not available at the table. Search inside one folder: pass `path` set to the campaign folder (or the skill's folder), and keep the pattern inside it.";

const win = path.win32;

/** True when child is the same folder as parent or somewhere inside it (case-insensitive, Windows rules). */
function isInside(child: string, parent: string): boolean {
  const rel = win.relative(parent.toLowerCase(), child.toLowerCase());
  return rel === "" || (!rel.startsWith("..") && !win.isAbsolute(rel));
}

/**
 * The path as the disk really knows it: links, junctions and 8.3 short names resolved for the
 * part that exists, with the not-yet-existing rest appended.
 */
function canonical(p: string): string {
  let existing = p;
  const rest: string[] = [];
  for (;;) {
    try {
      return win.join(fs.realpathSync.native(existing), ...rest);
    } catch {
      const parent = win.dirname(existing);
      if (parent === existing) return p;
      rest.unshift(win.basename(existing));
      existing = parent;
    }
  }
}

function insideProject(p: string, root: string, privateDirs: string[]): boolean {
  if (!isInside(p, root)) return false;
  if (PRIVATE_FOLDERS.some((name) => isInside(p, win.join(root, name)))) return false;
  if (privateDirs.some((dir) => isInside(p, dir))) return false;
  // An 8.3 short name (RPGTOO~1) is another spelling of a folder; never trust one.
  return !win.relative(root, p).split(/[\\/]/).some((segment) => /~\d/.test(segment));
}

export function isPathAllowed(toolName: string, filePath: string, projectRoot: string, skillsDir: string, privateDirs: string[] = []): boolean {
  // No network shares or device paths.
  if (/^[\\/]{2}/.test(filePath)) return false;
  const resolved = win.resolve(projectRoot, filePath);
  const real = canonical(resolved);
  // Both the path as written and the path as the disk resolves it must be allowed.
  // What the players undid did not happen: the GM may neither read nor change that record.
  if (FILE_TOOLS.has(toolName) && [resolved, real].some((p) => win.basename(p).toLowerCase() === UNDONE_FILE)) return false;
  // The fight on screen is changed only through the fight tools, which check every change; the GM may read it.
  if (WRITE_TOOLS.has(toolName) && [resolved, real].some((p) => win.basename(p).toLowerCase() === FIGHT_FILE)) return false;
  // The characters' voices are the players' and the Table's; the GM only labels who speaks.
  if (WRITE_TOOLS.has(toolName) && [resolved, real].some((p) => win.basename(p).toLowerCase() === CAST_FILE)) return false;
  const inProject = insideProject(resolved, projectRoot, privateDirs) && insideProject(real, canonical(projectRoot), privateDirs.map(canonical));
  if (WRITE_TOOLS.has(toolName)) return inProject;
  if (toolName === "Read" || SEARCH_TOOLS.has(toolName)) {
    return inProject || (isInside(resolved, skillsDir) && isInside(real, canonical(skillsDir)));
  }
  return false;
}

/** A file pattern that stays inside the folder it is applied to. */
function isContainedPattern(pattern: unknown): boolean {
  if (pattern === undefined || pattern === null) return true;
  if (typeof pattern !== "string") return false;
  return !pattern.includes("..") && !pattern.includes("~") && !/^([a-zA-Z]:|[\\/])/.test(pattern.trim());
}

/** The one decision. Returns null when the call may go ahead, otherwise the reason it may not. */
function denyReason(toolName: string, input: Record<string, unknown>, projectRoot: string, skillsDir: string, privateDirs: string[]): string | null {
  if (!ALLOWED_TOOLS.includes(toolName)) return DENIED;
  if (FILE_TOOLS.has(toolName)) {
    const target = input.file_path;
    if (typeof target !== "string" || target.length === 0) return DENIED;
    return isPathAllowed(toolName, target, projectRoot, skillsDir, privateDirs) ? null : DENIED;
  }
  if (SEARCH_TOOLS.has(toolName)) {
    // A search from the project root would sweep the private folders too, so a folder must be named.
    const target = input.path;
    if (typeof target !== "string" || target.length === 0) return SEARCH_NEEDS_FOLDER;
    if (!isPathAllowed(toolName, target, projectRoot, skillsDir, privateDirs)) return DENIED;
    if (win.relative(canonical(projectRoot).toLowerCase(), canonical(win.resolve(projectRoot, target)).toLowerCase()) === "") {
      return SEARCH_NEEDS_FOLDER;
    }
    const filePattern = toolName === "Glob" ? input.pattern : input.glob;
    return isContainedPattern(filePattern) ? null : SEARCH_NEEDS_FOLDER;
  }
  return null;
}

/** Permission callback for the Agent SDK. Only consulted for calls nothing else has decided. */
export function makeCanUseTool(projectRoot: string, skillsDir: string, privateDirs: string[] = []): CanUseTool {
  return async (toolName, input) => {
    const reason = denyReason(toolName, input, projectRoot, skillsDir, privateDirs);
    return reason === null ? { behavior: "allow", updatedInput: input } : { behavior: "deny", message: reason };
  };
}

/**
 * PreToolUse hook: the real gate. It runs before every tool call, including ones that
 * allowedTools would auto-approve without asking canUseTool.
 */
export function makePreToolUseHook(projectRoot: string, skillsDir: string, privateDirs: string[] = []): HookCallback {
  return async (input) => {
    const call = input as { tool_name?: string; tool_input?: unknown };
    const toolInput = (call.tool_input && typeof call.tool_input === "object" ? call.tool_input : {}) as Record<string, unknown>;
    const reason = denyReason(String(call.tool_name ?? ""), toolInput, projectRoot, skillsDir, privateDirs);
    return reason === null
      ? { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" } }
      : { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } };
  };
}
