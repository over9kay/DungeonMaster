import fs from "node:fs";
import path from "node:path";
import type { Hero, Lane, Party, Stat } from "../shared/protocol.ts";

const KEY = "[A-Z][A-Za-z /-]*";
const FIRST_PAIR = new RegExp(`^(${KEY}):\\s*(.*)$`);
/** Two or more spaces followed by another "Key: " starts a new pair on the same line. */
const PAIR_GAP = new RegExp(`\\s{2,}(?=${KEY}:\\s)`);

function parseStat(value: string | undefined): Stat | null {
  const m = value?.match(/^(-?\d+)\s*\/\s*(\d+)/);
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

function parseHero(heading: string, body: string[]): Hero {
  const playerMatch = heading.match(/\(player:\s*([^)]+)\)/i);
  const title = heading.replace(/\(player:[^)]*\)/i, "").trim();
  const fields = parseFields(body);
  return {
    name: title.split(" of ")[0].trim() || title,
    title,
    player: playerMatch ? playerMatch[1].trim() : null,
    fields,
    lifeblood: parseStat(fields["Lifeblood"]),
    heroPoints: parseStat(fields["Hero Points"]),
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
    // "## Table rules" and the like are the table's agreements, not a hero.
    if (/^((table|house)\s+)?rules\b/i.test(heading)) {
      preamble.push("", ...body);
    } else if (/^companion\s*:/i.test(heading)) {
      party.companions.push({ title: heading, raw: body.join("\n").trim() });
    } else {
      party.heroes.push(parseHero(heading, body));
    }
  };

  for (const line of lines) {
    const h = line.match(/^##\s+(.*)$/);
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
