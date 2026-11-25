import { expect, test } from "vitest";
import { ALLOWED_TOOLS, isPathAllowed, makeCanUseTool, makePreToolUseHook } from "../server/permissions.ts";

const ROOT = "C:\\AIProjects\\BarbariansOfLemuria";
const SK = "C:\\Users\\Admin\\.claude\\skills";
const opts = { signal: new AbortController().signal } as any;

test("the allowed tools are exactly the seven from the design", () => {
  expect([...ALLOWED_TOOLS].sort()).toEqual(
    ["Edit", "Glob", "Grep", "Read", "Skill", "Write", "mcp__table__roll_dice"].sort(),
  );
});

test("campaign files are readable and writable", () => {
  expect(isPathAllowed("Write", ROOT + "\\The Dreamwine of Urceb\\party.md", ROOT, SK)).toBe(true);
  expect(isPathAllowed("Read", "The Dreamwine of Urceb/chronicle.md", ROOT, SK)).toBe(true);
  expect(isPathAllowed("Read", ROOT + "\\rulebook.pdf", ROOT, SK)).toBe(true);
});

test("the app's own folder is off limits", () => {
  expect(isPathAllowed("Read", ROOT + "\\rpg tools\\table-app\\settings.json", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Glob", ROOT + "\\rpg tools", ROOT, SK)).toBe(false);
});

test("outside the project is off limits, including .. escapes and case tricks", () => {
  expect(isPathAllowed("Read", "C:\\Windows\\win.ini", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Write", ROOT + "\\..\\other\\x.md", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Write", "c:\\aiprojects\\barbariansoflemuria\\RPG TOOLS\\x", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Read", "C:\\AIProjects\\BarbariansOfLemuriaEvil\\x.md", ROOT, SK)).toBe(false);
});

test("skill folder is readable but not writable", () => {
  expect(isPathAllowed("Read", SK + "\\barbarians-of-lemuria-dungeon-master\\SKILL.md", ROOT, SK)).toBe(true);
  expect(isPathAllowed("Edit", SK + "\\barbarians-of-lemuria-dungeon-master\\SKILL.md", ROOT, SK)).toBe(false);
});

test("canUseTool denies tools that are not on the list", async () => {
  const can = makeCanUseTool(ROOT, SK);
  expect(await can("Bash", { command: "dir" }, opts)).toEqual({ behavior: "deny", message: "Not available at the table." });
  expect(await can("WebFetch", { url: "https://example.com" }, opts)).toMatchObject({ behavior: "deny" });
});

test("canUseTool allows the skill and the dice", async () => {
  const can = makeCanUseTool(ROOT, SK);
  expect(await can("Skill", { skill: "barbarians-of-lemuria-dungeon-master" }, opts)).toMatchObject({ behavior: "allow" });
  expect(await can("mcp__table__roll_dice", { count: 2, sides: 6 }, opts)).toMatchObject({ behavior: "allow" });
});

test("canUseTool checks the path of file tools", async () => {
  const can = makeCanUseTool(ROOT, SK);
  expect(await can("Write", { file_path: ROOT + "\\Saga\\party.md", content: "x" }, opts)).toMatchObject({ behavior: "allow" });
  expect(await can("Write", { file_path: "C:\\Windows\\x.txt", content: "x" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: ROOT + "\\rpg tools\\table-app\\server\\gm.ts" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "x", path: "C:\\Users" }, opts)).toMatchObject({ behavior: "deny" });
});

test("the pre-tool hook denies with a reason and allows explicitly", async () => {
  const hook = makePreToolUseHook(ROOT, SK);
  const call = (tool_name: string, tool_input: Record<string, unknown>) =>
    hook({ hook_event_name: "PreToolUse", tool_name, tool_input } as any, undefined, opts);
  expect(await call("Read", { file_path: ROOT + "\\rpg tools\\table-app\\settings.json" })).toEqual({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "Not available at the table." },
  });
  expect(await call("Bash", { command: "dir" })).toMatchObject({ hookSpecificOutput: { permissionDecision: "deny" } });
  expect(await call("Write", { file_path: ROOT + "\\Saga\\party.md", content: "x" })).toEqual({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" },
  });
  expect(await call("mcp__table__roll_dice", { count: 2, sides: 6 })).toMatchObject({ hookSpecificOutput: { permissionDecision: "allow" } });
});

test("search tools without a path search the project root and are allowed", async () => {
  const can = makeCanUseTool(ROOT, SK);
  expect(await can("Glob", { pattern: "**/*.md" }, opts)).toMatchObject({ behavior: "allow" });
});
