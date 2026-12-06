// The general sheet reader and editor beside the old ones, on the same made-up Lemuria sheets: the same numbers and
// byte for byte the same file after every click, but for the differences that are meant and listed here.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { parseParty } from "../server/party.ts";
import { pairsOf } from "../server/sheet/lines.ts";
import { readSheet } from "../server/sheet/read.ts";
import { changeTracker } from "../server/sheet/edit.ts";
import { LEMURIA_SHEET, LEMURIA_SHEETS, LEMURIA_STEPS } from "./lemuriaSheets.ts";

const golden = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "lemuria-sheets.golden.json"), "utf8"));
const stat = (s: string) => { const [a, b] = s.split("/").map(Number); return { current: a, max: b }; };
function readNew(md: string) {
  const party = parseParty(md);
  return {
    heroes: party.heroes.map((hero) => {
      const body = hero.raw.split("\n").slice(1).map((text) => ({ start: 0, text }));
      const s = readSheet(pairsOf(body, LEMURIA_SHEET), LEMURIA_SHEET);
      const pool = (id: string) => { const t = s.trackers.find((x) => x.id === id)!; return t.kind === "pool" ? { current: t.current, max: t.max } : null; };
      const group = (id: string) => s.ratings.find((g) => g.id === id)?.values ?? null;
      const view = (id: string) => (group(id) ?? []).map((v) => [v.name, v.value]);
      return {
        lifeblood: pool("lifeblood"), heroPoints: pool("heroPoints"),
        attributes: group("attributes"), combat: group("combat"), careers: group("careers"),
        sheet: { attributes: view("attributes"), combat: view("combat"), careers: view("careers"), lists: s.lists.map((l) => [l.name, l.items]), other: s.rest.map((r) => [r.name, r.value]), rawFallback: s.plain ? hero.raw.replace(/^##[^\n]*\n?/, "").trim() : null },
        clicks: LEMURIA_STEPS.map(([name, delta]) => {
          const r = changeTracker(md, hero.name, LEMURIA_SHEET, name === "Lifeblood" ? "lifeblood" : "heroPoints", { step: delta });
          return r.ok ? { stat: name, delta, from: stat(r.from), to: stat(r.to), text: r.text === md ? "(unchanged)" : r.text } : { stat: name, delta, refused: true };
        }),
      };
    }),
  };
}
test("the general reader and editor give what the old ones gave, but for five meant differences", () => {
  const diffs: string[] = [];
  for (const [name, md] of Object.entries(LEMURIA_SHEETS)) {
    const now = JSON.parse(JSON.stringify(readNew(md)));
    expect(now.heroes.length).toBe(golden[name].heroes.length);
    golden[name].heroes.forEach((old: any, i: number) => {
      const neu = now.heroes[i];
      for (const k of ["lifeblood", "heroPoints", "attributes", "combat", "careers", "clicks"]) if (JSON.stringify(old[k]) !== JSON.stringify(neu[k])) diffs.push(`${name} | ${old.name} | ${k} | ${JSON.stringify(neu[k])}`);
      for (const k of Object.keys(old.sheet)) if (JSON.stringify(old.sheet[k]) !== JSON.stringify(neu.sheet[k])) diffs.push(`${name} | ${old.name} | sheet.${k} | ${JSON.stringify(neu.sheet[k])}`);
    });
  }
  expect(diffs).toEqual([
    // The sheet window now shows what the dice already used: numbers with a sign, and a rank before a semicolon.
    'signs, two-word and hyphenated names, notes after a rank | Xar | sheet.attributes | [["Strength",2],["Agility",-1],["Mind",-1],["Appeal",1]]',
    'signs, two-word and hyphenated names, notes after a rank | Xar | sheet.careers | [["Sky-Pirate",2],["Beast Tamer",1],["Thief",0],["Scholar",1]]',
    // A line of numbers without any number is shown among the other lines, as it is written.
    `the template's blanks | New | sheet.other | [["Attributes","Strength _ Agility _ Mind _ Appeal _"],["Combat","Initiative _ Melee _ Ranged _ Defence _"],["Careers","<career rank>, <career rank>"]]`,
    // Numbers of three and more digits are read.
    'three-digit numbers, a year and dice in a line | Old | attributes | [{"name":"Strength","value":100},{"name":"Agility","value":12},{"name":"Mind","value":3},{"name":"Appeal","value":0}]',
    // The sheet window shows the rank the dice already used ("Melee 2d6" is Melee 2, as before for the dice).
    'three-digit numbers, a year and dice in a line | Old | sheet.combat | [["Initiative",1],["Melee",2],["Ranged",0],["Defence",1]]',
  ]);
});
