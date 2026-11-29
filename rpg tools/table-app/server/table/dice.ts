import { randomUUID } from "node:crypto";
import { gmRoll, playerRoll, type GmRollArgs, type RollResult } from "../tools/dice.ts";
import type { Evening, TableHost } from "./evening.ts";

// The Table's dice: the players' dice buttons, and the GM's rolls shown to everyone.

/** At most this many rolls wait in one player's box until the round is sent. */
export const MAX_ROLLS_PER_LANE = 6;
export const TOO_MANY_ROLLS = `Send the round first: at most ${MAX_ROLLS_PER_LANE} rolls wait for each player.`;
export const ROLL_FAILED = "That roll could not be made.";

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
  if (state.pendingRolls.filter((r) => r.laneId === lane.id).length >= MAX_ROLLS_PER_LANE) return host.refuse(TOO_MANY_ROLLS);
  let roll;
  try {
    roll = playerRoll(request as never, lane.label, lane.id, host.deps.rng, host.deps.now);
  } catch {
    return host.refuse(ROLL_FAILED);
  }
  e.store.setPendingRolls([...state.pendingRolls, roll]);
  host.deps.broadcast({ type: "pendingRolls", rolls: e.store.state!.pendingRolls });
}

/** The GM rolled with roll_dice: everyone sees it in the chat. */
export function gmRolled(host: TableHost, e: Evening, result: RollResult, args: GmRollArgs): void {
  if (!e.store.state) return;
  host.appendItem(e, { kind: "roll", id: randomUUID(), roll: gmRoll(result, args, host.deps.now) });
}
