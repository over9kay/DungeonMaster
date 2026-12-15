// The Shadowrun pack (GMSkill\systems\shadowrun-5) on the whole Table: it loads, the contract's sample runner is
// read, and a Test is rolled with the wound modifier and the limit from her sheet; Push the Limit is paid from Edge, one
// payment per roll, and Close Call is there only on a glitch.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmSession } from "../server/gm/gm.ts";
import { parseParty } from "../server/saga/party.ts";
import { packFor } from "../server/systems/registry.ts";
import { AFTER_FAILED } from "../server/table/dice.ts";
import { rollForGm } from "../server/tools/dice.ts";
import { SET_SOUND_DESCRIPTION, setSoundDescription } from "../server/tools/tableTools.ts";
import type { SceneId } from "../shared/ambience.ts";
import { Table } from "../server/table.ts";
import { mainRoll } from "../shared/dice.ts";
import type { ClientMsg, Hero, TableRoll } from "../shared/protocol.ts";
import { systemSchema } from "../shared/system.ts";
import { afterChoices, chooseLimit, chooseSheetValue, crossChoice, defaultDice, explodeCost, limitChoices, mainRequest, rollSummary, stepAdjust, toggleWaive, withPenalties } from "../web/dice.ts";
import { dice as tableDice, FakeGm, gms, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";

const PACKS = SYSTEMS_DIR;
const SR_PACK = path.join(PACKS, "shadowrun-5");
const PARTY = fs.readFileSync(path.join(import.meta.dirname, "fixtures", "shadowrun-party.md"), "utf8");
const loaded = packFor(PACKS, "shadowrun-5");
if (!loaded.ok) throw new Error(loaded.problem);
const SR = loaded.pack;
const DICE = SR.system.dice;
const TEST = mainRoll(DICE);
const juno = (): Hero => parseParty(PARTY, SR.system.sheet).heroes[0];

beforeEach(() => {
  resetTable();
  fs.writeFileSync(path.join(root, SAGA, "party.md"), PARTY);
  fs.writeFileSync(path.join(root, SAGA, "campaign.json"), '{ "system": "shadowrun-5" }');
});

function srTable() {
  const systemsDir = fs.mkdtempSync(path.join(os.tmpdir(), "sr-systems-"));
  fs.cpSync(SYSTEMS_DIR, systemsDir, { recursive: true });
  fs.cpSync(SR_PACK, path.join(systemsDir, "shadowrun-5"), { recursive: true });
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
    rng: () => (tableDice.length ? tableDice.shift()! : 2),
    broadcast: (msg) => sent.push(structuredClone(msg)),
    gmSkill: () => ({ from: "core", text: "# Game Master\n\nRun the game the pack describes." }),
  });
}
const party = () => fs.readFileSync(path.join(root, SAGA, "party.md"), "utf8");
const ask = (request: unknown): ClientMsg => ({ type: "roll", laneId: 1, request } as ClientMsg);
const then = (rollId: string, after: string): ClientMsg => ({ type: "rollAfter", laneId: 1, rollId, after });
const waiting = (table: Table) => (table.snapshot() as any).pendingRolls as TableRoll[];
const lastError = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" && m.item.level === "error" ? m.item.text : null)).filter(Boolean).at(-1);
const heroOf = (table: Table) => (table.snapshot() as any).party.heroes[0] as Hero;
const begin = async (table: Table) => table.handle(start({ heroes: ["Juno Vex"] }));
const edge = (h: Hero) => h.trackers.find((t) => t.id === "edge") as any;

test("the pack loads from the registry: format 8, its books, its Table passages and its start files", () => {
  const raw = JSON.parse(fs.readFileSync(path.join(SR_PACK, "system.json"), "utf8"));
  expect(raw.format).toBe(8);
  expect(systemSchema.safeParse(raw).success).toBe(true);
  expect(SR.system).toMatchObject({ id: "shadowrun-5", name: "Shadowrun", edition: "Fifth Edition", look: { theme: "neon", badge: "Shadowrun" } });
  expect(SR.system.words).toMatchObject({ campaign: "campaign", character: "runner", characters: "runners" });
  expect(SR.system.prose.start).toEqual(["rules.md", "combat.md", "characters.md", "adventures.md", "world.md"]);
  for (const file of SR.system.prose.start) expect(fs.existsSync(path.join(SR_PACK, file)), file).toBe(true);
  // The city's sounds, and the weather and wild places it shares with the old world; no tavern, castle or sword fight.
  expect(SR.system.sounds).toEqual(expect.arrayContaining(["street", "citynight", "bar", "club", "serverroom", "gunfight", "rain", "storm"]));
  for (const old of ["tavern", "village", "castle", "ship", "battle"]) expect(SR.system.sounds).not.toContain(old);
  expect(SR.books?.map((b) => [b.id, b.filePages])).toEqual([["rots", 90], ["core", 489], ["rg", 218], ["sg", 234], ["rf", 258]]);
  expect(SR.table.gmRolls).toContain("{mode:'pool', count: <dice>, limit: <limit>}");
  expect(SR.table.playerRolls).toContain("Test: Agility + Pistols, wounds -1, limit Physical 7");
  expect(SR.table.fights).toContain("score_changes");
  // Every tool word the Table's passages name is one the pack has.
  const scene = SR.system.scene!;
  const words = new Set<string>(["start_fight", "update_fight", "end_fight", "party.md", "fight.json", "opposition.md", "limit", "owned", "first", "next_pass", "new_round", "score_changes", "scores", scene.gm.clear]);
  for (const k of scene.tags) [k.on, k.off, k.start].forEach((w) => w && words.add(w));
  const named = [...Object.values(SR.table).join(" ").matchAll(/`([a-z_.]+)`/g)].map((m) => m[1]);
  expect(named.filter((w) => !words.has(w))).toEqual([]);
});

test("the sample runner's sheet is read: attributes, skills with a specialisation, limits, Edge, monitors, nuyen", () => {
  const h = juno();
  expect(h).toMatchObject({ name: "Juno Vex", player: "Anna", description: "a street samurai" });
  const group = (id: string) => Object.fromEntries(h.ratings.find((g) => g.id === id)!.values.map((v) => [v.name, v.value]));
  expect(group("attributes")).toEqual({ Body: 6, Agility: 5, Reaction: 5, Strength: 5, Willpower: 3, Logic: 2, Intuition: 4, Charisma: 2, Edge: 2, Magic: 0 });
  expect(group("skills")).toMatchObject({ Pistols: 5, Blades: 4, "Blades with Swords": 6, Intimidation: 2 });
  expect(group("limits")).toEqual({ Physical: 7, Mental: 4, Social: 4 });
  expect(edge(h)).toMatchObject({ kind: "pool", current: 2, max: 2 });
  const tr = (id: string) => h.trackers.find((t) => t.id === id) as any;
  expect(tr("physical")).toMatchObject({ kind: "boxes", filled: 0, size: 11 });
  expect(tr("stun")).toMatchObject({ kind: "boxes", filled: 0, size: 10 });
  expect(tr("nuyen")).toMatchObject({ kind: "counter", value: 3200 });
  expect(h.lists.map((l) => l.name)).toEqual(["Qualities", "Weapons", "Armor", "Augmentations", "Gear", "Contacts"]);
  expect(h.penalties).toEqual([{ name: "Wounds", value: 0 }]);
  // The wound modifier is worked out per monitor: 2 Physical and 2 Stun are no penalty yet, 3 and 3 are -2.
  const marked = (p: number, s: number) => parseParty(PARTY.replace("Physical: 0/11", `Physical: ${p}/11`).replace("Stun: 0/10", `Stun: ${s}/10`), SR.system.sheet).heroes[0].penalties;
  expect(marked(2, 2)).toEqual([{ name: "Wounds", value: 0 }]);
  expect(marked(3, 3)).toEqual([{ name: "Wounds", value: -2 }]);
});

test("a Test: Agility + Pistols, the wound modifier from the ticked boxes, limit Physical from the sheet", async () => {
  const table = srTable();
  await begin(table);
  // Three Physical boxes are filled: wounds -1.
  for (let i = 0; i < 3; i++) await table.handle({ type: "tracker", laneId: 1, tracker: "physical", change: { step: 1 } } as ClientMsg);
  expect(party()).toContain("Physical: 3/11");
  const h = heroOf(table);
  expect(h.penalties).toEqual([{ name: "Wounds", value: -1 }]);
  // The tray: the pair from the sheet, the penalty filled in, the Physical limit button.
  expect(limitChoices(h, TEST)).toEqual([{ name: "Physical", value: 7 }, { name: "Mental", value: 4 }, { name: "Social", value: 4 }]);
  const picked = chooseSheetValue(defaultDice(TEST), crossChoice(h, TEST.adds![0], "Agility", "Pistols")!, TEST);
  const s = chooseLimit(withPenalties(picked, TEST, h), { name: "Physical", value: 7 });
  expect(s).toMatchObject({ penalty: -1, penaltyWhy: "wounds −1" });
  expect(rollSummary(s, TEST)).toBe("Agility + Pistols, wounds −1, 9 dice, limit Physical 7");
  // The wound modifier is not sent: the Table reads it off the sheet.
  const request = mainRequest(s, TEST);
  expect(request).toEqual({ roll: "test", dice: 10, limitUse: "Physical", use: ["Agility", "Pistols"] });
  // The Table rolls it, and the label is the one the GM's notes show.
  tableDice.push(6, 5, 5, 3, 2, 2, 1, 1, 1);
  await table.handle(ask(request));
  expect(lastError()).toBeUndefined();
  const r = waiting(table)[0];
  expect(`${r.label}: ${r.text}`).toBe("Test: Agility + Pistols, wounds -1, limit Physical 7: 9d6 (6,5,5,3,2,2,1,1,1) = 3 hits");
  // A smartlink's +2 on top: the wounds and the player's own dice are named apart, each with its number.
  const smartlink = stepAdjust(stepAdjust(s, 1, TEST), 1, TEST);
  expect(rollSummary(smartlink, TEST)).toBe("Agility + Pistols, wounds −1, dice +2, 11 dice, limit Physical 7");
  tableDice.push(6, 5, 5, 3, 2, 2, 1, 1, 1, 4, 4);
  await table.handle(ask(mainRequest(smartlink, TEST)));
  const linked = waiting(table)[1];
  expect(`${linked.label}: ${linked.text}`).toBe("Test: Agility + Pistols, wounds -1, dice +2, limit Physical 7: 11d6 (6,5,5,3,2,2,1,1,1,4,4) = 3 hits");
  // Damage resistance: Body alone, the Armor on the dice, the wounds waived, no limit.
  const resist = toggleWaive(stepAdjust(chooseSheetValue(withPenalties(defaultDice(TEST), TEST, h), { names: ["Body"], value: 6 }, TEST), 1, TEST));
  expect(rollSummary(resist, TEST)).toBe("Body, wounds waived, dice +1, 7 dice");
  tableDice.push(6, 5, 2, 2, 2, 2, 2);
  await table.handle(ask(mainRequest(resist, TEST)));
  const soak = waiting(table)[2];
  expect(`${soak.label}: ${soak.text}`).toBe("Test: Body, wounds waived, dice +1: 7d6 (6,5,2,2,2,2,2) = 2 hits");
  // No glitch (3 ones of 9 dice): Close Call is not offered, and the Table refuses it.
  expect(afterChoices(r, DICE).map((a) => a.id)).toEqual(["push", "second"]);
  sent.length = 0;
  await table.handle(then(r.id, "closecall"));
  expect(lastError()).toBe(AFTER_FAILED);
  expect(party()).toContain("Edge: 2/2");
});

test("Push the Limit before the roll: 1 Edge, the Edge rating in dice, sixes explode, no limit; then no Second Chance", async () => {
  const table = srTable();
  await begin(table);
  expect(explodeCost(TEST, heroOf(table))).toEqual({ amount: 1, what: "Edge", dice: 2, can: true });
  tableDice.push(6, 5, 2, 2, 3, 3, 2, 4, 2, 2, 2, 6, 5, 1);
  await table.handle(ask({ roll: "test", dice: 10, explode: true, limitUse: "Physical", use: ["Agility", "Pistols"] }));
  expect(lastError()).toBeUndefined();
  // Only the Edge line changed in party.md, the other lines (Metatype, Essence, Initiative ...) are kept as written.
  expect(party()).toBe(PARTY.replace("Edge: 2/2", "Edge: 1/2"));
  const r = waiting(table)[0];
  expect(r).toMatchObject({ label: "Test: Agility + Pistols, Push the Limit (+2 dice, sixes explode, no limit)", paid: "1 Edge", total: 4 });
  expect(r.text).toBe("12d6 (6,5,2,2,3,3,2,4,2,2,2,6) + 2 more (5,1) = 4 hits");
  expect(r).not.toHaveProperty("limit");
  // One payment from Edge per roll: Second Chance and Push the Limit after are neither offered nor accepted.
  expect(afterChoices(r, DICE).map((a) => a.id)).toEqual([]);
  sent.length = 0;
  await table.handle(then(r.id, "second"));
  expect(lastError()).toBe(AFTER_FAILED);
  expect(party()).toContain("Edge: 1/2");
});

test("Close Call is offered on a glitch and takes it away for 1 Edge; after it nothing more from Edge", async () => {
  const table = srTable();
  await begin(table);
  tableDice.push(1, 1, 1, 5, 2);
  await table.handle(ask({ roll: "test", dice: 5, use: ["Agility", "Pistols"] }));
  const r = waiting(table)[0];
  expect(r).toMatchObject({ glitch: "glitch", total: 1 });
  expect(afterChoices(r, DICE).map((a) => a.id)).toEqual(["push", "second", "closecall"]);
  await table.handle(then(r.id, "closecall"));
  expect(lastError()).toBeUndefined();
  expect(party()).toContain("Edge: 1/2");
  const saved = waiting(table)[0];
  expect(saved.text).toBe("5d6 (1,1,1,5,2) = 1 hit, glitch, Close Call: glitch removed");
  expect(saved).not.toHaveProperty("glitch");
  expect(afterChoices(saved, DICE)).toEqual([]);
  sent.length = 0;
  await table.handle(then(r.id, "second"));
  expect(lastError()).toBe(AFTER_FAILED);
  expect(party()).toContain("Edge: 1/2");
});

test("a combat as the pack's prose runs it: squad, lieutenant, an owned drone, conditions on a runner, Initiative costs, passes, the hidden Overwatch Score", async () => {
  const table = srTable();
  await begin(table);
  const fight = gms[0].opts.fight!;
  const out = await fight({
    op: "start",
    args: {
      opponents: [
        { name: "Rustline Gangers (PR 2)", kind: "squad", heads: 4 },
        { name: "Rustline boss", kind: "lieutenant", monitor: 11 },
        { name: "Rotor drone", kind: "drone", side: "owned", owner: "Juno Vex", monitor: 8 },
      ],
      scores: [{ who: "Juno Vex", score: 15 }, { who: "Rustline Gangers (PR 2)", score: 9 }, { who: "Rustline boss", score: 12 }, { who: "Rotor drone", score: 13 }],
    },
  });
  expect(out.ok, out.text).toBe(true);
  expect(out.text).not.toMatch(/\bhero/i);
  const step = async (args: Record<string, unknown>) => {
    const r = await fight({ op: "update", args });
    expect(r.ok, r.text).toBe(true);
    return r.text;
  };
  const withCond = await step({ conditions_on: [{ who: "Juno Vex", condition: "Full Defense" }], score_changes: [{ who: "Juno Vex", by: -10 }] });
  expect(withCond).toContain("Runners: Juno Vex");
  expect(withCond).toContain("Full Defense");
  await step({ score_changes: [{ who: "Rustline boss", by: -5 }], damage: [{ opponent: "Rotor drone", amount: 2 }, { opponent: "Rustline boss", amount: 3 }], down: [{ opponent: "Rustline Gangers (PR 2)", count: 1 }] });
  await step({ next_pass: true });
  await step({ new_round: true, scores: [{ who: "Juno Vex", score: 14 }, { who: "Rustline Gangers (PR 2)", score: 8 }, { who: "Rustline boss", score: 11 }, { who: "Rotor drone", score: 10 }], first: "Juno Vex" });
  await step({ counters: [{ counter: "overwatch", by: 4 }, { counter: "alarm", by: 1 }] });
  expect(await step({ counters: [{ counter: "overwatch", reveal: true }] })).toContain("Overwatch Score 4");
  await step({ counters: [{ counter: "overwatch", reveal: false }] });
  expect((await fight({ op: "end", args: {} })).ok).toBe(true);
});

test("the pack's own runners in characters.md read as sheets", () => {
  const text = fs.readFileSync(path.join(SR_PACK, "characters.md"), "utf8");
  const blocks = [...text.matchAll(/```\n(## [^\n]+\n[\s\S]*?)```/g)].map((m) => m[1]);
  expect(blocks).toHaveLength(5);
  const heroes = parseParty(`# The crew\n\n${blocks.join("\n")}`, SR.system.sheet).heroes;
  expect(heroes.map((h) => h.name)).toEqual(["Juno Vex", "Silas Marrow", "Tink Halvorsen", "Dez Okonkwo", "Bram Teller"]);
  for (const h of heroes) {
    expect(h.plain, h.name).toBeUndefined();
    const attrs = Object.fromEntries(h.ratings.find((g) => g.id === "attributes")!.values.map((v) => [v.name, v.value]));
    expect(Object.keys(attrs), h.name).toHaveLength(10);
    expect(h.ratings.find((g) => g.id === "limits")!.values, h.name).toHaveLength(3);
    expect(edge(h), h.name).toMatchObject({ kind: "pool", current: attrs.Edge, max: attrs.Edge });
    const box = (id: string) => h.trackers.find((t) => t.id === id) as any;
    expect(box("physical").size, h.name).toBe(8 + Math.ceil(attrs.Body / 2));
    expect(box("stun").size, h.name).toBe(8 + Math.ceil(attrs.Willpower / 2));
  }
  expect(heroes[2].trackers.find((t) => t.id === "matrix")).toMatchObject({ filled: 0, size: 10 });
  expect(heroes[1].lists.find((l) => l.name === "Spells")!.items).toContain("Stunbolt (mana, LOS, instant, Stun, drain F-3)");
  expect(heroes[4].lists.find((l) => l.name === "Gear")!.items.some((g) => g.startsWith("rotor drone (") && g.includes("Condition 0/8, Matrix 0/10"))).toBe(true);
});

test("the GM's own rolls in the pack's examples can be rolled: a pool with a limit, a pushed pool, an Initiative sum", () => {
  const faces = (list: number[]) => {
    let i = 0;
    return () => list[i++ % list.length];
  };
  expect(rollForGm({ mode: "pool", count: 9, limit: 5 } as any, DICE, faces([6, 6, 6, 6, 6, 6, 2, 2, 2])).total).toBe(5);
  expect(rollForGm({ mode: "pool", count: 3, explode: true } as any, DICE, faces([6, 2, 2, 5])).total).toBe(2);
  expect(rollForGm({ count: 1, sides: 6, modifier: 8 } as any, DICE, faces([4])).total).toBe(12);
  expect(DICE.gm.examples).toContain("{mode:'pool',count:11,explode:true}");
});

test("the city's sounds: a saved sound Shadowrun does not offer is not played on, and set_sound names the city", async () => {
  const table = srTable();
  await begin(table);
  const stateFile = path.join(root, SAGA, "table-state.json");
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  fs.writeFileSync(stateFile, JSON.stringify({ ...state, scene: "street" }));
  await srTable().handle(start({ resume: true }));
  expect((sent.filter((m) => m.type === "evening").at(-1) as any).scene).toBe("street");
  fs.writeFileSync(stateFile, JSON.stringify({ ...JSON.parse(fs.readFileSync(stateFile, "utf8")), scene: "battle" }));
  sent.length = 0;
  await srTable().handle(start({ resume: true }));
  expect((sent.filter((m) => m.type === "evening").at(-1) as any).scene).toBeNull();
  expect(JSON.parse(fs.readFileSync(stateFile, "utf8")).scene).toBeNull();
  const description = setSoundDescription(SR.system.sounds as SceneId[]);
  expect(description).toContain("(city street, city at night, rain on a city street, a change of mood)");
  expect(description).not.toContain("tavern");
  expect(setSoundDescription()).toBe(SET_SOUND_DESCRIPTION);
});
