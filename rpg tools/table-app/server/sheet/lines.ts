// The "Key: value" lines of a character's block in party.md, each with where its value stands in the file. The
// reader and the editor both go through here, so a click changes the very characters the screen shows.
import { SHEET_KEY_SOURCE, type SheetDef } from "../../shared/sheet.ts";

/** One "Key: value" pair; group 1 is the key, group 2 the value. */
const FIRST_PAIR = new RegExp(`^(${SHEET_KEY_SOURCE}) *:\\s*(.*)$`, "su");
/** Two or more spaces, or a tab, followed by another "Key: " start a new pair on the same line; group 1 is that key. */
const PAIR_GAP = new RegExp(`(?:\\s{2,}|\\t)(?=(${SHEET_KEY_SOURCE}) *:(?:\\s|$))`, "gu");

export interface TextLine {
  /** Where the line starts in the whole text. */
  start: number;
  text: string;
}

/** The lines of a text with where each starts (\r\n, \r or \n end a line). */
export function linesOf(md: string): TextLine[] {
  const out: TextLine[] = [];
  const re = /\r\n|\r|\n/g;
  let start = 0;
  for (let m = re.exec(md); m; m = re.exec(md)) {
    out.push({ start, text: md.slice(start, m.index) });
    start = m.index + m[0].length;
  }
  out.push({ start, text: md.slice(start) });
  return out;
}

export interface Pair {
  key: string;
  /** The value as written, without the spaces around it. */
  value: string;
  /** Where the value starts in the whole text. */
  at: number;
}

/**
 * The pairs of these lines, in order. One line may hold several, two or more spaces apart ("Lifeblood: 13/15
 * Hero Points: 5/5"). The value of a slots or tags line is free text that may hold a label and a colon of its own
 * ("Aspects: High Concept: …;  Trouble: …"): inside it, only a line the pack names starts a new pair.
 */
export function pairsOf(lines: TextLine[], sheet: SheetDef): Pair[] {
  const free = new Set(sheet.trackers.filter((t) => t.kind === "slots" || t.kind === "tags").map((t) => t.line));
  const named = new Set([...sheet.trackers.map((t) => t.line), ...sheet.ratings.map((r) => r.line), ...sheet.lists]);
  const out: Pair[] = [];
  for (const line of lines) {
    const lead = line.text.length - line.text.trimStart().length;
    const trimmed = line.text.trim();
    const parts: { pos: number; text: string }[] = [];
    let pos = 0;
    /** The key of the part being read, when it is a pair. */
    let key = trimmed.match(FIRST_PAIR)?.[1].trim() ?? null;
    PAIR_GAP.lastIndex = 0;
    for (let m = PAIR_GAP.exec(trimmed); m; m = PAIR_GAP.exec(trimmed)) {
      const next = m[1].trim();
      if (key !== null && free.has(key) && !named.has(next)) continue;
      parts.push({ pos, text: trimmed.slice(pos, m.index) });
      pos = m.index + m[0].length;
      key = next;
    }
    parts.push({ pos, text: trimmed.slice(pos) });
    for (const part of parts) {
      const m = part.text.match(FIRST_PAIR);
      if (m) out.push({ key: m[1].trim(), value: m[2], at: line.start + lead + part.pos + (part.text.length - m[2].length) });
    }
  }
  return out;
}
