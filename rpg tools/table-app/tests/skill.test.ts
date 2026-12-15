import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { GmSession, type QueryFn, type GmOptions } from "../server/gm/gm.ts";
import { buildTableNote } from "../server/table/round.ts";
import { CORE_SKILL, findGmSkill, LEGACY_SKILL } from "../server/gm/skill.ts";
import { startProse } from "../server/systems/registry.ts";
import { Table } from "../server/table.ts";
import type { ServerMsg } from "../shared/protocol.ts";
import { BOL, bolGame, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";

const BODY = "# Dungeon Master\n\n" + "You are the Game Master. The Game Master has the last word. ".repeat(8);
const FILE = `---\nname: ${LEGACY_SKILL}\ndescription: Run the game.\n---\n\n${BODY}\n`;

function dirs() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "skill-"));
  const skills = path.join(base, "skills");
  const backup = path.join(base, "GMSkill");
  return {
    skills,
    backup,
    install: (text = FILE) => (fs.mkdirSync(path.join(skills, LEGACY_SKILL), { recursive: true }), fs.writeFileSync(path.join(skills, LEGACY_SKILL, "SKILL.md"), text)),
    backUp: (text = FILE) => (fs.mkdirSync(backup, { recursive: true }), fs.writeFileSync(path.join(backup, "SKILL.md"), text)),
  };
}

test("the installed skill is used when it is there, whatever the backup holds", () => {
  const d = dirs();
  d.install();
  d.backUp("---\nname: x\n---\nAn older copy. " + "x".repeat(300));
  expect(findGmSkill(d.skills, d.backup)).toEqual({ from: "installed" });
});

test("without the installed skill the backup copy's instructions are taken, without its heading lines", () => {
  const d = dirs();
  d.backUp("\uFEFF" + FILE.replace(/\n/g, "\r\n"));
  const found = findGmSkill(d.skills, d.backup);
  expect(found.from).toBe("backup");
  const text = (found as { text: string }).text;
  expect(text.startsWith("# Dungeon Master")).toBe(true);
  expect(text).not.toContain("description: Run the game.");
  expect(text).toContain("The Game Master has the last word.");
});

test("an empty or missing skill counts as not there", () => {
  const d = dirs();
  expect(findGmSkill(d.skills, d.backup)).toEqual({ from: "none" });
  d.install("---\nname: x\n---\n");
  d.backUp("too short");
  expect(findGmSkill(d.skills, d.backup)).toEqual({ from: "none" });
  // An installed skill that is empty falls through to a good backup.
  d.backUp();
  expect(findGmSkill(d.skills, d.backup).from).toBe("backup");
});

test("with the backup, the GM's notes carry the instructions themselves and say not to load a skill", () => {
  const usual = buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [] });
  expect(usual).toContain("through the barbarians-of-lemuria-dungeon-master skill. Load that skill and follow it.");
  expect(usual).not.toContain("# Game Master instructions");
  const backup = buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [], pictures: true, skillText: BODY });
  expect(backup).not.toContain("Load that skill");
  expect(backup).toContain("do not try to load a skill");
  expect(backup.endsWith(`# Game Master instructions\n\n${BODY}`)).toBe(true);
  // The table's own notes are all still there, before the instructions.
  expect(backup.indexOf("13. Start a new saga in English")).toBeGreaterThan(0);
  expect(backup.indexOf("13. Start a new saga in English")).toBeLessThan(backup.indexOf("# Game Master instructions"));
});

test("the GM asks Claude for the skill only when it is installed", async () => {
  const calls: any[] = [];
  const fn = ((params: any) => (calls.push(params), (async function* () {})())) as unknown as QueryFn;
  const base = { projectRoot: "C:\\P", skillsDir: "C:\\S", tableNote: "NOTE", queryFn: fn };
  await new GmSession(base).send("a");
  await new GmSession({ ...base, useSkill: true }).send("a");
  await new GmSession({ ...base, useSkill: false }).send("a");
  expect(calls.map((c) => c.options.skills)).toEqual([[LEGACY_SKILL], [LEGACY_SKILL], undefined]);
});

class FakeGm extends EventEmitter {
  busy = false;
  constructor(public opts: GmOptions) {
    super();
  }
  async send() {}
  stop() {}
  setModel() {}
}

function tableWith(source: ReturnType<typeof findGmSkill> | undefined) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skill-table-"));
  fs.mkdirSync(path.join(root, "Saga"));
  fs.writeFileSync(path.join(root, "Saga", "party.md"), fs.readFileSync(path.join(import.meta.dirname, "fixtures", "party-session1.md"), "utf8"));
  const sent: ServerMsg[] = [];
  const gms: FakeGm[] = [];
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => (gms.push(new FakeGm(opts)), gms.at(-1) as any),
    broadcast: (msg) => sent.push(structuredClone(msg)),
    ...(source ? { gmSkill: () => source } : {}),
  });
  const start = () => table.handle({ type: "startEvening", folder: "Saga", newSaga: null, copyHeroesFrom: null, heroes: ["Bear"], newPlayers: [], resume: false });
  const notices = () => sent.flatMap((m) => (m.type === "notice" && m.item.kind === "notice" ? [m.item] : []));
  return { table, start, gms, notices };
}

test("an evening with the skill installed starts as always, without a word about it", async () => {
  for (const source of [undefined, { from: "installed" } as const]) {
    const t = tableWith(source);
    await t.start();
    expect(t.gms[0].opts.useSkill).toBe(true);
    expect(t.gms[0].opts.tableNote).toContain("Load that skill and follow it.");
    expect(t.notices()).toEqual([]);
  }
});

test("an evening without the skill plays from the backup and tells the players so", async () => {
  const t = tableWith({ from: "backup", text: BODY });
  await t.start();
  expect(t.gms[0].opts.useSkill).toBe(false);
  expect(t.gms[0].opts.tableNote).toContain(`# Game Master instructions\n\n${BODY}`);
  expect(t.notices()).toEqual([expect.objectContaining({ level: "info", text: "The GM skill is not installed on this PC, so the GM plays from the Table's backup copy of it." })]);
});

test("with neither skill nor backup the evening still starts, with a clear warning", async () => {
  const t = tableWith({ from: "none" });
  await t.start();
  expect(t.gms[0].opts.useSkill).toBe(false);
  expect(t.gms[0].opts.tableNote).not.toContain("# Game Master instructions");
  expect(t.notices()).toEqual([expect.objectContaining({ level: "error", text: expect.stringContaining("Neither the GM skill nor the Table's backup copy of it was found") })]);
});

// The skill for every game: a core in the Table's own folder, with one pack per game beside it.

const CORE_BODY = "# Game Master\n\n" + "You run the game the pack describes. Read the pack's rules.md first. ".repeat(6);
const CORE_FILE = `---\nname: ${CORE_SKILL}\ndescription: Run any tabletop game.\n---\n\n${CORE_BODY}\n`;

test("when the Table's own skill folder holds the core, the core is used, whatever is installed for Claude", () => {
  const d = dirs();
  d.backUp(CORE_FILE);
  expect(findGmSkill(d.skills, d.backup)).toEqual({ from: "core", text: CORE_BODY.trim() });
  // The single Lemuria skill, still installed for ordinary chats, plays no part.
  d.install();
  expect(findGmSkill(d.skills, d.backup)).toEqual({ from: "core", text: CORE_BODY.trim() });
});

test("a skill of any other name in the Table's folder is not taken for the core", () => {
  const d = dirs();
  d.backUp(CORE_FILE.replace(CORE_SKILL, `${CORE_SKILL}-draft`));
  expect(findGmSkill(d.skills, d.backup).from).toBe("backup");
  // The name must be in the lines at the top, not somewhere in the text.
  d.backUp(FILE.replace(BODY, `${BODY}\n\nname: ${CORE_SKILL}\n`));
  expect(findGmSkill(d.skills, d.backup).from).toBe("backup");
});

test("with the Table's own instructions the GM gets no skill at all, and no tool to load one", async () => {
  const calls: any[] = [];
  const fn = ((params: any) => (calls.push(params), (async function* () {})())) as unknown as QueryFn;
  const base = { projectRoot: "C:\P", skillsDir: "C:\S", tableNote: "NOTE", queryFn: fn };
  await new GmSession({ ...base, noSkills: true }).send("a");
  await new GmSession(base).send("a");
  const [own, usual] = calls.map((c) => c.options);
  // An empty list, not a missing one: without the option Claude would offer its usual skills.
  expect(own.skills).toEqual([]);
  expect(own.tools).not.toContain("Skill");
  expect(own.allowedTools).not.toContain("Skill");
  expect(own.tools).toEqual(usual.tools.filter((t: string) => t !== "Skill"));
  expect(own.allowedTools).toEqual(usual.allowedTools.filter((t: string) => t !== "Skill"));
  expect(usual.tools).toContain("Skill");
});

test("an evening on the Table's own instructions hands the GM the core and the game's pack, and nothing of Claude's skills", async () => {
  const t = tableWith({ from: "core", text: CORE_BODY });
  await t.start();
  const opts = t.gms[0].opts;
  expect(opts.noSkills).toBe(true);
  expect(opts.useSkill).toBe(false);
  // What the GM may read besides the campaign is this game's pack, not Claude's skills folder.
  expect(opts.skillsDir).toBe(BOL.dir);
  const note = opts.tableNote;
  expect(note).toContain("You are running Barbarians of Lemuria as Game Master. Your complete Game Master instructions are written out at the end of these notes");
  expect(note).toContain("there is no skill to load, and the game's pack is written out there as well, each of its files under its own name: do not open or search for those files");
  expect(note).not.toContain("Load that skill");
  expect(note).not.toContain("not installed on this PC");
  expect(note.endsWith(`# Game Master instructions\n\n${CORE_BODY}\n\n# The pack for this game: Barbarians of Lemuria\n\n${startProse(BOL)}`)).toBe(true);
  // The table's own notes are the same as on any other evening, apart from their first paragraph, and from the
  // skill's folder as a place to search: there is none, and the whole pack is written out.
  const rest = (text: string) => text.slice(text.indexOf("\n1. The players sit together"), text.includes("\n\n# Game Master instructions") ? text.indexOf("\n\n# Game Master instructions") : undefined);
  const legacy = tableWith({ from: "installed" });
  await legacy.start();
  expect(rest(legacy.gms[0].opts.tableNote)).toContain("set to that folder (or to the skill's folder); searches");
  expect(rest(note)).toBe(rest(legacy.gms[0].opts.tableNote).replace(" (or to the skill's folder)", ""));
  // Nothing is said to the players: this is the usual way, not a stand-in.
  expect(t.notices()).toEqual([]);
});

test("the core is known by its name however the line at the top is written: in quotes, or with a comment after it", () => {
  const d = dirs();
  for (const line of [`name: "${CORE_SKILL}"`, `name: '${CORE_SKILL}'`, `name: ${CORE_SKILL} # the core for every game`, `name:   ${CORE_SKILL}  `]) {
    d.backUp(CORE_FILE.replace(`name: ${CORE_SKILL}`, line));
    // With the single Lemuria skill still installed, the Table must not fall back to it.
    d.install();
    expect(findGmSkill(d.skills, d.backup), line).toEqual({ from: "core", text: CORE_BODY.trim() });
  }
  // A longer name in quotes is still another skill.
  d.backUp(CORE_FILE.replace(`name: ${CORE_SKILL}`, `name: "${CORE_SKILL}-draft"`));
  expect(findGmSkill(d.skills, d.backup).from).toBe("installed");
});
