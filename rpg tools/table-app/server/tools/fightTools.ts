// The Game Master's three fight tools (start_fight, update_fight, end_fight), made from what the game's pack says
// about its scenes: the words for opponents, what is counted on each kind and which tool words change it, the tags,
// the order of action, the counters. The tools' own descriptions are the pack's sentences. What a call does is in
// server\table\fightBoard.ts; here is only what the Game Master is told it may send.
import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { amountArg, listWords, startArg, type SceneDef } from "../../shared/scene.ts";
import { HERO_WORDS, type GmFightCall, type PartyWords } from "../table/fightBoard.ts";

type Fight = (call: GmFightCall) => Promise<{ ok: boolean; text: string }>;

export function makeFightTools(s: SceneDef, fight: Fight, party: PartyWords = HERO_WORDS) {
  const said = (out: { ok: boolean; text: string }) => ({ content: [{ type: "text" as const, text: out.text }], isError: !out.ok });
  const l = listWords(s);
  const scored = s.order.kind === "score";

  // ---- one new opponent ----
  const one: Record<string, z.ZodType> = {
    name: z.string().min(1).max(40).describe(s.gm.name),
    kind: z.enum(s.kinds.map((k) => k.id) as [string, ...string[]]),
  };
  for (const t of s.tracks) {
    const n = z.number().int().min(1).max(t.max).optional();
    one[startArg(t)] = t.says ? n.describe(t.says) : n;
  }
  for (const k of s.tags) if (k.start && k.owners.includes("fighter")) one[k.start] = z.array(z.string().max(k.length)).max(k.per).optional();
  if (s.sides) {
    one.side = z.enum(["opponent", "ally", "owned"]).optional().describe("opponent when left out; owned: it belongs to a player's character (give owner)");
    one.owner = z.string().max(80).optional().describe(`The ${party.character} or companion an owned one belongs to`);
  }
  if (s.zones) one.zone = z.string().max(30).optional().describe("The zone it stands in");
  const fighter = z.object(one);

  // ---- settings start and update share ----
  const turn = z.string().max(40).optional().describe("Whose turn it is now");
  const order: Record<string, z.ZodType> = {};
  if (s.order.kind === "score") {
    order.scores = z
      .array(z.object({ who: z.string().max(40), score: z.number().int().min(0).max(s.order.max) }))
      .max(30)
      .optional()
      .describe(s.gm.order);
    order.first = z.string().max(40).optional().describe('Who acts first this round whatever the scores; "" for nobody');
  } else {
    order.order = z.array(z.string().max(40)).max(20).optional().describe(s.gm.order);
  }

  // ---- tags ----
  const tagArgs: Record<string, z.ZodType> = {};
  for (const k of s.tags) {
    const where: Record<string, z.ZodType> = {};
    const onlyFighters = k.owners.length === 1 && k.owners[0] === "fighter";
    if (k.owners.includes("fighter")) {
      const who = z.string().max(40);
      const told = s.gm.who ? who.describe(s.gm.who) : who;
      where.who = onlyFighters ? told : told.optional();
    }
    if (k.owners.includes("zone")) where.zone = z.string().max(30).optional().describe("The zone it lies on");
    const text = { [k.text]: z.string().max(k.length) };
    const on: Record<string, z.ZodType> = { ...where, ...text };
    if (k.counts) on.count = z.number().int().min(0).max(k.counts.max).optional().describe(`How many ${k.counts.name} it has`);
    if (k.hide) on.hidden = z.boolean().optional().describe("true: the players do not see it; false shows it");
    const onList = z.array(z.object(on)).optional();
    const offList = z.array(z.object({ ...where, ...text })).optional();
    const places = k.owners.filter((o) => o !== "fighter");
    const lies = [k.owners.includes("fighter") ? "with who it lies on that fighter" : "", places.includes("zone") ? "with zone on that zone" : "", places.includes("scene") ? (k.owners.length > 1 ? "with neither on the scene" : "it lies on the scene") : ""].filter(Boolean).join(", ");
    const hint = onlyFighters ? "" : `${lies.charAt(0).toUpperCase()}${lies.slice(1)}.`;
    tagArgs[k.on] = hint ? onList.describe(hint) : onList;
    tagArgs[k.off] = offList;
    if (k.counts) {
      const max = k.counts.max;
      tagArgs[k.counts.arg] = z
        .array(z.object({ ...where, ...text, by: z.number().int().min(-max).max(max) }))
        .optional()
        .describe(`Changes the ${k.counts.name} of one already on screen (a change, not a new number)`);
    }
  }

  // ---- what is counted on opponents ----
  const changes: Record<string, z.ZodType> = {};
  for (const t of s.tracks) {
    for (const c of t.changes) {
      const amount = z.number().int().min(1).max(t.max);
      const entry = z.array(z.object({ [l.one]: z.string().max(44), [amountArg(t)]: t.kind === "ticked" ? amount.describe("Which box, counted from 1") : amount })).optional();
      changes[c.arg] = c.says ? entry.describe(c.says) : entry;
    }
  }

  const start: Record<string, z.ZodType> = { [l.list]: z.array(fighter).min(1).max(12), ...order, turn };
  const update: Record<string, z.ZodType> = {
    [l.add]: z.array(fighter).max(12).optional(),
    ...changes,
    [l.remove]: z.array(z.string().max(44)).optional().describe("Fled, surrendered or gone"),
    ...tagArgs,
    ...order,
  };
  if (s.order.kind === "score") {
    const max = s.order.max;
    update.score_changes = z
      .array(z.object({ who: z.string().max(40), by: z.number().int().min(-max).max(max) }))
      .optional()
      .describe(`A change to a ${s.order.name} score already given`);
  }
  update.turn = turn;
  update.next_turn = z.boolean().optional().describe(scored ? "Pass the turn to the next highest score that has not acted this pass" : "Pass the turn to the next in the order");
  if (s.order.kind === "score") {
    update.next_pass = z.boolean().optional().describe(`Everyone has acted: all scores drop by ${s.order.drop}, and those still above zero act again`);
    update.new_round = z.boolean().optional().describe("Nobody is above zero: a new round begins with everyone at zero; send the new scores with it");
  }
  update.round = z.number().int().min(1).max(99).optional();
  if (s.zones) update.zones = z.array(z.object({ who: z.string().max(40), zone: z.string().max(30).describe('The zone they stand in now; "" for none') })).optional().describe(`Who moved where, ${party.characters} too, by name`);
  if (s.counters?.length) {
    const ids = s.counters.map((c) => c.id) as [string, ...string[]];
    const kept = s.counters.filter((c) => c.gmKept).map((c) => c.name);
    const entry: Record<string, z.ZodType> = {
      counter: z.enum(ids),
      by: z.number().int().optional().describe("A change"),
      to: z.number().int().optional().describe("A new number, instead of by"),
    };
    if (kept.length) entry.reveal = z.boolean().optional().describe(`true shows it to the players, false hides it again (${kept.join(", ")})`);
    const names = s.counters.map((c) => `${c.id}: ${c.name}${c.gmKept ? " (only you see it)" : ""}`).join("; ");
    update.counters = z.array(z.object(entry)).optional().describe(`The scene's counters. ${names}`);
  }

  return [
    tool("start_fight", s.gm.start, start, async (args) => said(await fight({ op: "start", args }))),
    tool("update_fight", s.gm.update, update, async (args) => said(await fight({ op: "update", args }))),
    tool("end_fight", s.gm.end, { [s.gm.clear]: z.boolean().optional() }, async (args) => said(await fight({ op: "end", args }))),
  ];
}
