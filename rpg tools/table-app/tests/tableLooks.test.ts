// The game and the look as the page is told of them: on the start page, in an evening, and when a campaign chooses.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmSession } from "../server/gm/gm.ts";
import { Table } from "../server/table.ts";
import { campaignLook, readCampaignFile, setCampaignLook } from "../server/systems/campaignFile.ts";
import { DEFAULT_SOUNDS } from "../shared/ambience.ts";
import type { ClientMsg } from "../shared/protocol.ts";
import { FakeGm, gms, last, makeTable, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";
import { TALES_PARTY } from "./helpers/talesSheet.ts";

const TALES_PACK = path.join(import.meta.dirname, "fixtures", "packs", "tales");
beforeEach(resetTable);

/** A Table that has two games: Lemuria and the made-up one. */
function twoGames(change: (system: any) => void = () => {}) {
  const systemsDir = fs.mkdtempSync(path.join(os.tmpdir(), "looks-systems-"));
  fs.cpSync(SYSTEMS_DIR, systemsDir, { recursive: true });
  fs.cpSync(TALES_PACK, path.join(systemsDir, "tales"), { recursive: true });
  const file = path.join(systemsDir, "tales", "system.json");
  const system = JSON.parse(fs.readFileSync(file, "utf8"));
  change(system);
  fs.writeFileSync(file, JSON.stringify(system));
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
    gmSkill: () => ({ from: "core", text: "# Game Master\n\nRun the game the pack describes." }),
  });
}
const lastError = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" && m.item.level === "error" ? m.item.text : null)).filter(Boolean).at(-1);
const file = (folder = SAGA) => path.join(root, folder, "campaign.json");
const look = (folder: string, to: unknown): ClientMsg => ({ type: "setCampaignLook", folder, look: to } as ClientMsg);

test("the start page is told of each game: its words, its look, its short name, and the numbers on a player's box", async () => {
  const table = twoGames();
  await table.handle({ type: "hello" });
  const systems = last("campaigns")!.systems;
  expect(systems.find((s) => s.id === "bol")).toMatchObject({ name: "Barbarians of Lemuria", character: "hero", characters: "heroes", campaign: "saga", look: "torchlit", badge: "Lemuria", box: ["LB", "HP"] });
  const tales = systems.find((s) => s.id === "tales")!;
  expect(tales).toMatchObject({ look: "lantern", badge: "Loop Road", character: "kid", characters: "kids", campaign: "mystery" });
  expect(tales.problem === undefined && tales.box.length).toBeGreaterThan(0);
});

test("a pack that says nothing of its look has the torchlit one, and its name as its badge", async () => {
  const table = twoGames((s) => delete s.look);
  await table.handle({ type: "hello" });
  const tales = last("campaigns")!.systems.find((s) => s.id === "tales")!;
  expect(tales).toMatchObject({ look: "torchlit", badge: "Tales of the" });
  expect(tales).not.toHaveProperty("about");
});

test("a pack's look is checked: a look this Table does not have, or a badge too long, is a mistake in the pack", async () => {
  for (const spoil of [(s: any) => (s.look.theme = "disco"), (s: any) => (s.look.badge = "A very long badge indeed"), (s: any) => (s.look.colour = "red")]) {
    const table = twoGames(spoil);
    await table.handle({ type: "hello" });
    expect(last("campaigns")!.systems.find((s) => s.id === "tales")!.problem).toMatch(/^The rules pack "tales" cannot be used/);
  }
});

test("a new campaign is played with the game chosen for it, and its file says so", async () => {
  const table = twoGames();
  await table.handle(start({ folder: null, newSaga: "Loop Summer", system: "tales", heroes: [], newPlayers: ["Sam"] }));
  expect(lastError()).toBeUndefined();
  expect(JSON.parse(fs.readFileSync(file("Loop Summer"), "utf8"))).toEqual({ system: "tales" });
  const evening = last("evening")!;
  expect(evening.game).toEqual({ id: "tales", version: expect.any(String), name: "Tales of the Loop Road", badge: "Loop Road", character: "kid", characters: "kids", campaign: "mystery", look: "lantern", sounds: [...DEFAULT_SOUNDS], about: expect.any(String), dice: expect.any(String) });
  expect(evening.look).toBe("lantern");
  expect(evening.ownLook).toBe(false);
});

test("a new campaign without a game named is Barbarians of Lemuria, as before", async () => {
  const table = twoGames();
  await table.handle(start({ folder: null, newSaga: "Old Way", heroes: [], newPlayers: ["Sam"] }));
  expect(last("evening")!.game).toMatchObject({ id: "bol", badge: "Lemuria", character: "hero" });
  expect(last("evening")!.look).toBe("torchlit");
});

test("a game this Table has no pack for, a pack with a mistake, or something that is no game at all: no campaign is made", async () => {
  const broken = twoGames((s) => delete s.sheet);
  for (const [table, system] of [[twoGames(), "shadowrun"], [twoGames(), "../bol"], [twoGames(), 7], [twoGames(), null], [broken, "tales"]] as [Table, unknown][]) {
    sent.length = 0;
    await table.handle(start({ folder: null, newSaga: "Nowhere", system, heroes: [], newPlayers: ["Sam"] } as any));
    expect(lastError(), String(system)).toMatch(/^This campaign cannot be started\./);
    expect(fs.existsSync(path.join(root, "Nowhere")), String(system)).toBe(false);
    expect(last("evening")).toBeUndefined();
  }
});

test("characters are only brought along from a campaign of the same game", async () => {
  const table = twoGames();
  await table.handle(start({ folder: null, newSaga: "Loop Summer", system: "tales", copyHeroesFrom: SAGA, heroes: ["Bear"], newPlayers: [] }));
  expect(lastError()).toMatch(/same game/);
  expect(fs.existsSync(path.join(root, "Loop Summer"))).toBe(false);
});

test("a campaign chooses a look of its own: kept in its file with all else untouched, told on the start page, and worn by its evenings", async () => {
  const table = twoGames();
  fs.writeFileSync(file(), '{ "system": "bol", "language": "German", "later": { "thing": 1 } }');
  await table.handle(look(SAGA, "neon"));
  expect(JSON.parse(fs.readFileSync(file(), "utf8"))).toEqual({ system: "bol", language: "German", later: { thing: 1 }, look: "neon" });
  expect(last("campaigns")!.campaigns[0]).toMatchObject({ folder: SAGA, look: "neon", system: "bol" });
  await table.handle(start());
  expect(last("evening")).toMatchObject({ look: "neon", ownLook: true, game: { look: "torchlit" } });
  // Back to the game's own look, in the middle of the evening: the page is told at once.
  await table.handle(look(SAGA, null));
  expect(last("look")).toEqual({ type: "look", look: "torchlit", own: false });
  expect((table.snapshot() as any).look).toBe("torchlit");
  expect(JSON.parse(fs.readFileSync(file(), "utf8"))).toEqual({ system: "bol", language: "German", later: { thing: 1 } });
  expect(fs.readdirSync(path.join(root, SAGA)).filter((n) => n.endsWith(".tmp"))).toEqual([]);
});

test("a saga from before the packs that chooses a look gets a file that names Lemuria; giving a look back to one without a file writes nothing", async () => {
  const table = makeTable();
  await table.handle(look(SAGA, null));
  expect(fs.existsSync(file())).toBe(false);
  await table.handle(look(SAGA, "lantern"));
  expect(JSON.parse(fs.readFileSync(file(), "utf8"))).toEqual({ system: "bol", look: "lantern" });
  expect(readCampaignFile(path.join(root, SAGA))).toMatchObject({ ok: true, written: true });
});

test("a look this Table does not have, a campaign it does not list, or a damaged file: refused, and nothing is written", async () => {
  const table = makeTable();
  await table.handle(look(SAGA, "disco"));
  expect(lastError()).toMatch(/does not have that look/);
  await table.handle(look("..", "neon"));
  expect(lastError()).toMatch(/was not found/);
  await table.handle(look("rpg tools", "neon"));
  expect(lastError()).toMatch(/was not found/);
  expect(fs.existsSync(file())).toBe(false);
  fs.writeFileSync(file(), "{ nope");
  await table.handle(look(SAGA, "neon"));
  expect(lastError()).toMatch(/Could not keep the look/);
  expect(fs.readFileSync(file(), "utf8")).toBe("{ nope");
});

test("a look in a campaign's file that this Table does not know counts as none: the campaign plays in its game's look", async () => {
  fs.writeFileSync(file(), '{ "system": "bol", "look": "holo" }');
  expect(campaignLook(readCampaignFile(path.join(root, SAGA)) as any)).toBeUndefined();
  const table = makeTable();
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.campaigns[0]).not.toHaveProperty("look");
  await table.handle(start());
  expect(last("evening")!.look).toBe("torchlit");
  // And choosing one replaces it.
  expect(setCampaignLook(path.join(root, SAGA), "neon")).toBe(true);
  expect(JSON.parse(fs.readFileSync(file(), "utf8"))).toEqual({ system: "bol", look: "neon" });
});

test("choosing a look for another campaign while one is played changes nothing on the page", async () => {
  const table = twoGames();
  fs.mkdirSync(path.join(root, "Other"));
  fs.writeFileSync(path.join(root, "Other", "party.md"), TALES_PARTY);
  fs.writeFileSync(file("Other"), '{ "system": "tales" }');
  await table.handle(start());
  sent.length = 0;
  await table.handle(look("Other", "neon"));
  expect(sent).toEqual([]);
  expect(JSON.parse(fs.readFileSync(file("Other"), "utf8"))).toEqual({ system: "tales", look: "neon" });
});

test("a campaign nobody played yet says nothing of when it was played", async () => {
  const table = makeTable();
  fs.rmSync(path.join(root, SAGA, "chronicle.md"));
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.campaigns[0]).not.toHaveProperty("played");
});
