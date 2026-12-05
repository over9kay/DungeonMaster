import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { parseParty } from "../server/party.ts";
import { heroForLane, toSheetView } from "../web/sheet.ts";

const party = parseParty(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "party-session1.md"), "utf8"));

test("Bear's sheet is laid out from session 1 data", () => {
  const v = toSheetView(party.heroes[0]);
  expect(v.title).toBe("Bear of Valgard");
  expect(v.attributes).toEqual([["Strength", 3], ["Agility", 1], ["Mind", 0], ["Appeal", 0]]);
  expect(v.combat).toEqual([["Initiative", 0], ["Melee", 3], ["Ranged", 0], ["Defence", 1]]);
  expect(v.careers).toEqual([["Barbarian", 2], ["Hunter", 1], ["Mercenary", 1], ["Gladiator", 0]]);
  expect(v.lifeblood).toEqual({ current: 13, max: 15 });
  expect(v.heroPoints).toEqual({ current: 3, max: 5 });
  expect(v.lists.find((l) => l[0] === "Flaws")![1]).toEqual(["Hot-Headed", "Country Bumpkin"]);
  expect(v.lists.find((l) => l[0] === "Weapons")![1]).toEqual(["great axe d6H+3", "chain-bound maul d6H+3 (spare)"]);
  expect(v.other.map((o) => o[0])).toContain("Notes");
  expect(v.other.map((o) => o[0])).toContain("Protection");
  expect(v.rawFallback).toBeNull();
});

test("fields already shown elsewhere are not repeated under other", () => {
  const names = toSheetView(party.heroes[0]).other.map((o) => o[0]);
  for (const shown of ["Attributes", "Combat", "Careers", "Lifeblood", "Hero Points", "Boons", "Flaws", "Weapons", "Languages"]) {
    expect(names).not.toContain(shown);
  }
});

test("commas inside brackets do not split a list entry", () => {
  const v = toSheetView(party.heroes[1]);
  expect(v.lists.find((l) => l[0] === "Weapons")![1]).toEqual([
    "Valgardian blade d6+1 (two-handed d6H+1)",
    "knife d6L+1",
    "11 arrows, bow lost",
  ]);
});

test("negative attributes parse", () => {
  const hero = parseParty("## Thin One\nAttributes: Strength -1 Agility 2 Mind 0 Appeal 1\n").heroes[0];
  expect(toSheetView(hero).attributes).toEqual([["Strength", -1], ["Agility", 2], ["Mind", 0], ["Appeal", 1]]);
});

test("two-word careers parse", () => {
  const hero = parseParty("## X\nCareers: Sky Pilot 2, Temptress 1, Beast Master 0, Noble 1\n").heroes[0];
  expect(toSheetView(hero).careers).toEqual([["Sky Pilot", 2], ["Temptress", 1], ["Beast Master", 0], ["Noble", 1]]);
});

test("an unreadable block falls back to raw text", () => {
  const v = toSheetView(parseParty("## Odd One\njust some prose\n").heroes[0]);
  expect(v.title).toBe("Odd One");
  expect(v.rawFallback).toContain("just some prose");
});

test("heroForLane finds the hero, or null for a heroless lane or missing party", () => {
  expect(heroForLane({ id: 1, label: "Bear", heroName: "Bear", playerName: null }, party)?.title).toBe("Bear of Valgard");
  expect(heroForLane({ id: 2, label: "Anna", heroName: null, playerName: "Anna" }, party)).toBeNull();
  expect(heroForLane({ id: 1, label: "Bear", heroName: "Bear", playerName: null }, null)).toBeNull();
  expect(heroForLane({ id: 1, label: "Ghost", heroName: "Ghost", playerName: null }, party)).toBeNull();
});
