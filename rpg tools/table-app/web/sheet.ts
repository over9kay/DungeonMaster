import type { Hero, Lane, Party, SheetPenalty, Tracker } from "../shared/protocol.ts";

// What the page makes of a character's sheet. The reading is the server's (server\sheet): the page only decides
// how a number is written and whether it gets buttons.

export function heroForLane(lane: Lane, party: Party | null): Hero | null {
  if (!party || !lane.heroName) return null;
  return party.heroes.find((h) => h.name === lane.heroName) ?? null;
}

/** A number of a "signed" group: +2, 0, -1. */
export const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));

/** The character's block as it is written, without its heading: shown when the sheet could not be read as numbers. */
export function writtenSheet(hero: Hero): string {
  return hero.raw.replace(/^##[^\n]*\n?/, "").trim();
}

/** The live numbers on a player's closed box: the character's, or the game's as dashes while the player has none. */
export function boxTrackers(hero: Hero | null, blanks: readonly Tracker[]): Tracker[] {
  return (hero ? hero.trackers : blanks).filter((t) => t.onBox);
}

/** A tracker as a short text: "13/15", "3", "2/11" (boxes filled or ticked), "2/3" (slots filled), "2" (tags), "–". */
export function trackerText(t: Tracker): string {
  switch (t.kind) {
    case "pool":
      return `${t.current}/${t.max}`;
    case "counter":
      return String(t.value);
    case "boxes":
      return t.mode === "count" ? `${t.filled}/${t.size}` : `${t.ticked.filter(Boolean).length}/${t.ticked.length}`;
    case "slots":
      return `${t.slots.filter((s) => s.text).length}/${t.slots.length}`;
    case "tags":
      return String(t.tags.length);
    case "none":
      return "–";
  }
}

export const GM_KEEPS_TITLE = "The GM keeps this one";
export const BUSY_TITLE = "Wait until the GM has finished";

/** Whether a live number gets buttons, and whether they can be pressed now. */
export function trackerButtons(t: Tracker, busy: boolean): { show: boolean; disabled: boolean; title: string } {
  if (t.kind === "none" || t.kind === "slots" || t.kind === "tags" || t.gmKept) return { show: false, disabled: true, title: GM_KEEPS_TITLE };
  if (busy) return { show: true, disabled: true, title: BUSY_TITLE };
  return { show: true, disabled: false, title: "" };
}

/** The penalties worth showing: those that are not 0. */
export function shownPenalties(penalties: readonly SheetPenalty[] | undefined): SheetPenalty[] {
  return (penalties ?? []).filter((p) => p.value !== 0);
}

/** A penalty as it is shown: "Hurt −2". */
export const penaltyText = (p: SheetPenalty): string => `${p.name} ${p.value < 0 ? `−${-p.value}` : p.value}`;

/**
 * True when a closed box holds anything but one or two pools (a third number, a counter, boxes, a penalty): its
 * numbers then get a line of their own under the name, and their −/+ show under a number while the mouse or the
 * keyboard is on it, instead of floating over the name (styles.css, "A box with more than two plain numbers").
 */
export function isCrowded(trackers: readonly Tracker[], penalties: readonly SheetPenalty[] | undefined): boolean {
  const plain = (t: Tracker) => t.kind === "pool" || (t.kind === "none" && t.of === "pool");
  return trackers.length > 2 || !trackers.every(plain) || shownPenalties(penalties).length > 0;
}
