// What the Table made of Lemuria's sheets before sheets became general, written down from the code as it was
// (fixtures\lemuria-sheets.golden.json). The reader and the editor are held to it: Lemuria does not change.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { parseParty } from "../server/party.ts";
import { changeHeroStat } from "../server/partyEdit.ts";
import { toSheetView } from "../web/sheet.ts";
import { LEMURIA_SHEETS, LEMURIA_STEPS } from "./lemuriaSheets.ts";

const GOLDEN = path.join(import.meta.dirname, "fixtures", "lemuria-sheets.golden.json");

/** What the Table reads from one sheet: the party, and for every hero the numbers, the sheet window and every click. */
function read(md: string) {
  const party = parseParty(md);
  return {
    tableRules: party.tableRules,
    companions: party.companions,
    heroes: party.heroes.map((hero) => {
      const view = toSheetView(hero);
      return {
        name: hero.name,
        title: hero.title,
        player: hero.player,
        lifeblood: hero.lifeblood,
        heroPoints: hero.heroPoints,
        attributes: hero.attributes ?? null,
        combat: hero.combat ?? null,
        careers: hero.careers ?? null,
        raw: hero.raw,
        sheet: {
          attributes: view.attributes,
          combat: view.combat,
          careers: view.careers,
          lists: view.lists,
          other: view.other,
          rawFallback: view.rawFallback,
        },
        clicks: LEMURIA_STEPS.map(([stat, delta]) => {
          const r = changeHeroStat(md, hero.name, stat, delta);
          return r.ok ? { stat, delta, from: r.from, to: r.to, text: r.text === md ? "(unchanged)" : r.text } : { stat, delta, refused: true };
        }),
      };
    }),
  };
}

const now = Object.fromEntries(Object.entries(LEMURIA_SHEETS).map(([name, md]) => [name, read(md)]));

if (process.env.WRITE_GOLDEN === "1") fs.writeFileSync(GOLDEN, JSON.stringify(now, null, 1) + "\n");
const golden = JSON.parse(fs.readFileSync(GOLDEN, "utf8")) as typeof now;

test("the golden file covers every sheet", () => {
  expect(Object.keys(golden)).toEqual(Object.keys(LEMURIA_SHEETS));
});

for (const name of Object.keys(LEMURIA_SHEETS)) {
  test(`Lemuria's sheet is read and changed as before: ${name}`, () => {
    // (JSON has no undefined: both sides go through it.)
    expect(JSON.parse(JSON.stringify(now[name]))).toEqual(golden[name]);
  });
}
