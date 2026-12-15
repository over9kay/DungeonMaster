import fs from "node:fs";
import path from "node:path";
import type { Hero, Lane, Party } from "../../shared/protocol.ts";
import { NO_SHEET, type SheetDef } from "../../shared/sheet.ts";
import { pairsOf } from "../sheet/lines.ts";
import { readSheet } from "../sheet/read.ts";

/** A "## Heading" line; group 1 is the heading text. */
export const HEADING = /^##\s+(.*)$/s;

/** What a "## " block of party.md is: the table's rules, a companion, or a hero. */
export function headingKind(heading: string): "rules" | "companion" | "hero" {
  // "## Table rules" and the like are the table's agreements, not a hero.
  if (/^((table|house)\s+)?rules\b/i.test(heading)) return "rules";
  if (/^companion\s*:/i.test(heading)) return "companion";
  return "hero";
}

/** The "(player: X)" note of a character's heading; group 1 is the player. */
const PLAYER_NOTE = /\(player:\s*([^)]*)\)/i;

/**
 * A character's heading in its parts: "Bear of Valgard (player: Anna), a troll" is the title "Bear of Valgard", the
 * player "Anna" and the description "a troll". When nothing stands before the note, what follows it is the title.
 */
export function headingParts(heading: string): { title: string; player: string | null; description: string } {
  const m = heading.match(PLAYER_NOTE);
  if (!m) return { title: heading.trim(), player: null, description: "" };
  const before = heading.slice(0, m.index).trim();
  const after = heading.slice(m.index! + m[0].length).replace(/^[\s,;:–—-]+/, "").trim();
  const player = m[1].trim() || null;
  return before ? { title: before, player, description: after } : { title: after, player, description: "" };
}

/** A character heading's title without the player note: "Bear of Valgard". */
export function heroTitle(heading: string): string {
  return headingParts(heading).title;
}

/** A character's short name from its heading: "Bear" from "Bear of Valgard (player: Anna)". */
export function heroNameOf(heading: string): string {
  const title = heroTitle(heading);
  return title.split(" of ")[0].trim() || title;
}

/** A companion's short name from its heading: "Izzara" from "Companion: Izzara of Malakut". */
export function companionNameOf(heading: string): string {
  return heading.replace(/^companion\s*:\s*/i, "").split(" of ")[0].trim();
}

function parseHero(heading: string, body: string[], sheet: SheetDef): Hero {
  const { title, player, description } = headingParts(heading);
  // (Where a value stands in the file is the editor's business: sheet/edit.ts reads the file itself.)
  const read = readSheet(pairsOf(body.map((text) => ({ start: 0, text })), sheet), sheet);
  return {
    name: heroNameOf(heading),
    title,
    player,
    ...(description ? { description } : {}),
    trackers: read.trackers,
    ratings: read.ratings,
    lists: read.lists,
    rest: read.rest,
    penalties: read.penalties,
    ...(read.plain ? { plain: true as const } : {}),
    raw: [`## ${heading}`, ...body].join("\n").trim(),
  };
}

/**
 * Reads party.md. `sheet` is what the game's pack says about its sheets. Without it the headings still say who the
 * characters are and who plays them, and no line is taken for a number.
 */
export function parseParty(markdown: string, sheet: SheetDef = NO_SHEET): Party {
  const party: Party = { tableRules: "", heroes: [], companions: [] };
  // (A byte order mark at the start of the file is no part of its first line.)
  const lines = markdown.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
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
      party.heroes.push(parseHero(heading, body, sheet));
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

export function readParty(campaignDir: string, sheet: SheetDef = NO_SHEET): Party {
  try {
    return parseParty(fs.readFileSync(path.join(campaignDir, "party.md"), "utf8"), sheet);
  } catch {
    return { tableRules: "", heroes: [], companions: [] };
  }
}

/**
 * A lane created for a player without a hero gets linked once a hero with "(player: X)" exists.
 *
 * `lostToo` is for a saved evening that is taken up again: there a lane whose hero is not in party.md under the
 * saved name (an evening saved when names were made by another rule) takes the hero of its player that no lane
 * has. Not during play: a block that is gone for a moment, or for good, must not hand the lane to another character.
 */
export function matchLanes(lanes: Lane[], party: Party, lostToo = false): Lane[] {
  const known = (name: string | null) => name !== null && party.heroes.some((h) => h.name === name);
  const held = new Set(lanes.flatMap((lane) => (known(lane.heroName) ? [lane.heroName!] : [])));
  return lanes.map((lane) => {
    if (!lane.playerName || known(lane.heroName)) return lane;
    const lost = lane.heroName !== null;
    if (lost && !lostToo) return lane;
    const wanted = lane.playerName.trim().toLowerCase();
    const hero = party.heroes.find((h) => h.player?.trim().toLowerCase() === wanted && !(lost && held.has(h.name)));
    if (!hero) return lane;
    held.add(hero.name);
    return { ...lane, heroName: hero.name, label: hero.name };
  });
}
