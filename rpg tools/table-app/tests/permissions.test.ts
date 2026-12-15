import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { ALLOWED_TOOLS, isPathAllowed, makeCanUseTool, makePreToolUseHook, type GmAccess } from "../server/gm/permissions.ts";

const ROOT = "C:\\AIProjects\\BarbariansOfLemuria";
const SK = "C:\\Users\\Admin\\.claude\\skills";
const SAGA = "The Dreamwine of Urceb";
const RULES = ROOT + "\\Rules";
/** The layout on the owner's PC: the sagas in a folder of their own inside the GM's working folder. */
const A: GmAccess = { workFolder: ROOT, campaignDir: `${ROOT}\\Campaigns\\${SAGA}`, skillsDir: SK, readOnlyDirs: [RULES] };
/** The layout everywhere else: the sagas directly in the working folder. */
const FLAT: GmAccess = { workFolder: ROOT, campaignDir: `${ROOT}\\${SAGA}`, skillsDir: SK };
const opts = { signal: new AbortController().signal } as any;

test("the allowed tools are exactly the file tools, the skill and the table's own tools", () => {
  expect([...ALLOWED_TOOLS].sort()).toEqual(
    ["Edit", "Glob", "Grep", "Read", "Skill", "Write", "mcp__table__roll_dice", "mcp__table__set_sound", "mcp__table__paint", "mcp__table__describe_hero", "mcp__table__draw_map", "mcp__table__update_map", "mcp__table__draw_inventory", "mcp__table__draw_picture", "mcp__table__start_fight", "mcp__table__update_fight", "mcp__table__end_fight"].sort(),
  );
});

test("the files of the campaign being played are readable and writable, by full path and from the working folder", () => {
  expect(isPathAllowed("Write", `${ROOT}\\Campaigns\\${SAGA}\\party.md`, A)).toBe(true);
  expect(isPathAllowed("Read", `Campaigns/${SAGA}/chronicle.md`, A)).toBe(true);
  expect(isPathAllowed("Edit", `campaigns\\${SAGA.toUpperCase()}\\party.md`, A)).toBe(true);
  expect(isPathAllowed("Write", `${ROOT}\\${SAGA}\\party.md`, FLAT)).toBe(true);
  expect(isPathAllowed("Read", `${SAGA}/chronicle.md`, FLAT)).toBe(true);
});

test("every other campaign is closed, to reading as well", () => {
  for (const tool of ["Read", "Write", "Edit", "Glob", "Grep"]) {
    expect(isPathAllowed(tool, `${ROOT}\\Campaigns\\The Midnight Masque\\party.md`, A)).toBe(false);
    expect(isPathAllowed(tool, "Campaigns/The Midnight Masque", A)).toBe(false);
    expect(isPathAllowed(tool, `${ROOT}\\The Midnight Masque\\party.md`, FLAT)).toBe(false);
    // The folder that holds the sagas is not itself open.
    expect(isPathAllowed(tool, `${ROOT}\\Campaigns`, A)).toBe(false);
  }
  // A saga whose name merely starts like the one being played is another saga.
  expect(isPathAllowed("Read", `${ROOT}\\Campaigns\\${SAGA} II\\party.md`, A)).toBe(false);
});

test("the working folder itself is closed: its own files, the readme, the git folder", () => {
  for (const access of [A, FLAT]) {
    expect(isPathAllowed("Read", ROOT + "\\README.md", access)).toBe(false);
    expect(isPathAllowed("Write", ROOT + "\\notes.md", access)).toBe(false);
    expect(isPathAllowed("Read", ROOT + "\\.gitignore", access)).toBe(false);
    expect(isPathAllowed("Read", ROOT + "\\.git\\config", access)).toBe(false);
    expect(isPathAllowed("Write", ROOT + "\\.git\\hooks\\pre-commit", access)).toBe(false);
    expect(isPathAllowed("Glob", ROOT, access)).toBe(false);
  }
});

test("the rulebooks may be read and searched, never written", () => {
  expect(isPathAllowed("Read", RULES + "\\BarbariansOfLemuria\\text\\page-012.txt", A)).toBe(true);
  expect(isPathAllowed("Read", "Rules/BarbariansOfLemuria/index.md", A)).toBe(true);
  expect(isPathAllowed("Grep", RULES + "\\BarbariansOfLemuria", A)).toBe(true);
  expect(isPathAllowed("Write", RULES + "\\BarbariansOfLemuria\\notes.md", A)).toBe(false);
  expect(isPathAllowed("Edit", RULES + "\\BarbariansOfLemuria\\text\\page-012.txt", A)).toBe(false);
  // Without a rulebooks folder given, there is none to read.
  expect(isPathAllowed("Read", RULES + "\\BarbariansOfLemuria\\index.md", FLAT)).toBe(false);
});

test("of the rulebooks only the pages of a chosen book are open: not the PDFs, not another game's pages", async () => {
  const PAGES = RULES + "\\.text\\bol\\core";
  const access: GmAccess = { ...A, readOnlyDirs: [PAGES] };
  expect(isPathAllowed("Read", PAGES + "\\p0067.txt", access)).toBe(true);
  expect(isPathAllowed("Read", "Rules/.text/bol/core/p0067.txt", access)).toBe(true);
  expect(isPathAllowed("Grep", PAGES, access)).toBe(true);
  expect(isPathAllowed("Glob", PAGES, access)).toBe(true);
  expect(isPathAllowed("Write", PAGES + "\\p0067.txt", access)).toBe(false);
  expect(isPathAllowed("Edit", PAGES + "\\copy.json", access)).toBe(false);
  // The PDFs beside it, the other books' pages and the rulebooks folder as a whole stay closed.
  expect(isPathAllowed("Read", RULES + "\\BarbariansOfLemuria\\Rulebook.pdf", access)).toBe(false);
  expect(isPathAllowed("Read", RULES + "\\.text\\fate\\core\\p0001.txt", access)).toBe(false);
  expect(isPathAllowed("Read", RULES + "\\.text\\bol\\companion\\p0001.txt", access)).toBe(false);
  expect(isPathAllowed("Grep", RULES, access)).toBe(false);
  expect(isPathAllowed("Grep", RULES + "\\.text", access)).toBe(false);
  const can = makeCanUseTool(access);
  expect(await can("Grep", { pattern: "Task Roll", path: PAGES }, opts)).toMatchObject({ behavior: "allow" });
  expect(await can("Grep", { pattern: "Task Roll", path: RULES }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: PAGES + "\\p0067.txt" }, opts)).toMatchObject({ behavior: "allow" });
  // A search without a folder is told that a rulebook's folder may be named too; without a book at hand none is spoken of.
  expect(await can("Grep", { pattern: "Task Roll" }, opts)).toMatchObject({ behavior: "deny", message: expect.stringContaining("(or a rulebook's folder), and keep the pattern inside it.") });
  expect(await makeCanUseTool({ ...A, readOnlyDirs: [] })("Grep", { pattern: "Task Roll" }, opts)).toMatchObject({ behavior: "deny", message: expect.not.stringContaining("rulebook") });
  // A search that names a folder around the book's pages named too much: it is told which folder to name. It opens nothing.
  for (const around of [RULES + "\\.text\\bol", RULES + "\\.text", RULES]) {
    expect(await can("Grep", { pattern: "Task Roll", path: around }, opts), around).toMatchObject({ behavior: "deny", message: expect.stringContaining("(or a rulebook's folder)") });
  }
  expect(await can("Grep", { pattern: "Task Roll", path: RULES + "\\.text\\fate" }, opts)).toMatchObject({ behavior: "deny", message: "Not available at the table." });
});

test("the app's own folder is off limits", () => {
  expect(isPathAllowed("Read", ROOT + "\\rpg tools\\table-app\\settings.json", A)).toBe(false);
  expect(isPathAllowed("Glob", ROOT + "\\rpg tools", A)).toBe(false);
  expect(isPathAllowed("Read", ROOT + "\\rpg tools\\GMSkill\\SKILL.md", FLAT)).toBe(false);
});

test("outside the working folder is off limits, including .. escapes and case tricks", () => {
  expect(isPathAllowed("Read", "C:\\Windows\\win.ini", A)).toBe(false);
  expect(isPathAllowed("Write", ROOT + "\\..\\other\\x.md", A)).toBe(false);
  expect(isPathAllowed("Write", `${ROOT}\\Campaigns\\${SAGA}\\..\\..\\rpg tools\\x`, A)).toBe(false);
  expect(isPathAllowed("Write", `Campaigns/${SAGA}/../The Midnight Masque/party.md`, A)).toBe(false);
  expect(isPathAllowed("Write", "c:\\aiprojects\\barbariansoflemuria\\RPG TOOLS\\x", A)).toBe(false);
  expect(isPathAllowed("Read", "C:\\AIProjects\\BarbariansOfLemuriaEvil\\x.md", A)).toBe(false);
});

test("a campaign that would be the working folder itself opens nothing", () => {
  const whole: GmAccess = { workFolder: ROOT, campaignDir: ROOT, skillsDir: SK };
  expect(isPathAllowed("Read", ROOT + "\\party.md", whole)).toBe(false);
  expect(isPathAllowed("Write", ROOT + "\\Campaigns\\Saga\\party.md", whole)).toBe(false);
  // Nor one that lies above it.
  const above: GmAccess = { workFolder: ROOT, campaignDir: "C:\\AIProjects", skillsDir: SK };
  expect(isPathAllowed("Read", ROOT + "\\rpg tools\\x", above)).toBe(false);
  expect(isPathAllowed("Write", "C:\\AIProjects\\other\\x", above)).toBe(false);
});

test("the GM may read fight.json but never write it: the fight tools change it", () => {
  const fight = `${ROOT}\\Campaigns\\${SAGA}\\fight.json`;
  expect(isPathAllowed("Read", fight, A)).toBe(true);
  expect(isPathAllowed("Write", fight, A)).toBe(false);
  expect(isPathAllowed("Edit", fight, A)).toBe(false);
  expect(isPathAllowed("Edit", `Campaigns/${SAGA}/FIGHT.JSON`, A)).toBe(false);
  // Other JSON files of the campaign stay the GM's.
  expect(isPathAllowed("Write", `${ROOT}\\Campaigns\\${SAGA}\\npcs.json`, A)).toBe(true);
});

test("the GM may never write cast.json: the players and the Table choose the characters' voices", () => {
  const cast = `${ROOT}\\Campaigns\\${SAGA}\\cast.json`;
  expect(isPathAllowed("Read", cast, A)).toBe(true);
  expect(isPathAllowed("Write", cast, A)).toBe(false);
  expect(isPathAllowed("Edit", cast, A)).toBe(false);
  expect(isPathAllowed("Edit", `Campaigns/${SAGA}/CAST.JSON`, A)).toBe(false);
});

test("the Table's own files cannot be made into folders: a path that runs through one is refused", () => {
  // A folder where campaign.json should be would lock the campaign: the Table could no longer tell which game it is.
  for (const name of ["campaign.json", "CAMPAIGN.JSON", "fight.json", "cast.json", "undone.md"]) {
    for (const tool of ["Write", "Edit"]) {
      expect(isPathAllowed(tool, `${ROOT}\\Campaigns\\${SAGA}\\${name}\\x.md`, A), `${tool} ${name}`).toBe(false);
      expect(isPathAllowed(tool, `Campaigns/${SAGA}/${name}/sub/x.md`, A), `${tool} ${name}/sub`).toBe(false);
    }
  }
  // What the players undid stays unread that way too.
  expect(isPathAllowed("Read", `${ROOT}\\Campaigns\\${SAGA}\\undone.md\\x.md`, A)).toBe(false);
  // A name that only contains one of them is an ordinary folder.
  expect(isPathAllowed("Write", `${ROOT}\\Campaigns\\${SAGA}\\fight.json.notes\\x.md`, A)).toBe(true);
  expect(isPathAllowed("Write", `${ROOT}\\Campaigns\\${SAGA}\\notes\\x.md`, A)).toBe(true);
});

test("skill folder is readable but not writable", () => {
  expect(isPathAllowed("Read", SK + "\\barbarians-of-lemuria-dungeon-master\\SKILL.md", A)).toBe(true);
  expect(isPathAllowed("Edit", SK + "\\barbarians-of-lemuria-dungeon-master\\SKILL.md", A)).toBe(false);
});

test("canUseTool denies tools that are not on the list", async () => {
  const can = makeCanUseTool(A);
  expect(await can("Bash", { command: "dir" }, opts)).toEqual({ behavior: "deny", message: "Not available at the table." });
  expect(await can("WebFetch", { url: "https://example.com" }, opts)).toMatchObject({ behavior: "deny" });
});

test("canUseTool allows the skill and the dice", async () => {
  const can = makeCanUseTool(A);
  expect(await can("Skill", { skill: "barbarians-of-lemuria-dungeon-master" }, opts)).toMatchObject({ behavior: "allow" });
  expect(await can("mcp__table__roll_dice", { count: 2, sides: 6 }, opts)).toMatchObject({ behavior: "allow" });
});

test("canUseTool checks the path of file tools", async () => {
  const can = makeCanUseTool(A);
  expect(await can("Write", { file_path: `${ROOT}\\Campaigns\\${SAGA}\\party.md`, content: "x" }, opts)).toMatchObject({ behavior: "allow" });
  expect(await can("Write", { file_path: ROOT + "\\Campaigns\\Another Saga\\party.md", content: "x" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Write", { file_path: "C:\\Windows\\x.txt", content: "x" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: ROOT + "\\rpg tools\\table-app\\server\\gm.ts" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "x", path: "C:\\Users" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", {}, opts)).toMatchObject({ behavior: "deny" });
});

test("the pre-tool hook denies with a reason and allows explicitly", async () => {
  const hook = makePreToolUseHook(A);
  const call = (tool_name: string, tool_input: Record<string, unknown>) =>
    hook({ hook_event_name: "PreToolUse", tool_name, tool_input } as any, undefined, opts);
  expect(await call("Read", { file_path: ROOT + "\\rpg tools\\table-app\\settings.json" })).toEqual({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "Not available at the table." },
  });
  expect(await call("Bash", { command: "dir" })).toMatchObject({ hookSpecificOutput: { permissionDecision: "deny" } });
  expect(await call("Write", { file_path: `${ROOT}\\Campaigns\\${SAGA}\\party.md`, content: "x" })).toEqual({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" },
  });
  expect(await call("Write", { file_path: ROOT + "\\Campaigns\\Another Saga\\party.md", content: "x" })).toMatchObject({ hookSpecificOutput: { permissionDecision: "deny" } });
  expect(await call("mcp__table__roll_dice", { count: 2, sides: 6 })).toMatchObject({ hookSpecificOutput: { permissionDecision: "allow" } });
});

test("search tools must name the campaign's folder, the skill's or the rulebooks', so they can never sweep anything else", async () => {
  const can = makeCanUseTool(A);
  expect(await can("Glob", { pattern: "**/*.md" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "secret" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "secret", path: ROOT }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "secret", path: ROOT + "\\Campaigns" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Glob", { pattern: "*.md", path: `${ROOT}\\Campaigns\\${SAGA}` }, opts)).toMatchObject({ behavior: "allow" });
  expect(await can("Grep", { pattern: "Task Roll", path: SK + "\\barbarians-of-lemuria-dungeon-master" }, opts)).toMatchObject({ behavior: "allow" });
  expect(await can("Grep", { pattern: "Lifeblood", path: RULES + "\\BarbariansOfLemuria" }, opts)).toMatchObject({ behavior: "allow" });
});

test("search patterns cannot climb out of the named folder", async () => {
  const can = makeCanUseTool(A);
  const saga = `${ROOT}\\Campaigns\\${SAGA}`;
  expect(await can("Glob", { pattern: "../The Midnight Masque/**", path: saga }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Glob", { pattern: "C:/Users/**", path: saga }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "x", glob: "..\\..\\rpg tools\\*", path: saga }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "a..b", path: saga }, opts)).toMatchObject({ behavior: "allow" });
});

test("Windows short names cannot sneak into the app's folder or another campaign", () => {
  expect(isPathAllowed("Write", ROOT + "\\RPGTOO~1\\table-app\\settings.json", A)).toBe(false);
  expect(isPathAllowed("Read", ROOT + "\\RPGTOO~1\\docs\\x.md", A)).toBe(false);
  expect(isPathAllowed("Read", "C:\\AIPROJ~1\\BARBAR~1\\rpg tools\\x", A)).toBe(false);
  expect(isPathAllowed("Read", `${ROOT}\\Campaigns\\${SAGA}\\PICTUR~1\\x.png`, A)).toBe(false);
  expect(isPathAllowed("Read", ROOT + "\\CAMPAI~1\\THEMID~1\\party.md", A)).toBe(false);
});

test("the project's Installer folder is off limits, whatever its case", () => {
  expect(isPathAllowed("Read", ROOT + "\\Installer\\The Lemuria Table Setup 1.0.0.exe", FLAT)).toBe(false);
  expect(isPathAllowed("Write", ROOT + "\\Installer\\x.exe", FLAT)).toBe(false);
  expect(isPathAllowed("Edit", "c:\\aiprojects\\barbariansoflemuria\\INSTALLER\\x", FLAT)).toBe(false);
  expect(isPathAllowed("Glob", ROOT + "\\installer", FLAT)).toBe(false);
  // Even if a campaign were ever placed there, it stays closed.
  expect(isPathAllowed("Write", ROOT + "\\Installer\\party.md", { ...FLAT, campaignDir: ROOT + "\\Installer" })).toBe(false);
  // Only that folder: a saga whose name merely starts with it is a saga like any other.
  expect(isPathAllowed("Write", ROOT + "\\Installer Saga\\party.md", { ...FLAT, campaignDir: ROOT + "\\Installer Saga" })).toBe(true);
});

test("the project's .claude folder is off limits", () => {
  expect(isPathAllowed("Write", ROOT + "\\.claude\\settings.json", A)).toBe(false);
  expect(isPathAllowed("Read", ROOT + "\\.claude\\launch.json", A)).toBe(false);
  expect(isPathAllowed("Read", ROOT + "\\.claude\\x", { ...FLAT, campaignDir: ROOT + "\\.claude" })).toBe(false);
});

test("network and device paths are off limits", () => {
  expect(isPathAllowed("Read", "\\\\server\\share\\x.md", A)).toBe(false);
  expect(isPathAllowed("Read", `\\\\?\\${ROOT}\\Campaigns\\${SAGA}\\party.md`, A)).toBe(false);
});

test("a folder link inside the campaign cannot lead into the app's folder or another campaign", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "table-guard-"));
  fs.mkdirSync(path.join(root, "rpg tools"));
  fs.writeFileSync(path.join(root, "rpg tools", "secret.txt"), "x");
  fs.mkdirSync(path.join(root, "Campaigns", "Saga"), { recursive: true });
  fs.mkdirSync(path.join(root, "Campaigns", "Other"));
  fs.writeFileSync(path.join(root, "Campaigns", "Other", "gm-notes-SPOILERS.md"), "x");
  fs.symlinkSync(path.join(root, "rpg tools"), path.join(root, "Campaigns", "Saga", "link"), "junction");
  fs.symlinkSync(path.join(root, "Campaigns", "Other"), path.join(root, "Campaigns", "Saga", "other"), "junction");
  const access: GmAccess = { workFolder: root, campaignDir: path.join(root, "Campaigns", "Saga"), skillsDir: SK };
  expect(isPathAllowed("Read", path.join(root, "Campaigns", "Saga", "link", "secret.txt"), access)).toBe(false);
  expect(isPathAllowed("Write", path.join(root, "Campaigns", "Saga", "link", "new.txt"), access)).toBe(false);
  expect(isPathAllowed("Read", path.join(root, "Campaigns", "Saga", "other", "gm-notes-SPOILERS.md"), access)).toBe(false);
  expect(isPathAllowed("Write", path.join(root, "Campaigns", "Saga", "party.md"), access)).toBe(true);
});

test("a link among the rulebooks cannot lead out of them", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "table-rules-"));
  fs.mkdirSync(path.join(root, "Rules", "Game"), { recursive: true });
  fs.writeFileSync(path.join(root, "Rules", "Game", "page.txt"), "x");
  fs.mkdirSync(path.join(root, "Campaigns", "Saga"), { recursive: true });
  fs.mkdirSync(path.join(root, "Campaigns", "Other"));
  fs.writeFileSync(path.join(root, "Campaigns", "Other", "party.md"), "x");
  fs.symlinkSync(path.join(root, "Campaigns", "Other"), path.join(root, "Rules", "link"), "junction");
  const access: GmAccess = { workFolder: root, campaignDir: path.join(root, "Campaigns", "Saga"), skillsDir: SK, readOnlyDirs: [path.join(root, "Rules")] };
  expect(isPathAllowed("Read", path.join(root, "Rules", "Game", "page.txt"), access)).toBe(true);
  expect(isPathAllowed("Read", path.join(root, "Rules", "link", "party.md"), access)).toBe(false);
});

test("the Table's own folders are off limits even when they lie inside the campaign", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "table-private-"));
  const saga = path.join(root, "Saga");
  const data = path.join(saga, "Lemuria Data");
  fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, "cloudflare.env"), "x");
  fs.mkdirSync(path.join(saga, "pictures"));
  fs.symlinkSync(data, path.join(saga, "pictures", "link"), "junction");
  const access: GmAccess = { workFolder: root, campaignDir: saga, skillsDir: SK, privateDirs: [data] };
  for (const tool of ["Read", "Write", "Edit", "Glob", "Grep"]) {
    expect(isPathAllowed(tool, path.join(data, "cloudflare.env"), access)).toBe(false);
    expect(isPathAllowed(tool, data, access)).toBe(false);
    expect(isPathAllowed(tool, path.join(saga, "pictures", "link", "cloudflare.env"), access)).toBe(false);
    expect(isPathAllowed(tool, path.join(saga, "LEMURIA DATA", "settings.json"), access)).toBe(false);
  }
  expect(isPathAllowed("Write", path.join(saga, "party.md"), access)).toBe(true);
});

test("the permission callback and hook pass the private folders on", async () => {
  const data = "C:\\Users\\Kay\\AppData\\Roaming\\Lemuria Table";
  const root = "C:\\Users\\Kay\\AppData\\Roaming";
  // A campaign that (wrongly) held the Table's data: the data stays closed, the rest of the campaign is open.
  const access: GmAccess = { workFolder: root, campaignDir: data, skillsDir: SK, privateDirs: [data + "\\keys"] };
  const can = makeCanUseTool(access);
  expect(await can("Read", { file_path: data + "\\keys\\azure.env" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: data + "\\party.md" }, opts)).toMatchObject({ behavior: "allow" });
  const hook = makePreToolUseHook(access);
  const out = (await hook({ tool_name: "Read", tool_input: { file_path: data + "\\keys\\azure.env" } } as any, undefined, opts)) as any;
  expect(out.hookSpecificOutput.permissionDecision).toBe("deny");
});

// ---------- other spellings of a folder, and files Claude would take for its own ----------

test("a folder whose name only looks the same in capitals is another folder", () => {
  // The Kelvin sign (U+212A) becomes "k" in lower case, so a twin folder "\u212Aroth" compares equal to "Kroth" that way.
  const access: GmAccess = { workFolder: ROOT, campaignDir: `${ROOT}\\Campaigns\\Kroth`, skillsDir: SK };
  expect(isPathAllowed("Read", `${ROOT}\\Campaigns\\Kroth\\party.md`, access)).toBe(true);
  expect(isPathAllowed("Read", `${ROOT}\\Campaigns\\kroth\\party.md`, access)).toBe(true);
  expect(isPathAllowed("Read", `${ROOT}\\Campaigns\\\u212Aroth\\gm-notes-SPOILERS.md`, access)).toBe(false);
  expect(isPathAllowed("Write", `${ROOT}\\Campaigns\\\u212Aroth\\party.md`, access)).toBe(false);
});

test("spellings Windows quietly changes are refused: a trailing dot or space, a named stream", () => {
  for (const tool of ["Read", "Write", "Edit"]) {
    // Windows drops the dot and the space: these would open cast.json, fight.json or another file after the check.
    expect(isPathAllowed(tool, `${ROOT}\\Campaigns\\${SAGA}\\cast.json.`, A), tool).toBe(false);
    expect(isPathAllowed(tool, `${ROOT}\\Campaigns\\${SAGA}\\fight.json `, A), tool).toBe(false);
    expect(isPathAllowed(tool, `${ROOT}\\Campaigns\\${SAGA}.\\party.md`, A), tool).toBe(false);
    // A named stream is the same file under another name.
    expect(isPathAllowed(tool, `${ROOT}\\Campaigns\\${SAGA}\\fight.json::$DATA`, A), tool).toBe(false);
    expect(isPathAllowed(tool, `${ROOT}\\Campaigns\\${SAGA}\\party.md:hidden`, A), tool).toBe(false);
  }
  // Ordinary names with dots and spaces inside are untouched.
  expect(isPathAllowed("Write", `${ROOT}\\Campaigns\\${SAGA}\\pictures\\the gate. at night.jpg`, A)).toBe(true);
  expect(isPathAllowed("Read", `${ROOT}\\Rules\\Fate Core\\v1.2 notes.txt`, A)).toBe(true);
});

test("the GM can never write a file Claude would take for its own instructions or settings, not even in its saga", () => {
  const saga = `${ROOT}\\Campaigns\\${SAGA}`;
  for (const tool of ["Write", "Edit"]) {
    for (const name of ["CLAUDE.md", "claude.local.md", ".mcp.json", ".claude\\settings.json", "notes\\CLAUDE.md", ".Claude\\skills\\x\\SKILL.md"]) {
      expect(isPathAllowed(tool, `${saga}\\${name}`, A), `${tool} ${name}`).toBe(false);
    }
  }
  // Names that only contain those words are ordinary files, and reading stays as it was.
  expect(isPathAllowed("Write", `${saga}\\claude.md.txt`, A)).toBe(true);
  expect(isPathAllowed("Write", `${saga}\\about-claude.md`, A)).toBe(true);
  expect(isPathAllowed("Write", `${ROOT}\\${SAGA}\\CLAUDE.md`, FLAT)).toBe(false);
});

test("a link inside the saga cannot be the way to plant such a file", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "table-plant-"));
  const saga = path.join(root, "Campaigns", "Saga");
  fs.mkdirSync(path.join(saga, ".claude"), { recursive: true });
  fs.symlinkSync(path.join(saga, ".claude"), path.join(saga, "notes"), "junction");
  const access: GmAccess = { workFolder: root, campaignDir: saga, skillsDir: SK };
  expect(isPathAllowed("Write", path.join(saga, "notes", "settings.json"), access)).toBe(false);
  expect(isPathAllowed("Write", path.join(saga, "party.md"), access)).toBe(true);
});

test("names with other letters than a-z open only in their exact spelling, and close in any spelling", () => {
  const saga = `${ROOT}\\Campaigns\\Die Würfel`;
  const access: GmAccess = { workFolder: ROOT, campaignDir: saga, skillsDir: SK, privateDirs: [`${saga}\\Schlüssel`] };
  // As the Table names it, and with plain letters in another case.
  expect(isPathAllowed("Write", `${saga}\\party.md`, access)).toBe(true);
  expect(isPathAllowed("Read", `${ROOT}\\campaigns\\DIE WüRFEL\\party.md`, access)).toBe(true);
  // Windows and JavaScript do not agree on every such letter, so another case of it is not taken on trust.
  expect(isPathAllowed("Read", `${ROOT}\\Campaigns\\Die WÜrfel\\party.md`, access)).toBe(false);
  // What is closed stays closed however it is spelled.
  expect(isPathAllowed("Read", `${saga}\\Schlüssel\\azure.env`, access)).toBe(false);
  expect(isPathAllowed("Read", `${saga}\\SCHLÜSSEL\\azure.env`, access)).toBe(false);
  const KELVIN = String.fromCharCode(0x212a);
  // The dotless i and the long s become I and S in capitals: possibly the same file to Windows.
  expect(isPathAllowed("Write", `${saga}\\fıght.json`, access)).toBe(false);
  expect(isPathAllowed("Write", `${saga}\\caſt.json`, access)).toBe(false);
  expect(isPathAllowed("Write", `${saga}\\notes\\${KELVIN}eys\\CLAUDE.md`, access)).toBe(false);
  expect(isPathAllowed("Write", `${saga}\\notes\\${KELVIN}eys\\list.md`, access)).toBe(true);
});

test("a search aimed at the working folder or the sagas' folder is told which folder to name; anything else is plainly refused", async () => {
  const can = makeCanUseTool(A);
  const hint = expect.stringContaining("Search inside one folder");
  for (const target of [ROOT, ".", ROOT + "\\Campaigns", "Campaigns", "C:\\AIProjects"]) {
    expect(await can("Grep", { pattern: "x", path: target }, opts), target).toMatchObject({ behavior: "deny", message: hint });
  }
  for (const target of [ROOT + "\\Campaigns\\Another Saga", ROOT + "\\rpg tools", "D:\\Elsewhere"]) {
    expect(await can("Glob", { pattern: "*.md", path: target }, opts), target).toMatchObject({ behavior: "deny", message: "Not available at the table." });
  }
  // The hint names the skill's folder only while there is a skill: with the Table's own instructions there is none.
  expect(await can("Grep", { pattern: "x", path: ROOT }, opts)).toMatchObject({ message: expect.stringContaining("(or the skill's folder)") });
  expect(await makeCanUseTool({ ...A, noSkills: true })("Grep", { pattern: "x", path: ROOT }, opts)).toMatchObject({ message: expect.not.stringContaining("skill") });
});

test("the record of what the players undid cannot be searched by naming the file", async () => {
  const can = makeCanUseTool(A);
  const saga = `${ROOT}\\Campaigns\\${SAGA}`;
  expect(isPathAllowed("Read", saga + "\\undone.md", A)).toBe(false);
  expect(await can("Grep", { pattern: "temple", path: saga + "\\undone.md" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Glob", { pattern: "*", path: saga + "\\UNDONE.md" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Grep", { pattern: "temple", path: saga + "\\chronicle.md" }, opts)).toMatchObject({ behavior: "allow" });
});

test("the project's git folder is off limits even if a saga were ever placed there", () => {
  const access: GmAccess = { ...FLAT, campaignDir: ROOT + "\\.git" };
  expect(isPathAllowed("Read", ROOT + "\\.git\\config", access)).toBe(false);
  expect(isPathAllowed("Write", ROOT + "\\.git\\hooks\\pre-commit", access)).toBe(false);
  expect(isPathAllowed("Read", ROOT + "\\.GIT\\party.md", { ...FLAT, campaignDir: ROOT + "\\.GIT" })).toBe(false);
});
