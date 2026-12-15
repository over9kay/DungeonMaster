import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { GROUP_LANE, type ServerMsg } from "../../shared/protocol.ts";
import { pointFor } from "../../shared/goBack.ts";
import type { Checkpoint } from "../saga/eveningStore.ts";
import { logUndone, restoreCampaign, snapshotCampaign } from "../saga/history.ts";
import { matchLanes, readParty } from "../saga/party.ts";
import type { TableDeps } from "../table.ts";
import type { Evening, TableHost } from "./evening.ts";
import { restoreMap } from "./pictures.ts";
import { loadBoard } from "./fightBoard.ts";
import { MAX_ROLLS_PER_LANE, unpaidAgain, wasPaid } from "./dice.ts";

// Going back: every finished GM turn becomes a point (a copy of the campaign files), and the table can return to one.

export const WENT_BACK = "(Table: the players have gone back in time to this point of the story. Whatever came after it did not happen and must not be referred to; the campaign files are as they were at this point. Carry on from here.)";

/** What going back needs from the Table besides the evening itself. */
export interface GoBackHost extends TableHost {
  snapshot(): ServerMsg;
  tell(text: string): void;
}

/** Where the copies for going back are kept for one campaign. */
export function historyDir(deps: TableDeps, folder: string): string {
  return path.join(deps.undoDir, folder);
}

export function points(e: Evening): number[] {
  return (e.store.state?.checkpoints ?? []).map((c) => c.chatCount);
}

/** A GM turn ended. A finished one becomes a point the table can go back to. */
export function onTurnEnd(host: TableHost, e: Evening, at: string | null, complete: boolean): void {
  if (!host.isCurrent(e) || !e.store.state) return;
  // The GM has written on from the point gone back to: its memory is cut there for good.
  if (at) e.store.setResumeAt(null);
  if (!complete || !at) return;
  try {
    const state = e.store.state;
    const id = randomUUID();
    const snapshot = `point-${String(state.checkpoints.length + 1).padStart(4, "0")}-${id.slice(0, 8)}`;
    // The current map is redrawn in place, so its drawing and data belong to the copy.
    const extras = e.map ? [e.map.file, e.map.file.replace(/\.svg$/, ".json")] : [];
    snapshotCampaign(e.dir, path.join(historyDir(host.deps, e.folder), snapshot), extras);
    e.store.addCheckpoint({ id, chatCount: state.chat.length, sessionAt: at, snapshot });
    host.deps.broadcast({ type: "points", points: points(e) });
  } catch (err) {
    // Without the copy this turn simply offers no way back; the game goes on.
    console.error("Could not record a point to go back to:", err);
  }
}

/** Goes back to the point of a chat message: the chat, the GM's memory and the campaign files. */
export async function goBack(host: GoBackHost, e: Evening | null, itemId: unknown): Promise<void> {
  const state = e?.store.state;
  if (!e || !state || typeof itemId !== "string") return;
  if (e.gm.busy) return host.refuse("The GM is still answering. Press Stop first, then go back.");
  const count = pointFor(state.chat, points(e), itemId);
  const point = count === null ? undefined : state.checkpoints.findLast((c: Checkpoint) => c.chatCount === count);
  if (!point) return host.refuse("The table cannot go back to that message.");
  const item = state.chat.find((c) => c.id === itemId)!;
  const history = historyDir(host.deps, e.folder);
  const at = (host.deps.now ?? (() => new Date()))();
  try {
    // Pictures still being painted belong to what is undone: let them finish first.
    await e.painting;
    if (!host.isCurrent(e)) return;
    const stamp = at.toISOString().replace(/[:.]/g, "-");
    let aside = `undone-${stamp}`;
    for (let n = 2; fs.existsSync(path.join(history, aside)); n++) aside = `undone-${stamp}-${n}`;
    const extras = e.map ? [e.map.file, e.map.file.replace(/\.svg$/, ".json")] : [];
    // First a copy of how things are now, then the files as they were at the point.
    snapshotCampaign(e.dir, path.join(history, aside), extras);
    restoreCampaign(e.dir, path.join(history, point.snapshot));
    // The fight on screen is the one of that point again (fight.json is part of the copy).
    e.board = loadBoard(e.dir, e.scene);
    e.gm.rewindTo(point.sessionAt);
    const pointsBefore = state.checkpoints.map((c: Checkpoint) => c.id);
    const { undone, dropped } = e.store.rewind(point);
    // An AI that cannot cut its memory back (Google's) starts afresh instead: its next reply begins with a recap from
    // the saga's record, whose transcript now says which messages did not happen.
    if (e.gm.rewinds === false) {
      e.store.dropSession();
      e.recapOwed = true;
    }
    // The GM's memory now ends at the point. Where the saga's folder is may have been told only after it: owed again.
    e.movedOwed = (e.store.state?.campaignPath ?? e.folder) !== e.campaignPath;
    for (const d of dropped) fs.rmSync(path.join(history, d.snapshot), { recursive: true, force: true });
    try {
      logUndone(e.dir, { at, backTo: state.chat.at(-1), kept: state.chat.length, undone, filesAside: path.join(history, aside) });
    } catch (err) {
      console.error("Could not write undone.md:", err);
    }
    // The map on the table is the one of that point again; its restored drawing gets a new address so no window shows a stale one.
    e.map = restoreMap(e);
    if (e.map) {
      e.mapVersion = Math.max(Date.now(), e.mapVersion + 1);
      const url = `/${e.map.file.split("/").map(encodeURIComponent).join("/")}?v=${e.mapVersion}`;
      e.store.replace({ kind: "picture", id: e.map.itemId, url, caption: e.map.caption });
    }
    e.partial.clear();
    e.streams.clear();
    e.party = readParty(e.dir, e.sheet);
    const lanes = matchLanes(e.lanes, e.party);
    if (JSON.stringify(lanes) !== JSON.stringify(e.lanes)) {
      e.lanes = lanes;
      e.store.setLanes(lanes);
    }
    // What a waiting roll was paid for since that point is back on the sheet: the roll is as it stood before it.
    // A roll that was paid for when it was made, since then, is gone: its payment is back on the sheet.
    const again = (rolls: typeof state.pendingRolls) => rolls.flatMap((r) => unpaidAgain(r, pointsBefore, point.id) ?? []);
    if (e.store.state && e.store.state.pendingRolls.some((r) => r.after || r.paid !== undefined)) e.store.setPendingRolls(again(e.store.state.pendingRolls));
    if (e.store.state) {
      // A roll the GM had read and that still stood open: with the round that carried it undone, it was never read.
      // It comes back below as it was before it was sent.
      const unread = new Set(undone.flatMap((c) => (c.kind === "players" ? c.entries.flatMap((en) => (en.rolls ?? []).filter((r) => r.sent === undefined).map((r) => r.id)) : [])));
      if (e.store.state.pendingRolls.some((r) => r.sent !== undefined && unread.has(r.id))) e.store.setPendingRolls(e.store.state.pendingRolls.filter((r) => !(r.sent !== undefined && unread.has(r.id))));
      const pending = e.store.state.pendingRolls;
      const laneHere = (id: number) => e.lanes.some((l) => l.id === id);
      // Gone back to before a players' message: their dice come back too, unless a player has rolled anew since.
      const back =
        item.kind === "players"
          ? item.entries.flatMap((en) => (en.rolls?.length && laneHere(en.laneId) && !pending.some((r) => r.laneId === en.laneId) ? again(en.rolls.slice(0, MAX_ROLLS_PER_LANE)) : []))
          : [];
      // Any round that is undone may have carried a roll paid for before this point: that payment still stands on
      // the sheet, so the roll waits in its box again as it did then.
      const known = new Set([...pending, ...back].map((r) => r.id));
      // A roll may have gone with two undone rounds (sent, then changed late): it comes back once, as first sent.
      const paid = undone
        .flatMap((c) => (c.kind === "players" ? c.entries.flatMap((en) => (laneHere(en.laneId) ? again(en.rolls ?? []) : [])) : []))
        .filter((r) => wasPaid(r) && !known.has(r.id) && (known.add(r.id), true))
        .map((r) => (r.sent === undefined ? r : (({ sent: _s, ...rest }) => rest)(r)));
      if (back.length || paid.length) e.store.setPendingRolls([...pending, ...paid, ...back]);
    }
    host.deps.broadcast(host.snapshot());
    // Gone back to before a players' message: their words are in their boxes again, to change or send anew.
    if (item.kind === "players") host.deps.broadcast({ type: "roundText", entries: item.entries.filter((en) => en.laneId === GROUP_LANE.id || e.lanes.some((l) => l.id === en.laneId)) });
    host.tell("The table went back to this point. What came after is undone (and noted in undone.md); the numbers on the sheets and the fight are as they were then.");
  } catch (err) {
    console.error("going back failed:", err);
    host.refuse("Going back did not work. Nothing was undone in the chat; look at the black window for details.");
  }
}
