// Made-up Lemuria sheets with every habit the sheet reader has to live with. What the readers and the editor made
// of them before sheets became general is written down in fixtures\lemuria-sheets.golden.json; the tests in
// lemuriaGolden.test.ts hold the general reader to it.
import fs from "node:fs";
import path from "node:path";
import { diceSchema, type DiceDef } from "../../shared/dice.ts";
import { sheetSchema, type SheetDef } from "../../shared/sheet.ts";

export const SESSION_1 = fs.readFileSync(path.join(import.meta.dirname, "..", "fixtures", "party-session1.md"), "utf8");

export const LEMURIA_SHEETS: Record<string, string> = {
  "session 1": SESSION_1,
  "session 1, Windows line ends and a BOM": "﻿" + SESSION_1.replace(/\n/g, "\r\n"),
  "the plan's sample": [
    "## Krongar of Valgard  (player: Anna)",
    "Attributes: Strength 3 Agility 1 Mind 0 Appeal 0",
    "Combat: Initiative 1 Melee 2 Ranged 0 Defence 1",
    "Careers: Barbarian 2, Hunter 1, Mercenary 1, Sailor 0",
    "Lifeblood: 13/13   Hero Points: 5/5",
    "",
  ].join("\n"),
  "signs, two-word and hyphenated names, notes after a rank": [
    "## Xar of Yth",
    "Attributes: Strength +2 Agility −1 Mind -1 Appeal 1",
    "Combat: Initiative 1  Melee 2  Ranged -1  Defence 2",
    "Careers: Sky-Pirate 2, Beast Tamer 1 (lapsed), Thief 0; Scholar 1",
    "Lifeblood: 9/15 (wounded)   Hero Points: 6/5",
    "",
  ].join("\n"),
  "notes in brackets": [
    "## Rage of Tyrus (player: Ben)",
    "Attributes: Strength 3 (4 when raging) Agility 1 Mind 0 Appeal 0",
    "Careers: Barbarian 2 (Valgard 1), Hunter 1",
    "Lifeblood: -3/12",
    "Hero Points: 0/5",
    "",
  ].join("\n"),
  "the template's blanks": [
    "## New of Here (player: Cem)",
    "Attributes: Strength _ Agility _ Mind _ Appeal _",
    "Combat: Initiative _ Melee _ Ranged _ Defence _",
    "Careers: <career rank>, <career rank>",
    "Lifeblood: _/_   Hero Points: 5/5",
    "",
  ].join("\n"),
  "three pairs on one line, a key with slashes": ["## Metahex of Zalut  (player: Kay)", "Lifeblood: 10/12   Hero Points: 4/5   Arcane Power / Fate / Craft: 11", "Boons: Night Sight            Flaws: Greed", ""].join("\n"),
  "nothing readable": "## Odd One\nLifeblood: lots\nsome free text\n",
  "prose only": "## Odd Two\njust some prose\n",
  "a line twice, a lookalike key, an indented pair": [
    "## Bear",
    "Lifeblood: 10/15",
    "Notes: hurt",
    "Lifeblood: 7/15",
    "Max Lifeblood: 20/20",
    "Hero Points: 1/5  Lifeblood: 4/9",
    "",
    "## Wolf",
    "  Lifeblood:  0 / 15",
    "Hero Points: 99/5",
    "",
  ].join("\n"),
  "rules sections, a companion, two heroes of one first name": [
    "# Party",
    "",
    "Dice: the players roll their own.",
    "",
    "## Table rules",
    "- Dice: the GM rolls everything openly.",
    "Lifeblood: 3/5",
    "",
    "## Bear of Valgard",
    "Lifeblood: 3/5",
    "",
    "## Bear of Urceb",
    "Lifeblood: 4/5   Hero Points: 2/5",
    "",
    "## Companion: Izzara of Malakut",
    "Lifeblood: 3/5",
    "Thief. Bone lockpick.",
    "",
    "## House rules",
    "No demons on Sundays.",
    "",
  ].join("\n"),
  "lists, other lines and prose that looks like a pair": [
    "## Shala of Satarla (player: Dee)",
    "Attributes: Strength 0 Agility 2 Mind 1 Appeal 2",
    "Combat: Initiative 1 Melee 1 Ranged 2 Defence 0",
    "Careers: Sky Pilot 2, Temptress 1, Beast Master 0, Noble 1",
    "Boons: Attractive, Born Athlete (climbing, leaping), Marked by the Gods",
    "Flaws: Greed",
    "Weapons: sword d6; three daggers d6L (thrown, 10 ft); bow d6",
    "Languages: Lemurian",
    "Lifeblood: 10/10   Hero Points: 5/5",
    "Protection: none",
    "Advancement Points: unspent 3",
    "Notes: owes the Sky Guild 20 gold. Remember: the key is under the third stone.",
    "She said: I will not go back.",
    "Arcane Power: 11/12",
    "Lifeblood at dawn was 12",
    "",
  ].join("\n"),
  "three-digit numbers, a year and dice in a line": [
    "## Old of Oomis",
    "Attributes: Strength 100 Agility 12 Mind 3 Appeal 0",
    "Combat: Initiative 1 Melee 2d6 Ranged 0 Defence 1",
    "Careers: Scribe 3 (since 1203), Priest 1",
    "Lifeblood: 100/120   Hero Points: 5/5",
    "",
  ].join("\n"),
};

/** The clicks tried on every hero of every sheet: which number, and by how much. */
export const LEMURIA_STEPS: readonly (readonly ["Lifeblood" | "Hero Points", number])[] = [
  ["Lifeblood", -1],
  ["Lifeblood", 1],
  ["Lifeblood", -3],
  ["Lifeblood", 5],
  ["Hero Points", -1],
  ["Hero Points", 1],
  ["Hero Points", 2],
];

/** Lemuria's sheet, as its pack says it. */
export const LEMURIA_SHEET: SheetDef = sheetSchema.parse({
  trackers: [
    { id: "lifeblood", line: "Lifeblood", kind: "pool", short: "LB", onBox: true, lowest: "-max", lowAt: 0.34 },
    { id: "heroPoints", line: "Hero Points", kind: "pool", short: "HP", onBox: true, highest: 99 },
  ],
  ratings: [
    { id: "attributes", line: "Attributes", show: "signed" },
    { id: "combat", line: "Combat", show: "signed" },
    { id: "careers", line: "Careers", split: "list" },
  ],
  lists: ["Boons", "Flaws", "Weapons", "Languages"],
  statusWords: ["lifeblood", "hero point", "hero points", "LB", "HP"],
});

/** Lemuria's dice, as its pack says them. */
export const LEMURIA_DICE: DiceDef = diceSchema.parse({
  rolls: [
    {
      id: "task",
      name: "Task Roll",
      engine: "sum",
      dice: { count: 2, sides: 6 },
      extra: { max: 3, bonus: "bonus", penalty: "penalty" },
      modifier: { min: -10, max: 15 },
      marks: [
        { when: "highest", text: "Natural 12 – always succeeds", tone: "good" },
        { when: "lowest", text: "Natural 2 – always fails", tone: "bad" },
      ],
      adds: [
        {
          from: ["attributes", "combat"],
          names: ["Fight"],
          pairs: [
            { first: "Mind", second: "Initiative" },
            { first: "Agility", second: "Melee" },
            { first: "Strength", second: "Melee", note: "brawling, grappling or an all-power blow" },
            { first: "Agility", second: "Ranged" },
          ],
        },
        { from: ["attributes", "careers"], names: ["Attribute", "Career"] },
      ],
    },
    { id: "d3", name: "Damage d3", kind: "damage", group: "Damage", button: "d3", engine: "sum", dice: { count: 1, sides: 6, halved: true }, modifier: { min: -10, max: 15 } },
    { id: "d6", name: "Damage d6", kind: "damage", group: "Damage", button: "d6", engine: "sum", dice: { count: 1, sides: 6 }, modifier: { min: -10, max: 15 } },
    { id: "d6H", name: "Damage d6H", kind: "damage", group: "Damage", button: "d6H", engine: "sum", dice: { count: 2, sides: 6, keep: "highest" }, modifier: { min: -10, max: 15 } },
    { id: "d6L", name: "Damage d6L", kind: "damage", group: "Damage", button: "d6L", engine: "sum", dice: { count: 2, sides: 6, keep: "lowest" }, modifier: { min: -10, max: 15 } },
  ],
  gm: {
    examples:
      "Examples: Task Roll 2d6 -> {count:2,sides:6,task:true}; bonus die -> {count:3,sides:6,keep:'highest',keepCount:2,task:true}; penalty die -> {count:3,sides:6,keep:'lowest',keepCount:2,task:true}; d6H -> {count:2,sides:6,keep:'highest'}; d6L -> {count:2,sides:6,keep:'lowest'}.",
    task: "true when this is a Task Roll",
  },
});
