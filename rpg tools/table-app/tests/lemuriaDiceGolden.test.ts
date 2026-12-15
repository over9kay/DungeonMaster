// What the Table's dice did for Lemuria before dice became general was written down from the code as it was
// (fixtures\lemuria-dice.golden.json; a fixed record). The dice are held to it: the same rolls, the same refusals,
// the same lines for the Game Master and the same roll_dice tool, to the letter.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { loadPack } from "../server/systems/registry.ts";
import { recordLemuriaDice } from "./helpers/lemuriaDice.ts";
import { LEMURIA_DICE } from "./helpers/lemuriaSheets.ts";

const file = path.join(import.meta.dirname, "fixtures", "lemuria-dice.golden.json");

test("Lemuria's dice are as they were", async () => {
  const now = await recordLemuriaDice();
  // (Only ever set by hand, once, on the code as it was: WRITE_DICE_RECORD=1.)
  if (process.env.WRITE_DICE_RECORD === "1" && !fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(now, null, 1) + "\n");
  // One meant difference besides the roll's id (lemuriaDice.ts, `bare`): a damage die the game does not have is
  // refused as "not a roll" like any other unknown roll (the reason is never shown: the player reads ROLL_FAILED).
  const golden = JSON.parse(fs.readFileSync(file, "utf8").replaceAll('"refused: unknown damage die"', '"refused: not a roll"'));
  for (const part of Object.keys(golden)) expect(now[part], part).toEqual(golden[part]);
  expect(Object.keys(now)).toEqual(Object.keys(golden));
});

test("the dice that record is made with are the ones in Lemuria's pack", () => {
  const state = loadPack(path.join(import.meta.dirname, "..", "..", "GMSkill", "systems", "bol"));
  expect(state.ok && state.pack.system.dice).toEqual(LEMURIA_DICE);
});
