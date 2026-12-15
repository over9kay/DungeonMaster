// What the Table's dice do for Lemuria, gathered into one plain record: every kind of request a player's dice button
// can send (also the ones that are refused), the Game Master's own rolls, the lines the Game Master is given, the
// roll_dice tool as the Game Master gets it, and a short evening on the whole Table. lemuriaDiceGolden.test.ts holds
// the dice to the record that was written down from the code as it was before dice became general.
import fs from "node:fs";
import path from "node:path";
import { parseParty } from "../../server/saga/party.ts";
import { formatRound, rollLine, rollsText } from "../../server/table/round.ts";
import { gmRoll, makeRollDiceTool, playerRoll, rollDice, type GmRollArgs } from "../../server/tools/dice.ts";
import type { ClientMsg, TableRoll } from "../../shared/protocol.ts";
import { LEMURIA_DICE, LEMURIA_SHEET } from "./lemuriaSheets.ts";
import { dice, fixture, gms, makeTable, resetTable, root, SAGA, sent, start } from "./tableHelpers.ts";

/** The dice of the record: each list is handed out in turn, again and again (a 6 on a d3 is its 3). */
export const SEQUENCES: Record<string, number[]> = {
  high: [6, 6, 6, 6, 6],
  low: [1, 1, 1, 1, 1],
  mixed: [3, 5, 2, 6, 1, 4],
  pairs: [5, 5, 2, 4, 4, 1],
};
const rngOf = (seq: number[]) => {
  let i = 0;
  return (sides: number) => ((seq[i++ % seq.length] - 1) % sides) + 1;
};
const at = () => new Date("2026-12-06T20:00:00.000Z");
/**
 * A roll as the record has it. The one thing a roll has now and had not then is the id of its pack's roll: it is
 * checked here and left out of the comparison.
 */
const bare = (r: TableRoll) => {
  const { roll, ...then } = r;
  if (r.kind !== "gm" && (typeof roll !== "string" || !LEMURIA_DICE.rolls.some((d) => d.id === roll && (d.kind ?? d.id) === r.kind))) throw new Error(`a roll without its pack's roll: ${JSON.stringify(r)}`);
  return { ...then, id: "(id)" };
};

/**
 * The record's requests are written as the dice buttons sent them then ({ kind: "task", extra, modifier, sheet },
 * { kind: "damage", die, modifier }). This is the same request as a window sends it now: the pack's roll by its id.
 */
export function asNow(then: unknown): unknown {
  if (!then || typeof then !== "object") return then;
  const { kind, die, sheet, ...rest } = then as Record<string, unknown>;
  const use = sheet === undefined ? {} : { use: sheet && typeof sheet === "object" ? [(sheet as Record<string, unknown>).attribute, (sheet as Record<string, unknown>).with] : sheet };
  if (kind === "damage") return { roll: die, ...rest, ...use };
  return { ...(kind === undefined ? {} : { roll: kind }), ...rest, ...use };
}

/** Every request a window could send for a player's roll, good and bad. */
export const PLAYER_REQUESTS: [string, unknown][] = [
  ...[-3, -2, -1, 0, 1, 2, 3].map((extra): [string, unknown] => [`task, extra ${extra}`, { kind: "task", extra, modifier: 0 }]),
  ...[-10, -1, 2, 15].map((modifier): [string, unknown] => [`task, modifier ${modifier}`, { kind: "task", extra: 0, modifier }]),
  ["task, bonus die and modifier", { kind: "task", extra: 1, modifier: 4 }],
  ["task, penalty dice and a minus", { kind: "task", extra: -2, modifier: -3 }],
  ["sheet: Strength + Melee", { kind: "task", extra: 0, modifier: 6, sheet: { attribute: "Strength", with: "Melee" } }],
  ["sheet: Agility + Melee, bonus die", { kind: "task", extra: 1, modifier: 4, sheet: { attribute: "Agility", with: "Melee" } }],
  ["sheet: Mind + Initiative, minus", { kind: "task", extra: 0, modifier: -2, sheet: { attribute: "Mind", with: "Initiative" } }],
  ["sheet: Agility + Ranged, zero", { kind: "task", extra: 0, modifier: 0, sheet: { attribute: "Agility", with: "Ranged" } }],
  ["sheet: Strength + Ranged (no such pair)", { kind: "task", extra: 0, modifier: 3, sheet: { attribute: "Strength", with: "Ranged" } }],
  ["sheet: Strength + Defence (not rolled)", { kind: "task", extra: 0, modifier: 4, sheet: { attribute: "Strength", with: "Defence" } }],
  ["sheet: small letters and spaces", { kind: "task", extra: 0, modifier: 6, sheet: { attribute: " strength ", with: "MELEE" } }],
  ["sheet: Strength + a career", { kind: "task", extra: 0, modifier: 5, sheet: { attribute: "Strength", with: "Barbarian" } }],
  ["sheet: Mind + a career in small letters, penalty die", { kind: "task", extra: -1, modifier: 1, sheet: { attribute: "Mind", with: "hunter" } }],
  ["sheet: a career that is not on the sheet", { kind: "task", extra: 0, modifier: 3, sheet: { attribute: "Strength", with: "Sorcerer" } }],
  ["sheet: an attribute that is not on the sheet", { kind: "task", extra: 0, modifier: 3, sheet: { attribute: "Luck", with: "Melee" } }],
  ["sheet: two attributes", { kind: "task", extra: 0, modifier: 3, sheet: { attribute: "Strength", with: "Agility" } }],
  ["sheet: a number for a name", { kind: "task", extra: 0, modifier: 3, sheet: { attribute: 5, with: "Melee" } }],
  ["sheet: a very long name", { kind: "task", extra: 0, modifier: 3, sheet: { attribute: "Strength", with: "M".repeat(41) } }],
  ["sheet: not an object", { kind: "task", extra: 0, modifier: 3, sheet: "Strength + Melee" }],
  ["sheet: empty", { kind: "task", extra: 0, modifier: 3, sheet: {} }],
  ["task, extra 4", { kind: "task", extra: 4, modifier: 0 }],
  ["task, extra -4", { kind: "task", extra: -4, modifier: 0 }],
  ["task, extra 1.5", { kind: "task", extra: 1.5, modifier: 0 }],
  ["task, extra as text", { kind: "task", extra: "1", modifier: 0 }],
  ["task, no extra", { kind: "task", modifier: 0 }],
  ["task, modifier 16", { kind: "task", extra: 0, modifier: 16 }],
  ["task, modifier -11", { kind: "task", extra: 0, modifier: -11 }],
  ["task, modifier 1.5", { kind: "task", extra: 0, modifier: 1.5 }],
  ["task, no modifier", { kind: "task", extra: 0 }],
  ...["d3", "d6", "d6H", "d6L"].flatMap((die) => [0, 3, -2].map((modifier): [string, unknown] => [`damage ${die}, modifier ${modifier}`, { kind: "damage", die, modifier }])),
  ["damage d8", { kind: "damage", die: "d8", modifier: 0 }],
  ["damage, no die", { kind: "damage", modifier: 0 }],
  ["damage, modifier 16", { kind: "damage", die: "d6", modifier: 16 }],
  ["another kind", { kind: "luck", modifier: 0 }],
  ["no kind", { modifier: 0 }],
  ["nothing", null],
  ["a text", "task"],
];

/** The Game Master's rolls with roll_dice. */
export const GM_ROLLS: [string, GmRollArgs][] = [
  ["2d6", { count: 2, sides: 6 }],
  ["2d6 as a Task Roll", { count: 2, sides: 6, task: true, for: "Chief attacks Bear" }],
  ["2d6 with a modifier, a Task Roll", { count: 2, sides: 6, modifier: 3, task: true, for: "  Guard spots Wolf  " }],
  ["2d6 minus 2", { count: 2, sides: 6, modifier: -2, for: "Reaction" }],
  ["bonus die, a Task Roll", { count: 3, sides: 6, keep: "highest", keepCount: 2, task: true }],
  ["penalty die, a Task Roll", { count: 3, sides: 6, keep: "lowest", keepCount: 2, task: true, modifier: 1 }],
  ["d6H", { count: 2, sides: 6, keep: "highest", for: "Axe damage" }],
  ["d6L plus 1", { count: 2, sides: 6, keep: "lowest", modifier: 1 }],
  ["one d6", { count: 1, sides: 6 }],
  ["one d6 as a Task Roll", { count: 1, sides: 6, task: true }],
  ["d3", { count: 1, sides: 3 }],
  ["d100", { count: 1, sides: 100, for: "Random table" }],
  ["ten d6", { count: 10, sides: 6 }],
  ["2d8 as a Task Roll", { count: 2, sides: 8, task: true }],
  ["a secret roll", { count: 2, sides: 6, modifier: 2, task: true, for: "Hidden trap", secret: true }],
  ["eleven dice", { count: 11, sides: 6 }],
  ["no dice", { count: 0, sides: 6 }],
  ["one side", { count: 1, sides: 1 }],
  ["keep more than rolled", { count: 2, sides: 6, keep: "highest", keepCount: 3 }],
  ["half a modifier", { count: 2, sides: 6, modifier: 0.5 }],
];

/** What the roll_dice tool does with these values of its entries. */
const TOOL_PROBES: [string, unknown][] = [
  ["count", 0],
  ["count", 1],
  ["count", 10],
  ["count", 11],
  ["count", 2.5],
  ["sides", 1],
  ["sides", 2],
  ["sides", 100],
  ["sides", 101],
  ["keep", "highest"],
  ["keep", "middle"],
  ["keep", undefined],
  ["keepCount", 0],
  ["keepCount", 10],
  ["keepCount", 11],
  ["modifier", -50],
  ["modifier", 1.5],
  ["for", "x".repeat(80)],
  ["for", "x".repeat(81)],
  ["task", true],
  ["task", "yes"],
  ["secret", undefined],
  ["secret", 1],
];

const tried = <T>(run: () => T): T | string => {
  try {
    return run();
  } catch (e) {
    return `refused: ${(e as Error).message}`;
  }
};

function playerRolls() {
  const bear = parseParty(fixture, LEMURIA_SHEET).heroes.find((h) => h.name === "Bear")!;
  const out: Record<string, unknown> = {};
  for (const [name, request] of PLAYER_REQUESTS) {
    for (const [seq, values] of Object.entries(SEQUENCES)) {
      for (const [whose, hero] of [["Bear's sheet", bear], ["no sheet", null]] as const) {
        // Without a sheet only the requests that name sheet values can differ.
        if (hero === null && !name.startsWith("sheet")) continue;
        const roll = tried(() => playerRoll(LEMURIA_DICE, asNow(request), "Bear", 1, rngOf(values), at, hero));
        out[`${name} | ${seq} | ${whose}`] = typeof roll === "string" ? roll : { roll: bare(roll), line: rollLine(roll) };
      }
    }
  }
  return out;
}

function gmRolls() {
  const out: Record<string, unknown> = {};
  for (const [name, args] of GM_ROLLS) {
    for (const [seq, values] of Object.entries(SEQUENCES)) {
      const made = tried(() => {
        const result = rollDice(args as never, rngOf(values));
        const roll = gmRoll(result, args, at, LEMURIA_DICE);
        return { result, roll: bare(roll), line: rollLine(roll) };
      });
      out[`${name} | ${seq}`] = made;
    }
  }
  return out;
}

async function tool() {
  const seen: unknown[] = [];
  const t = makeRollDiceTool((result, args) => seen.push({ args, kept: result.kept.length }), LEMURIA_DICE) as any;
  const entries: Record<string, unknown> = {};
  for (const key of Object.keys(t.inputSchema)) entries[key] = t.inputSchema[key].description ?? null;
  const probes = TOOL_PROBES.map(([key, value]) => `${key} = ${JSON.stringify(value) ?? "nothing"}: ${t.inputSchema[key].safeParse(value).success ? "taken" : "refused"}`);
  const bad = await t.handler({ count: 2, sides: 6, keepCount: 5 }, {});
  const good = await t.handler({ count: 2, sides: 6, modifier: 1, for: "Goblin stabs Wolf", task: true }, {});
  return {
    name: t.name,
    description: t.description,
    entries,
    probes,
    aBadCall: bad,
    aGoodCall: { isError: good.isError ?? null, text: String(good.content[0].text).replace(/\d+/g, "N").replace(/, natural N$/, ""), told: seen },
  };
}

function rounds() {
  const bear = parseParty(fixture, LEMURIA_SHEET).heroes.find((h) => h.name === "Bear")!;
  const a = playerRoll(LEMURIA_DICE, asNow({ kind: "task", extra: 1, modifier: 6, sheet: { attribute: "Strength", with: "Melee" } }), "Bear", 1, rngOf(SEQUENCES.high), at, bear);
  const b = playerRoll(LEMURIA_DICE, asNow({ kind: "damage", die: "d6H", modifier: 3 }), "Bear", 1, rngOf(SEQUENCES.mixed), at, bear);
  const c = playerRoll(LEMURIA_DICE, asNow({ kind: "task", extra: 0, modifier: 0 }), "Wolf", 2, rngOf(SEQUENCES.low), at, null);
  return {
    "one roll": rollsText([a]),
    "two rolls": rollsText([a, b]),
    "a round": formatRound([
      { laneId: 2, label: "Wolf", text: "", rolls: [c] },
      { laneId: 1, label: "Bear", text: " I swing my axe. ", rolls: [a, b] },
      { laneId: 3, label: "Cara", text: "I watch." },
    ]),
  };
}

/** A short evening on the whole Table: rolls from two boxes, one taken back, a round sent, and the Game Master's own rolls. */
async function evening() {
  resetTable();
  fs.writeFileSync(path.join(root, SAGA, "party.md"), fixture);
  const table = makeTable();
  await table.handle(start({ heroes: ["Bear", "Wolf"], newPlayers: ["Cara"] }));
  const roll = (laneId: number, request: unknown): ClientMsg => ({ type: "roll", laneId, request: asNow(request) } as ClientMsg);
  const notices = () => sent.flatMap((m) => (m.type === "notice" && m.item.kind === "notice" ? [m.item.text] : []));
  const waiting = () => ((table.snapshot() as any).pendingRolls as TableRoll[]).map((r) => `${r.who}: ${rollLine(r)}`);
  dice.push(6, 6, 2, 5, 1, 1, 4, 4, 3, 6, 2);
  await table.handle(roll(1, { kind: "task", extra: 1, modifier: 6, sheet: { attribute: "Strength", with: "Melee" } }));
  await table.handle(roll(1, { kind: "damage", die: "d6H", modifier: 3 }));
  await table.handle(roll(2, { kind: "task", extra: 0, modifier: 3, sheet: { attribute: "Agility", with: "Ranged" } }));
  await table.handle(roll(3, { kind: "task", extra: 0, modifier: 2, sheet: { attribute: "Strength", with: "Melee" } }));
  await table.handle(roll(3, { kind: "damage", die: "d3", modifier: 0 }));
  await table.handle(roll(0, { kind: "task", extra: 0, modifier: 0 }));
  await table.handle(roll(1, { kind: "task", extra: 9, modifier: 0 }));
  const before = waiting();
  const drop = ((table.snapshot() as any).pendingRolls as TableRoll[]).find((r) => r.laneId === 3 && r.kind === "damage")!;
  await table.handle({ type: "dropRoll", laneId: 3, rollId: drop.id });
  const afterDrop = waiting();
  const gm = gms[0];
  gm.turn("The door stands open.", "aaaaaaaa-1111-2222-3333-444444444444");
  await table.handle({
    type: "sendRound",
    entries: [
      { laneId: 1, label: "Bear", text: "I swing my axe." },
      { laneId: 2, label: "Wolf", text: "" },
      { laneId: 3, label: "Cara", text: "I hide." },
    ],
  });
  const told = gm.sent.at(-1) ?? "";
  // The Game Master's own rolls, as the chat gets them.
  const result = rollDice({ count: 2, sides: 6, modifier: 2 }, rngOf(SEQUENCES.high));
  (gm.opts as any).onRoll(result, { count: 2, sides: 6, modifier: 2, task: true, for: "Chief attacks Bear" });
  (gm.opts as any).onRoll(result, { count: 2, sides: 6, modifier: 2, task: true, for: "Hidden trap", secret: true });
  const inChat = ((table.snapshot() as any).chat as any[]).filter((c) => c.kind === "roll").map((c) => ({ ...c.roll, id: "(id)", at: "(time)" }));
  return { waiting: before, afterOneWasTakenBack: afterDrop, notices: notices(), theRoundAsTheGmGetsIt: told.slice(told.indexOf("Bear:")), stillWaiting: waiting(), theGmsRollsInTheChat: inChat };
}

/** The whole record. */
export async function recordLemuriaDice() {
  return JSON.parse(JSON.stringify({ players: playerRolls(), gm: gmRolls(), tool: await tool(), rounds: rounds(), evening: await evening() }));
}
