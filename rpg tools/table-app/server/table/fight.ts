import fs from "node:fs";
import path from "node:path";
import { applyClick, applyGmFight, describeBoard, saveBoard, type GmFightCall } from "../fightBoard.ts";
import { companionNameOf } from "../party.ts";
import { changeHeroStat, writePartyFile } from "../partyEdit.ts";
import type { Evening, TableHost } from "./evening.ts";

// The fight overview and the +/- on the players' boxes. Clicks are taken only between GM
// turns, so they never cross an edit the GM is making; the GM hears of them with its next prompt.

export const WAIT_FOR_GM = "Wait until the GM has finished, then change it.";
export const GM_KEEPS = "The GM keeps this number: it could not be found in party.md.";
const PARTY_NOT_SAVED = "party.md could not be saved, so nothing was changed. Try again.";
const FIGHT_NOT_SAVED = "The fight could not be saved, so nothing was changed. Try again.";

/** The heroes and companions of the party, as party.md spells them. */
export function partyNames(e: Evening): string[] {
  return [...e.party.heroes.map((h) => h.name), ...e.party.companions.map((c) => companionNameOf(c.title))].filter((n) => n.length > 0);
}

/** A +/- on a player's box: one number in party.md changes, and the GM is told with the next round. */
export function onHeroStat(host: TableHost, e: Evening, msg: unknown): void {
  // From the busy check to the write nothing waits, so no GM edit can come in between.
  if (e.gm.busy) return host.refuse(WAIT_FOR_GM);
  const m = msg as { laneId?: unknown; stat?: unknown; delta?: unknown } | null;
  if (!m || typeof m !== "object" || (m.stat !== "lifeblood" && m.stat !== "heroPoints") || (m.delta !== 1 && m.delta !== -1)) return;
  const lane = e.lanes.find((l) => l.id === m.laneId);
  if (!lane) return;
  if (!lane.heroName) return host.refuse(GM_KEEPS);
  const stat = m.stat === "lifeblood" ? "Lifeblood" : "Hero Points";
  let text: string;
  try {
    const bytes = fs.readFileSync(path.join(e.dir, "party.md"));
    text = bytes.toString("utf8");
    // A file that is not plain UTF-8 could not be written back byte for byte: the GM keeps it.
    if (!Buffer.from(text, "utf8").equals(bytes)) return host.refuse(GM_KEEPS);
  } catch {
    return host.refuse(GM_KEEPS);
  }
  const r = changeHeroStat(text, lane.heroName, stat, m.delta);
  if (!r.ok) return host.refuse(GM_KEEPS);
  if (r.from.current === r.to.current) return;
  try {
    writePartyFile(e.dir, r.text);
  } catch (err) {
    console.error("Could not save party.md:", err);
    return host.refuse(PARTY_NOT_SAVED);
  }
  host.partyChanged(e);
  const name = lane.heroName;
  e.store.addUntold([
    { key: `hero:${name}:${m.stat}`, label: `${name} ${stat}`, from: `${r.from.current}/${r.from.max}`, to: `${r.to.current}/${r.to.max}`, kind: "change" },
  ]);
}

/** A click on the fight overview. */
export function onFightClick(host: TableHost, e: Evening, click: unknown): void {
  if (e.gm.busy) return host.refuse(WAIT_FOR_GM);
  const r = applyClick(e.board, click as never, partyNames(e));
  if (!r.ok) return host.refuse(r.error);
  if (JSON.stringify(r.board) === JSON.stringify(e.board)) return;
  try {
    saveBoard(e.dir, r.board);
  } catch (err) {
    console.error("Could not save fight.json:", err);
    return host.refuse(FIGHT_NOT_SAVED);
  }
  e.board = r.board;
  host.deps.broadcast({ type: "board", board: e.board });
  e.store.addUntold(r.untold);
}

/** start_fight, update_fight or end_fight. The answer is the whole fight as it now stands, clicks included. */
export function gmFight(host: TableHost, e: Evening, call: GmFightCall): { ok: boolean; text: string } {
  const r = applyGmFight(e.board, call, partyNames(e));
  if (!r.ok) return { ok: false, text: r.error };
  try {
    saveBoard(e.dir, r.board);
  } catch (err) {
    console.error("Could not save fight.json:", err);
    return { ok: false, text: "The fight could not be saved on screen. Carry on in words." };
  }
  e.board = r.board;
  host.deps.broadcast({ type: "board", board: e.board });
  return { ok: true, text: describeBoard(e.board) };
}
