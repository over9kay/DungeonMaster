// The order of action: whose turn it is, passes, rounds, and what happens to it when fighters leave.
import { awaitsScores, listWords, same, scoreOrder, type Fight, type Fighter, type SceneDef } from "../../../shared/scene.ts";
import { MAX_NAME, MAX_ORDER, str } from "./board.ts";
import { type PartyWords, HERO_WORDS } from "./words.ts";

export function cleanOrder(raw: unknown): string[] | { error: string } {
  if (!Array.isArray(raw) || raw.length > MAX_ORDER) return { error: `order is a list of at most ${MAX_ORDER} names.` };
  const out: string[] = [];
  for (const o of raw) {
    const s = str(o, MAX_NAME);
    if (!s) return { error: `Each name in order has at most ${MAX_NAME} letters.` };
    out.push(s);
  }
  return out;
}

/** The next to act by score this pass: above zero and not yet acted; null when the pass is over. */
export function nextByScore(fight: Fight): string | null {
  return scoreOrder(fight).find((x) => x.score > 0 && !x.acted)?.name ?? null;
}

const NO_ORDER = "There is no order of action to pass the turn along; give order.";
const NO_SCORES = "Nobody has a score to pass the turn along; give scores.";

export function advanceTurn(s: SceneDef, fight: Fight): string | null {
  if (s.order.kind === "score") {
    if (!fight.scores?.length) return NO_SCORES;
    if (!awaitsScores(fight)) delete fight.fresh;
    if (fight.turn !== null && !(fight.acted ?? []).some((a) => same(a, fight.turn!))) fight.acted = [...(fight.acted ?? []), fight.turn];
    fight.turn = nextByScore(fight);
    return null;
  }
  if (!fight.order.length) return NO_ORDER;
  const at = fight.turn === null ? -1 : fight.order.findIndex((n) => same(n, fight.turn!));
  if (at === -1) {
    fight.turn = fight.order[0];
    return null;
  }
  if (at + 1 >= fight.order.length) {
    fight.turn = fight.order[0];
    fight.round = Math.min(999, fight.round + 1);
  } else {
    fight.turn = fight.order[at + 1];
  }
  return null;
}

/** The pass is over: everyone loses the pack's number, and those still above zero act again. */
export function nextPass(s: SceneDef, fight: Fight): string | null {
  if (s.order.kind !== "score") return "This game has no passes.";
  if (!fight.scores?.length) return NO_SCORES;
  const drop = s.order.drop;
  fight.scores = fight.scores.map((x) => ({ name: x.name, score: Math.max(0, x.score - drop) }));
  fight.pass = Math.min(99, (fight.pass ?? 1) + 1);
  delete fight.fresh;
  fight.acted = [];
  fight.turn = nextByScore(fight);
  return null;
}

/** A new round by score: everyone is at zero and still listed, until new scores are given. */
export function newRound(s: SceneDef, fight: Fight): string | null {
  if (s.order.kind !== "score") return "This game's rounds follow the order; use next_turn.";
  fight.round = Math.min(999, fight.round + 1);
  fight.pass = 1;
  fight.acted = [];
  fight.first = null;
  fight.scores = (fight.scores ?? []).map((x) => ({ name: x.name, score: 0 }));
  fight.turn = null;
  fight.fresh = true;
  return null;
}

/** Removed fighters leave the order; if it was one of their turns, it passes to the next one still in the order. */
export function leaveOrder(s: SceneDef, fight: Fight, removed: Fighter[]): void {
  const gone = (n: string) => removed.some((f) => same(f.name, n) || same(f.id, n));
  if (s.order.kind === "score") {
    fight.scores = (fight.scores ?? []).filter((x) => !gone(x.name));
    fight.acted = (fight.acted ?? []).filter((n) => !gone(n));
    if (fight.first && gone(fight.first)) fight.first = null;
    if (fight.turn !== null && gone(fight.turn)) fight.turn = nextByScore(fight);
    return;
  }
  const old = fight.order;
  fight.order = old.filter((n) => !gone(n));
  if (fight.turn === null || !gone(fight.turn)) return;
  const at = old.findIndex((n) => same(n, fight.turn!));
  if (at === -1) {
    fight.turn = fight.order[0] ?? null;
    return;
  }
  for (let i = 1; i <= old.length; i++) {
    const next = old[(at + i) % old.length];
    if (!gone(next)) {
      // Coming round past the end of the order is a new round, as with next_turn.
      if (at + i >= old.length) fight.round = Math.min(999, fight.round + 1);
      fight.turn = next;
      return;
    }
  }
  fight.turn = null;
}

/** The settings of update_fight that need a fight on screen, in the order the tool lists them. */
export function fightOnly(s: SceneDef): string[] {
  const l = listWords(s);
  const changes = s.tracks.flatMap((t) => t.changes.map((c) => c.arg));
  const score = s.order.kind === "score" ? ["scores", "score_changes", "first", "next_pass", "new_round"] : ["order"];
  return [l.add, ...changes, l.remove, ...score, "turn", "next_turn", "round", ...(s.zones ? ["zones"] : [])];
}

/** What can change without a fight on screen, in words: "conditions on heroes and companions". */
export function quietWords(s: SceneDef, party: PartyWords = HERO_WORDS): string {
  const parts = s.tags.map((k) => (k.owners.length === 1 && k.owners[0] === "fighter" ? `${k.plural} on ${party.characters} and companions` : k.plural));
  if (s.counters?.length) parts.push("the scene's counters");
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}
