// What the Table made of Lemuria's sheets before sheets became general was written down from the code as it was
// (fixtures\lemuria-sheets.golden.json; that code is gone, the file is a fixed record). The general reader and
// editor, with Lemuria's pack, are held to it: the same numbers, the same sheet window and byte for byte the same
// party.md after every click. The few differences that are meant are listed here, one by one.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { ratingValues } from "../shared/sheet.ts";
import { loadPack } from "../server/systems/registry.ts";
import { parseParty } from "../server/saga/party.ts";
import { changeTracker } from "../server/sheet/edit.ts";
import { writtenSheet } from "../web/sheet.ts";
import { LEMURIA_SHEET, LEMURIA_SHEETS, LEMURIA_STEPS } from "./helpers/lemuriaSheets.ts";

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

// Meant differences the record has no sheet for (the old code is gone, so the record cannot grow): what the old
// reader did is said in words, what the new one does is pinned.
test("Lemuria's sheets: the meant differences outside the record", () => {
  const hero = (lines: string) => parseParty(`## Bear of Valgard (player: Anna)\nAttributes: Strength 3 Agility 1 Mind 0 Appeal 0\n${lines}\n`, LEMURIA_SHEET).heroes[0];
  const list = (h: ReturnType<typeof hero>, name: string) => h.lists.find((l) => l.name === name)?.items;
  const rest = (h: ReturnType<typeof hero>) => h.rest.map((r) => [r.name, r.value]);
  const pool = (h: ReturnType<typeof hero>, id: string) => h.trackers.find((t) => t.id === id);

  // A comma list with a semicolon inside a bracket was one bullet; now it is shown thing by thing.
  expect(list(hero("Boons: Hard-to-Kill (once a day; see notes), Strength Feat"), "Boons")).toEqual(["Hard-to-Kill (once a day; see notes)", "Strength Feat"]);
  // A list line written twice: only the last line was shown; now both are gathered.
  expect(list(hero("Weapons: sword d6\nWeapons: bow d6"), "Weapons")).toEqual(["sword d6", "bow d6"]);
  // Another line written twice: it was shown once, with the last value; now every line is shown where it stands.
  expect(rest(hero("Notes: hurt\nGold: 3\nNotes: healed"))).toEqual([["Notes", "hurt"], ["Gold", "3"], ["Notes", "healed"]]);
  // Careers written without commas: the dice knew only the first; now the dice and the sheet know all of them.
  expect(ratingValues(hero("Careers: Barbarian 2 Hunter 1 Mercenary 1 Sailor 0").ratings, "careers")?.map((v) => v.name)).toEqual(["Barbarian", "Hunter", "Mercenary", "Sailor"]);
  // A tab between two pairs, and a "Key:" with nothing after it at the end of a line, start a pair of their own.
  expect(pool(hero("Lifeblood: 13/13\tHero Points: 5/5"), "heroPoints")).toMatchObject({ kind: "pool", current: 5, max: 5 });
  expect(list(hero("Boons: Night Sight  Flaws:"), "Boons")).toEqual(["Night Sight"]);
  // A line whose name has letters outside a to z was not shown at all; now it is among the other lines.
  expect(rest(hero("Ausrüstung: Seil"))).toEqual([["Ausrüstung", "Seil"]]);
  // Lifeblood written with the real minus sign was a dash; now it is read.
  expect(pool(hero(`Lifeblood: ${String.fromCharCode(0x2212)}3/12`), "lifeblood")).toMatchObject({ kind: "pool", current: -3, max: 12 });
  // A Lifeblood line that is no number pair: the open sheet showed a dash; now it shows what is written (the closed box still shows a dash).
  expect(pool(hero("Lifeblood: 12"), "lifeblood")).toMatchObject({ kind: "none", written: "12" });
  // A maximum that goes on as a decimal or a group of digits was cut short ("13/15,5" was 13/15); now the line is left to the GM.
  expect(pool(hero("Lifeblood: 13/15,5"), "lifeblood")).toMatchObject({ kind: "none", written: "13/15,5" });
  // A byte order mark right before the first character's heading hid that character; now it is read.
  expect(parseParty(`${String.fromCharCode(0xfeff)}## Bear of Valgard (player: Anna)\nLifeblood: 3/5\n`, LEMURIA_SHEET).heroes.map((h) => h.name)).toEqual(["Bear"]);
  // Words after the player note were part of the name ("Krongar , slayer"); now they are a description.
  expect(parseParty("## Krongar (player: Tom), slayer of kings\n", LEMURIA_SHEET).heroes[0]).toMatchObject({ name: "Krongar", title: "Krongar", description: "slayer of kings" });
});
