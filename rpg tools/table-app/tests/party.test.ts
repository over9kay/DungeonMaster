import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { matchLanes, parseParty, readParty } from "../server/party.ts";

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
