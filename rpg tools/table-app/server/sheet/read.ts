// Reads one character's sheet with the pack's definition: its live numbers, its groups of named numbers, its lists
// and every other line. One small reader per written form. Nothing here judges a rule, and limits bind clicks only:
// a number is shown as it is written.
import { MAX_TICKED, type RatingDef, type RatingGroup, type SheetDef, type SheetPenalty, type SheetValue, type Slot, type Tag, type Tracker, type TrackerDef } from "../../shared/sheet.ts";
import type { Pair } from "./lines.ts";

// ---- the written forms ----

/**
 * A number pair at the start of a value: "13/15", "-2 / 15" (the minus may be the real minus sign). Group 1 is the
 * first number, group 2 the second. A number of more than twelve digits is none: it could not be counted exactly.
 * Nor is a second number that goes on as a group of digits or a decimal ("950/1,500", "7/9.5"). (After a space
 * anything is free text, also a number: "13/15 100 gold".)
 */
export const PAIR_VALUE = /^([-−]?\d{1,12})\s*\/\s*(\d{1,12})(?!\d|[.,'’]\d)/;

/** "13/15" (a pool's current and maximum, or a track's filled boxes and size). */
export function readPairValue(value: string): { first: number; second: number; firstLength: number } | null {
  const m = value.match(PAIR_VALUE);
  return m ? { first: Number(m[1].replace("−", "-")), second: Number(m[2]), firstLength: m[1].length } : null;
}

/**
 * A counter: one whole number at the start of the value, then free text ("4200¥", "6 (total 23)"). A number that
 * goes on as a pair, a decimal or a group of digits ("6/23", "1.5", "4,200", "4 200", "12'500", "3-4") is not a
 * counter's: it is left to the Game Master instead of being shown as another number.
 */
export function readCounterValue(value: string): { value: number; length: number } | null {
  const m = value.match(/^-?\d{1,12}(?!\d)/);
  if (!m) return null;
  const after = value.slice(m[0].length);
  // A sign and a digit right after the number, a slash, or a digit after spaces: the number goes on.
  if (/^[^\s\p{L}\p{N}(\[]\d/u.test(after) || /^\s*[.,]\d/.test(after) || /^\s*\//.test(after) || /^\s+\d/.test(after)) return null;
  // The same after spaces: a sign or a dash and a number that ends the value or goes on ("3 - 4", "3 +1", "3 - 4,000").
  // A note that starts with such a number and then has words is free text ("4200 -500 owed").
  if (/^\s+[-+−–—]\s*\d+(?:\s*$|(?![\d\s]|\p{L}))/u.test(after)) return null;
  return { value: Number(m[0]), length: m[0].length };
}

/**
 * A ticked track: one to 24 boxes from the start of the value, each "[ ]", "[x]" or "[X]", with spaces or tabs
 * between them at most; a note may follow, without a "[". `at` is where each box's inner character stands in the value.
 */
export function readTickedValue(value: string): { ticked: boolean[]; at: number[] } | null {
  const ticked: boolean[] = [];
  const at: number[] = [];
  const box = /\[([ xX])\][ \t]*/y;
  let pos = 0;
  for (;;) {
    box.lastIndex = pos;
    const m = box.exec(value);
    if (!m) break;
    ticked.push(m[1] !== " ");
    at.push(pos + 1);
    pos = box.lastIndex;
  }
  if (ticked.length === 0 || ticked.length > MAX_TICKED || value.slice(pos).includes("[")) return null;
  return { ticked, at };
}

/** The parts of a value between its semicolons. A part that is nothing or only a dash is none. */
const pieces = (value: string): string[] =>
  value
    .split(";")
    .map((p) => p.trim())
    .filter((p) => !EMPTY_SLOT.has(p));

const EMPTY_SLOT = new Set(["", "-", "–", "—"]);

/** A trailing "[2]": the count, and the text before it. */
function takeCount(text: string): { text: string; count?: number } {
  const m = text.match(/^(.*?)\s*\[(\d{1,2})\]$/s);
  return m ? { text: m[1], count: Number(m[2]) } : { text };
}

/** "Disgraced Harbour Inspector; Owes the Wrong People [1]": one tag per semicolon. */
export function readTags(value: string): Tag[] {
  return pieces(value).map((piece) => {
    const { text, count } = takeCount(piece);
    return { text, ...(count !== undefined ? { count } : {}) };
  });
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * "Mild (2): Twisted Ankle; Moderate (4): -": one slot per semicolon. A slot is "Name (value, restriction): text";
 * the bracket is optional, and the text starts after the first colon that follows the head, so it may hold a colon
 * of its own. A dash or nothing is a free slot. At the end of the text a "[1]" is a count and the pack's mark in
 * brackets ("(recovering)") marks the slot, in either order.
 */
export function readSlots(value: string, mark: string | undefined): Slot[] {
  const marked = mark ? new RegExp(`^(.*?)\\s*\\(\\s*${escapeRe(mark)}\\s*\\)$`, "isu") : null;
  return pieces(value).map((piece) => {
    const m = piece.match(/^([^(:]*?)\s*(?:\(([^)]*)\))?\s*(?::\s*(.*))?$/s);
    if (!m || !m[1].trim()) return { name: piece, text: "" };
    const slot: Slot = { name: m[1].trim(), text: "" };
    const bracket = m[2]?.trim();
    if (bracket) {
      const b = bracket.match(/^(-?\d{1,6})\s*(?:,\s*(.*))?$/s);
      if (b) {
        slot.value = Number(b[1]);
        if (b[2]?.trim()) slot.restriction = b[2].trim();
      } else slot.restriction = bracket;
    }
    let text = (m[3] ?? "").trim();
    // The count and the mark, whichever stands last, then the other.
    for (let round = 0; round < 2; round++) {
      const counted = takeCount(text);
      if (counted.count !== undefined && slot.count === undefined) {
        slot.count = counted.count;
        text = counted.text;
      }
      const mm = marked && !slot.marked ? text.match(marked) : null;
      if (mm) {
        slot.marked = true;
        text = mm[1];
      }
    }
    slot.text = EMPTY_SLOT.has(text.trim()) ? "" : text.trim();
    return slot;
  });
}

/** The line without notes in brackets: "Strength 3 (4 when raging)" is Strength 3. */
const withoutNotes = (value: string): string => value.replace(/\([^)]*\)/g, " ");
const NAME = "[\\p{L}][\\p{L}\\p{M}'’-]*(?:\\s+[\\p{L}][\\p{L}\\p{M}'’-]*)*";
/** One "Name 3" (also "Name -1", "Name −1", "Name +2"); a name may be several words. A number that goes on as a pair ("13/15") is none. */
const namedNumber = (decimals: boolean) => new RegExp(`(${NAME})\\s+([+\\-−]?\\d+${decimals ? "(?:\\.\\d+)?" : ""})(?![\\d/]${decimals ? "|\\.\\d" : ""})`, "gu");
/** A name with one space between its words, also where a note stood between them. */
const nameOf = (s: string) => s.trim().replace(/\s+/g, " ");
const sheetNumber = (s: string) => Number(s.replace("−", "-").replace("+", ""));

/** A rating line's named numbers, in sheet order; none when nothing is filled in (a missing line, or a template's blanks). */
export function readRatings(value: string, def: Pick<RatingDef, "split" | "decimals">): SheetValue[] {
  const re = namedNumber(def.decimals === true);
  const plain = withoutNotes(value);
  // (A list written without any comma or semicolon is read as words are: "Barbarian 2 Hunter 1".)
  if (def.split === "list" && /[,;]/.test(plain)) {
    // One per comma or semicolon; what follows the number in a part is a note.
    return plain.split(/[,;]/).flatMap((part) => {
      re.lastIndex = 0;
      const m = re.exec(part);
      return m ? [{ name: nameOf(m[1]), value: sheetNumber(m[2]) }] : [];
    });
  }
  const all = [...plain.matchAll(re)];
  if (def.split !== "list") return all.map((m) => ({ name: nameOf(m[1]), value: sheetNumber(m[2]) }));
  // In such a list, words in small letters before a later name are a note ("Barbarian 2 and Hunter 1"), and a
  // name of nothing else is no name ("Barbarian 2 see page 30").
  // (Not on a sheet that writes its names in small letters: "thief 2 sailor 1".)
  const small = all.length > 0 && /^\p{Ll}/u.test(nameOf(all[0][1]));
  return all.flatMap((m, i) => {
    const name = i === 0 || small ? nameOf(m[1]) : nameOf(m[1]).replace(/^(?:\p{Ll}\S*(?:\s+|$))+/u, "");
    return name ? [{ name, value: sheetNumber(m[2]) }] : [];
  });
}

/** A list line's items: split on ";" when the value has one, otherwise on "," outside brackets. */
export function readList(value: string): string[] {
  // A semicolon inside brackets is part of an item ("rope (tarred; 30 paces), hook").
  let depth = 0;
  let semicolon = false;
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === ";" && depth === 0) semicolon = true;
  }
  const separator = semicolon ? ";" : ",";
  const parts: string[] = [];
  depth = 0;
  let current = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === separator && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}

// ---- one sheet ----

/** What a tracker's definition gives every reading of it. */
function base(def: TrackerDef) {
  return {
    id: def.id,
    name: def.line,
    ...("short" in def && def.short ? { short: def.short } : {}),
    ...("onBox" in def && def.onBox ? { onBox: true as const } : {}),
    ...("gmKept" in def && def.gmKept ? { gmKept: true as const } : {}),
  };
}

/** The tracker as a sheet without its line shows it: a dash. */
export function blankTracker(def: TrackerDef): Tracker {
  return { ...base(def), kind: "none", of: def.kind };
}

/** One tracker from its line's value; `kind: "none"` with the text as written when the value is not in the kind's form. */
function readTracker(def: TrackerDef, value: string): Tracker {
  const none: Tracker = { ...base(def), kind: "none", of: def.kind, written: value };
  switch (def.kind) {
    case "pool": {
      const p = readPairValue(value);
      if (!p) return none;
      const low = def.lowAt !== undefined && p.first / Math.max(1, p.second) <= def.lowAt;
      return { ...base(def), kind: "pool", current: p.first, max: p.second, ...(low ? { low: true as const } : {}) };
    }
    case "counter": {
      const c = readCounterValue(value);
      if (!c) return none;
      const aside = def.bracket ? value.match(new RegExp(`\\(\\s*${escapeRe(def.bracket)}\\s*:?\\s*(-?\\d{1,12})\\s*\\)`, "iu")) : null;
      return { ...base(def), kind: "counter", value: c.value, ...(aside ? { aside: { word: def.bracket!, value: Number(aside[1]) } } : {}) };
    }
    case "boxes": {
      if (def.mode === "count") {
        const p = readPairValue(value);
        if (!p || p.first < 0) return none;
        return { ...base(def), kind: "boxes", mode: "count", filled: p.first, size: p.second, ...(def.group ? { group: def.group } : {}) };
      }
      const t = readTickedValue(value);
      if (!t) return none;
      return { ...base(def), kind: "boxes", mode: "ticked", ticked: t.ticked, ...(def.values === "position" ? { values: t.ticked.map((_, i) => i + 1) } : {}) };
    }
    case "slots":
    case "tags":
      throw new Error("slots and tags are read from every line of theirs");
  }
}

export interface SheetRead {
  /** In the pack's order. A tracker that is `optional` and has no line is left out. */
  trackers: Tracker[];
  /** Only groups with at least one number. */
  ratings: RatingGroup[];
  /** In the pack's order; a list without items is left out. */
  lists: { name: string; items: string[] }[];
  /** Every other line, in sheet order, repeats and all. A rating line without a readable number is here too, as written. */
  rest: { name: string; value: string }[];
  /** One per penalty name the pack gives; zero or below. */
  penalties: SheetPenalty[];
  /**
   * True when the sheet is better shown as it is written: the pack names groups of numbers and none could be read
   * (a character still being made, or free prose); or, for a pack without such groups, nothing at all was read.
   */
  plain: boolean;
}

/**
 * Reads a character's pairs with the pack's sheet. For a pool, a counter, boxes and a rating group the last line
 * with that key decides, readable or not; slots, tags and lists gather every line of theirs, in sheet order.
 */
export function readSheet(pairs: Pair[], sheet: SheetDef): SheetRead {
  const lastOf = (key: string): number => pairs.findLastIndex((p) => p.key === key);
  const allOf = (key: string): Pair[] => pairs.filter((p) => p.key === key);
  const claimed = new Set<string>([...sheet.trackers.map((t) => t.line), ...sheet.ratings.map((r) => r.line), ...sheet.lists]);
  /** Pairs of claimed lines that are shown with the other lines after all. */
  const shownAnyway = new Set<number>();

  const trackers: Tracker[] = [];
  const sums = new Map<string, number>();
  for (const def of sheet.trackers) {
    if (def.kind === "boxes" && def.mode === "count" && def.penalty && !sums.has(def.penalty.name)) sums.set(def.penalty.name, 0);
    if (def.kind === "slots" || def.kind === "tags") {
      const lines = allOf(def.line);
      if (lines.length === 0) {
        if (!def.optional) trackers.push(blankTracker(def));
      } else if (def.kind === "slots") trackers.push({ ...base(def), kind: "slots", slots: lines.flatMap((p) => readSlots(p.value, def.mark)), ...(def.mark ? { mark: def.mark } : {}) });
      else trackers.push({ ...base(def), kind: "tags", tags: lines.flatMap((p) => readTags(p.value)) });
      continue;
    }
    const at = lastOf(def.line);
    if (at === -1) {
      if (!def.optional) trackers.push(blankTracker(def));
      continue;
    }
    const tracker = readTracker(def, pairs[at].value);
    trackers.push(tracker);
    if (def.kind === "boxes" && def.mode === "count" && def.penalty && tracker.kind === "boxes" && tracker.mode === "count") {
      sums.set(def.penalty.name, sums.get(def.penalty.name)! + Math.floor(tracker.filled / def.penalty.every));
    }
  }

  const ratings: RatingGroup[] = [];
  for (const def of sheet.ratings) {
    const at = lastOf(def.line);
    if (at === -1) continue;
    const values = readRatings(pairs[at].value, def);
    if (values.length) ratings.push({ id: def.id, name: def.line, show: def.show ?? "plain", values });
    else shownAnyway.add(at);
  }

  const lists = sheet.lists.flatMap((name) => {
    const items = allOf(name).flatMap((p) => readList(p.value));
    return items.length ? [{ name, items }] : [];
  });

  const rest = pairs.flatMap((p, i) => (!claimed.has(p.key) || shownAnyway.has(i) ? [{ name: p.key, value: p.value }] : []));
  const penalties = [...sums].map(([name, n]) => ({ name, value: n > 0 ? -n : 0 }));
  const nothing = trackers.every((t) => t.kind === "none") && lists.length === 0 && rest.length === 0;
  return { trackers, ratings, lists, rest, penalties, plain: sheet.ratings.length ? ratings.length === 0 : nothing };
}
