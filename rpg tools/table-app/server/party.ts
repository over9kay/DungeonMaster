import fs from "node:fs";
import path from "node:path";
import type { Hero, Lane, Party, SheetValue, Stat } from "../shared/protocol.ts";

const KEY = "[A-Z][A-Za-z /-]*";
/** One "Key: value" pair; group 1 is the key, group 2 the value. */
export const FIRST_PAIR = new RegExp(`^(${KEY}):\\s*(.*)$`);
/** Two or more spaces followed by another "Key: " starts a new pair on the same line. */
export const PAIR_GAP = new RegExp(`\\s{2,}(?=${KEY}:\\s)`);
/** A number pair such as "13/15" at the start of a value. */
export const STAT_VALUE = /^(-?\d+)\s*\/\s*(\d+)/;
/** A "## Heading" line; group 1 is the heading text. */
export const HEADING = /^##\s+(.*)$/;

/** What a "## " block of party.md is: the table's rules, a companion, or a hero. */
export function headingKind(heading: string): "rules" | "companion" | "hero" {
  // "## Table rules" and the like are the table's agreements, not a hero.
  if (/^((table|house)\s+)?rules\b/i.test(heading)) return "rules";
  if (/^companion\s*:/i.test(heading)) return "companion";
  return "hero";
}

/** A hero heading's title without the player note: "Bear of Valgard". */
export function heroTitle(heading: string): string {
  return heading.replace(/\(player:[^)]*\)/i, "").trim();
}

/** A hero's short name from its heading: "Bear" from "Bear of Valgard (player: Anna)". */
export function heroNameOf(heading: string): string {
  const title = heroTitle(heading);
  return title.split(" of ")[0].trim() || title;
}

/** A companion's short name from its heading: "Izzara" from "Companion: Izzara of Malakut". */
export function companionNameOf(heading: string): string {
  return heading.replace(/^companion\s*:\s*/i, "").split(" of ")[0].trim();
}

function parseStat(value: string | undefined): Stat | null {
  const m = value?.match(STAT_VALUE);
  return m ? { current: Number(m[1]), max: Number(m[2]) } : null;
}

function parseFields(lines: string[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const line of lines) {
    for (const part of line.trim().split(PAIR_GAP)) {
      const m = part.match(FIRST_PAIR);
      if (m) fields[m[1].trim()] = m[2].trim();
    }
  }
  return fields;
}

/** One "Name 3" (also "Name -1", "Name −1", "Name +2"); names may be two words or hyphenated. */
const SHEET_VALUE = /([A-Za-z][A-Za-z'-]*(?:\s+[A-Za-z][A-Za-z'-]*)*)\s+([+\-−]?\d{1,2})(?![\d/])/g;
const sheetNumber = (s: string) => Number(s.replace("−", "-").replace("+", ""));

/** "Strength 3 Agility 1 Mind 0 Appeal 0" in order; undefined when nothing is filled in (a missing line, or the template's "_"). */
/** The line without notes in brackets. */
const withoutNotes = (value: string): string => value.replace(/\([^)]*\)/g, " ");

export function parseSheetValues(value: string | undefined): SheetValue[] | undefined {
  if (!value) return undefined;
  // A note in brackets ("Strength 3 (4 when raging)") is not a value of its own.
  const out = [...withoutNotes(value).matchAll(SHEET_VALUE)].map((m) => ({ name: m[1].trim(), value: sheetNumber(m[2]) }));
  return out.length ? out : undefined;
}

/** "Barbarian 2, Beast Tamer 1 (lapsed); Thief 0": one career per comma or semicolon, notes after the rank ignored. */
export function parseCareers(value: string | undefined): SheetValue[] | undefined {
  if (!value) return undefined;
  const out = withoutNotes(value).split(/[,;]/).flatMap((part) => {
    const m = [...part.matchAll(SHEET_VALUE)][0];
    return m ? [{ name: m[1].trim(), value: sheetNumber(m[2]) }] : [];
  });
  return out.length ? out : undefined;
}

function parseHero(heading: string, body: string[]): Hero {
  const playerMatch = heading.match(/\(player:\s*([^)]+)\)/i);
  const title = heroTitle(heading);
  const fields = parseFields(body);
  const attributes = parseSheetValues(fields["Attributes"]);
  const combat = parseSheetValues(fields["Combat"]);
  const careers = parseCareers(fields["Careers"]);
  return {
    name: heroNameOf(heading),
    title,
    player: playerMatch ? playerMatch[1].trim() : null,
    fields,
    lifeblood: parseStat(fields["Lifeblood"]),
    heroPoints: parseStat(fields["Hero Points"]),
    ...(attributes ? { attributes } : {}),
    ...(combat ? { combat } : {}),
    ...(careers ? { careers } : {}),
    raw: [`## ${heading}`, ...body].join("\n").trim(),
  };
}

export function parseParty(markdown: string): Party {
  const party: Party = { tableRules: "", heroes: [], companions: [] };
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const preamble: string[] = [];
  let heading: string | null = null;
  let body: string[] = [];

  const flush = () => {
    if (heading === null) return;
    const kind = headingKind(heading);
    if (kind === "rules") {
      preamble.push("", ...body);
    } else if (kind === "companion") {
      party.companions.push({ title: heading, raw: body.join("\n").trim() });
    } else {
      party.heroes.push(parseHero(heading, body));
    }
  };

  for (const line of lines) {
    const h = line.match(HEADING);
    if (h) {
      flush();
      heading = h[1].trim();
      body = [];
    } else if (heading === null) {
      if (!/^#\s/.test(line)) preamble.push(line);
    } else {
      body.push(line);
    }
  }
  flush();
  party.tableRules = preamble.join("\n").trim();
  return party;
}

export function readParty(campaignDir: string): Party {
  try {
    return parseParty(fs.readFileSync(path.join(campaignDir, "party.md"), "utf8"));
  } catch {
    return { tableRules: "", heroes: [], companions: [] };
  }
}

/** A lane created for a player without a hero gets linked once a hero with "(player: X)" exists. */
export function matchLanes(lanes: Lane[], party: Party): Lane[] {
  return lanes.map((lane) => {
    if (lane.heroName || !lane.playerName) return lane;
    const wanted = lane.playerName.trim().toLowerCase();
    const hero = party.heroes.find((h) => h.player?.trim().toLowerCase() === wanted);
    return hero ? { ...lane, heroName: hero.name, label: hero.name } : lane;
  });
}
