import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { buildTableNote, openingPrompt, soundRule } from "../server/table/round.ts";
import { BOL, bolGame } from "./helpers/tableHelpers.ts";

// The proof that nothing changed for Barbarians of Lemuria when the games became packs: the Table's notes and
// opening words, built from the Lemuria pack, are the same to the letter as the ones the program made before
// (saved in fixtures/lemuria-table-note.json on 2026-12-06, from the program as it then was).

const golden = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "lemuria-table-note.json"), "utf8")) as {
  notes: { args: { campaignFolder: string; lanes: any[]; pictures?: boolean; skillText?: string }; text: string }[];
  openings: { args: any; text: string }[];
  soundRule: string;
};

test("the Lemuria pack is the one in the skill folder, and it is sound", () => {
  expect(BOL.system.id).toBe("bol");
  expect(BOL.system.words).toEqual({ campaign: "saga", character: "hero", characters: "heroes", liveNumbers: "Lifeblood and Hero Point" });
});

test("the Table's notes for a Lemuria evening are word for word what they were", () => {
  expect(golden.notes.length).toBe(24);
  for (const { args, text } of golden.notes) {
    expect(buildTableNote({ ...args, game: bolGame })).toBe(text);
  }
});

test("the opening words of a Lemuria evening are word for word what they were", () => {
  expect(golden.openings.length).toBe(8);
  for (const { args, text } of golden.openings) {
    expect(openingPrompt({ ...args, campaign: BOL.system.words.campaign })).toBe(text);
  }
  expect(soundRule()).toBe(golden.soundRule);
});
