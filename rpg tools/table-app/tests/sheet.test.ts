import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { parseParty } from "../server/saga/party.ts";
import type { Hero } from "../shared/protocol.ts";
import { ratingValues } from "../shared/sheet.ts";
import { heroForLane, signed, writtenSheet } from "../web/sheet.ts";
import { LEMURIA_SHEET } from "./helpers/lemuriaSheets.ts";

// The page no longer reads a sheet: the server reads it with the game's pack, and the page shows what it is sent.
// These cases hold the server's reading to what the page used to make of the same text, and the page's small
// helpers to how it is shown.

const party = parseParty(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "party-session1.md"), "utf8"), LEMURIA_SHEET);

/** A group's numbers as name and number, in sheet order; none when the sheet has no such group. */
const numbers = (hero: Hero, group: string): [string, number][] => (ratingValues(hero.ratings, group) ?? []).map((v) => [v.name, v.value]);
/** A group's numbers as the sheet window writes them. */
const shown = (hero: Hero, group: string): string[] => {
  const g = hero.ratings.find((r) => r.id === group)!;
  return g.values.map((v) => (g.show === "signed" ? signed(v.value) : String(v.value)));
};
const list = (hero: Hero, name: string) => hero.lists.find((l) => l.name === name)?.items;

test("Bear's sheet is laid out from session 1 data", () => {
  const hero = party.heroes[0];
  expect(hero.title).toBe("Bear of Valgard");
  expect(numbers(hero, "attributes")).toEqual([["Strength", 3], ["Agility", 1], ["Mind", 0], ["Appeal", 0]]);
  expect(numbers(hero, "combat")).toEqual([["Initiative", 0], ["Melee", 3], ["Ranged", 0], ["Defence", 1]]);
  expect(numbers(hero, "careers")).toEqual([["Barbarian", 2], ["Hunter", 1], ["Mercenary", 1], ["Gladiator", 0]]);
  expect(hero.trackers).toStrictEqual([
    { id: "lifeblood", name: "Lifeblood", short: "LB", onBox: true, kind: "pool", current: 13, max: 15 },
    { id: "heroPoints", name: "Hero Points", short: "HP", onBox: true, kind: "pool", current: 3, max: 5 },
  ]);
  expect(list(hero, "Flaws")).toEqual(["Hot-Headed", "Country Bumpkin"]);
  expect(list(hero, "Weapons")).toEqual(["great axe d6H+3", "chain-bound maul d6H+3 (spare)"]);
  expect(hero.rest.map((o) => o.name)).toContain("Notes");
  expect(hero.rest.map((o) => o.name)).toContain("Protection");
  // Readable, so the window shows the numbers, not the block as written.
  expect(hero).not.toHaveProperty("plain");
});

test("the groups say how their numbers are shown: attributes and combat with a sign, careers without", () => {
  const hero = party.heroes[0];
  expect(hero.ratings.map((g) => [g.id, g.name, g.show])).toEqual([
    ["attributes", "Attributes", "signed"],
    ["combat", "Combat", "signed"],
    ["careers", "Careers", "plain"],
  ]);
  expect(shown(hero, "attributes")).toEqual(["+3", "+1", "0", "0"]);
  expect(shown(hero, "combat")).toEqual(["0", "+3", "0", "+1"]);
  expect(shown(hero, "careers")).toEqual(["2", "1", "1", "0"]);
});

test("the lists are Boons, Flaws, Weapons and Languages, in that order", () => {
  expect(party.heroes[0].lists).toEqual([
    { name: "Boons", items: ["Strength Feat", "Hard-to-Kill", "War Cry (unused today)"] },
    { name: "Flaws", items: ["Hot-Headed", "Country Bumpkin"] },
    { name: "Weapons", items: ["great axe d6H+3", "chain-bound maul d6H+3 (spare)"] },
    { name: "Languages", items: ["Lemurian", "Valgardish"] },
  ]);
});

test("fields already shown elsewhere are not repeated under other", () => {
  const names = party.heroes[0].rest.map((o) => o.name);
  for (const shownElsewhere of ["Attributes", "Combat", "Careers", "Lifeblood", "Hero Points", "Boons", "Flaws", "Weapons", "Languages"]) {
    expect(names).not.toContain(shownElsewhere);
  }
  // What is left is every other line, as written and in sheet order.
  expect(party.heroes[0].rest).toEqual([
    { name: "Protection", value: "strap harness, scorched (light, 1)" },
    { name: "Advancement Points", value: "unspent 0" },
    { name: "Notes", value: "carries his own memory bottle, unopened. Drank Wolf's bottle: remembers the lost days in Urceb through Wolf's eyes." },
  ]);
});

test("commas inside brackets do not split a list entry", () => {
  const hero = party.heroes[1];
  expect(list(hero, "Weapons")).toEqual([
    "Valgardian blade d6+1 (two-handed d6H+1)",
    "knife d6L+1",
    "11 arrows, bow lost",
  ]);
  expect(list(party.heroes[0], "Boons")).toEqual(["Strength Feat", "Hard-to-Kill", "War Cry (unused today)"]);
  const born = parseParty("## X\nBoons: Attractive, Born Athlete (climbing, leaping), Marked by the Gods\n", LEMURIA_SHEET).heroes[0];
  expect(list(born, "Boons")).toEqual(["Attractive", "Born Athlete (climbing, leaping)", "Marked by the Gods"]);
});

test("negative attributes parse", () => {
  const hero = parseParty("## Thin One\nAttributes: Strength -1 Agility 2 Mind 0 Appeal 1\n", LEMURIA_SHEET).heroes[0];
  expect(numbers(hero, "attributes")).toEqual([["Strength", -1], ["Agility", 2], ["Mind", 0], ["Appeal", 1]]);
  expect(shown(hero, "attributes")).toEqual(["-1", "+2", "0", "+1"]);
});

test("a number is shown with its sign: plus above zero, minus below, zero bare", () => {
  expect(signed(2)).toBe("+2");
  expect(signed(0)).toBe("0");
  expect(signed(-1)).toBe("-1");
  expect(signed(12)).toBe("+12");
});

test("two-word careers parse", () => {
  const hero = parseParty("## X\nCareers: Sky Pilot 2, Temptress 1, Beast Master 0, Noble 1\n", LEMURIA_SHEET).heroes[0];
  expect(numbers(hero, "careers")).toEqual([["Sky Pilot", 2], ["Temptress", 1], ["Beast Master", 0], ["Noble", 1]]);
  expect(shown(hero, "careers")).toEqual(["2", "1", "0", "1"]);
});

test("an unreadable block falls back to raw text", () => {
  const hero = parseParty("## Odd One\njust some prose\n", LEMURIA_SHEET).heroes[0];
  expect(hero.title).toBe("Odd One");
  expect(hero.plain).toBe(true);
  expect(numbers(hero, "attributes")).toEqual([]);
  expect(numbers(hero, "combat")).toEqual([]);
  expect(numbers(hero, "careers")).toEqual([]);
  expect(writtenSheet(hero)).toContain("just some prose");
  // The block as written, without its heading.
  expect(writtenSheet(hero)).toBe("just some prose");
});

test("the fallback is for a block without attributes, combat and careers; one readable group is enough", () => {
  // Live numbers and other lines alone are no sheet yet: the block is shown as written, heading left out.
  const making = parseParty("## New of Here (player: Cem)\nLifeblood: 12/12   Hero Points: 5/5\nNotes: still being made\n", LEMURIA_SHEET).heroes[0];
  expect(making.plain).toBe(true);
  expect(writtenSheet(making)).toBe("Lifeblood: 12/12   Hero Points: 5/5\nNotes: still being made");
  // The template's blanks are no numbers either.
  const blank = parseParty(
    "## New of Here\nAttributes: Strength _ Agility _ Mind _ Appeal _\nCombat: Initiative _ Melee _ Ranged _ Defence _\nCareers: <career rank>, <career rank>\n",
    LEMURIA_SHEET,
  ).heroes[0];
  expect(blank.plain).toBe(true);
  expect(writtenSheet(blank)).toBe(
    "Attributes: Strength _ Agility _ Mind _ Appeal _\nCombat: Initiative _ Melee _ Ranged _ Defence _\nCareers: <career rank>, <career rank>",
  );
  // Careers alone make it a sheet.
  const one = parseParty("## X\nCareers: Sky Pilot 2\n", LEMURIA_SHEET).heroes[0];
  expect(one).not.toHaveProperty("plain");
  expect(numbers(one, "careers")).toEqual([["Sky Pilot", 2]]);
});

test("heroForLane finds the hero, or null for a heroless lane or missing party", () => {
  expect(heroForLane({ id: 1, label: "Bear", heroName: "Bear", playerName: null }, party)?.title).toBe("Bear of Valgard");
  expect(heroForLane({ id: 2, label: "Anna", heroName: null, playerName: "Anna" }, party)).toBeNull();
  expect(heroForLane({ id: 1, label: "Bear", heroName: "Bear", playerName: null }, null)).toBeNull();
  expect(heroForLane({ id: 1, label: "Ghost", heroName: "Ghost", playerName: null }, party)).toBeNull();
});
