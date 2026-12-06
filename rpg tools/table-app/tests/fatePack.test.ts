// The Fate Core pack on the whole Table: it loads, a sheet is read, and a conflict runs with an invoke that comes
// after the Game Master read the roll, a free invoke, a boost, stress boxes and consequences.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmSession } from "../server/gm.ts";
import { loadPack } from "../server/systems/registry.ts";
import { Table } from "../server/table.ts";
import type { ClientMsg, TableRoll } from "../shared/protocol.ts";
import { dice as tableDice, FakeGm, gms, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./tableHelpers.ts";

/** Where the pack is. */
export const FATE_PACK = path.join(import.meta.dirname, "fixtures", "packs", "fate");
const PARTY = fs.readFileSync(path.join(import.meta.dirname, "fixtures", "fate-party.md"), "utf8");
const loaded = loadPack(FATE_PACK);
if (!loaded.ok) throw new Error(loaded.problem);
const FATE = loaded.pack;

beforeEach(() => {
  resetTable();
  fs.writeFileSync(path.join(root, SAGA, "party.md"), PARTY);
  fs.writeFileSync(path.join(root, SAGA, "campaign.json"), '{ "system": "fate" }');
});

function fateTable() {
  const systemsDir = fs.mkdtempSync(path.join(os.tmpdir(), "fate-systems-"));
  fs.cpSync(SYSTEMS_DIR, systemsDir, { recursive: true });
  fs.cpSync(FATE_PACK, path.join(systemsDir, "fate"), { recursive: true });
  return new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\skills",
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
const board = () => JSON.parse(fs.readFileSync(path.join(root, SAGA, "fight.json"), "utf8"));
const then = (laneId: number, rollId: string, after: string, tag?: unknown): ClientMsg => ({ type: "rollAfter", laneId, rollId, after, ...(tag ? { tag } : {}) } as ClientMsg);
const waiting = (table: Table) => (table.snapshot() as any).pendingRolls as TableRoll[];
const lastError = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" && m.item.level === "error" ? m.item.text : null)).filter(Boolean).at(-1);
const begin = async (table: Table) => table.handle(start({ heroes: ["Zara Venn", "Brannoch"] }));
const told = () => gms[0].sent.at(-1) ?? "";
const heroes = (table: Table) => (table.snapshot() as any).party.heroes as any[];

test("the pack names its game, its books and its prose, and its Table passages are there", () => {
  expect(FATE.system).toMatchObject({ id: "fate", name: "Fate Core", look: { theme: "lantern", badge: "Fate" } });
  expect(FATE.system.words).toMatchObject({ campaign: "campaign", character: "character" });
  for (const file of ["rules.md", ...FATE.system.prose.start]) expect(fs.existsSync(path.join(FATE_PACK, file)), file).toBe(true);
  expect(FATE.system.prose.start[0]).toBe("rules.md");
  expect(FATE.books?.map((b) => [b.id, b.filePages])).toEqual([["core", 310], ["core-de", 322]]);
  expect(FATE.table.gmRolls).toContain("{mode:'fate'");
  expect(FATE.table.playerRolls).toContain("changed since you read it");
  expect(FATE.table.fights).toContain("clear_scene_aspects");
  // Every tool word the Table's passages name is one the pack has.
  const scene = FATE.system.scene!;
  const words = new Set<string>(["start_fight", "update_fight", "end_fight", "party.md", "fight.json", "count", scene.gm.clear]);
  for (const k of scene.tags) [k.on, k.off, k.counts?.arg].forEach((w) => w && words.add(w));
  const named = [...Object.values(FATE.table).join(" ").matchAll(/`([a-z_.]+)`/g)].map((m) => m[1]);
  expect(named.filter((w) => !words.has(w))).toEqual([]);
});

test("a Fate sheet is read: fate points, stress boxes with their numbers, consequence slots, aspects, skills", async () => {
  const table = fateTable();
  await begin(table);
  const [zara, brannoch] = heroes(table);
  expect(zara.trackers.map((t: any) => [t.id, t.kind])).toEqual([["fate", "counter"], ["physical", "boxes"], ["mental", "boxes"], ["consequences", "slots"], ["aspects", "tags"]]);
  expect(zara.trackers[0]).toMatchObject({ value: 3, aside: { word: "refresh", value: 3 } });
  expect(brannoch.trackers[1]).toMatchObject({ mode: "ticked", ticked: [true, false, false, false], values: [1, 2, 3, 4] });
  expect(brannoch.trackers[3].slots).toEqual([{ name: "Mild", text: "Rope-Burned Hands", value: 2, marked: true }, { name: "Moderate", text: "", value: 4 }, { name: "Severe", text: "", value: 6 }]);
  expect(zara.trackers[4].tags[0]).toEqual({ text: "Disgraced Harbour Inspector (high concept)" });
  expect(gms[0].sent[0]).toBe("Continue our campaign. At the table today: Zara Venn, Brannoch. Give us the recap and open the scene.");
});

test("a conflict: aspects before it starts, opponents by kind, an invoke after the GM read the roll, a free invoke, a boost that goes when used, boxes by their number", async () => {
  const table = fateTable();
  await begin(table);
  const fight = gms[0].opts.fight!;
  // The scene's aspects need no conflict.
  expect(await fight({ op: "update", args: { aspects_on: [{ aspect: "Fog Thick as Wool", count: 1 }, { aspect: "Slippery Planks" }, { aspect: "Something Under the Pier", hidden: true }], boosts_on: [{ who: "Zara Venn", boost: "Off Balance" }], counters: [{ counter: "gmFate", to: 2 }] } })).toEqual({
    ok: true,
    text: "No conflict on screen. Heroes: Zara Venn Off Balance [boost] ×1. Scene: Fog Thick as Wool ×1, Slippery Planks, Something Under the Pier (hidden). GM fate points 2.",
  });
  const started = await fight({ op: "start", args: { opponents: [{ name: "Silas Crane", kind: "main", physical: 3, mental: 3, consequences: 3, aspects: ["Smiling Knife"], zone: "Quay" }, { name: "Dock thugs", kind: "toughMob", heads: 4, stress: 1 }, { name: "Lookout", kind: "nameless" }], order: ["Zara Venn", "Silas Crane", "Brannoch", "Dock thugs", "Lookout"] } });
  expect(started.text).toBe(
    "Conflict, round 1, turn: Zara Venn. Order: Zara Venn, Silas Crane, Brannoch, Dock thugs, Lookout. Silas Crane [in Quay] Physical stress [ ][ ][ ], Mental stress [ ][ ][ ], Consequences 2[ ] 4[ ] 6[ ] (Smiling Knife); Dock thugs 4 of 4 standing, Stress [ ]; Lookout. Heroes: Zara Venn Off Balance [boost] ×1. Scene: Fog Thick as Wool ×1, Slippery Planks, Something Under the Pier (hidden). GM fate points 2.",
  );
  gms[0].turn("Crane smiles.", "aaaaaaaa-0001");

  // The roll takes the skill from the sheet, and goes to the GM as rolled.
  tableDice.push(3, 2, 1, 2);
  await table.handle({ type: "roll", laneId: 1, request: { roll: "skill", modifier: 4, use: ["Investigate"] } } as ClientMsg);
  const id = waiting(table)[0].id;
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Zara Venn", text: "I read him." }] });
  expect(told()).toContain("Zara Venn: I read him. [Table dice: Skill Roll: Investigate, +4: 4dF (+,0,-,0) = +0 +4 = +4 (Great)]");
  gms[0].turn("Against Superb (+5): one short. Who invokes?", "aaaaaaaa-0002");

  // Now the players answer on that roll: a fate point, the fog's free invoke, her boost.
  await table.handle(then(1, id, "invoke"));
  await table.handle(then(1, id, "free", { target: { scene: true }, text: "Fog Thick as Wool" }));
  await table.handle(then(1, id, "boost", { target: { hero: "Zara Venn" }, text: "Off Balance" }));
  expect(lastError()).toBeUndefined();
  expect(waiting(table)[0]).toMatchObject({ total: 10, sent: 0, text: "4dF (+,0,-,0) = +0 +4 = +4 (Great), Invoke +2 = +6 (Fantastic), Free invoke +2 = +8 (Legendary), Boost +2 = +10" });
  expect(party()).toContain("Fate Points: 2 (refresh 3)\nPhysical Stress: [ ][ ][ ]");
  // The aspect stays without its free invoke; the boost is gone.
  expect(board().tags.map((t: any) => [t.kind, t.text, t.count ?? 0])).toEqual([["aspect", "Fog Thick as Wool", 0], ["aspect", "Slippery Planks", 0], ["aspect", "Something Under the Pier", 0], ["aspect", "Smiling Knife", 0]]);
  // Neither can pay again, and a hidden aspect never pays.
  await table.handle(then(1, id, "free", { target: { scene: true }, text: "Fog Thick as Wool" }));
  expect(lastError()).toBeDefined();
  sent.length = 0;
  await table.handle(then(1, id, "boost", { target: { hero: "Zara Venn" }, text: "Off Balance" }));
  expect(lastError()).toBeDefined();
  sent.length = 0;
  await table.handle(then(1, id, "free", { target: { scene: true }, text: "Something Under the Pier" }));
  expect(lastError()).toBeDefined();
  // A player cannot give a boost; an aspect they can.
  sent.length = 0;
  await table.handle({ type: "fightClick", click: { op: "tag", kind: "boost", target: { hero: "Brannoch" }, text: "Lucky", on: true } } as ClientMsg);
  expect(lastError()).toBe("Only the Game Master gives a boost.");
  await table.handle({ type: "fightClick", click: { op: "tag", kind: "aspect", target: { scene: true }, text: "Crates Everywhere", on: true } } as ClientMsg);

  // Brannoch ticks his second stress box; someone ticks Crane's moderate consequence.
  await table.handle({ type: "tracker", laneId: 2, tracker: "physical", change: { tick: 1, on: true } } as ClientMsg);
  await table.handle({ type: "fightClick", click: { op: "track", id: "silas-crane", track: "consequences", delta: 1, box: 1 } } as ClientMsg);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Zara Venn", text: "" }] });
  expect(told()).toContain("Zara Venn Fate Points 3 → 2; Fog Thick as Wool (scene) free invokes 1 → 0; Off Balance (Zara Venn) uses 1 → 0;");
  expect(told()).toContain("Brannoch Physical Stress [x][ ][ ][ ] → [x][x][ ][ ]; Silas Crane Consequences 2[ ] 4[ ] 6[ ] → 2[ ] 4[x] 6[ ]");
  expect(told()).toContain("Zara Venn: [Table dice: changed since you read it: Skill Roll: Investigate, +4: 4dF (+,0,-,0) = +0 +4 = +4 (Great), Invoke +2 = +6 (Fantastic), Free invoke +2 = +8 (Legendary), Boost +2 = +10]");
  expect(waiting(table)).toEqual([]);

  // The GM's side: a box by its number from 1, a mob member down, the contest counters, a fate point spent.
  const upd = await fight({ op: "update", args: { physical_on: [{ opponent: "Silas Crane", box: 2 }], taken_out: [{ opponent: "Dock thugs", count: 1 }], stress_on: [{ opponent: "Dock thugs", box: 1 }], counters: [{ counter: "gmFate", by: -1 }, { counter: "victoriesPlayers", by: 1 }] } });
  expect(upd.text).toContain("Silas Crane [in Quay] Physical stress [ ][x][ ], Mental stress [ ][ ][ ], Consequences 2[ ] 4[x] 6[ ] (Smiling Knife); Dock thugs 3 of 4 standing, Stress [x]; Lookout.");
  expect(upd.text).toContain("GM fate points 1. Contest - the characters 1.");
  // The conflict ends: the aspects stay until the scene is cleared.
  expect((await fight({ op: "end", args: {} })).text).toBe("No conflict on screen. Scene: Fog Thick as Wool, Slippery Planks, Something Under the Pier (hidden), Crates Everywhere. GM fate points 1. Contest - the characters 1.");
  expect((await fight({ op: "end", args: { clear_scene_aspects: true } })).text).toBe("No conflict on screen. GM fate points 1. Contest - the characters 1.");
});
