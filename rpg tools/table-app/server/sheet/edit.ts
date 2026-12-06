// A click on a live number changes one number or one box in party.md, the Game Master's own file. Only those
// characters change: line ends, a BOM, other pairs on the line and any words after the number stay byte for byte, so
// the GM's next Edit still finds its text.
import fs from "node:fs";
import path from "node:path";
import { COUNTER_HIGHEST, type SheetDef, type Tracker } from "../../shared/sheet.ts";
import { HEADING, headingKind, heroNameOf } from "../party.ts";
import { linesOf, pairsOf, type TextLine } from "./lines.ts";
import { readCounterValue, readPairValue, readSheet, readTickedValue } from "./read.ts";

/** One step up or down (the page sends 1 or -1), or one box of a ticked track, counted from 0, set or cleared. */
export type SheetChange = { step: number } | { tick: number; on: boolean };

export type SheetChanged =
  | {
      ok: true;
      /** The whole file after the click; the same text when the click changed nothing. */
      text: string;
      /** The tracker's name, as the Game Master is told it: "Lifeblood". */
      name: string;
      /** The number or the boxes before and after, in one fixed form per kind: "13/15", "3", "[x][ ][ ]". Equal when nothing changed. */
      from: string;
      to: string;
    }
  | { ok: false; reason: string };

/** The lines of the one character block with this short name; why not, otherwise. */
function blockOf(md: string, hero: string): TextLine[] | string {
  const wanted = hero.trim().toLowerCase();
  const blocks: TextLine[][] = [];
  let current: TextLine[] | null = null;
  for (const line of linesOf(md)) {
    // (A byte order mark at the start of the file is no part of its first line.)
    const h = (line.start === 0 ? line.text.replace(/^﻿/, "") : line.text).match(HEADING);
    if (h) {
      const heading = h[1].trim();
      current = headingKind(heading) === "hero" && heroNameOf(heading).toLowerCase() === wanted ? [] : null;
      if (current) blocks.push(current);
    } else if (current) {
      current.push(line);
    }
  }
  if (blocks.length === 0) return `no character called ${hero}`;
  if (blocks.length > 1) return `more than one character called ${hero}`;
  return blocks[0];
}

/** The tracker as the screen would show it for this text. */
function shown(md: string, hero: string, sheet: SheetDef, id: string): Tracker | null {
  const block = blockOf(md, hero);
  if (typeof block === "string") return null;
  return readSheet(pairsOf(block, sheet), sheet).trackers.find((t) => t.id === id) ?? null;
}

/** The fixed form in which a tracker's state is told: "13/15", "3", "[x][ ][ ]". */
export function toldForm(t: Tracker): string {
  if (t.kind === "pool") return `${t.current}/${t.max}`;
  if (t.kind === "counter") return String(t.value);
  if (t.kind === "boxes") return t.mode === "count" ? `${t.filled}/${t.size}` : t.ticked.map((on) => (on ? "[x]" : "[ ]")).join("");
  return "";
}

/** A step that would cross a limit stops at it; a number already beyond a limit is neither pushed further nor pulled back. */
function stepWithin(current: number, delta: number, lowest: number, highest: number): number {
  let next = current + delta;
  if (delta > 0 && next > highest) next = Math.max(current, highest);
  if (delta < 0 && next < lowest) next = Math.min(current, lowest);
  return next;
}

/**
 * Changes one tracker of one character. A change that the limits swallow, or a box that already is as wanted,
 * comes back with `from` equal to `to` and the text as it was: the caller writes nothing.
 */
export function changeTracker(md: string, hero: string, sheet: SheetDef, trackerId: string, change: SheetChange): SheetChanged {
  const def = sheet.trackers.find((t) => t.id === trackerId);
  if (!def) return { ok: false, reason: `no tracker called ${trackerId}` };
  if (def.kind === "slots" || def.kind === "tags" || def.gmKept) return { ok: false, reason: `the Game Master keeps ${def.line}` };
  const block = blockOf(md, hero);
  if (typeof block === "string") return { ok: false, reason: block };
  const pair = pairsOf(block, sheet).findLast((p) => p.key === def.line);
  if (!pair) return { ok: false, reason: `no ${def.line} line` };
  const before = shown(md, hero, sheet, def.id);
  if (!before || before.kind === "none") return { ok: false, reason: `the ${def.line} line cannot be read` };

  /** Where the changed characters start, how many they are, and what replaces them. */
  let splice: { at: number; length: number; put: string } | null = null;
  let wanted: (t: Tracker) => boolean;
  if (def.kind === "boxes" && def.mode === "ticked") {
    if (!("tick" in change) || !Number.isInteger(change.tick) || typeof change.on !== "boolean") return { ok: false, reason: `${def.line} is changed box by box` };
    const boxes = readTickedValue(pair.value);
    if (!boxes || change.tick < 0 || change.tick >= boxes.ticked.length) return { ok: false, reason: `${def.line} has no such box` };
    const { tick, on } = change;
    if (boxes.ticked[tick] !== on) splice = { at: pair.at + boxes.at[tick], length: 1, put: on ? "x" : " " };
    const after = boxes.ticked.map((was, i) => (i === tick ? on : was));
    wanted = (t) => t.kind === "boxes" && t.mode === "ticked" && JSON.stringify(t.ticked) === JSON.stringify(after);
  } else {
    if (!("step" in change) || !Number.isInteger(change.step)) return { ok: false, reason: `${def.line} is changed by steps` };
    let current: number;
    let length: number;
    let lowest: number;
    let highest: number;
    if (def.kind === "counter") {
      const c = readCounterValue(pair.value);
      if (!c) return { ok: false, reason: `no ${def.line} number` };
      [current, length, lowest, highest] = [c.value, c.length, def.lowest ?? 0, def.highest ?? COUNTER_HIGHEST];
    } else {
      const p = readPairValue(pair.value);
      if (!p) return { ok: false, reason: `no ${def.line} number pair` };
      [current, length] = [p.first, p.firstLength];
      if (def.kind === "pool") [lowest, highest] = [def.lowest === "-max" ? -p.second : (def.lowest ?? 0), def.highest ?? p.second];
      else [lowest, highest] = [0, p.second];
    }
    const next = stepWithin(current, change.step, lowest, highest);
    if (next !== current) splice = { at: pair.at, length, put: String(next) };
    wanted = (t) => (t.kind === "pool" ? t.current === next : t.kind === "counter" ? t.value === next : t.kind === "boxes" && t.mode === "count" && t.filled === next);
  }

  const from = toldForm(before);
  if (!splice) return wanted(before) ? { ok: true, text: md, name: def.line, from, to: from } : { ok: false, reason: `the ${def.line} line could not be read safely` };
  const text = md.slice(0, splice.at) + splice.put + md.slice(splice.at + splice.length);
  // What the screen shows must agree with what was written: the tracker reads as wanted, and is otherwise as it was.
  const after = shown(text, hero, sheet, def.id);
  const same = (a: Tracker, b: Tracker) => {
    if (a.kind === "pool" && b.kind === "pool") return a.max === b.max;
    if (a.kind === "boxes" && b.kind === "boxes" && a.mode === "count" && b.mode === "count") return a.size === b.size;
    if (a.kind === "boxes" && b.kind === "boxes" && a.mode === "ticked" && b.mode === "ticked") return a.ticked.length === b.ticked.length;
    return a.kind === b.kind;
  };
  if (!after || after.kind === "none" || !same(before, after) || !wanted(after)) return { ok: false, reason: `the ${def.line} line could not be changed safely` };
  return { ok: true, text, name: def.line, from, to: toldForm(after) };
}

/** Writes party.md whole: first party.md.tmp, then renamed over it. Throws when that fails. */
export function writePartyFile(campaignDir: string, text: string): void {
  const file = path.join(campaignDir, "party.md");
  const tmp = `${file}.tmp`;
  try {
    fs.writeFileSync(tmp, text, "utf8");
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}
