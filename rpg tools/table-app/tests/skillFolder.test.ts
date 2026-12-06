// The Game Master's skill folder: how it is copied into Setup, and that the split into a core and a Lemuria pack
// lost nothing of the single skill.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
// @ts-expect-error plain JavaScript build script, without type declarations
import { copySkill, skillFiles } from "../scripts/skillCopy.mjs";
// @ts-expect-error plain JavaScript build script, without type declarations
import { check, compare, oldSkill, units } from "../scripts/check-skill-split.mjs";
import { loadPacks } from "../server/systems/registry.ts";

const GMSKILL = path.resolve(import.meta.dirname, "..", "..", "GMSkill");

function skillFolder() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "skill-folder-"));
  const put = (rel: string, text: string) => (fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }), fs.writeFileSync(path.join(dir, rel), text));
  put("SKILL.md", "the skill");
  put("SKILL.new.md", "a draft that is not the skill yet");
  put("notes.txt", "not part of the skill");
  put("systems/index.md", "about the packs");
  put("systems/bol/system.json", "{}");
  put("systems/bol/rules.md", "rules\r\nwith Windows line ends\r\n");
  put("systems/bol/table.md", "table");
  put("systems/bol/cover.png", "not text");
  return dir;
}

test("Setup gets the skill's SKILL.md and the packs, byte for byte, and nothing else from that folder", () => {
  const source = skillFolder();
  const target = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "skill-copy-")), "gm-skill");
  // What an older build left there is cleared away first.
  fs.mkdirSync(path.join(target, "systems", "gone"), { recursive: true });
  fs.writeFileSync(path.join(target, "systems", "gone", "rules.md"), "a pack that no longer exists");
  const files = copySkill(source, target);
  expect(files).toEqual(["SKILL.md", "systems/bol/rules.md", "systems/bol/system.json", "systems/bol/table.md", "systems/index.md"]);
  expect(skillFiles(target)).toEqual(files);
  for (const rel of files) expect(fs.readFileSync(path.join(target, rel)).equals(fs.readFileSync(path.join(source, rel))), rel).toBe(true);
  expect(fs.existsSync(path.join(target, "systems", "gone"))).toBe(false);
  expect(fs.existsSync(path.join(target, "SKILL.new.md"))).toBe(false);
});

test("a skill folder without its SKILL.md or without a pack is not copied, and what was there before stays", () => {
  for (const missing of ["SKILL.md", "systems"]) {
    const source = skillFolder();
    fs.rmSync(path.join(source, missing), { recursive: true });
    const target = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "skill-copy-")), "gm-skill");
    fs.mkdirSync(target);
    fs.writeFileSync(path.join(target, "SKILL.md"), "the last good copy");
    expect(() => copySkill(source, target), missing).toThrow(/The GM skill/);
    expect(fs.readFileSync(path.join(target, "SKILL.md"), "utf8")).toBe("the last good copy");
  }
});

test("the skill folder beside the program is one Setup can carry: every pack in it is whole", () => {
  const files: string[] = skillFiles(GMSKILL);
  expect(files).toContain("SKILL.md");
  for (const name of ["system.json", "rules.md", "table.md"]) expect(files).toContain(`systems/bol/${name}`);
  for (const [id, state] of loadPacks(path.join(GMSKILL, "systems"))) expect(state.ok ? null : state.problem, id).toBeNull();
});

test("the skill is cut into sentences, bullets, table rows and code lines for the check", () => {
  expect(units("---\nname: x\n---\n# Title\n\nOne sentence. Another one! A third?\n\n- A bullet. With two.\n1. A step\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\ncode. Not cut.\n```\n")).toEqual([
    "# Title",
    "One sentence.",
    "Another one!",
    "A third?",
    "A bullet.",
    "With two.",
    "A step",
    "| a | b |",
    "| 1 | 2 |",
    "code. Not cut.",
  ]);
});

// The proof of the split, kept after the core replaced the single skill: the single skill is read from git, so a later
// edit cannot quietly lose one of its rules. A passage reworded on purpose is added to skill-split-exceptions.json.
// Skipped only where git cannot give the single skill's text (a copy of the code outside its repository).
test.skipIf(oldSkill() === null)("the split of the single Lemuria skill into the core and the Lemuria pack lost nothing and doubled nothing", () => {
  const result = check();
  expect(result.problems).toEqual([]);
  // The whole of the single skill was looked at, and every exception still names text that is really there.
  expect(result.oldUnits).toBeGreaterThan(450);
  expect(result.files).toEqual(["core", "systems/index.md", "systems/bol/adventures.md", "systems/bol/characters.md", "systems/bol/magic.md", "systems/bol/opposition.md", "systems/bol/rules.md", "systems/bol/world.md"]);
});

test("the check finds a passage that was lost, doubled, put into two files or only made longer", () => {
  const old = "# Skill\n\n## Magic\n\nSorcery is rare. Heroes fear it.\n\n- Roll the dice\n";
  const core = "# Skill\n\ncharacters fear it.\n";
  const pack = "## Magic\n\n### Magicians\n\nSorcery is rare.\n\n- Roll the dice\n";
  const run = (c: string, p: string, exceptions: unknown[] = []) => compare(old, new Map([["core", c], ["systems/bol/magic.md", p]]), exceptions).problems;
  // As it should be: every passage once, in one file; in the core "Heroes" may read "characters".
  expect(run(core, pack)).toEqual([]);
  // A heading that is gone is not found inside a longer heading.
  expect(run(core, pack.replace("## Magic\n\n", ""))).toEqual(['Lost: "## Magic"']);
  // A bullet with words added after it is another bullet.
  expect(run(core, pack.replace("- Roll the dice", "- Roll the dice unless the GM decides otherwise"))).toEqual(['Lost: "Roll the dice"']);
  // The same sentence a second time in its file, and the same sentence in two files.
  expect(run(core, pack + "\nSorcery is rare.\n")).toEqual(['Was there 1 times, is there 2 times in systems/bol/magic.md: "Sorcery is rare."']);
  expect(run(core + "\nSorcery is rare.\n", pack)).toEqual(['In more than one file (core, systems/bol/magic.md): "Sorcery is rare."']);
  // A listed exception must name wording that is really in the new file.
  const exception = { old: "Heroes fear it.", why: "reworded", now: [{ file: "core", text: "Everyone fears it." }] };
  expect(run(core.replace("characters fear it.", "Everyone fears it."), pack, [exception])).toEqual([]);
  expect(run(core, pack, [exception])[0]).toMatch(/says it now reads "Everyone fears it/);
});
