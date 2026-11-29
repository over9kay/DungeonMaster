import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { matchLanes, parseCareers, parseParty, parseSheetValues, readParty } from "../server/party.ts";

const md = fs.readFileSync(path.join(import.meta.dirname, "fixtures", "party-session1.md"), "utf8");

test("parses both heroes from session 1", () => {
  const p = parseParty(md);
  expect(p.heroes.map((h) => h.name)).toEqual(["Bear", "Wolf"]);
  expect(p.heroes[0].title).toBe("Bear of Valgard");
  expect(p.heroes[0].lifeblood).toEqual({ current: 13, max: 15 });
  expect(p.heroes[0].heroPoints).toEqual({ current: 3, max: 5 });
  expect(p.heroes[1].lifeblood).toEqual({ current: 11, max: 11 });
  expect(p.heroes[1].fields["Careers"]).toBe("Barbarian 2, Hunter 1, Thief 1, Sailor 0");
  expect(p.heroes[0].fields["Flaws"]).toBe("Hot-Headed, Country Bumpkin");
});

test("values containing colons or semicolons stay whole", () => {
  const p = parseParty(md);
  expect(p.heroes[0].fields["Weapons"]).toBe("great axe d6H+3; chain-bound maul d6H+3 (spare)");
  expect(p.heroes[0].fields["Notes"]).toContain("Drank Wolf's bottle: remembers the lost days");
});

test("companion is not a hero", () => {
  const p = parseParty(md);
  expect(p.companions).toHaveLength(1);
  expect(p.companions[0].title).toBe("Companion: Izzara of Malakut");
  expect(p.companions[0].raw).toContain("Bone lockpick");
});

test("table rules are kept", () => {
  expect(parseParty(md).tableRules).toContain("players roll their own dice");
  expect(parseParty(md).tableRules).not.toContain("# Party");
});

test("a 'Table rules' section is rules, not a hero", () => {
  const p = parseParty(
    "# Party\n\n## Table rules\n- Dice: the GM rolls everything openly.\n- Armour: static.\n\n## Metahex of Zalut  (player: Kay)\nLifeblood: 10/10   Hero Points: 4/5\n\n## House rules\nNo demons on Sundays.\n",
  );
  expect(p.heroes.map((h) => h.name)).toEqual(["Metahex"]);
  expect(p.tableRules).toContain("the GM rolls everything openly");
  expect(p.tableRules).toContain("No demons on Sundays.");
});

test("player name is read from the heading", () => {
  const p = parseParty("## Krongar of Valgard  (player: Anna)\nLifeblood: 12/12   Hero Points: 5/5\n");
  expect(p.heroes[0]).toMatchObject({ name: "Krongar", title: "Krongar of Valgard", player: "Anna" });
  expect(p.heroes[0].heroPoints).toEqual({ current: 5, max: 5 });
});

test("two keys on one line are split", () => {
  const p = parseParty("## X of Y\nBoons: Night Sight            Flaws: Greed\n");
  expect(p.heroes[0].fields).toMatchObject({ Boons: "Night Sight", Flaws: "Greed" });
});

test("three keys on one line are split", () => {
  const p = parseParty("## X of Y\nLifeblood: 10/12   Hero Points: 4/5   Arcane Power / Fate / Craft: 11\n");
  expect(p.heroes[0].lifeblood).toEqual({ current: 10, max: 12 });
  expect(p.heroes[0].heroPoints).toEqual({ current: 4, max: 5 });
  expect(p.heroes[0].fields["Arcane Power / Fate / Craft"]).toBe("11");
});

test("unreadable stats become null and raw is kept", () => {
  const p = parseParty("## Odd One\nLifeblood: lots\nsome free text\n");
  expect(p.heroes[0].name).toBe("Odd One");
  expect(p.heroes[0].lifeblood).toBeNull();
  expect(p.heroes[0].heroPoints).toBeNull();
  expect(p.heroes[0].raw).toContain("some free text");
});

test("empty input gives an empty party", () => {
  expect(parseParty("")).toEqual({ tableRules: "", heroes: [], companions: [] });
});

test("windows line endings parse the same", () => {
  const p = parseParty(md.replace(/\r?\n/g, "\r\n"));
  expect(p.heroes.map((h) => h.name)).toEqual(["Bear", "Wolf"]);
  expect(p.heroes[0].lifeblood).toEqual({ current: 13, max: 15 });
});

test("readParty on a missing file gives an empty party", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "table-party-"));
  expect(readParty(dir)).toEqual({ tableRules: "", heroes: [], companions: [] });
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
});

// ---------- the sheet's numbers for the dice tray ----------

test("attributes, combat abilities and careers are read in sheet order", () => {
  const [bear, wolf] = parseParty(md).heroes;
  expect(bear.attributes).toEqual([
    { name: "Strength", value: 3 },
    { name: "Agility", value: 1 },
    { name: "Mind", value: 0 },
    { name: "Appeal", value: 0 },
  ]);
  expect(bear.combat).toEqual([
    { name: "Initiative", value: 0 },
    { name: "Melee", value: 3 },
    { name: "Ranged", value: 0 },
    { name: "Defence", value: 1 },
  ]);
  expect(bear.careers).toEqual([
    { name: "Barbarian", value: 2 },
    { name: "Hunter", value: 1 },
    { name: "Mercenary", value: 1 },
    { name: "Gladiator", value: 0 },
  ]);
  expect(wolf.careers!.map((c) => c.name)).toEqual(["Barbarian", "Hunter", "Thief", "Sailor"]);
});

test("negative numbers, a plus sign, two-word or hyphenated careers and notes after a rank are understood", () => {
  const h = parseParty(
    "## X of Y\nAttributes: Strength +2 Agility −1 Mind -1 Appeal 1\nCombat: Initiative 1  Melee 2  Ranged -1  Defence 2\nCareers: Sky-Pirate 2, Beast Tamer 1 (lapsed), Thief 0; Scholar 1\n",
  ).heroes[0];
  expect(h.attributes).toEqual([
    { name: "Strength", value: 2 },
    { name: "Agility", value: -1 },
    { name: "Mind", value: -1 },
    { name: "Appeal", value: 1 },
  ]);
  // Two spaces between combat abilities still read as one line.
  expect(h.combat).toEqual([
    { name: "Initiative", value: 1 },
    { name: "Melee", value: 2 },
    { name: "Ranged", value: -1 },
    { name: "Defence", value: 2 },
  ]);
  expect(h.careers).toEqual([
    { name: "Sky-Pirate", value: 2 },
    { name: "Beast Tamer", value: 1 },
    { name: "Thief", value: 0 },
    { name: "Scholar", value: 1 },
  ]);
});

test("a sheet without those lines, or with the template's blanks, still works and has no numbers", () => {
  const none = parseParty("## Krongar of Valgard  (player: Anna)\nLifeblood: 12/12   Hero Points: 5/5\n").heroes[0];
  expect(none.attributes).toBeUndefined();
  expect(none.combat).toBeUndefined();
  expect(none.careers).toBeUndefined();
  expect(none.lifeblood).toEqual({ current: 12, max: 12 });
  const blank = parseParty(
    "## New of Here\nAttributes: Strength _ Agility _ Mind _ Appeal _\nCombat: Initiative _ Melee _ Ranged _ Defence _\nCareers: <career rank>, <career rank>\n",
  ).heroes[0];
  expect(blank.attributes).toBeUndefined();
  expect(blank.combat).toBeUndefined();
  expect(blank.careers).toBeUndefined();
});

test("notes in brackets on a sheet line never become values of their own", () => {
  expect(parseSheetValues("Strength 3 (4 when raging) Agility 1 Mind 0 Appeal 0")).toEqual([
    { name: "Strength", value: 3 },
    { name: "Agility", value: 1 },
    { name: "Mind", value: 0 },
    { name: "Appeal", value: 0 },
  ]);
  expect(parseCareers("Barbarian 2 (Valgard 1), Hunter 1")).toEqual([
    { name: "Barbarian", value: 2 },
    { name: "Hunter", value: 1 },
  ]);
});
