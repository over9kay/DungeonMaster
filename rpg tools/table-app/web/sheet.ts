import type { Hero, Lane, Party, Stat } from "../shared/protocol.ts";

export interface SheetView {
  title: string;
  player: string | null;
  attributes: [string, number][];
  combat: [string, number][];
  careers: [string, number][];
  lifeblood: Stat | null;
  heroPoints: Stat | null;
  /** Boons, Flaws, Weapons, Languages */
  lists: [string, string[]][];
  /** Every remaining field, verbatim. */
  other: [string, string][];
  /** Set when the block has no readable attributes, combat or careers. */
  rawFallback: string | null;
}

const LIST_FIELDS = ["Boons", "Flaws", "Weapons", "Languages"];
const SHOWN_ELSEWHERE = new Set(["Attributes", "Combat", "Careers", "Lifeblood", "Hero Points", ...LIST_FIELDS]);

/** "Strength 3 Agility 1" -> [["Strength",3],["Agility",1]] */
function namedNumbers(value: string | undefined): [string, number][] {
  const out: [string, number][] = [];
  for (const m of (value ?? "").matchAll(/([A-Za-z][A-Za-z' -]*?)\s+(-?\d+)(?=\s|,|$)/g)) {
    out.push([m[1].trim(), Number(m[2])]);
  }
  return out;
}

/** Splits on ";" when the value uses them, otherwise on "," outside brackets. */
function splitList(value: string): string[] {
  const separator = value.includes(";") ? ";" : ",";
  const parts: string[] = [];
  let depth = 0;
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

export function toSheetView(hero: Hero): SheetView {
  const attributes = namedNumbers(hero.fields["Attributes"]);
  const combat = namedNumbers(hero.fields["Combat"]);
  const careers = namedNumbers(hero.fields["Careers"]);
  const lists: [string, string[]][] = LIST_FIELDS.filter((name) => hero.fields[name]).map((name) => [
    name,
    splitList(hero.fields[name]),
  ]);
  const other = Object.entries(hero.fields).filter(([name]) => !SHOWN_ELSEWHERE.has(name)) as [string, string][];
  const unreadable = attributes.length === 0 && combat.length === 0 && careers.length === 0;
  return {
    title: hero.title,
    player: hero.player,
    attributes,
    combat,
    careers,
    lifeblood: hero.lifeblood,
    heroPoints: hero.heroPoints,
    lists,
    other,
    rawFallback: unreadable ? hero.raw.replace(/^##[^\n]*\n?/, "").trim() : null,
  };
}

export function heroForLane(lane: Lane, party: Party | null): Hero | null {
  if (!party || !lane.heroName) return null;
  return party.heroes.find((h) => h.name === lane.heroName) ?? null;
}
