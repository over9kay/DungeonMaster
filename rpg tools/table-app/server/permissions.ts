import path from "node:path";
import type { CanUseTool, HookCallback } from "@anthropic-ai/claude-agent-sdk";

/** Built-in tools the GM may use. */
export const BUILTIN_TOOLS = ["Skill", "Read", "Write", "Edit", "Glob", "Grep"];
/** Everything the GM may use: the built-ins plus the table's own dice. */
export const ALLOWED_TOOLS = [...BUILTIN_TOOLS, "mcp__table__roll_dice"];

const TOOLS_FOLDER = "rpg tools";
const READ_TOOLS = new Set(["Read", "Glob", "Grep"]);
const WRITE_TOOLS = new Set(["Write", "Edit"]);
const DENIED = "Not available at the table.";

/** True when child is the same folder as parent or somewhere inside it (case-insensitive, Windows rules). */
function isInside(child: string, parent: string): boolean {
  const rel = path.win32.relative(parent.toLowerCase(), child.toLowerCase());
  return rel === "" || (!rel.startsWith("..") && !path.win32.isAbsolute(rel));
}

export function isPathAllowed(toolName: string, filePath: string, projectRoot: string, skillsDir: string): boolean {
  const resolved = path.win32.resolve(projectRoot, filePath);
  const inProject = isInside(resolved, projectRoot) && !isInside(resolved, path.win32.join(projectRoot, TOOLS_FOLDER));
  if (WRITE_TOOLS.has(toolName)) return inProject;
  if (READ_TOOLS.has(toolName)) return inProject || isInside(resolved, skillsDir);
  return false;
}

/** The one decision: only the allowed tools, and file tools only inside the project. */
function isCallAllowed(toolName: string, input: Record<string, unknown>, projectRoot: string, skillsDir: string): boolean {
  if (!ALLOWED_TOOLS.includes(toolName)) return false;
  if (READ_TOOLS.has(toolName) || WRITE_TOOLS.has(toolName)) {
    const given = input.file_path ?? input.path;
    const target = typeof given === "string" && given.length > 0 ? given : projectRoot;
    return isPathAllowed(toolName, target, projectRoot, skillsDir);
  }
  return true;
}

/** Permission callback for the Agent SDK. Only consulted for calls nothing else has decided. */
export function makeCanUseTool(projectRoot: string, skillsDir: string): CanUseTool {
  return async (toolName, input) =>
    isCallAllowed(toolName, input, projectRoot, skillsDir)
      ? { behavior: "allow", updatedInput: input }
      : { behavior: "deny", message: DENIED };
}

/**
 * PreToolUse hook: the real gate. It runs before every tool call, including ones that
 * allowedTools would auto-approve without asking canUseTool.
 */
export function makePreToolUseHook(projectRoot: string, skillsDir: string): HookCallback {
  return async (input) => {
    const call = input as { tool_name?: string; tool_input?: unknown };
    const toolInput = (call.tool_input && typeof call.tool_input === "object" ? call.tool_input : {}) as Record<string, unknown>;
    const allowed = isCallAllowed(String(call.tool_name ?? ""), toolInput, projectRoot, skillsDir);
    return allowed
      ? { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" } }
      : { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: DENIED } };
  };
}
