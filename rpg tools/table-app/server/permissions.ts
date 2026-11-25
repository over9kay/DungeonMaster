import path from "node:path";
import type { CanUseTool } from "@anthropic-ai/claude-agent-sdk";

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

/** Permission callback for the Agent SDK: only the allowed tools, and file tools only inside the project. */
export function makeCanUseTool(projectRoot: string, skillsDir: string): CanUseTool {
  return async (toolName, input) => {
    if (!ALLOWED_TOOLS.includes(toolName)) return { behavior: "deny", message: DENIED };
    if (READ_TOOLS.has(toolName) || WRITE_TOOLS.has(toolName)) {
      const given = input.file_path ?? input.path;
      const target = typeof given === "string" && given.length > 0 ? given : projectRoot;
      if (!isPathAllowed(toolName, target, projectRoot, skillsDir)) return { behavior: "deny", message: DENIED };
    }
    return { behavior: "allow", updatedInput: input };
  };
}
