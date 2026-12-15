// The Table and the games' packs: which game a campaign is played with, and what happens when that cannot be told.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmSession } from "../server/gm/gm.ts";
import { isPathAllowed, makeCanUseTool, type GmAccess } from "../server/gm/permissions.ts";
import type { GmSkillSource } from "../server/gm/skill.ts";
import { Table } from "../server/table.ts";
import type { ClientMsg } from "../shared/protocol.ts";
import { BOL, FakeGm, gms, last, makeTable, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";

beforeEach(resetTable);

const campaignFile = (saga = SAGA) => path.join(root, saga, "campaign.json");
const notices = () => sent.flatMap((m) => (m.type === "notice" && m.item.kind === "notice" ? [m.item] : []));
const round = (text: string): ClientMsg => ({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text }] });

/** A Table with its own packs folder and its own word on where the GM's instructions come from. */
function tableWith(systemsDir: string, skill?: GmSkillSource) {
  return new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    ...(skill ? { gmSkill: () => skill } : {}),
  });
}

/** A copy of the packs folder that a test may spoil. */
function packsCopy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "table-systems-"));
  fs.cpSync(SYSTEMS_DIR, dir, { recursive: true });
  return dir;
}

test("a saga from before the packs is played as Barbarians of Lemuria, and nothing is written into its folder", async () => {
  const table = makeTable();
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.campaigns).toEqual([expect.objectContaining({ folder: SAGA, system: "bol", systemName: "Barbarians of Lemuria" })]);
  expect(last("campaigns")!.systems).toEqual([{ id: "bol", name: "Barbarians of Lemuria", campaign: "saga", character: "hero", characters: "heroes", look: "torchlit", badge: "Lemuria", about: expect.any(String), dice: expect.any(String), box: ["LB", "HP"], version: expect.stringMatching(/^\d+\.\d+\.\d+$/) }, { id: "fate", name: "Fate Core", campaign: "campaign", character: "character", characters: "characters", look: "lantern", badge: "Fate", about: expect.any(String), dice: expect.any(String), box: ["FP", "P", "M"], version: expect.any(String) }, { id: "shadowrun-5", name: "Shadowrun", campaign: "campaign", character: "runner", characters: "runners", look: "neon", badge: "Shadowrun", about: expect.any(String), dice: expect.any(String), box: ["ED", "P", "S"], version: expect.any(String) }]);
  await table.handle(start());
  expect(last("evening")).toBeDefined();
  gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  table.handle({ type: "endEvening" });
  expect(fs.existsSync(campaignFile())).toBe(false);
});

test("a new saga says itself which game it is, from its first moment", async () => {
  const table = makeTable();
  await table.handle(start({ folder: null, newSaga: "The Black Galleys", copyHeroesFrom: SAGA }));
  expect(JSON.parse(fs.readFileSync(campaignFile("The Black Galleys"), "utf8"))).toEqual({ system: "bol" });
  expect(gms[0].opts.tableNote).toContain("You are running Barbarians of Lemuria as Game Master");
});

test("a campaign whose campaign.json cannot be read is never taken for Lemuria: it is shown with the reason and cannot be started", async () => {
  fs.writeFileSync(campaignFile(), "{ not json");
  const table = makeTable();
  await table.handle({ type: "hello" });
  const listed = last("campaigns")!.campaigns[0];
  expect(listed.system).toBeUndefined();
  expect(listed.systemName).toBeUndefined();
  expect(listed.problem).toMatch(/campaign\.json is damaged/);
  for (const resume of [false, true]) await table.handle(start({ resume }));
  expect(gms).toEqual([]);
  expect(last("evening")).toBeUndefined();
  expect(notices().map((n) => [n.level, n.text])).toEqual([
    ["error", `This campaign cannot be started. ${listed.problem}`],
    ["error", `This campaign cannot be started. ${listed.problem}`],
  ]);
  // The file is left as it was found, for the owner to put right.
  expect(fs.readFileSync(campaignFile(), "utf8")).toBe("{ not json");
});

test("a campaign of a game whose pack is not on this PC is shown with the reason and cannot be started", async () => {
  fs.writeFileSync(campaignFile(), '{ "system": "shadowrun" }');
  const table = makeTable();
  await table.handle({ type: "hello" });
  const listed = last("campaigns")!.campaigns[0];
  expect(listed).toMatchObject({ system: "shadowrun", problem: 'The rules pack "shadowrun" is not on this PC. Packs come with the Table\'s Setup (install the newest one); a game that has no pack can only be played in an ordinary chat.' });
  expect(listed.systemName).toBeUndefined();
  await table.handle(start());
  expect(gms).toEqual([]);
  expect(notices().at(-1)).toMatchObject({ level: "error", text: `This campaign cannot be started. ${listed.problem}` });
});

test("a pack with a mistake is said on the start page, its campaigns cannot be started, and it works again once put right", async () => {
  const systemsDir = packsCopy();
  const tableMd = path.join(systemsDir, "bol", "table.md");
  const good = fs.readFileSync(tableMd, "utf8");
  fs.writeFileSync(tableMd, good.replace("## Fights", "## Battles"));
  const table = tableWith(systemsDir);
  await table.handle({ type: "hello" });
  const problem = 'The rules pack "bol" cannot be used: its table.md has nothing under the heading "Fights".';
  expect(last("campaigns")!.systems).toEqual([{ id: "bol", problem }, expect.objectContaining({ id: "fate", name: "Fate Core" }), expect.objectContaining({ id: "shadowrun-5", name: "Shadowrun" })]);
  expect(last("campaigns")!.campaigns[0]).toMatchObject({ folder: SAGA, system: "bol", problem });
  await table.handle(start());
  expect(gms).toEqual([]);
  expect(notices().at(-1)!.text).toBe(`This campaign cannot be started. ${problem}`);
  // Put right, it is read again at once: no restart.
  fs.writeFileSync(tableMd, good);
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.campaigns[0].problem).toBeUndefined();
  await table.handle(start());
  expect(gms.length).toBe(1);
});

test("the pack's own words stand in the Table's notes, read fresh when the evening starts", async () => {
  const systemsDir = packsCopy();
  const tableMd = path.join(systemsDir, "bol", "table.md");
  fs.writeFileSync(tableMd, fs.readFileSync(tableMd, "utf8").replace(/## Your rolls\n\n[^\n]+/, "## Your rolls\n\nMark a roll that matters with `task: true`."));
  const table = tableWith(systemsDir);
  await table.handle(start());
  expect(gms[0].opts.tableNote).toContain("Mark a roll that matters with `task: true`. The players roll with the dice buttons");
});

test("while the skill folder holds the single Lemuria skill, a campaign of another game is refused in plain words", async () => {
  const systemsDir = packsCopy();
  const other = path.join(systemsDir, "tales");
  fs.cpSync(path.join(systemsDir, "bol"), other, { recursive: true });
  const system = JSON.parse(fs.readFileSync(path.join(other, "system.json"), "utf8"));
  fs.writeFileSync(path.join(other, "system.json"), JSON.stringify({ ...system, id: "tales", name: "Tales of the Loop Road" }));
  fs.writeFileSync(campaignFile(), '{ "system": "tales" }');
  for (const skill of [{ from: "installed" }, { from: "backup", text: "x" }, { from: "none" }] as GmSkillSource[]) {
    const table = tableWith(systemsDir, skill);
    await table.handle(start());
    expect(notices().at(-1)!.text).toBe("This campaign cannot be started. It is played with Tales of the Loop Road, and the Game Master's instructions on this PC still know Barbarians of Lemuria only.");
  }
  expect(gms).toEqual([]);
  // With the core, the same campaign is played with its own pack, and the GM may read that pack and no other.
  const table = tableWith(systemsDir, { from: "core", text: "# Game Master\n\nRun the game the pack describes." });
  await table.handle(start());
  expect(gms.length).toBe(1);
  expect(gms[0].opts.skillsDir).toBe(other);
  expect(gms[0].opts.tableNote).toContain("# The pack for this game: Tales of the Loop Road");
  // Heroes are not carried from one game into another.
  await table.handle(start({ folder: null, newSaga: "A Lemuria Saga", copyHeroesFrom: SAGA }));
  expect(notices().at(-1)!.text).toBe("Characters can only be brought along from a campaign of the same game.");
  expect(fs.existsSync(path.join(root, "A Lemuria Saga"))).toBe(false);
});

test("a campaign's language is said to the GM when campaign.json names one", async () => {
  fs.writeFileSync(campaignFile(), '{ "system": "bol", "language": "German" }');
  const table = makeTable();
  await table.handle(start());
  expect(gms[0].opts.tableNote).toContain("This saga is played in German: start in it, without asking.");
  expect(gms[0].opts.tableNote).not.toContain("Start a new saga in English");
});

test("going back leaves campaign.json alone, and the GM can read it but never write it", async () => {
  fs.writeFileSync(campaignFile(), '{ "system": "bol" }');
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  await table.handle(round("I knock."));
  // Changed after the point (by a later Table, say): going back neither puts the old one back nor removes it.
  fs.writeFileSync(campaignFile(), '{ "system": "bol", "language": "German" }');
  gms[0].turn("A guard answers.", "aaaaaaaa-0002");
  await table.handle({ type: "goBack", itemId: g1 });
  expect(fs.readFileSync(campaignFile(), "utf8")).toBe('{ "system": "bol", "language": "German" }');

  const access: GmAccess = { workFolder: root, campaignDir: path.join(root, SAGA), skillsDir: "C:\\skills" };
  expect(isPathAllowed("Read", campaignFile(), access)).toBe(true);
  for (const tool of ["Write", "Edit"]) {
    for (const name of ["campaign.json", "CAMPAIGN.JSON", "Campaign.Json"]) expect(isPathAllowed(tool, path.join(root, SAGA, name), access), `${tool} ${name}`).toBe(false);
  }
  expect(isPathAllowed("Write", path.join(root, SAGA, "campaign-notes.md"), access)).toBe(true);
});

test("on the Table's own instructions the GM reads its game's pack where it lies and no other pack, and cannot load a skill", async () => {
  // As on the owner's PC: the packs are inside "rpg tools" in the working folder, which is otherwise closed to the GM.
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "table-pack-"));
  const systems = path.join(work, "rpg tools", "GMSkill", "systems");
  fs.mkdirSync(path.join(work, "Campaigns", "Saga"), { recursive: true });
  fs.cpSync(path.join(SYSTEMS_DIR, "bol"), path.join(systems, "bol"), { recursive: true });
  fs.cpSync(path.join(SYSTEMS_DIR, "bol"), path.join(systems, "fate"), { recursive: true });
  fs.writeFileSync(path.join(work, "rpg tools", "GMSkill", "SKILL.md"), "the core");
  const access: GmAccess = { workFolder: work, campaignDir: path.join(work, "Campaigns", "Saga"), skillsDir: path.join(systems, "bol"), noSkills: true };
  for (const tool of ["Read", "Glob", "Grep"]) {
    expect(isPathAllowed(tool, path.join(systems, "bol", "magic.md"), access), tool).toBe(true);
    expect(isPathAllowed(tool, "rpg tools/GMSkill/systems/bol/rules.md", access), tool).toBe(true);
    expect(isPathAllowed(tool, path.join(systems, "fate", "rules.md"), access), tool).toBe(false);
    expect(isPathAllowed(tool, path.join(systems, "bol", "..", "fate", "rules.md"), access), tool).toBe(false);
    expect(isPathAllowed(tool, path.join(work, "rpg tools", "GMSkill", "SKILL.md"), access), tool).toBe(false);
    expect(isPathAllowed(tool, path.join(work, "rpg tools"), access), tool).toBe(false);
  }
  for (const tool of ["Write", "Edit"]) expect(isPathAllowed(tool, path.join(systems, "bol", "rules.md"), access), tool).toBe(false);
  const can = makeCanUseTool(access);
  const opts = { signal: new AbortController().signal } as any;
  expect(await can("Skill", { skill: "barbarians-of-lemuria-dungeon-master" }, opts)).toMatchObject({ behavior: "deny" });
  expect(await can("Read", { file_path: path.join(systems, "bol", "rules.md") }, opts)).toMatchObject({ behavior: "allow" });
  // With a skill of Claude's own, as before, the Skill tool stays.
  expect(await makeCanUseTool({ ...access, noSkills: false })("Skill", { skill: "barbarians-of-lemuria-dungeon-master" }, opts)).toMatchObject({ behavior: "allow" });
  expect(BOL.dir).toBe(path.join(SYSTEMS_DIR, "bol"));
});

test("files of a pack that are not written out are named to the GM with their folder, and only then is a second folder offered for searches", async () => {
  const systemsDir = packsCopy();
  const core: GmSkillSource = { from: "core", text: "The core for every game. ".repeat(20) };
  // The Lemuria pack as it is: everything is written out, so no folder is named and none is offered.
  let table = tableWith(systemsDir, core);
  await table.handle(start());
  let note = gms.at(-1)!.opts.tableNote as string;
  expect(note).toContain("do not open or search for those files. The notes below");
  expect(note).toContain("always pass `path` set to that folder; searches without a folder are refused");
  expect(note).not.toContain("more files than are written out");
  // With one more file in the pack: it is named, with the pack's folder, and that folder may be searched.
  fs.writeFileSync(path.join(systemsDir, "bol", "gear.md"), "# Gear\n\nA long list.\n");
  resetTable();
  table = tableWith(systemsDir, core);
  await table.handle(start());
  note = gms.at(-1)!.opts.tableNote as string;
  expect(note).toContain(`do not open or search for those files. The pack has more files than are written out there (\`gear.md\`), in the folder \`${path.join(systemsDir, "bol")}\`: read one when a scene needs it. The notes below`);
  expect(note).toContain("always pass `path` set to that folder (or to the pack's folder); searches without a folder are refused");
  expect(note).not.toContain("# Gear");
});
