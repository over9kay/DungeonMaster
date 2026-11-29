// The +/- buttons on a player's box change one number in party.md, the GM's own file.
// Only that number's characters change: line ends, a BOM, other pairs on the line and any
// words after the number stay byte for byte, so the GM's next Edit still finds its text.
import fs from "node:fs";
import path from "node:path";
import type { Stat } from "../shared/protocol.ts";
import { FIRST_PAIR, HEADING, headingKind, heroNameOf, PAIR_GAP, parseParty, STAT_VALUE } from "./party.ts";

export type HeroStatName = "Lifeblood" | "Hero Points";

interface Line {
  start: number;
  text: string;
}

/** The lines of a text with where each starts, split as parseParty splits them (\r\n, \r or \n). */
function linesOf(md: string): Line[] {
  const out: Line[] = [];
  const re = /\r\n|\r|\n/g;
  let start = 0;
  for (let m = re.exec(md); m; m = re.exec(md)) {
    out.push({ start, text: md.slice(start, m.index) });
    start = m.index + m[0].length;
  }
  out.push({ start, text: md.slice(start) });
  return out;
}

/** Where the value of the last "<stat>: " pair in these lines starts, as parseParty's parseFields reads them (last one wins). */
function lastPair(lines: Line[], stat: HeroStatName): { at: number; value: string } | null {
  const gap = new RegExp(PAIR_GAP.source, "g");
  let found: { at: number; value: string } | null = null;
  for (const line of lines) {
    const lead = line.text.length - line.text.trimStart().length;
    const trimmed = line.text.trim();
    const parts: { pos: number; text: string }[] = [];
    let pos = 0;
    gap.lastIndex = 0;
    for (let m = gap.exec(trimmed); m; m = gap.exec(trimmed)) {
      parts.push({ pos, text: trimmed.slice(pos, m.index) });
      pos = m.index + m[0].length;
    }
    parts.push({ pos, text: trimmed.slice(pos) });
    for (const part of parts) {
      const m = part.text.match(FIRST_PAIR);
      if (m && m[1].trim() === stat) found = { at: line.start + lead + part.pos + (part.text.length - m[2].length), value: m[2] };
    }
  }
  return found;
}

const statOf = (md: string, hero: string, stat: HeroStatName): Stat | null => {
  const h = parseParty(md).heroes.find((x) => x.name.toLowerCase() === hero.toLowerCase());
  return (stat === "Lifeblood" ? h?.lifeblood : h?.heroPoints) ?? null;
};

/**
 * Changes a hero's Lifeblood or Hero Points by delta. Lifeblood stays within -max..max, Hero
 * Points within 0..99 (they may go above their max). A change that the limits swallow comes
 * back with `from` equal to `to`, and the caller writes nothing.
 */
export function changeHeroStat(md: string, hero: string, stat: HeroStatName, delta: number): { ok: true; text: string; from: Stat; to: Stat } | { ok: false; reason: string } {
  if (!Number.isInteger(delta)) return { ok: false, reason: "not a whole number" };
  const wanted = hero.trim().toLowerCase();
  const lines = linesOf(md);
  const blocks: Line[][] = [];
  let current: Line[] | null = null;
  for (const line of lines) {
    const h = line.text.match(HEADING);
    if (h) {
      const heading = h[1].trim();
      current = headingKind(heading) === "hero" && heroNameOf(heading).toLowerCase() === wanted ? [] : null;
      if (current) blocks.push(current);
    } else if (current) {
      current.push(line);
    }
  }
  if (blocks.length === 0) return { ok: false, reason: `no hero called ${hero}` };
  if (blocks.length > 1) return { ok: false, reason: `more than one hero called ${hero}` };
  const pair = lastPair(blocks[0], stat);
  const m = pair?.value.match(STAT_VALUE);
  if (!pair || !m) return { ok: false, reason: `no ${stat} number pair` };
  const from: Stat = { current: Number(m[1]), max: Number(m[2]) };
  const [lo, hi] = stat === "Lifeblood" ? [-from.max, from.max] : [0, 99];
  let next = from.current + delta;
  // A number already beyond a limit is never pushed further, nor pulled back by the other button's limit.
  if (delta > 0 && next > hi) next = Math.max(from.current, hi);
  if (delta < 0 && next < lo) next = Math.min(from.current, lo);
  const to: Stat = { current: next, max: from.max };
  if (next === from.current) return { ok: true, text: md, from, to };
  const text = md.slice(0, pair.at) + String(next) + md.slice(pair.at + m[1].length);
  // What the screen shows must agree with what was written.
  const before = statOf(md, hero, stat);
  const after = statOf(text, hero, stat);
  if (!before || !after || before.current !== from.current || before.max !== from.max || after.current !== to.current || after.max !== to.max) {
    return { ok: false, reason: `the ${stat} number could not be changed safely` };
  }
  return { ok: true, text, from, to };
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
