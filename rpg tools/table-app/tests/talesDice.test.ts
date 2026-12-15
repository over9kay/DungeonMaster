// The made-up game's dice (tests\fixtures\packs\tales: a pool as its main roll, fate dice and plain dice beside
// it): what the Table rolls for a player's button and for the Game Master, what is refused, how it is drawn, and
// that it comes back from a saved evening as it was.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { EveningStore } from "../server/saga/eveningStore.ts";
import type { GmSession } from "../server/gm/gm.ts";
import { parseParty } from "../server/saga/party.ts";
import { rollLine } from "../server/table/round.ts";
import { loadPack } from "../server/systems/registry.ts";
import { Table } from "../server/table.ts";
import { gmRoll, makeRollDiceTool, playerRoll, rollForGm } from "../server/tools/dice.ts";
import { MAX_DICE, mainRoll, type DiceDef } from "../shared/dice.ts";
import type { ClientMsg, TableRoll } from "../shared/protocol.ts";
import { DiceButtons, DiceTrayBody } from "../web/components/DiceTray.tsx";
import { RollCard } from "../web/components/RollCard.tsx";
import { chooseSheetValue, crossChoice, defaultDice } from "../web/dice.ts";
import { markup } from "./helpers/render.ts";
import { dice as tableDice, FakeGm, gms, last, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";
import { TALES_PARTY, TALES_SHEET } from "./helpers/talesSheet.ts";

const TALES_PACK = path.join(import.meta.dirname, "fixtures", "packs", "tales");
const pack = loadPack(TALES_PACK);
if (!pack.ok) throw new Error(pack.problem);
const TALES: DiceDef = pack.pack.system.dice;
const at = () => new Date("2026-12-06T20:00:00.000Z");
const fixed = (faces: number[]) => {
  let i = 0;
  return () => faces[i++ % faces.length];
};
const kids = parseParty(TALES_PARTY, TALES_SHEET).heroes;
// Tobin's wounds left out: these tests are about the dice; the sheet's penalties a roll takes are tried in shadowrunDice.test.ts.
const tobin = { ...kids.find((h) => h.name === "Tobin")!, penalties: [] };
/** A game whose main roll is of fate dice, with a number of the sheet to add (in the made-up game the pool is the main roll). */
const FATE_GAME: DiceDef = { rolls: [{ ...TALES.rolls.find((r) => r.id === "nerve")!, adds: [{ from: ["skills"], names: ["Skill"] }] }], ladder: TALES.ladder, gm: TALES.gm };
const roll = (request: unknown, faces: number[], hero = tobin) => playerRoll(TALES, request, hero.name, 2, fixed(faces), at, hero);
/**
 * The made-up game as it was before its pool took a dice modifier and paid for its rolled-again sixes: a free switch,
 * no modifier. (No pack of the Table's has that switch now; this keeps it tried.) Shadowrun's own fields are tried in
 * shadowrunDice.test.ts.
 */
const FREE: DiceDef = {
  ...TALES,
  rolls: TALES.rolls.map((r) => {
    if (r.engine !== "pool") return r;
    const { modifier: _m, ...rest } = r;
    return { ...rest, explode: { name: "Lucky Sixes" } };
  }),
};
const freeRoll = (request: unknown, faces: number[], hero = tobin) => playerRoll(FREE, request, hero.name, 2, fixed(faces), at, hero);

// ---- a player's pool ----
test("a pool roll counts its hits; the sheet values picked name it", () => {
  const plain = roll({ roll: "trouble", dice: 5 }, [6, 5, 4, 2, 1]);
  expect(plain).toMatchObject({ kind: "trouble", roll: "trouble", who: "Tobin", label: "Trouble Roll", engine: "pool", dice: [6, 5, 4, 2, 1], kept: [6, 5], modifier: 0, total: 2, text: "5d6 (6,5,4,2,1) = 2 hits" });
  expect(plain).not.toHaveProperty("limit");
  expect(plain).not.toHaveProperty("glitch");
  expect(rollLine(plain)).toBe("Trouble Roll: 5d6 (6,5,4,2,1) = 2 hits");
  const named = roll({ roll: "trouble", dice: 6, use: ["wits", "deck running"] }, [5, 5, 5, 5, 5, 5]);
  expect(named.label).toBe("Trouble Roll: Wits + Deck Running");
  // Names that are not on the sheet, or the wrong way round, leave the plain name; the dice sent are still rolled.
  expect(roll({ roll: "trouble", dice: 6, use: ["Deck Running", "Wits"] }, [5]).label).toBe("Trouble Roll");
  expect(roll({ roll: "trouble", dice: 6, use: ["Wits"] }, [5]).label).toBe("Trouble Roll");
  expect(roll({ roll: "trouble", dice: 6, use: ["Wits", "Flying"] }, [5]).label).toBe("Trouble Roll");
});

test("a pool's limit, its glitch and its dice rolled again are in the roll and in the Game Master's line", () => {
  const capped = roll({ roll: "trouble", dice: 4, limit: 2 }, [6, 6, 5, 2]);
  expect(capped).toMatchObject({ kept: [6, 6, 5], total: 2, limit: 2, text: "4d6 (6,6,5,2) = 3 hits, limit 2 = 2 hits" });
  const glitch = roll({ roll: "trouble", dice: 3 }, [1, 1, 5]);
  expect(glitch).toMatchObject({ total: 1, glitch: "glitch" });
  expect(rollLine(glitch)).toBe("Trouble Roll: 3d6 (1,1,5) = 1 hit, glitch");
  expect(roll({ roll: "trouble", dice: 3 }, [1, 1, 2])).toMatchObject({ total: 0, glitch: "critical" });
  const again = freeRoll({ roll: "trouble", dice: 2, explode: true, use: ["Wits", "Sums"] }, [6, 3, 5]);
  expect(again).toMatchObject({ label: "Trouble Roll: Wits + Sums, Lucky Sixes", dice: [6, 3, 5], kept: [6, 5], total: 2, text: "2d6 (6,3) + 1 more (5) = 2 hits" });
});

test("what a pool cannot roll is refused", () => {
  const bad: unknown[] = [
    { roll: "trouble" },
    { roll: "trouble", dice: 0 },
    { roll: "trouble", dice: 31 },
    { roll: "trouble", dice: 2.5 },
    { roll: "trouble", dice: "5" },
    { roll: "trouble", dice: 5, limit: 13 },
    { roll: "trouble", dice: 5, limit: -1 },
    { roll: "trouble", dice: 5, limit: 1.5 },
    { roll: "trouble", dice: 5, explode: "yes" },
    { roll: "trouble", dice: 5, modifier: 11 },
    { roll: "task", extra: 0, modifier: 0 },
    { roll: "Trouble", dice: 5 },
  ];
  for (const request of bad) expect(() => roll(request, [3]), JSON.stringify(request)).toThrow(RangeError);
  // A pool without a modifier takes none.
  expect(() => freeRoll({ roll: "trouble", dice: 5, modifier: 2 }, [3])).toThrow(RangeError);
  // A limit of 0 is a limit; no limit at all is none.
  expect(roll({ roll: "trouble", dice: 2, limit: 0 }, [6, 6])).toMatchObject({ total: 0, limit: 0 });
});

// ---- fate dice and the plain dice beside the pool ----
test("fate dice add the number and name the total on the pack's ladder", () => {
  const r = playerRoll(FATE_GAME, { roll: "nerve", modifier: 2, use: ["Lock Work"] }, "Tobin", 2, fixed([3, 2, 3, 1]), at, tobin);
  // In the made-up game the Nerve Roll stands beside the pool and has no numbers of the sheet: names sent with it are not shown.
  expect(roll({ roll: "nerve", modifier: 2, use: ["Lock Work"] }, [3, 2, 3, 1]).label).toBe("Nerve Roll");
  expect(r).toMatchObject({ kind: "nerve", roll: "nerve", label: "Nerve Roll: Lock Work, +2", engine: "fate", dice: [1, 0, 1, -1], kept: [1, 0, 1, -1], modifier: 2, total: 3, ladder: "Great", text: "4dF (+,0,+,-) = +1 +2 = +3 (Great)" });
  expect(rollLine(r)).toBe("Nerve Roll: Lock Work, +2: 4dF (+,0,+,-) = +1 +2 = +3 (Great)");
  // A total past the ladder's ends has no word.
  const high = roll({ roll: "nerve", modifier: 8 }, [3, 3, 3, 3]);
  expect(high).toMatchObject({ total: 12, text: "4dF (+,+,+,+) = +4 +8 = +12" });
  expect(high).not.toHaveProperty("ladder");
  expect(roll({ roll: "nerve", modifier: 0 }, [1, 1, 2, 2])).toMatchObject({ total: -2, ladder: "Hopeless", text: "4dF (-,-,0,0) = -2 (Hopeless)" });
  for (const request of [{ roll: "nerve" }, { roll: "nerve", modifier: 9 }, { roll: "nerve", modifier: -5 }, { roll: "nerve", modifier: 0, extra: 1 }, { roll: "nerve", modifier: 0, dice: 4 }, { roll: "nerve", modifier: 0, limit: 2 }, { roll: "d6", modifier: 0, explode: true }]) expect(() => roll(request, [2]), JSON.stringify(request)).toThrow(RangeError);
  // Fate dice have no extra dice; "extra: 0" says the same and is taken.
  expect(roll({ roll: "nerve", modifier: 0, extra: 0 }, [2]).total).toBe(0);
});

test("the plain dice of another game: with a modifier where the pack gives one, without where it does not", () => {
  expect(roll({ roll: "d6", modifier: -2 }, [5])).toMatchObject({ kind: "harm", roll: "d6", label: "Harm d6", dice: [5], kept: [5], total: 3, text: "1d6 (5) = 5 -2 = 3" });
  expect(roll({ roll: "worst" }, [5, 2])).toMatchObject({ kind: "harm", label: "Harm 2d6L", dice: [5, 2], kept: [2], modifier: 0, total: 2, text: "2d6 (5,2) keep lowest 1 = 2" });
  expect(roll({ roll: "worst", modifier: 0 }, [5, 2]).total).toBe(2);
  expect(() => roll({ roll: "worst", modifier: 1 }, [5, 2])).toThrow(RangeError);
  // This game marks no special result: two sixes are twelve and nothing more.
  expect(roll({ roll: "worst" }, [1, 1])).not.toHaveProperty("natural");
});

// ---- the Game Master's dice in this game ----
test("the Game Master's tool offers this game's kinds of dice and its examples, and no task switch", async () => {
  const seen: [any, any][] = [];
  const t = makeRollDiceTool((result, args) => seen.push([result, args]), TALES) as any;
  expect(Object.keys(t.inputSchema)).toEqual(["mode", "count", "sides", "keep", "keepCount", "modifier", "limit", "explode", "for", "secret"]);
  expect(t.description).toContain("Examples: Trouble Roll of 7 dice -> {mode:'pool',count:7};");
  expect(t.inputSchema.mode.safeParse("pool").success).toBe(true);
  expect(t.inputSchema.mode.safeParse("fate").success).toBe(true);
  expect(t.inputSchema.mode.safeParse("wild").success).toBe(false);
  expect(t.inputSchema.count.safeParse(undefined).success).toBe(true);
  expect(t.inputSchema.count.safeParse(MAX_DICE).success).toBe(true);
  expect(t.inputSchema.count.safeParse(MAX_DICE + 1).success).toBe(false);
  const fate = await t.handler({ mode: "fate", modifier: 2, for: "The watchman's nerve" }, {});
  expect(fate.content[0].text).toMatch(/^4dF \([+\-0],[+\-0],[+\-0],[+\-0]\) = [+-]\d [+]2 = [+-]\d+$/);
  const pool = await t.handler({ mode: "pool", count: 6, limit: 2 }, {});
  expect(pool.content[0].text).toMatch(/^6d6 \((\d,){5}\d\) = \d hits?/);
  expect(seen.map(([result]) => result.engine)).toEqual(["fate", "pool"]);
  // What a kind of dice does not have is refused, never dropped: the roll shown is the roll asked for.
  for (const args of [{ mode: "pool", count: 5, sides: 10 }, { mode: "pool", count: 5, modifier: -2 }, { mode: "pool", count: 5, keep: "highest" }, { mode: "fate", keep: "lowest" }, { mode: "fate", keepCount: 2 }, { mode: "fate", sides: 6 }]) {
    expect((await t.handler({ ...args, for: "x" }, {})).isError, JSON.stringify(args)).toBe(true);
  }
  expect((await t.handler({ mode: "pool", count: 5, sides: 6, modifier: 0, for: "x" }, {})).isError).toBeFalsy();
  expect(seen.length).toBe(3);
  // A sum still needs its dice; a pool its size.
  expect((await t.handler({ modifier: 1 }, {})).isError).toBe(true);
  expect((await t.handler({ mode: "pool" }, {})).isError).toBe(true);
  expect(seen.length).toBe(3);
  // A game with plain dice only has no mode at all (Lemuria's tool is held to its record elsewhere).
  const plain = makeRollDiceTool(undefined, { rolls: [TALES.rolls[2]], gm: TALES.gm }) as any;
  expect(Object.keys(plain.inputSchema)).toEqual(["count", "sides", "keep", "keepCount", "modifier", "for", "secret"]);
  expect((await plain.handler({ mode: "pool", count: 3 }, {})).isError).toBe(true);
});

test("the Game Master's rolls with this game's dice reach the players whole: the ladder's word, a limit, a glitch", () => {
  const fateArgs = { mode: "fate" as const, modifier: 1, for: "Guard's nerve" };
  const fate = gmRoll(rollForGm(fateArgs, TALES, fixed([3, 3, 2, 2])), fateArgs, at, TALES);
  expect(fate).toMatchObject({ who: "GM", kind: "gm", label: "Guard's nerve", engine: "fate", dice: [1, 1, 0, 0], modifier: 1, total: 3, ladder: "Great", text: "4dF (+,+,0,0) = +2 +1 = +3 (Great)" });
  const poolArgs = { mode: "pool" as const, count: 5, limit: 1 };
  const pool = gmRoll(rollForGm(poolArgs, TALES, fixed([1, 1, 1, 6, 5])), poolArgs, at, TALES);
  expect(pool).toMatchObject({ engine: "pool", kept: [6, 5], modifier: 0, total: 1, limit: 1, glitch: "glitch", label: "", text: "5d6 (1,1,1,6,5) = 2 hits, limit 1 = 1 hit, glitch" });
  // The task switch is Lemuria's: here it marks nothing.
  const sum = { count: 2, sides: 6, task: true };
  expect(gmRoll(rollForGm(sum, TALES, fixed([6, 6])), sum, at, TALES)).not.toHaveProperty("natural");
  // A secret roll of any kind keeps nothing.
  expect(gmRoll(rollForGm(poolArgs, TALES, fixed([1])), { ...poolArgs, secret: true }, at, TALES)).toMatchObject({ secret: true, dice: [], kept: [], total: 0, text: "" });
  expect(gmRoll(rollForGm(poolArgs, TALES, fixed([1])), { ...poolArgs, secret: true }, at, TALES)).not.toHaveProperty("glitch");
});

// ---- on the whole Table ----
beforeEach(() => {
  resetTable();
  fs.writeFileSync(path.join(root, SAGA, "party.md"), TALES_PARTY);
  fs.writeFileSync(path.join(root, SAGA, "campaign.json"), '{ "system": "tales" }');
});

function talesTable() {
  const systemsDir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-systems-"));
  fs.cpSync(SYSTEMS_DIR, systemsDir, { recursive: true });
  fs.cpSync(TALES_PACK, path.join(systemsDir, "tales"), { recursive: true });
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
    rng: () => (tableDice.length ? tableDice.shift()! : 3),
    broadcast: (msg) => sent.push(structuredClone(msg)),
    gmSkill: () => ({ from: "core", text: "# Game Master\n\nRun the game the pack describes." }),
  });
}
const ask = (laneId: number, request: unknown): ClientMsg => ({ type: "roll", laneId, request } as ClientMsg);
const waiting = (table: Table) => (table.snapshot() as any).pendingRolls as TableRoll[];

test("an evening of the made-up game: the windows get its dice, every kind is rolled, and the round carries them to the GM", async () => {
  const table = talesTable();
  await table.handle(start({ heroes: ["Mirela", "Tobin"], newPlayers: ["Sam"] }));
  expect(last("evening")!.dice).toEqual(TALES);
  // The Game Master was given this game's dice for its tool.
  expect((gms[0].opts as any).dice).toEqual(TALES);
  tableDice.push(6, 5, 1, 1, 2, 3, 1, 2, 3, 4);
  // Mirela is at Hurt -2 on her sheet: the Table takes the two dice off itself.
  await table.handle(ask(1, { roll: "trouble", dice: 7, limit: 1, use: ["Brawn", "Boat Handling"] }));
  await table.handle(ask(2, { roll: "nerve", modifier: 2 }));
  await table.handle(ask(3, { roll: "d6", modifier: 0 }));
  // Lemuria's roll is no roll of this game, and a pool larger than the pack allows is none either.
  await table.handle(ask(3, { roll: "task", extra: 0, modifier: 0 }));
  await table.handle(ask(3, { roll: "trouble", dice: 31 }));
  expect(waiting(table).map((r) => `${r.who}: ${rollLine(r)}`)).toEqual([
    "Mirela: Trouble Roll: Brawn + Boat Handling, hurt -2: 5d6 (6,5,1,1,2) = 2 hits, limit 1 = 1 hit",
    "Tobin: Nerve Roll: 4dF (+,-,0,+) = +1 +2 = +3 (Great)",
    "Sam: Harm d6: 1d6 (4) = 4",
  ]);
  expect(sent.filter((m) => m.type === "notice" && m.item.kind === "notice").length).toBe(2);
  gms[0].turn("The ferry rocks.", "aaaaaaaa-1111-2222-3333-444444444444");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I pole us off the bank." }, { laneId: 2, label: "Tobin", text: "" }, { laneId: 3, label: "Sam", text: "" }] });
  const told = gms[0].sent.at(-1) ?? "";
  expect(told).toContain("Mirela: I pole us off the bank. [Table dice: Trouble Roll: Brawn + Boat Handling, hurt -2: 5d6 (6,5,1,1,2) = 2 hits, limit 1 = 1 hit]");
  expect(told).toContain("Tobin: [Table dice: Nerve Roll: 4dF (+,-,0,+) = +1 +2 = +3 (Great)]");
  expect(told).toContain("Sam: [Table dice: Harm d6: 1d6 (4) = 4]");
  expect(waiting(table)).toEqual([]);
  // The GM's own pool, as the chat gets it.
  (gms[0].opts as any).onRoll(rollForGm({ mode: "pool", count: 3 }, TALES, fixed([1, 1, 4])), { mode: "pool", count: 3, for: "The current" });
  const shown = ((table.snapshot() as any).chat as any[]).filter((c) => c.kind === "roll").at(-1).roll;
  expect(shown).toMatchObject({ kind: "gm", label: "The current", engine: "pool", total: 0, glitch: "critical" });
});

// ---- saved and read again ----
const lanes = [{ id: 1, label: "Mirela", heroName: "Mirela", playerName: null }];
test("the largest roll of each kind of dice comes back from a saved evening as it was", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-saved-"));
  const big = (request: unknown, faces: number[]) => playerRoll(FREE, request, "Mirela", 1, fixed(faces), at, kids[0]);
  const rolls = [
    // Thirty dice that all show a six, each rolled again until the Table's most dice are on it; with a limit.
    big({ roll: "trouble", dice: 30, limit: 12, explode: true, use: ["Brawn", "Boat Handling"] }, [6]),
    big({ roll: "trouble", dice: 30 }, [1]),
    big({ roll: "nerve", modifier: 8 }, [3]),
    big({ roll: "nerve", modifier: -4 }, [1]),
    big({ roll: "d6", modifier: 8 }, [6]),
    big({ roll: "worst" }, [6, 6]),
  ];
  expect(rolls[0].dice.length).toBe(MAX_DICE);
  expect(rolls[0]).toMatchObject({ total: 12, limit: 12 });
  expect(rolls[1]).toMatchObject({ glitch: "critical" });
  const store = new EveningStore(dir, at);
  store.begin(lanes, null);
  store.setPendingRolls(rolls);
  expect(new EveningStore(dir, at).load()!.pendingRolls).toEqual(rolls);
});

test("a roll saved before rolls named their pack's roll is still read; what cannot be a roll of any engine is left out", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-saved-"));
  const store = new EveningStore(dir, at);
  store.begin(lanes, null);
  const file = path.join(dir, "table-state.json");
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const then = { id: "r1", laneId: 1, who: "Mirela", kind: "task", label: "Task Roll", dice: [6, 6], kept: [6, 6], modifier: 0, total: 12, natural: 12, text: "2d6 (6,6) = 12", at: "2026-11-29T20:00:00.000Z" };
  const fate = { ...then, id: "r2", kind: "nerve", roll: "nerve", engine: "fate", dice: [1, -1, 0, 1], kept: [1, -1, 0, 1], total: 1, natural: undefined, ladder: "Fair", text: "4dF (+,-,0,+) = +1 (Fair)" };
  raw.pendingRolls = [
    then,
    fate,
    { ...fate, engine: "wild" },
    { ...fate, dice: [2, -2, 0, 0] },
    { ...fate, dice: Array(MAX_DICE + 1).fill(1) },
    { ...fate, roll: 5 },
    { ...then, kind: "" },
    // Fields of the wrong kind are dropped, the roll is kept.
    { ...then, id: "r3", glitch: "bad", limit: -1, ladder: 7, natural: "12" },
  ];
  fs.writeFileSync(file, JSON.stringify(raw));
  const { natural: _none, ...fateRead } = fate;
  const { natural: _twelve, ...plain } = then;
  expect(new EveningStore(dir, at).load()!.pendingRolls).toEqual([then, fateRead, { ...plain, id: "r3" }]);
});

// ---- how it is drawn ----
const lane = { id: 2, label: "Tobin", heroName: "Tobin", playerName: null };
const nothing = () => {};

test("a pool and fate dice are drawn with their own faces, counts and news", () => {
  const pool = roll({ roll: "trouble", dice: 3, limit: 1, use: ["Wits", "Sums"] }, [1, 1, 6]);
  expect(markup(RollCard({ roll: pool, size: "big", dice: TALES }))).toBe(
    '<div class="roll-card is-calamity" role="group" aria-label="Tobin, Trouble Roll: Wits + Sums: 3d6 (1,1,6) = 1 hit, glitch"><div class="roll-label">Trouble Roll: Wits + Sums</div><div class="roll-natural is-calamity">Glitch</div>' +
      '<div class="roll-main"><span class="roll-total">1</span><span class="roll-unit">of 3</span><span class="roll-dice is-pool" aria-hidden="true"><span class="roll-die is-dropped">1</span><span class="roll-die is-dropped">1</span><span class="roll-die ">6</span></span></div></div>',
  );
  const fate = roll({ roll: "nerve", modifier: 2 }, [3, 1, 2, 3]);
  expect(markup(RollCard({ roll: fate, size: "chip", dice: TALES }))).toBe(
    '<span class="roll-chip " title="Nerve Roll: 4dF (+,-,0,+) = +1 +2 = +3 (Great)"><span class="roll-chip-label">Nerve Roll</span><b class="roll-chip-total">+3</b><span class="roll-chip-unit">Great</span>' +
      '<span class="roll-dice is-fate" aria-hidden="true"><span class="roll-die ">+</span><span class="roll-die ">−</span><span class="roll-die "></span><span class="roll-die ">+</span><span class="roll-mod">+2</span></span></span>',
  );
  // A large pool's chip keeps its count and leaves the dice to the big card.
  const large = roll({ roll: "trouble", dice: 20 }, [5, 2]);
  expect(markup(RollCard({ roll: large, size: "chip", dice: TALES }))).toBe('<span class="roll-chip " title="Trouble Roll: ' + large.text + '"><span class="roll-chip-label">Trouble Roll</span><b class="roll-chip-total">10</b><span class="roll-chip-unit">of 20</span></span>');
  expect(markup(RollCard({ roll: large, size: "big", dice: TALES })).match(/roll-die /g)?.length).toBe(20);
});

test("the tray of a game whose main roll is a pool: sheet values in two rows, the pool, the limit, dice rolled again, and the other rolls", () => {
  const main = mainRoll(FREE);
  const plain = defaultDice(main);
  expect(markup(DiceButtons({ dice: FREE, lane, settings: plain, open: false, onRoll: nothing, onToggle: nothing }))).toBe(
    '<span class="dice-buttons"><button type="button" class="btn btn-small dice-roll " title="Trouble Roll: 1 die" aria-label="Trouble Roll for Tobin: 1 die"><span aria-hidden="true">🎲</span> Roll</button>' +
      '<button type="button" class="btn btn-small dice-more " aria-expanded="false" title="The dice pool, Nerve Roll, harm" aria-label="More dice for Tobin">▾</button></span>',
  );
  const set = { ...chooseSheetValue(plain, crossChoice(tobin, main.adds![0], "Wits", "Lock Work")!, main), limit: 3, explode: true };
  const html = markup(DiceTrayBody({ dice: FREE, lane, hero: tobin, settings: set, firsts: { 0: "Wits" }, change: nothing, setFirst: nothing, roll: nothing }));
  // Traits, then skills with the sum each makes with the trait picked; plain numbers, as a pool counts dice.
  expect(html).toContain('<span class="dice-row-name">Trait</span><button type="button" class="dice-pick " aria-pressed="false" title="Brawn 0: then choose a skill">Brawn <b>0</b></button><button type="button" class="dice-pick is-on" aria-pressed="true" title="Wits 3: then choose a skill">Wits <b>3</b></button>');
  expect(html).toContain('<button type="button" class="dice-pick is-on" aria-pressed="true" title="Wits + Lock Work = 5">Lock Work <b>5</b></button>');
  expect(html).toContain('<span class="dice-row-name">Pool</span><button type="button" class="dice-step" title="One die fewer" aria-label="One die fewer">−</button><span class="dice-value">Wits + Lock Work, 5 dice</span>');
  expect(html).toContain('<span class="dice-row-name">Limit</span><button type="button" class="dice-step" title="Limit −1" aria-label="Limit minus 1">−</button><span class="dice-value">3</span>');
  expect(html).toContain('<button type="button" class="dice-pick is-on" aria-pressed="true" title="Lucky Sixes: every die showing 6 is rolled again">Lucky Sixes</button>');
  expect(html).toContain('<button type="button" class="btn btn-small dice-task">Trouble Roll</button><button type="button" class="btn btn-small dice-damage" title="Nerve Roll">Nerve Roll</button><span class="dice-row-name">Harm</span><button type="button" class="btn btn-small dice-damage" title="Harm d6">d6</button><button type="button" class="btn btn-small dice-damage" title="Harm 2d6L">2d6L</button>');
  // No bonus or penalty dice and no modifier row in this game.
  expect(html).not.toContain(">Dice<");
  expect(html).not.toContain(">Modifier<");
  // A player without a character gets the pool, the limit and the buttons, and no sheet rows.
  const bare = markup(DiceTrayBody({ dice: FREE, lane: { ...lane, label: "Sam" }, hero: null, settings: plain, firsts: {}, change: nothing, setFirst: nothing, roll: nothing }));
  expect(bare).not.toContain("Trait");
  expect(bare).toContain('<span class="dice-value">1 die</span>');
  expect(bare).toContain('<span class="dice-value">None</span>');
});
