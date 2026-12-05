import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { ALLOWED_TOOLS, isPathAllowed, makeCanUseTool, makePreToolUseHook } from "../server/permissions.ts";

const ROOT = "C:\\AIProjects\\BarbariansOfLemuria";
const SK = "C:\\Users\\Admin\\.claude\\skills";
const opts = { signal: new AbortController().signal } as any;

test("the allowed tools are exactly the file tools, the skill and the table's own tools", () => {
  expect([...ALLOWED_TOOLS].sort()).toEqual(
    ["Edit", "Glob", "Grep", "Read", "Skill", "Write", "mcp__table__roll_dice", "mcp__table__set_sound", "mcp__table__paint", "mcp__table__describe_hero", "mcp__table__draw_map", "mcp__table__update_map", "mcp__table__draw_inventory", "mcp__table__draw_picture", "mcp__table__start_fight", "mcp__table__update_fight", "mcp__table__end_fight"].sort(),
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

test("the GM may read fight.json but never write it: the fight tools change it", () => {
  const fight = ROOT + "\\The Dreamwine of Urceb\\fight.json";
  expect(isPathAllowed("Read", fight, ROOT, SK)).toBe(true);
  expect(isPathAllowed("Write", fight, ROOT, SK)).toBe(false);
  expect(isPathAllowed("Edit", fight, ROOT, SK)).toBe(false);
  expect(isPathAllowed("Edit", "The Dreamwine of Urceb/FIGHT.JSON", ROOT, SK)).toBe(false);
  // Other JSON files of the campaign stay the GM's.
  expect(isPathAllowed("Write", ROOT + "\\The Dreamwine of Urceb\\npcs.json", ROOT, SK)).toBe(true);
});

test("the GM may never write cast.json: the players and the Table choose the characters' voices", () => {
  const cast = ROOT + "\\The Dreamwine of Urceb\\cast.json";
  expect(isPathAllowed("Read", cast, ROOT, SK)).toBe(true);
  expect(isPathAllowed("Write", cast, ROOT, SK)).toBe(false);
  expect(isPathAllowed("Edit", cast, ROOT, SK)).toBe(false);
  expect(isPathAllowed("Edit", "The Dreamwine of Urceb/CAST.JSON", ROOT, SK)).toBe(false);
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
  expect(await can("Read", {}, opts)).toMatchObject({ behavior: "deny" });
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

test("search tools must name a folder below the project root, so they can never sweep rpg tools", async () => {
  const can = makeCanUseTool(ROOT, SK);
  expect(await can("Glob", { pattern: "**/*.md" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "secret" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "secret", path: ROOT }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Glob", { pattern: "*.md", path: ROOT + "\\The Dreamwine of Urceb" }, opts)).toMatchObject({ behavior: "allow" });
  expect(await can("Grep", { pattern: "Task Roll", path: SK + "\\barbarians-of-lemuria-dungeon-master" }, opts)).toMatchObject({ behavior: "allow" });
});

test("search patterns cannot climb out of the named folder", async () => {
  const can = makeCanUseTool(ROOT, SK);
  const saga = ROOT + "\\Saga";
  expect(await can("Glob", { pattern: "../rpg tools/**", path: saga }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Glob", { pattern: "C:/Users/**", path: saga }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "x", glob: "..\\rpg tools\\*", path: saga }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "a..b", path: saga }, opts)).toMatchObject({ behavior: "allow" });
});

test("reading a single file at the project root is still allowed", async () => {
  const can = makeCanUseTool(ROOT, SK);
  expect(await can("Read", { file_path: ROOT + "\\rulebook.pdf" }, opts)).toMatchObject({ behavior: "allow" });
});

test("Windows short names cannot sneak into the app's folder", () => {
  expect(isPathAllowed("Write", ROOT + "\\RPGTOO~1\\table-app\\settings.json", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Read", ROOT + "\\RPGTOO~1\\docs\\x.md", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Read", "C:\\AIPROJ~1\\BARBAR~1\\rpg tools\\x", ROOT, SK)).toBe(false);
});

test("the project's Installer folder is off limits, whatever its case", () => {
  expect(isPathAllowed("Read", ROOT + "\\Installer\\The Lemuria Table Setup 1.0.0.exe", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Write", ROOT + "\\Installer\\x.exe", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Edit", "c:\\aiprojects\\barbariansoflemuria\\INSTALLER\\x", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Glob", ROOT + "\\installer", ROOT, SK)).toBe(false);
  // Only that folder: a saga whose name merely starts with it stays open.
  expect(isPathAllowed("Write", ROOT + "\\Installer Saga\\party.md", ROOT, SK)).toBe(true);
});

test("the project's .claude folder is off limits", () => {
  expect(isPathAllowed("Write", ROOT + "\\.claude\\settings.json", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Read", ROOT + "\\.claude\\launch.json", ROOT, SK)).toBe(false);
});

test("network and device paths are off limits", () => {
  expect(isPathAllowed("Read", "\\\\server\\share\\x.md", ROOT, SK)).toBe(false);
  expect(isPathAllowed("Read", "\\\\?\\C:\\AIProjects\\BarbariansOfLemuria\\rpg tools\\x", ROOT, SK)).toBe(false);
});

test("a folder link inside a campaign cannot lead into the app's folder", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "table-guard-"));
  fs.mkdirSync(path.join(root, "rpg tools"));
  fs.writeFileSync(path.join(root, "rpg tools", "secret.txt"), "x");
  fs.mkdirSync(path.join(root, "Saga"));
  fs.symlinkSync(path.join(root, "rpg tools"), path.join(root, "Saga", "link"), "junction");
  expect(isPathAllowed("Read", path.join(root, "Saga", "link", "secret.txt"), root, SK)).toBe(false);
  expect(isPathAllowed("Write", path.join(root, "Saga", "link", "new.txt"), root, SK)).toBe(false);
  expect(isPathAllowed("Write", path.join(root, "Saga", "party.md"), root, SK)).toBe(true);
});

test("the Table's own folders are off limits even when they lie inside the campaigns folder", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "table-private-"));
  const data = path.join(root, "Lemuria Data");
  fs.mkdirSync(data);
  fs.writeFileSync(path.join(data, "cloudflare.env"), "x");
  fs.mkdirSync(path.join(root, "Saga"));
  fs.symlinkSync(data, path.join(root, "Saga", "link"), "junction");
  const priv = [data];
  for (const tool of ["Read", "Write", "Edit", "Glob", "Grep"]) {
    expect(isPathAllowed(tool, path.join(data, "cloudflare.env"), root, SK, priv)).toBe(false);
    expect(isPathAllowed(tool, data, root, SK, priv)).toBe(false);
    expect(isPathAllowed(tool, path.join(root, "Saga", "link", "cloudflare.env"), root, SK, priv)).toBe(false);
    expect(isPathAllowed(tool, path.join(root, "LEMURIA DATA", "settings.json"), root, SK, priv)).toBe(false);
  }
  expect(isPathAllowed("Write", path.join(root, "Saga", "party.md"), root, SK, priv)).toBe(true);
});

test("the permission callback and hook pass the private folders on", async () => {
  const data = "C:\\Users\\Kay\\AppData\\Roaming\\Lemuria Table";
  const root = "C:\\Users\\Kay\\AppData\\Roaming";
  const can = makeCanUseTool(root, SK, [data]);
  expect(await can("Read", { file_path: data + "\\azure.env" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: root + "\\Saga\\party.md" }, opts)).toMatchObject({ behavior: "allow" });
  const hook = makePreToolUseHook(root, SK, [data]);
  const out = (await hook({ tool_name: "Read", tool_input: { file_path: data + "\\azure.env" } } as any, undefined, opts)) as any;
  expect(out.hookSpecificOutput.permissionDecision).toBe("deny");
});
