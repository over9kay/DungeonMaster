import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { afterFor, onceBarred, rollById } from "../../shared/dice.ts";
import { applyClick, forPlayers, saveBoard } from "./fightBoard.ts";
import type { TableRoll } from "../../shared/protocol.ts";
import { parseParty } from "../saga/party.ts";
import { changeTracker, writePartyFile } from "../sheet/edit.ts";
import { before, followUp, gmRoll, paidExplode, playerRoll, stepsOf, type GmRollArgs, type RollPaid, type RollResult } from "../tools/dice.ts";
import type { Evening, TableHost } from "./evening.ts";
import { partyNames, WAIT_FOR_GM } from "./fight.ts";

// The Table's dice: the players' dice buttons, and the GM's rolls shown to everyone.

/** At most this many rolls wait in one player's box until the round is sent. */
export const MAX_ROLLS_PER_LANE = 6;
export const TOO_MANY_ROLLS = `Send the round first: at most ${MAX_ROLLS_PER_LANE} rolls wait for each player.`;
export const ROLL_FAILED = "That roll could not be made.";
export const AFTER_FAILED = "That could not be done with this roll.";
export const CANNOT_PAY = "That could not be paid from the character sheet, so the roll stays as it is.";
export const CANNOT_PAY_TAG = "That could not be paid from what lies on the scene, so the roll stays as it is.";

/** A roll the GM has not read as it now stands: never sent, or changed since it was. */
export const isNews = (r: TableRoll) => r.sent === undefined || stepsOf(r).length > r.sent;

/** True for a roll the Table took something from the sheet for, when it was made or after: it cannot be taken back. */
export const wasPaid = (r: TableRoll) => r.paid !== undefined || stepsOf(r).some((s) => s.paid !== undefined);

/** A payment from a character's sheet, worked out but not yet written. */
interface SheetPayment {
  /** party.md as it will be. */
  text: string;
  /** "1 Edge" */
  told: string;
  /** For the GM's line about changes made on screen. */
  name: string;
  from: string;
  to: string;
  /** A pool tracker's maximum (its second number), after the payment. */
  max?: number;
}

/**
 * Works out taking `amount` points of a tracker off a character's line in party.md: only between the GM's turns (so
 * the payment never crosses an edit of the GM's), with the same careful edit as a click on the number. Nothing is
 * written yet. A string: why it cannot be paid (what the players are told).
 */
function preparePayment(e: Evening, heroName: string | null, tracker: string, amount: number): SheetPayment | string {
  if (e.gm.busy) return WAIT_FOR_GM;
  if (!heroName) return CANNOT_PAY;
  let text: string;
  try {
    const bytes = fs.readFileSync(path.join(e.dir, "party.md"));
    text = bytes.toString("utf8");
    if (!Buffer.from(text, "utf8").equals(bytes)) return CANNOT_PAY;
  } catch {
    return CANNOT_PAY;
  }
  let from: string | undefined;
  let to = "";
  let name = "";
  for (let i = 0; i < amount; i++) {
    const r = changeTracker(text, heroName, e.sheet, tracker, { step: -1 });
    // A number that is not there, or that is at its lowest: it cannot pay.
    if (!r.ok || r.from === r.to) return CANNOT_PAY;
    from ??= r.from;
    to = r.to;
    name = r.name;
    text = r.text;
  }
  // A pool's maximum, read from the sheet as it will be written (never from the browser).
  const pool = parseParty(text, e.sheet).heroes.find((h) => h.name === heroName)?.trackers.find((t) => t.id === tracker);
  return { text, told: `${amount} ${name}`, name, from: from!, to, ...(pool?.kind === "pool" ? { max: pool.max } : {}) };
}

/** Writes a payment worked out by preparePayment, and notes it for the GM. False when party.md could not be written. */
function commitPayment(host: TableHost, e: Evening, heroName: string, tracker: string, pay: SheetPayment): boolean {
  try {
    writePartyFile(e.dir, pay.text);
  } catch (err) {
    console.error("Could not save party.md:", err);
    return false;
  }
  host.partyChanged(e);
  e.store.addUntold([{ key: `hero:${heroName}:${tracker}`, label: `${heroName} ${pay.name}`, from: pay.from, to: pay.to, kind: "change" }]);
  return true;
}

/**
 * A player's dice button. The roll waits in their box and goes to the GM with the round.
 * Allowed while the GM is answering: it only changes what the next round will carry.
 */
export function onRoll(host: TableHost, e: Evening, laneId: unknown, request: unknown): void {
  const state = e.store.state;
  if (!state) return;
  // A player's own box only, never Everyone.
  const lane = typeof laneId === "number" ? e.lanes.find((l) => l.id === laneId) : undefined;
  if (!lane) return host.refuse(ROLL_FAILED);
  if (state.pendingRolls.filter((r) => r.laneId === lane.id && r.sent === undefined).length >= MAX_ROLLS_PER_LANE) return host.refuse(TOO_MANY_ROLLS);
  let roll;
  const def = rollById(e.dice, (request as { roll?: unknown } | null)?.roll);
  // A roll the pack makes the player pay for (Push the Limit): the cost is taken from the sheet first; if it cannot
  // be, nothing is rolled.
  const pays = paidExplode(def, request) ? def.explode!.pays! : undefined;
  let pay: SheetPayment | undefined;
  if (pays) {
    const p = preparePayment(e, lane.heroName, pays.tracker, pays.amount ?? 1);
    if (typeof p === "string") return host.refuse(p);
    pay = p;
  }
  try {
    const hero = lane.heroName ? (e.party.heroes.find((h) => h.name === lane.heroName) ?? null) : null;
    const paid: RollPaid | undefined = pay ? { text: pay.told, since: state.checkpoints.at(-1)?.id ?? null, ...(pay.max !== undefined ? { max: pay.max } : {}) } : undefined;
    roll = playerRoll(e.dice, request, lane.label, lane.id, host.deps.rng, host.deps.now, hero, paid);
  } catch {
    return host.refuse(ROLL_FAILED);
  }
  if (pay && pays && !commitPayment(host, e, lane.heroName!, pays.tracker, pay)) return host.refuse(CANNOT_PAY);
  e.store.setPendingRolls([...state.pendingRolls, roll]);
  host.deps.broadcast({ type: "pendingRolls", rolls: e.store.state!.pendingRolls });
}

/**
 * The ✕ on a roll still waiting in a player's box: it is taken back, as if never rolled. Only that lane's waiting rolls
 * (a roll sent with a round is no longer waiting); anything else is quietly ignored. The GM is never told.
 */
export function onDropRoll(host: TableHost, e: Evening, laneId: unknown, rollId: unknown): void {
  const state = e.store.state;
  if (!state || typeof laneId !== "number" || typeof rollId !== "string") return;
  if (!e.lanes.some((l) => l.id === laneId)) return;
  const rest = state.pendingRolls.filter((r) => !(r.laneId === laneId && r.id === rollId));
  if (rest.length === state.pendingRolls.length) return;
  // Not where the game's pack says a roll stands, and never a roll that was paid for.
  const gone = state.pendingRolls.find((r) => r.laneId === laneId && r.id === rollId)!;
  if (e.dice.takeBack === false || wasPaid(gone) || gone.sent !== undefined) return;
  e.store.setPendingRolls(rest);
  host.deps.broadcast({ type: "pendingRolls", rolls: e.store.state!.pendingRolls });
}

/**
 * A follow-up on a roll that waits in a player's box (an invoke, a reroll). What it costs is taken from the
 * character's sheet first; if that cannot be done, nothing is rolled. The GM reads the whole roll with the round,
 * and of the payment with the other changes made on screen.
 */
export function onRollAfter(host: TableHost, e: Evening, laneId: unknown, rollId: unknown, afterId: unknown, tag?: unknown): void {
  const state = e.store.state;
  if (!state || typeof rollId !== "string") return;
  const lane = typeof laneId === "number" ? e.lanes.find((l) => l.id === laneId) : undefined;
  const roll = lane ? state.pendingRolls.find((r) => r.laneId === lane.id && r.id === rollId) : undefined;
  if (!lane || !roll) return host.refuse(AFTER_FAILED);
  const def = typeof afterId === "string" ? afterFor(e.dice, roll.roll).find((a) => a.id === afterId) : undefined;
  // A roll the GM has read takes only what the pack lets come late.
  if (!def || (roll.sent !== undefined && !def.late)) return host.refuse(AFTER_FAILED);
  // One payment from that tracker per roll, where the pack says so: checked here, not by the window.
  if (onceBarred(e.dice, roll, def)) return host.refuse(AFTER_FAILED);
  let next: TableRoll;
  if (def.pays?.tag !== undefined) {
    // Paid from the count of a tag on the scene: one the players see, of the kind the pack names, with something left.
    const kind = e.scene?.tags?.find((k) => k.id === def.pays!.tag);
    const t = tag as { target?: unknown; text?: unknown } | null | undefined;
    if (!e.scene || !kind?.counts || !t || typeof t !== "object" || typeof t.text !== "string") return host.refuse(CANNOT_PAY_TAG);
    if (e.gm.busy) return host.refuse(WAIT_FOR_GM);
    const paid = applyClick(e.scene, e.board, { op: "tagCount", kind: kind.id, target: t.target, text: t.text, delta: -1 } as never, partyNames(e));
    if (!paid.ok || paid.untold.length === 0) return host.refuse(CANNOT_PAY_TAG);
    try {
      next = followUp(e.dice, roll, def.id, host.deps.rng, { text: `"${t.text.trim().slice(0, 60)}"`, since: state.checkpoints.at(-1)?.id ?? null });
    } catch {
      return host.refuse(AFTER_FAILED);
    }
    try {
      saveBoard(e.dir, paid.board);
    } catch (err) {
      console.error("Could not save fight.json:", err);
      return host.refuse(CANNOT_PAY_TAG);
    }
    e.board = paid.board;
    host.deps.broadcast({ type: "board", board: forPlayers(e.board, e.scene) });
    e.store.addUntold(paid.untold);
  } else if (!def.pays) {
    try {
      next = followUp(e.dice, roll, def.id, host.deps.rng);
    } catch {
      return host.refuse(AFTER_FAILED);
    }
  } else {
    // As with a click on a number: only between the GM's turns, so the payment never crosses an edit of the GM's.
    const tracker = def.pays.tracker!;
    const pay = preparePayment(e, lane.heroName, tracker, def.pays.amount ?? 1);
    if (typeof pay === "string") return host.refuse(pay);
    try {
      next = followUp(e.dice, roll, def.id, host.deps.rng, { text: pay.told, since: state.checkpoints.at(-1)?.id ?? null, ...(pay.max !== undefined ? { max: pay.max } : {}) });
    } catch {
      return host.refuse(AFTER_FAILED);
    }
    if (!commitPayment(host, e, lane.heroName!, tracker, pay)) return host.refuse(CANNOT_PAY);
  }
  e.store.setPendingRolls(state.pendingRolls.map((r) => (r === roll ? next : r)));
  host.deps.broadcast({ type: "pendingRolls", rolls: e.store.state!.pendingRolls });
}

/**
 * The table goes back to a point: the campaign's files are as they were then, so what was paid from a sheet after
 * that point is back on it. A roll's steps that were paid for since then are taken away again with it, and a roll
 * that was paid for when it was made, since then, is gone (null): its dice were bought with that payment.
 * `points`: the ids of the points as they were before going back, oldest first; `to`: the one gone back to.
 */
export function unpaidAgain(roll: TableRoll, points: string[], to: string): TableRoll | null {
  const at = points.indexOf(to);
  if (at === -1) return roll;
  const since = (s: string | null | undefined) => typeof s === "string" && points.indexOf(s) >= at;
  if (roll.paid !== undefined && since(roll.since)) return null;
  const undone = (r: TableRoll) => stepsOf(r).some((s) => s.paid !== undefined && since(s.since));
  let r = roll;
  while (r.after && undone(r)) r = before(r);
  return r;
}

/** The GM rolled with roll_dice: everyone sees it in the chat. */
export function gmRolled(host: TableHost, e: Evening, result: RollResult, args: GmRollArgs): void {
  if (!e.store.state) return;
  host.appendItem(e, { kind: "roll", id: randomUUID(), roll: gmRoll(result, args, host.deps.now, e.dice) });
}
