import fs from "node:fs";
import path from "node:path";
import { applyClick, applyGmFight, describeBoard, forPlayers, saveBoard, type GmFightCall } from "./fightBoard.ts";
import { MAX_TICKED } from "../../shared/sheet.ts";
import { companionNameOf } from "../saga/party.ts";
import { changeTracker, writePartyFile, type SheetChange } from "../sheet/edit.ts";
import type { Evening, TableHost } from "./evening.ts";

// The fight overview and the clicks on the characters' live numbers. Clicks are taken only between GM
// turns, so they never cross an edit the GM is making; the GM hears of them with its next prompt.

export const WAIT_FOR_GM = "Wait until the GM has finished, then change it.";
export const GM_KEEPS = "The GM keeps this number: it could not be found in party.md.";
const PARTY_NOT_SAVED = "party.md could not be saved, so nothing was changed. Try again.";
const FIGHT_NOT_SAVED = "The fight could not be saved, so nothing was changed. Try again.";

/** The heroes and companions of the party, as party.md spells them. */
export function partyNames(e: Evening): string[] {
  return [...e.party.heroes.map((h) => h.name), ...e.party.companions.map((c) => companionNameOf(c.title))].filter((n) => n.length > 0);
}

/** The change a click asks for, when it is one the page may send: one step up or down, or one box set or cleared. */
function clickedChange(change: unknown): SheetChange | null {
  if (!change || typeof change !== "object") return null;
  const c = change as { step?: unknown; tick?: unknown; on?: unknown };
  const keys = Object.keys(c);
  if (keys.length === 1 && (c.step === 1 || c.step === -1)) return { step: c.step };
  if (keys.length === 2 && typeof c.tick === "number" && Number.isInteger(c.tick) && c.tick >= 0 && c.tick < MAX_TICKED && typeof c.on === "boolean") return { tick: c.tick, on: c.on };
  return null;
}

/** A click on one of a character's live numbers: one number or one box in party.md changes, and the GM is told with the next round. */
export function onTracker(host: TableHost, e: Evening, msg: unknown): void {
  // From the busy check to the write nothing waits, so no GM edit can come in between.
  if (e.gm.busy) return host.refuse(WAIT_FOR_GM);
  const m = msg as { laneId?: unknown; tracker?: unknown; change?: unknown } | null;
  if (!m || typeof m !== "object" || typeof m.tracker !== "string") return;
  const change = clickedChange(m.change);
  const def = e.sheet.trackers.find((t) => t.id === m.tracker);
  if (!change || !def) return;
  const lane = e.lanes.find((l) => l.id === m.laneId);
  if (!lane) return;
  if (!lane.heroName) return host.refuse(GM_KEEPS);
  let text: string;
  try {
    const bytes = fs.readFileSync(path.join(e.dir, "party.md"));
    text = bytes.toString("utf8");
    // A file that is not plain UTF-8 could not be written back byte for byte: the GM keeps it.
    if (!Buffer.from(text, "utf8").equals(bytes)) return host.refuse(GM_KEEPS);
  } catch {
    return host.refuse(GM_KEEPS);
  }
  const r = changeTracker(text, lane.heroName, e.sheet, def.id, change);
  if (!r.ok) return host.refuse(GM_KEEPS);
  if (r.from === r.to) return;
  try {
    writePartyFile(e.dir, r.text);
  } catch (err) {
    console.error("Could not save party.md:", err);
    return host.refuse(PARTY_NOT_SAVED);
  }
  host.partyChanged(e);
  const name = lane.heroName;
  e.store.addUntold([{ key: `hero:${name}:${def.id}`, label: `${name} ${r.name}`, from: r.from, to: r.to, kind: "change" }]);
}

/** A click on the fight overview. */
export function onFightClick(host: TableHost, e: Evening, click: unknown): void {
  if (!e.scene) return;
  if (e.gm.busy) return host.refuse(WAIT_FOR_GM);
  const r = applyClick(e.scene, e.board, click as never, partyNames(e));
  if (!r.ok) return host.refuse(r.error);
  if (JSON.stringify(r.board) === JSON.stringify(e.board)) return;
  try {
    saveBoard(e.dir, r.board);
  } catch (err) {
    console.error("Could not save fight.json:", err);
    return host.refuse(FIGHT_NOT_SAVED);
  }
  e.board = r.board;
  host.deps.broadcast({ type: "board", board: forPlayers(e.board, e.scene) });
  e.store.addUntold(r.untold);
}

/** start_fight, update_fight or end_fight. The answer is the whole fight as it now stands, clicks included. */
export function gmFight(host: TableHost, e: Evening, call: GmFightCall): { ok: boolean; text: string } {
  if (!e.scene) return { ok: false, text: "This game has no fights on screen. Carry on in words." };
  const r = applyGmFight(e.scene, e.board, call, partyNames(e), e.game.words);
  if (!r.ok) return { ok: false, text: r.error };
  try {
    saveBoard(e.dir, r.board);
  } catch (err) {
    console.error("Could not save fight.json:", err);
    return { ok: false, text: "The fight could not be saved on screen. Carry on in words." };
  }
  e.board = r.board;
  host.deps.broadcast({ type: "board", board: forPlayers(e.board, e.scene) });
  return { ok: true, text: describeBoard(e.scene, e.board, e.game.words) };
}
