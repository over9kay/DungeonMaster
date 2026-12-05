import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { GmSession, type QueryFn, type GmOptions } from "../server/gm.ts";
import { buildTableNote } from "../server/round.ts";
import { findGmSkill, GM_SKILL } from "../server/skill.ts";
import { Table } from "../server/table.ts";
import type { ServerMsg } from "../shared/protocol.ts";

const BODY = "# Dungeon Master\n\n" + "You are the Game Master. The Game Master has the last word. ".repeat(8);
const FILE = `---\nname: ${GM_SKILL}\ndescription: Run the game.\n---\n\n${BODY}\n`;

function dirs() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "skill-"));
  const skills = path.join(base, "skills");
  const backup = path.join(base, "GMSkill");
  return {
    skills,
    backup,
    install: (text = FILE) => (fs.mkdirSync(path.join(skills, GM_SKILL), { recursive: true }), fs.writeFileSync(path.join(skills, GM_SKILL, "SKILL.md"), text)),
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
  const usual = buildTableNote({ campaignFolder: "Saga", lanes: [] });
  expect(usual).toContain("through the barbarians-of-lemuria-dungeon-master skill. Load that skill and follow it.");
  expect(usual).not.toContain("# Game Master instructions");
  const backup = buildTableNote({ campaignFolder: "Saga", lanes: [], pictures: true, skillText: BODY });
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
  expect(calls.map((c) => c.options.skills)).toEqual([[GM_SKILL], [GM_SKILL], undefined]);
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
