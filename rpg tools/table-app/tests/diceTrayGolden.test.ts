// Lemuria's dice tray and Roll button, held to their markup as the running page had it before dice became general
// (fixtures\lemuria-tray.golden.json: taken from the browser on the stage 2a build, an evening with Bear, Wolf and
// a player without a character).
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { parseParty } from "../server/saga/party.ts";
import { DiceButtons, DiceTrayBody } from "../web/components/DiceTray.tsx";
import { chooseSheetValue, DEFAULT_DICE, pairChoices, stepExtra } from "../web/dice.ts";
import { mainRoll } from "../shared/dice.ts";
import { LEMURIA_DICE, LEMURIA_SHEET } from "./helpers/lemuriaSheets.ts";
import { markup } from "./helpers/render.ts";

const golden = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "lemuria-tray.golden.json"), "utf8")) as { tray1: string; tray2: string; btn: string; trayCara: string; btns: string[] };
const bear = parseParty(
  ["## Bear of Valgard  (player: Anna)", "Attributes: Strength 3 Agility 1 Mind 0 Appeal 0", "Combat: Initiative 0 Melee 3 Ranged 0 Defence 1", "Careers: Barbarian 2, Hunter 1, Mercenary 1, Gladiator 0", "Lifeblood: 13/15   Hero Points: 4/5", ""].join("\n"),
  LEMURIA_SHEET,
).heroes[0];
const lane = (id: number, label: string) => ({ id, label, heroName: null, playerName: null });
const nothing = () => {};
const main = mainRoll(LEMURIA_DICE);
const fight = LEMURIA_DICE.rolls[0].adds![0];
/** Strength + Melee and one bonus die, as it was clicked for the record. */
const set = stepExtra(chooseSheetValue(DEFAULT_DICE, pairChoices(bear, fight).find((c) => c.names.join() === "Strength,Melee")!, main), 1, main);
const tray = (label: string, hero: typeof bear | null, settings = DEFAULT_DICE) => markup(DiceTrayBody({ dice: LEMURIA_DICE, lane: lane(1, label), hero, settings, firsts: {}, change: nothing, setFirst: nothing, roll: nothing }));
const buttons = (label: string, settings = DEFAULT_DICE, open = false) => markup(DiceButtons({ dice: LEMURIA_DICE, lane: lane(1, label), settings, open, onRoll: nothing, onToggle: nothing }));

test("Lemuria's tray is drawn as it was: untouched, set, and for a player without a character", () => {
  expect(tray("Bear", bear)).toBe(golden.tray1);
  expect(tray("Bear", bear, set)).toBe(golden.tray2);
  expect(tray("Cara", null)).toBe(golden.trayCara);
});

test("Lemuria's Roll button is drawn as it was: plain, set, and with the tray open", () => {
  expect(buttons("Bear", set, true)).toBe(golden.btn);
  expect(buttons("Bear", set)).toBe(golden.btns[0]);
  expect(buttons("Wolf")).toBe(golden.btns[1]);
  expect(buttons("Cara")).toBe(golden.btns[2]);
});
