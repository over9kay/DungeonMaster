import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { headingParts, matchLanes, parseParty, readParty } from "../server/saga/party.ts";
import { readRatings } from "../server/sheet/read.ts";
import type { Hero } from "../shared/protocol.ts";
import { ratingValues } from "../shared/sheet.ts";
import { LEMURIA_SHEET } from "./helpers/lemuriaSheets.ts";

const md = fs.readFileSync(path.join(import.meta.dirname, "fixtures", "party-session1.md"), "utf8");

/** Lemuria's two live numbers as the reader gives them, whole. */
const lifeblood = (current: number, max: number) => ({ id: "lifeblood", name: "Lifeblood", short: "LB", onBox: true, kind: "pool", current, max });
const heroPoints = (current: number, max: number) => ({ id: "heroPoints", name: "Hero Points", short: "HP", onBox: true, kind: "pool", current, max });
const tracker = (hero: Hero, id: string) => hero.trackers.find((t) => t.id === id);
const list = (hero: Hero, name: string) => hero.lists.find((l) => l.name === name)?.items;
const rest = (hero: Hero, name: string) => hero.rest.find((r) => r.name === name)?.value;

test("parses both heroes from session 1", () => {
  const p = parseParty(md, LEMURIA_SHEET);
  expect(p.heroes.map((h) => h.name)).toEqual(["Bear", "Wolf"]);
  expect(p.heroes[0].title).toBe("Bear of Valgard");
  // The live numbers come in the pack's order.
  expect(p.heroes[0].trackers.map((t) => t.id)).toEqual(["lifeblood", "heroPoints"]);
  expect(tracker(p.heroes[0], "lifeblood")).toStrictEqual(lifeblood(13, 15));
  expect(tracker(p.heroes[0], "heroPoints")).toStrictEqual(heroPoints(3, 5));
  expect(tracker(p.heroes[1], "lifeblood")).toStrictEqual(lifeblood(11, 11));
  // The careers line is a group of numbers now, the flaws line a list; both are still whole in the block as written.
  expect(ratingValues(p.heroes[1].ratings, "careers")).toEqual([
    { name: "Barbarian", value: 2 },
    { name: "Hunter", value: 1 },
    { name: "Thief", value: 1 },
    { name: "Sailor", value: 0 },
  ]);
  expect(p.heroes[1].raw).toContain("\nCareers: Barbarian 2, Hunter 1, Thief 1, Sailor 0\n");
  expect(list(p.heroes[0], "Flaws")).toEqual(["Hot-Headed", "Country Bumpkin"]);
  expect(p.heroes[0].raw).toContain("\nFlaws: Hot-Headed, Country Bumpkin\n");
});

test("values containing colons or semicolons stay whole", () => {
  const p = parseParty(md, LEMURIA_SHEET);
  // The weapons line is a list: nothing of it is lost, and the whole line stands in the block as written.
  expect(list(p.heroes[0], "Weapons")).toEqual(["great axe d6H+3", "chain-bound maul d6H+3 (spare)"]);
  expect(p.heroes[0].raw).toContain("\nWeapons: great axe d6H+3; chain-bound maul d6H+3 (spare)\n");
  expect(rest(p.heroes[0], "Notes")).toContain("Drank Wolf's bottle: remembers the lost days");
  expect(rest(p.heroes[0], "Notes")).toBe(
    "carries his own memory bottle, unopened. Drank Wolf's bottle: remembers the lost days in Urceb through Wolf's eyes.",
  );
  // A line that is no list keeps its semicolons.
  expect(rest(p.heroes[1], "Notes")).toBe(
    "rope with iron hook; ring of thirty keys from the Kennels; three strangers' memory bottles. His own lost days are gone for good (Bear drank them).",
  );
});

test("companion is not a hero", () => {
  const p = parseParty(md, LEMURIA_SHEET);
  expect(p.companions).toHaveLength(1);
  expect(p.companions[0].title).toBe("Companion: Izzara of Malakut");
  expect(p.companions[0].raw).toContain("Bone lockpick");
});

test("table rules are kept", () => {
  expect(parseParty(md, LEMURIA_SHEET).tableRules).toContain("players roll their own dice");
  expect(parseParty(md, LEMURIA_SHEET).tableRules).not.toContain("# Party");
});

test("a 'Table rules' section is rules, not a hero", () => {
  const p = parseParty(
    "# Party\n\n## Table rules\n- Dice: the GM rolls everything openly.\n- Armour: static.\n\n## Metahex of Zalut  (player: Kay)\nLifeblood: 10/10   Hero Points: 4/5\n\n## House rules\nNo demons on Sundays.\n",
    LEMURIA_SHEET,
  );
  expect(p.heroes.map((h) => h.name)).toEqual(["Metahex"]);
  expect(p.tableRules).toContain("the GM rolls everything openly");
  expect(p.tableRules).toContain("No demons on Sundays.");
});

test("player name is read from the heading", () => {
  const p = parseParty("## Krongar of Valgard  (player: Anna)\nLifeblood: 12/12   Hero Points: 5/5\n", LEMURIA_SHEET);
  expect(p.heroes[0]).toMatchObject({ name: "Krongar", title: "Krongar of Valgard", player: "Anna" });
  expect(tracker(p.heroes[0], "heroPoints")).toStrictEqual(heroPoints(5, 5));
});

test("two keys on one line are split", () => {
  const p = parseParty("## X of Y\nBoons: Night Sight            Flaws: Greed\n", LEMURIA_SHEET);
  expect(p.heroes[0].lists).toEqual([
    { name: "Boons", items: ["Night Sight"] },
    { name: "Flaws", items: ["Greed"] },
  ]);
  expect(p.heroes[0].rest).toEqual([]);
});

test("three keys on one line are split", () => {
  const p = parseParty("## X of Y\nLifeblood: 10/12   Hero Points: 4/5   Arcane Power / Fate / Craft: 11\n", LEMURIA_SHEET);
  expect(tracker(p.heroes[0], "lifeblood")).toStrictEqual(lifeblood(10, 12));
  expect(tracker(p.heroes[0], "heroPoints")).toStrictEqual(heroPoints(4, 5));
  expect(p.heroes[0].rest).toEqual([{ name: "Arcane Power / Fate / Craft", value: "11" }]);
});

test("unreadable stats become dashes and raw is kept", () => {
  const p = parseParty("## Odd One\nLifeblood: lots\nsome free text\n", LEMURIA_SHEET);
  expect(p.heroes[0].name).toBe("Odd One");
  // A line that cannot be read is a dash that keeps what is written; a missing line is a dash and nothing more.
  expect(p.heroes[0].trackers).toHaveLength(2);
  expect(tracker(p.heroes[0], "lifeblood")).toStrictEqual({ id: "lifeblood", name: "Lifeblood", short: "LB", onBox: true, kind: "none", of: "pool", written: "lots" });
  expect(tracker(p.heroes[0], "heroPoints")).toStrictEqual({ id: "heroPoints", name: "Hero Points", short: "HP", onBox: true, kind: "none", of: "pool" });
  expect(p.heroes[0].raw).toContain("some free text");
});

test("empty input gives an empty party", () => {
  expect(parseParty("", LEMURIA_SHEET)).toEqual({ tableRules: "", heroes: [], companions: [] });
  expect(parseParty("")).toEqual({ tableRules: "", heroes: [], companions: [] });
});

test("windows line endings parse the same", () => {
  const p = parseParty(md.replace(/\r?\n/g, "\r\n"), LEMURIA_SHEET);
  expect(p.heroes.map((h) => h.name)).toEqual(["Bear", "Wolf"]);
  expect(tracker(p.heroes[0], "lifeblood")).toStrictEqual(lifeblood(13, 15));
  expect(p).toEqual(parseParty(md, LEMURIA_SHEET));
});

test("readParty on a missing file gives an empty party", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "table-party-"));
  expect(readParty(dir, LEMURIA_SHEET)).toEqual({ tableRules: "", heroes: [], companions: [] });
  expect(readParty(dir)).toEqual({ tableRules: "", heroes: [], companions: [] });
});

test("readParty reads party.md with the game's sheet", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "table-party-"));
  fs.writeFileSync(path.join(dir, "party.md"), md);
  expect(readParty(dir, LEMURIA_SHEET)).toEqual(parseParty(md, LEMURIA_SHEET));
  expect(readParty(dir)).toEqual(parseParty(md));
});

test("matchLanes links a new player's lane to their hero", () => {
  const lanes = [{ id: 1, label: "Anna", heroName: null, playerName: "anna" }];
  const party = parseParty("## Krongar of Valgard (player: Anna)\n");
  expect(matchLanes(lanes, party)[0]).toMatchObject({ id: 1, heroName: "Krongar", label: "Krongar", playerName: "anna" });
});

test("matchLanes leaves lanes with a hero and unmatched players alone", () => {
  const lanes = [
    { id: 1, label: "Bear", heroName: "Bear", playerName: null },
    { id: 2, label: "Tom", heroName: null, playerName: "Tom" },
  ];
  expect(matchLanes(lanes, parseParty(md))).toEqual(lanes);
  expect(matchLanes(lanes, parseParty(md, LEMURIA_SHEET))).toEqual(lanes);
});

// ---------- the heading: who the character is and who plays it ----------

test("a heading with a player note gives the title and the player", () => {
  expect(headingParts("Bear of Valgard (player: Anna)")).toEqual({ title: "Bear of Valgard", player: "Anna", description: "" });
  // Spaces around the note and inside it do not count, and "Player" may be written with a capital.
  expect(headingParts("Bear of Valgard   (Player:  Anna )")).toEqual({ title: "Bear of Valgard", player: "Anna", description: "" });
});

test("text after the player note is the description, without the comma or dash that leads it", () => {
  expect(headingParts("Bear of Valgard (player: Anna), a troll")).toEqual({ title: "Bear of Valgard", player: "Anna", description: "a troll" });
  expect(headingParts("Bear of Valgard (player: Anna) a troll")).toEqual({ title: "Bear of Valgard", player: "Anna", description: "a troll" });
  expect(headingParts("Grak (player: Tom) - troll street samurai")).toEqual({ title: "Grak", player: "Tom", description: "troll street samurai" });
  // A long dash, as a word processor writes it, and a short one.
  // (Written by their numbers, 0x2014 and 0x2013, so this file holds neither.)
  for (const dash of [String.fromCodePoint(0x2014), String.fromCodePoint(0x2013)]) {
    expect(headingParts(`Grak (player: Tom) ${dash} troll street samurai`)).toEqual({ title: "Grak", player: "Tom", description: "troll street samurai" });
    expect(headingParts(`Grak (player: Tom)${dash}troll street samurai`)).toEqual({ title: "Grak", player: "Tom", description: "troll street samurai" });
  }
  expect(headingParts("Grak (player: Tom) , - troll street samurai")).toEqual({ title: "Grak", player: "Tom", description: "troll street samurai" });
  // Only what leads the description is dropped: a comma or a dash inside it stays.
  expect(headingParts("Grak (player: Tom), troll, street-samurai")).toEqual({ title: "Grak", player: "Tom", description: "troll, street-samurai" });
});

test("when nothing stands before the player note, the text after it is the title", () => {
  expect(headingParts("(player: Anna) Bear of Valgard")).toEqual({ title: "Bear of Valgard", player: "Anna", description: "" });
  expect(headingParts("(player: Anna), Bear of Valgard")).toEqual({ title: "Bear of Valgard", player: "Anna", description: "" });
  const hero = parseParty("## (player: Anna) Bear of Valgard\nLifeblood: 12/12\n", LEMURIA_SHEET).heroes[0];
  expect(hero).toMatchObject({ name: "Bear", title: "Bear of Valgard", player: "Anna" });
  expect(hero).not.toHaveProperty("description");
});

test("a heading without a player note is the title, whole", () => {
  expect(headingParts("Bear of Valgard")).toEqual({ title: "Bear of Valgard", player: null, description: "" });
  expect(headingParts("  Grak, troll street samurai ")).toEqual({ title: "Grak, troll street samurai", player: null, description: "" });
  // Brackets that are no player note belong to the title.
  expect(headingParts("Bear of Valgard (the elder)")).toEqual({ title: "Bear of Valgard (the elder)", player: null, description: "" });
});

test("an empty player note names no player", () => {
  expect(headingParts("Bear of Valgard (player: )")).toEqual({ title: "Bear of Valgard", player: null, description: "" });
  expect(parseParty("## Bear of Valgard (player: )\n").heroes[0]).toMatchObject({ name: "Bear", title: "Bear of Valgard", player: null });
});

test("a hero has a description only when the heading has one", () => {
  const p = parseParty(
    "## Grak of Redmond (player: Tom), troll street samurai\nLifeblood: 12/12\n\n## Bear of Valgard (player: Anna)\nLifeblood: 13/15\n\n## Wolf of Valgard\nLifeblood: 11/11\n",
    LEMURIA_SHEET,
  );
  expect(p.heroes[0]).toMatchObject({ name: "Grak", title: "Grak of Redmond", player: "Tom", description: "troll street samurai" });
  expect(p.heroes[0].raw).toContain("## Grak of Redmond (player: Tom), troll street samurai");
  expect(p.heroes[1]).toMatchObject({ name: "Bear", title: "Bear of Valgard", player: "Anna" });
  expect(p.heroes[1]).not.toHaveProperty("description");
  expect(p.heroes[2]).toMatchObject({ name: "Wolf", title: "Wolf of Valgard", player: null });
  expect(p.heroes[2]).not.toHaveProperty("description");
});

test("without a sheet, parseParty still gives names, titles, players and raw", () => {
  const text =
    "# Party\n\nDice: the players roll their own.\n\n## Krongar of Valgard  (player: Anna)\nAttributes: Strength 3 Agility 1 Mind 0 Appeal 0\nLifeblood: 12/12   Hero Points: 5/5\nBoons: Night Sight\n\n## Grak (player: Tom), troll street samurai\nsome free text\n\n## Odd One\n\n## Companion: Izzara of Malakut\nThief.\n";
  const p = parseParty(text);
  expect(p.heroes.map((h) => h.name)).toEqual(["Krongar", "Grak", "Odd One"]);
  expect(p.heroes.map((h) => h.title)).toEqual(["Krongar of Valgard", "Grak", "Odd One"]);
  expect(p.heroes.map((h) => h.player)).toEqual(["Anna", "Tom", null]);
  expect(p.heroes[1].description).toBe("troll street samurai");
  expect(p.heroes[0]).not.toHaveProperty("description");
  expect(p.heroes[0].raw).toBe(
    "## Krongar of Valgard  (player: Anna)\nAttributes: Strength 3 Agility 1 Mind 0 Appeal 0\nLifeblood: 12/12   Hero Points: 5/5\nBoons: Night Sight",
  );
  expect(p.heroes[1].raw).toBe("## Grak (player: Tom), troll street samurai\nsome free text");
  expect(p.heroes[2].raw).toBe("## Odd One");
  // No pack, so no live numbers, no groups of numbers, no lists and no penalties.
  for (const hero of p.heroes) {
    expect(hero.trackers).toEqual([]);
    expect(hero.ratings).toEqual([]);
    expect(hero.lists).toEqual([]);
    expect(hero.penalties).toEqual([]);
  }
  expect(p.tableRules).toBe("Dice: the players roll their own.");
  expect(p.companions).toEqual([{ title: "Companion: Izzara of Malakut", raw: "Thief." }]);
  // The same names, titles, players and raw as with the game's sheet.
  const withSheet = parseParty(text, LEMURIA_SHEET);
  const who = (h: Hero) => ({ name: h.name, title: h.title, player: h.player, description: h.description, raw: h.raw });
  expect(p.heroes.map(who)).toEqual(withSheet.heroes.map(who));
  expect(tracker(withSheet.heroes[0], "lifeblood")).toStrictEqual(lifeblood(12, 12));
});

// ---------- the sheet's numbers for the dice tray ----------

test("attributes, combat abilities and careers are read in sheet order", () => {
  const [bear, wolf] = parseParty(md, LEMURIA_SHEET).heroes;
  expect(bear.ratings.map((g) => ({ id: g.id, name: g.name }))).toEqual([
    { id: "attributes", name: "Attributes" },
    { id: "combat", name: "Combat" },
    { id: "careers", name: "Careers" },
  ]);
  expect(ratingValues(bear.ratings, "attributes")).toEqual([
    { name: "Strength", value: 3 },
    { name: "Agility", value: 1 },
    { name: "Mind", value: 0 },
    { name: "Appeal", value: 0 },
  ]);
  expect(ratingValues(bear.ratings, "combat")).toEqual([
    { name: "Initiative", value: 0 },
    { name: "Melee", value: 3 },
    { name: "Ranged", value: 0 },
    { name: "Defence", value: 1 },
  ]);
  expect(ratingValues(bear.ratings, "careers")).toEqual([
    { name: "Barbarian", value: 2 },
    { name: "Hunter", value: 1 },
    { name: "Mercenary", value: 1 },
    { name: "Gladiator", value: 0 },
  ]);
  expect(ratingValues(wolf.ratings, "careers")!.map((c) => c.name)).toEqual(["Barbarian", "Hunter", "Thief", "Sailor"]);
});

test("negative numbers, a plus sign, two-word or hyphenated careers and notes after a rank are understood", () => {
  const h = parseParty(
    "## X of Y\nAttributes: Strength +2 Agility −1 Mind -1 Appeal 1\nCombat: Initiative 1  Melee 2  Ranged -1  Defence 2\nCareers: Sky-Pirate 2, Beast Tamer 1 (lapsed), Thief 0; Scholar 1\n",
    LEMURIA_SHEET,
  ).heroes[0];
  expect(ratingValues(h.ratings, "attributes")).toEqual([
    { name: "Strength", value: 2 },
    { name: "Agility", value: -1 },
    { name: "Mind", value: -1 },
    { name: "Appeal", value: 1 },
  ]);
  // Two spaces between combat abilities still read as one line.
  expect(ratingValues(h.ratings, "combat")).toEqual([
    { name: "Initiative", value: 1 },
    { name: "Melee", value: 2 },
    { name: "Ranged", value: -1 },
    { name: "Defence", value: 2 },
  ]);
  expect(ratingValues(h.ratings, "careers")).toEqual([
    { name: "Sky-Pirate", value: 2 },
    { name: "Beast Tamer", value: 1 },
    { name: "Thief", value: 0 },
    { name: "Scholar", value: 1 },
  ]);
});

test("a sheet without those lines, or with the template's blanks, still works and has no numbers", () => {
  const none = parseParty("## Krongar of Valgard  (player: Anna)\nLifeblood: 12/12   Hero Points: 5/5\n", LEMURIA_SHEET).heroes[0];
  expect(ratingValues(none.ratings, "attributes")).toBeUndefined();
  expect(ratingValues(none.ratings, "combat")).toBeUndefined();
  expect(ratingValues(none.ratings, "careers")).toBeUndefined();
  expect(none.ratings).toEqual([]);
  expect(tracker(none, "lifeblood")).toStrictEqual(lifeblood(12, 12));
  const blank = parseParty(
    "## New of Here\nAttributes: Strength _ Agility _ Mind _ Appeal _\nCombat: Initiative _ Melee _ Ranged _ Defence _\nCareers: <career rank>, <career rank>\n",
    LEMURIA_SHEET,
  ).heroes[0];
  expect(ratingValues(blank.ratings, "attributes")).toBeUndefined();
  expect(ratingValues(blank.ratings, "combat")).toBeUndefined();
  expect(ratingValues(blank.ratings, "careers")).toBeUndefined();
  expect(blank.ratings).toEqual([]);
  // A line of blanks is shown as it is written, among the other lines.
  expect(blank.rest).toEqual([
    { name: "Attributes", value: "Strength _ Agility _ Mind _ Appeal _" },
    { name: "Combat", value: "Initiative _ Melee _ Ranged _ Defence _" },
    { name: "Careers", value: "<career rank>, <career rank>" },
  ]);
});

test("notes in brackets on a sheet line never become values of their own", () => {
  expect(readRatings("Strength 3 (4 when raging) Agility 1 Mind 0 Appeal 0", {})).toEqual([
    { name: "Strength", value: 3 },
    { name: "Agility", value: 1 },
    { name: "Mind", value: 0 },
    { name: "Appeal", value: 0 },
  ]);
  expect(readRatings("Barbarian 2 (Valgard 1), Hunter 1", { split: "list" })).toEqual([
    { name: "Barbarian", value: 2 },
    { name: "Hunter", value: 1 },
  ]);
  // The same through a whole sheet.
  const h = parseParty(
    "## Rage of Tyrus\nAttributes: Strength 3 (4 when raging) Agility 1 Mind 0 Appeal 0\nCareers: Barbarian 2 (Valgard 1), Hunter 1\n",
    LEMURIA_SHEET,
  ).heroes[0];
  expect(ratingValues(h.ratings, "attributes")).toEqual([
    { name: "Strength", value: 3 },
    { name: "Agility", value: 1 },
    { name: "Mind", value: 0 },
    { name: "Appeal", value: 0 },
  ]);
  expect(ratingValues(h.ratings, "careers")).toEqual([
    { name: "Barbarian", value: 2 },
    { name: "Hunter", value: 1 },
  ]);
});

// An evening saved before sheets became general named a character with words after the player note by another rule
// ("Krongar , slayer"). Such a lane finds its character again by its player; so does one whose character was renamed.
test("matchLanes links a lane again whose hero is no longer in party.md under that name", () => {
  const party = parseParty("## Krongar (player: Tom), slayer of kings\n\n## Bear of Valgard (player: Anna)\n", LEMURIA_SHEET);
  const lanes = [
    { id: 1, label: "Krongar , slayer", heroName: "Krongar , slayer", playerName: "Tom" },
    { id: 2, label: "Bear", heroName: "Bear", playerName: "Anna" },
    { id: 3, label: "Gone", heroName: "Gone", playerName: null },
    { id: 4, label: "Lost", heroName: "Lost", playerName: "Nobody" },
  ];
  expect(matchLanes(lanes, party, true)).toEqual([{ id: 1, label: "Krongar", heroName: "Krongar", playerName: "Tom" }, lanes[1], lanes[2], lanes[3]]);
  // Only when a saved evening is taken up again, never during play.
  expect(matchLanes(lanes, party)).toEqual(lanes);
});

test("matchLanes gives a lane that lost its hero only a hero no other lane has", () => {
  const party = parseParty("## Bear of Valgard (player: Anna)\n\n## Wolf of Tyrus (player: Anna)\n", LEMURIA_SHEET);
  // Anna plays two characters; one block was renamed. The lane takes the one that is free, not the one already at the table.
  const lanes = [
    { id: 1, label: "Bear", heroName: "Bear", playerName: "Anna" },
    { id: 2, label: "Fox", heroName: "Fox", playerName: "Anna" },
  ];
  expect(matchLanes(lanes, party, true)).toEqual([lanes[0], { id: 2, label: "Wolf", heroName: "Wolf", playerName: "Anna" }]);
  // With no free character of that player, the lane stays as it is.
  const one = parseParty("## Bear of Valgard (player: Anna)\n", LEMURIA_SHEET);
  expect(matchLanes(lanes, one, true)).toEqual(lanes);
  // Two lanes that both lost their names each get a character of their own.
  const both = [
    { id: 1, label: "Bear , a troll", heroName: "Bear , a troll", playerName: "Anna" },
    { id: 2, label: "Wolf , a hunter", heroName: "Wolf , a hunter", playerName: "Anna" },
  ];
  expect(matchLanes(both, party, true).map((l) => l.heroName)).toEqual(["Bear", "Wolf"]);
});
