// What the Table made of Lemuria's sheets before sheets became general was written down from the code as it was
// (fixtures\lemuria-sheets.golden.json; that code is gone, the file is a fixed record). The general reader and
// editor, with Lemuria's pack, are held to it: the same numbers, the same sheet window and byte for byte the same
// party.md after every click. The few differences that are meant are listed here, one by one.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { ratingValues } from "../shared/sheet.ts";
import { loadPack } from "../server/systems/registry.ts";
import { parseParty } from "../server/party.ts";
import { changeTracker } from "../server/sheet/edit.ts";
import { writtenSheet } from "../web/sheet.ts";
import { LEMURIA_SHEET, LEMURIA_SHEETS, LEMURIA_STEPS } from "./lemuriaSheets.ts";

const golden = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "lemuria-sheets.golden.json"), "utf8"));

const pair = (told: string) => {
  const [current, max] = told.split("/").map(Number);
  return { current, max };
};

/** What the Table reads from one sheet, in the shape the record has. */
function read(md: string) {
  const party = parseParty(md, LEMURIA_SHEET);
  return {
    tableRules: party.tableRules,
    companions: party.companions,
    heroes: party.heroes.map((hero) => {
      const pool = (id: string) => {
        const t = hero.trackers.find((x) => x.id === id)!;
        return t.kind === "pool" ? { current: t.current, max: t.max } : null;
      };
      const rows = (id: string) => (ratingValues(hero.ratings, id) ?? []).map((v) => [v.name, v.value]);
      return {
        name: hero.name,
        title: hero.title,
        player: hero.player,
        lifeblood: pool("lifeblood"),
        heroPoints: pool("heroPoints"),
        attributes: ratingValues(hero.ratings, "attributes") ?? null,
        combat: ratingValues(hero.ratings, "combat") ?? null,
        careers: ratingValues(hero.ratings, "careers") ?? null,
        raw: hero.raw,
        sheet: {
          attributes: rows("attributes"),
          combat: rows("combat"),
          careers: rows("careers"),
          lists: hero.lists.map((l) => [l.name, l.items]),
          other: hero.rest.map((r) => [r.name, r.value]),
          rawFallback: hero.plain ? writtenSheet(hero) : null,
        },
        clicks: LEMURIA_STEPS.map(([stat, delta]) => {
          const r = changeTracker(md, hero.name, LEMURIA_SHEET, stat === "Lifeblood" ? "lifeblood" : "heroPoints", { step: delta });
          return r.ok ? { stat, delta, from: pair(r.from), to: pair(r.to), text: r.text === md ? "(unchanged)" : r.text } : { stat, delta, refused: true };
        }),
      };
    }),
  };
}

/** The differences that are meant: [sheet, hero (or "" for the party itself), what, the new value]. Everything else is as it was. */
const MEANT: [string, string, string, unknown][] = [
  // A byte order mark at the start of the file no longer hides its first line: the "# Party" title is no table rule.
  ["session 1, Windows line ends and a BOM", "", "tableRules", golden["session 1"].tableRules],
  // The sheet window now shows what the dice already used: numbers with a sign, and a rank before a semicolon.
  ["signs, two-word and hyphenated names, notes after a rank", "Xar", "sheet.attributes", [["Strength", 2], ["Agility", -1], ["Mind", -1], ["Appeal", 1]]],
  ["signs, two-word and hyphenated names, notes after a rank", "Xar", "sheet.careers", [["Sky-Pirate", 2], ["Beast Tamer", 1], ["Thief", 0], ["Scholar", 1]]],
  // A line of numbers without any number is shown among the other lines, as it is written.
  ["the template's blanks", "New", "sheet.other", [["Attributes", "Strength _ Agility _ Mind _ Appeal _"], ["Combat", "Initiative _ Melee _ Ranged _ Defence _"], ["Careers", "<career rank>, <career rank>"]]],
  // Numbers of three and more digits are read.
  ["three-digit numbers, a year and dice in a line", "Old", "attributes", [{ name: "Strength", value: 100 }, { name: "Agility", value: 12 }, { name: "Mind", value: 3 }, { name: "Appeal", value: 0 }]],
  // The sheet window shows the rank the dice already used ("Melee 2d6" is Melee 2, as it was for the dice).
  ["three-digit numbers, a year and dice in a line", "Old", "sheet.combat", [["Initiative", 1], ["Melee", 2], ["Ranged", 0], ["Defence", 1]]],
];

test("the record covers every sheet", () => {
  expect(Object.keys(golden)).toEqual(Object.keys(LEMURIA_SHEETS));
});

for (const name of Object.keys(LEMURIA_SHEETS)) {
  test(`Lemuria's sheet is read and changed as before: ${name}`, () => {
    const expected = structuredClone(golden[name]);
    for (const [sheet, hero, what, value] of MEANT) {
      if (sheet !== name) continue;
      const h = hero === "" ? expected : expected.heroes.find((x: { name: string }) => x.name === hero);
      const keys = what.split(".");
      const last = keys.pop()!;
      const holder = keys.reduce((o, k) => o[k], h);
      // A meant difference must be one: the record says otherwise.
      expect(holder[last], `${hero || "the party"}: ${what}`).not.toEqual(value);
      holder[last] = value;
    }
    // (JSON has no undefined: both sides go through it.)
    expect(JSON.parse(JSON.stringify(read(LEMURIA_SHEETS[name])))).toEqual(expected);
  });
}

test("the sheet these tests read with is the one in Lemuria's pack", () => {
  const state = loadPack(path.join(import.meta.dirname, "..", "..", "GMSkill", "systems", "bol"));
  expect(state.ok && state.pack.system.sheet).toEqual(LEMURIA_SHEET);
});
