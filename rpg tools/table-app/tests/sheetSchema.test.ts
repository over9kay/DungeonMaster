// What a pack may say about its character sheets, and what it is told when it says something else: sheetSchema in
// shared\sheet.ts. Every name here is made up. The pack loader shows a pack author the first mistake only, as the
// place and the message (for an unknown entry: the place and the entry's name), so that is what these tests look at.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { NO_SHEET, sheetSchema } from "../shared/sheet.ts";
import { LEMURIA_SHEET } from "./helpers/lemuriaSheets.ts";

type Entry = Record<string, unknown>;

const sheet = (parts: Entry = {}) => ({ trackers: [], ratings: [], lists: [], ...parts });
const pool = (more: Entry = {}) => ({ id: "vigor", line: "Vigor", kind: "pool", ...more });
const counter = (more: Entry = {}) => ({ id: "coins", line: "Coins", kind: "counter", ...more });
const countBoxes = (more: Entry = {}) => ({ id: "harm", line: "Harm", kind: "boxes", mode: "count", ...more });
const tickedBoxes = (more: Entry = {}) => ({ id: "dread", line: "Dread", kind: "boxes", mode: "ticked", ...more });
const slots = (more: Entry = {}) => ({ id: "scars", line: "Scars", kind: "slots", ...more });
const tags = (more: Entry = {}) => ({ id: "sayings", line: "Sayings", kind: "tags", ...more });
const group = (more: Entry = {}) => ({ id: "talents", line: "Talents", ...more });

/** Words of the checker itself, which mean nothing to somebody writing a pack. */
const CHECKER_WORDS = /regex|pattern|discriminat|union|undefined|NaN|invalid_/i;

function firstMistake(input: unknown) {
  const parsed = sheetSchema.safeParse(input);
  return parsed.success ? null : parsed.error.issues[0];
}

/** What the pack author is told: "accepted", or the first mistake as "where: what". It must be in plain words. */
function told(input: unknown): string {
  const issue = firstMistake(input);
  if (!issue) return "accepted";
  const line = `${issue.path.join(".") || "the sheet"}: ${issue.message}`;
  expect(issue.message.trim().length, `a refusal has to say what is wrong, and this one hardly does: ${line}`).toBeGreaterThan(8);
  expect(line, "a refusal has to be in plain words, not in the checker's own").not.toMatch(CHECKER_WORDS);
  return line;
}

/** An entry the Table does not know: where it stands, its name, and the message (which has to name it too). */
function unknownEntry(input: unknown) {
  const issue = firstMistake(input);
  if (!issue) return "accepted";
  return { where: issue.path.join(".") || "the sheet", entries: issue.code === "unrecognized_keys" ? issue.keys : "not refused as an unknown entry", told: issue.message };
}
const unknownAt = (where: string, entry: string) => ({ where, entries: [entry], told: expect.stringContaining(`"${entry}"`) });

/** So many different letters, for entries that must not share a name: a, b, c ... */
const letters = (n: number) => Array.from({ length: n }, (_, i) => String.fromCharCode(97 + i));
const lineOf = (letter: string) => `Row ${letter.toUpperCase()}`;

const FULL = {
  trackers: [
    { id: "vigor", line: "Vigor", kind: "pool", short: "VG", onBox: true, lowest: "-max", highest: 40, lowAt: 0.25 },
    { id: "luck2", line: "Luck", kind: "pool", gmKept: true, lowest: -3, highest: 12 },
    { id: "silverCoins", line: "Silver Coins", kind: "counter", short: "SC", onBox: true, lowest: -50, highest: 5000, bracket: "owed" },
    { id: "favours", line: "Favours", kind: "counter", gmKept: true, optional: true },
    { id: "harm", line: "Harm", kind: "boxes", mode: "count", short: "HM", onBox: true, group: 5, penalty: { name: "Hurt", every: 3 } },
    { id: "dread", line: "Dread", kind: "boxes", mode: "ticked", values: "position", optional: true, gmKept: true },
    { id: "scars", line: "Scars", kind: "slots", short: "S", onBox: true, mark: "healing" },
    { id: "sayings", line: "Sayings", kind: "tags", optional: true },
  ],
  ratings: [
    { id: "talents", line: "Talents", show: "signed", split: "words" },
    { id: "trades", line: "Trades", show: "plain", split: "list", decimals: true },
    { id: "odds", line: "Odds/Ends - Other" },
  ],
  lists: ["Gear", "Sworn Oaths"],
  statusWords: ["vigor", "VG", "silver coins", "rider's luck"],
};

describe("a sheet definition that is in order", () => {
  test("a definition with all five kinds, both ways of writing boxes and every extra comes back as it was written", () => {
    const written = structuredClone(FULL);
    expect(told(written)).toBe("accepted");
    expect(sheetSchema.parse(written)).toStrictEqual(FULL);
    expect(written, "checking a definition must not change it").toStrictEqual(FULL);
    const kinds = FULL.trackers.map((t) => ("mode" in t ? `${t.kind} ${t.mode}` : t.kind));
    expect(new Set(kinds)).toEqual(new Set(["pool", "counter", "boxes count", "boxes ticked", "slots", "tags"]));
  });

  test("Lemuria's own definition, as its pack's file writes it, is in order and comes back unchanged", () => {
    // Read from the pack's file itself: LEMURIA_SHEET has been through the checker already, so it could not show
    // an entry that the checker drops or fills in.
    const file = path.join(import.meta.dirname, "..", "..", "GMSkill", "systems", "bol", "system.json");
    const written = JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")).sheet;
    expect(told(written)).toBe("accepted");
    expect(sheetSchema.parse(written)).toStrictEqual(JSON.parse(JSON.stringify(written)));
    expect(written).toStrictEqual(LEMURIA_SHEET);
    expect(LEMURIA_SHEET.trackers.map((t) => t.line)).toEqual(["Lifeblood", "Hero Points"]);
  });

  test("the smallest sheet names no trackers, no rating groups and no lists", () => {
    expect(told({ trackers: [], ratings: [], lists: [] })).toBe("accepted");
    expect(sheetSchema.parse({ trackers: [], ratings: [], lists: [] })).toStrictEqual({ trackers: [], ratings: [], lists: [] });
    expect(sheetSchema.parse(NO_SHEET)).toStrictEqual(NO_SHEET);
  });

  test("the three parts have to be there even when they are empty, and each missing one is pointed at", () => {
    const parsed = sheetSchema.safeParse({});
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues.map((i) => i.path.join("."))).toEqual(["trackers", "ratings", "lists"]);
  });
});

describe("an entry the Table does not know is refused, and named", () => {
  test("beside trackers, ratings and lists", () => {
    expect(unknownEntry(sheet({ colours: ["red"] }))).toEqual(unknownAt("the sheet", "colours"));
  });

  test.each([
    ["a pool", pool],
    ["a counter", counter],
    ["boxes that are counted", countBoxes],
    ["boxes that are ticked", tickedBoxes],
    ["slots", slots],
    ["tags", tags],
  ])("inside a tracker: %s", (_what, tracker) => {
    expect(told(sheet({ trackers: [pool({ id: "first", line: "First" }), tracker()] })), "without the entry").toBe("accepted");
    expect(unknownEntry(sheet({ trackers: [pool({ id: "first", line: "First" }), tracker({ colour: "red" })] }))).toEqual(unknownAt("trackers.1", "colour"));
  });

  test("inside a rating group", () => {
    expect(unknownEntry(sheet({ ratings: [group(), { id: "trades", line: "Trades", sorted: true }] }))).toEqual(unknownAt("ratings.1", "sorted"));
  });

  test("inside a penalty", () => {
    expect(unknownEntry(sheet({ trackers: [countBoxes({ penalty: { name: "Hurt", every: 2, from: 1 } })] }))).toEqual(unknownAt("trackers.0.penalty", "from"));
  });

  test("an entry that belongs to another kind of tracker: a low mark on a counter, rows on ticked boxes, a limit on boxes", () => {
    expect(unknownEntry(sheet({ trackers: [counter({ lowAt: 0.5 })] }))).toEqual(unknownAt("trackers.0", "lowAt"));
    expect(unknownEntry(sheet({ trackers: [tickedBoxes({ group: 5 })] }))).toEqual(unknownAt("trackers.0", "group"));
    expect(unknownEntry(sheet({ trackers: [countBoxes({ highest: 4 })] }))).toEqual(unknownAt("trackers.0", "highest"));
  });

  test("boxes have no lowest number of their own: they go from none to all", () => {
    expect(unknownEntry(sheet({ trackers: [countBoxes({ lowest: 1 })] }))).toEqual(unknownAt("trackers.0", "lowest"));
    expect(unknownEntry(sheet({ trackers: [countBoxes({ lowest: "-max" })] }))).toEqual(unknownAt("trackers.0", "lowest"));
    expect(unknownEntry(sheet({ trackers: [tickedBoxes({ lowest: 0 })] }))).toEqual(unknownAt("trackers.0", "lowest"));
  });

  test("a penalty belongs to counted boxes only, and box values to ticked boxes only", () => {
    expect(unknownEntry(sheet({ trackers: [tickedBoxes({ penalty: { name: "Hurt", every: 2 } })] }))).toEqual(unknownAt("trackers.0", "penalty"));
    expect(unknownEntry(sheet({ trackers: [pool({ penalty: { name: "Hurt", every: 2 } })] }))).toEqual(unknownAt("trackers.0", "penalty"));
    expect(unknownEntry(sheet({ trackers: [countBoxes({ values: "position" })] }))).toEqual(unknownAt("trackers.0", "values"));
  });

  test("slots and tags are the Game Master's anyway, so they cannot be marked as kept by the Game Master", () => {
    expect(unknownEntry(sheet({ trackers: [slots({ gmKept: true })] }))).toEqual(unknownAt("trackers.0", "gmKept"));
    expect(unknownEntry(sheet({ trackers: [tags({ gmKept: true })] }))).toEqual(unknownAt("trackers.0", "gmKept"));
  });

  test("the mark word belongs to slots only, the bracket word to a counter only", () => {
    expect(unknownEntry(sheet({ trackers: [tags({ mark: "healing" })] }))).toEqual(unknownAt("trackers.0", "mark"));
    expect(unknownEntry(sheet({ trackers: [counter({ mark: "healing" })] }))).toEqual(unknownAt("trackers.0", "mark"));
    expect(unknownEntry(sheet({ trackers: [pool({ bracket: "owed" })] }))).toEqual(unknownAt("trackers.0", "bracket"));
    expect(unknownEntry(sheet({ trackers: [slots({ bracket: "owed" })] }))).toEqual(unknownAt("trackers.0", "bracket"));
  });

  test("a rating group is not a tracker: a kind, a place on the box or 'only some have it' is not known there", () => {
    expect(unknownEntry(sheet({ ratings: [group({ kind: "pool" })] }))).toEqual(unknownAt("ratings.0", "kind"));
    expect(unknownEntry(sheet({ ratings: [group({ onBox: true })] }))).toEqual(unknownAt("ratings.0", "onBox"));
    expect(unknownEntry(sheet({ ratings: [group({ optional: true })] }))).toEqual(unknownAt("ratings.0", "optional"));
  });
});

describe("the kind of a tracker", () => {
  // The wording here is the checker's own ("Invalid discriminator value. Expected 'pool' | ..."), so these two hold
  // only what a pack author needs from it: the place, and what may stand there.
  test("a tracker without a kind, or of a kind the Table does not have, is refused at its kind and the five kinds are named", () => {
    for (const tracker of [{ id: "vigor", line: "Vigor" }, pool({ kind: "gauge" }), pool({ kind: "Pool" }), pool({ kind: "" })]) {
      const issue = firstMistake(sheet({ trackers: [counter(), tracker] }));
      expect(issue?.path.join("."), JSON.stringify(tracker)).toBe("trackers.1.kind");
      for (const kind of ["pool", "counter", "boxes", "slots", "tags"]) expect(issue?.message, JSON.stringify(tracker)).toMatch(new RegExp(`\\b${kind}\\b`));
    }
  });

  test("boxes that do not say whether they are counted or ticked are refused there, and the two ways are named", () => {
    for (const tracker of [{ id: "harm", line: "Harm", kind: "boxes" }, countBoxes({ mode: "dots" })]) {
      const issue = firstMistake(sheet({ trackers: [tracker] }));
      expect(issue?.path.join("."), JSON.stringify(tracker)).toBe("trackers.0.mode");
      for (const mode of ["count", "ticked"]) expect(issue?.message, JSON.stringify(tracker)).toMatch(new RegExp(`\\b${mode}\\b`));
    }
  });

  test("a tracker that is only a name, and not an entry with an id, a line and a kind, is refused at its place", () => {
    expect(told(sheet({ trackers: [pool(), "Coins"] }))).toMatch(/^trackers\.1: /);
  });
});

describe("every id is used once, across trackers and rating groups", () => {
  test("two trackers of one id: the second is pointed at", () => {
    expect(told(sheet({ trackers: [pool(), counter({ id: "vigor" })] }))).toBe('trackers.1.id: the id "vigor" is used twice');
  });

  test("a rating group with the id of a tracker", () => {
    expect(told(sheet({ trackers: [pool()], ratings: [group({ id: "vigor" })] }))).toBe('ratings.0.id: the id "vigor" is used twice');
  });

  test("two rating groups of one id", () => {
    expect(told(sheet({ ratings: [group(), group({ line: "Trades" })] }))).toBe('ratings.1.id: the id "talents" is used twice');
  });
});

describe("every line is named once, across trackers, rating groups and lists", () => {
  test.each([
    ["two trackers", sheet({ trackers: [pool(), counter({ line: "Vigor" })] }), 'trackers.1.line: the line "Vigor" is named twice'],
    ["a tracker and a rating group", sheet({ trackers: [pool()], ratings: [group({ line: "Vigor" })] }), 'ratings.0.line: the line "Vigor" is named twice'],
    ["a tracker and a list", sheet({ trackers: [pool()], lists: ["Gear", "Vigor"] }), 'lists.1: the line "Vigor" is named twice'],
    ["a rating group and a list", sheet({ ratings: [group()], lists: ["Talents"] }), 'lists.0: the line "Talents" is named twice'],
    ["the same list twice", sheet({ lists: ["Gear", "Oaths", "Gear"] }), 'lists.2: the line "Gear" is named twice'],
    ["two rating groups", sheet({ ratings: [group(), group({ id: "trades" })] }), 'ratings.1.line: the line "Talents" is named twice'],
    ["slots and tags", sheet({ trackers: [slots(), tags({ line: "Scars" })] }), 'trackers.1.line: the line "Scars" is named twice'],
  ])("%s on one line: the later one is pointed at", (_what, input, expected) => {
    expect(told(input)).toBe(expected);
  });

  test("line names that differ only in a capital are two lines, as the sheet reader takes them", () => {
    expect(told(sheet({ trackers: [pool({ line: "War Cry" })], lists: ["War cry"] }))).toBe("accepted");
  });
});

describe("what stands on the closed player box", () => {
  test("a tracker on the box without a short label is refused, and the missing label is pointed at", () => {
    expect(told(sheet({ trackers: [counter(), pool({ onBox: true })] }))).toBe('trackers.1.short: "vigor" stands on the player box and needs a short label');
    expect(told(sheet({ trackers: [pool({ onBox: true, short: "VG" }), counter({ short: "C" })] })), "with a label, and a label without the box").toBe("accepted");
  });

  test.each([
    ["a counter", counter],
    ["boxes that are counted", countBoxes],
    ["boxes that are ticked", tickedBoxes],
    ["slots", slots],
  ])("%s on the box need a short label just as a pool does", (_what, tracker) => {
    const made = tracker() as { id: string };
    expect(told(sheet({ trackers: [tracker({ onBox: true })] }))).toBe(`trackers.0.short: "${made.id}" stands on the player box and needs a short label`);
    expect(told(sheet({ trackers: [tracker({ onBox: true, short: "X1" })] }))).toBe("accepted");
  });

  test("an empty short label is no label: the tracker on the box is refused at its label", () => {
    expect(told(sheet({ trackers: [pool({ onBox: true, short: "" })] }))).toMatch(/^trackers\.0\.short: /);
  });

  test("tags cannot stand on the box and have no short label", () => {
    expect(unknownEntry(sheet({ trackers: [{ id: "sayings", line: "Sayings", kind: "tags", onBox: true }] }))).toEqual(unknownAt("trackers.0", "onBox"));
    expect(unknownEntry(sheet({ trackers: [{ id: "sayings", line: "Sayings", kind: "tags", short: "SY" }] }))).toEqual(unknownAt("trackers.0", "short"));
    expect(told(sheet({ trackers: [{ id: "sayings", line: "Sayings", kind: "tags" }] }))).toBe("accepted");
  });
});

describe("the lowest and the highest number of a click", () => {
  test("a pool whose lowest number is above its highest is refused", () => {
    expect(told(sheet({ trackers: [pool({ lowest: 5, highest: 4 })] }))).toBe('trackers.0.lowest: the lowest number of "vigor" is above its highest');
  });

  test("a counter whose lowest number is above its highest is refused", () => {
    expect(told(sheet({ trackers: [pool(), counter({ lowest: -1, highest: -2 })] }))).toBe('trackers.1.lowest: the lowest number of "coins" is above its highest');
  });

  test("lowest and highest may be the same number", () => {
    expect(told(sheet({ trackers: [pool({ lowest: 5, highest: 5 }), counter({ lowest: 0, highest: 0 })] }))).toBe("accepted");
  });

  test('a pool may go down to "-max", with or without a highest number', () => {
    expect(told(sheet({ trackers: [pool({ lowest: "-max" }), pool({ id: "luck", line: "Luck", lowest: "-max", highest: 99 })] }))).toBe("accepted");
  });

  test('a counter has no maximum, so "-max" is refused there and a number is asked for', () => {
    expect(told(sheet({ trackers: [counter({ lowest: "-max" })] }))).toMatch(/^trackers\.0\.lowest: .*number/);
  });

  test("any other text, or a number with a fraction, as a pool's lowest is refused with the two things it may be", () => {
    expect(told(sheet({ trackers: [pool({ lowest: "-half" })] }))).toBe('trackers.0.lowest: must be a whole number or "-max"');
    expect(told(sheet({ trackers: [pool({ lowest: 1.5 })] }))).toBe('trackers.0.lowest: must be a whole number or "-max"');
  });

  test('"-max" is for the lowest number only: as a highest number it is refused', () => {
    expect(told(sheet({ trackers: [pool({ highest: "-max" })] }))).toMatch(/^trackers\.0\.highest: .*number/);
  });

  test("a number with a fraction is refused as a pool's highest and as a counter's lowest or highest, at that number", () => {
    expect(told(sheet({ trackers: [pool({ highest: 2.5 })] }))).toMatch(/^trackers\.0\.highest: /);
    expect(told(sheet({ trackers: [counter({ highest: 2.5 })] }))).toMatch(/^trackers\.0\.highest: /);
    expect(told(sheet({ trackers: [counter({ lowest: 0.5 })] }))).toMatch(/^trackers\.0\.lowest: /);
  });

  test("only one of the two written: a lowest number alone and a highest number alone are fine", () => {
    expect(told(sheet({ trackers: [pool({ lowest: -5 }), counter({ highest: 20 })] }))).toBe("accepted");
    expect(told(sheet({ trackers: [pool({ highest: 99 }), counter({ lowest: -20 })] }))).toBe("accepted");
  });

  // Design, point 10: a counter that names no lowest number has 0 as its lowest. Point 13: the lowest must not be
  // above the highest. So a highest number under 0 without a lowest is refused: on a sheet that says "Coins: 0"
  // no click would move it, up or down.
  test("a counter with a highest number under 0 and no lowest is refused: its lowest is then 0, above its highest", () => {
    expect(told(sheet({ trackers: [counter({ highest: -1 })] }))).toBe('trackers.0.highest: the highest number of "coins" is under 0, where a click stops without a lowest number');
    expect(told(sheet({ trackers: [counter({ highest: 0 })] }))).toBe("accepted");
    expect(told(sheet({ trackers: [counter({ highest: -1, lowest: -5 })] }))).toBe("accepted");
  });

  // The same for a pool: without a lowest number it stops at 0, whatever the sheet's maximum is.
  test("a pool with a highest number under 0 and no lowest is refused: its lowest is then 0, above its highest", () => {
    expect(told(sheet({ trackers: [pool({ highest: -1 })] }))).toMatch(/^trackers\.0\.highest: the highest number of "\w+" is under 0/);
    // (A pool that may go as far under 0 as its maximum has a lowest number of its own.)
    expect(told(sheet({ trackers: [pool({ highest: -1, lowest: "-max" })] }))).toBe("accepted");
  });
});

describe("an id at its edges", () => {
  const ID_RULE = "must be a name of at most 24 letters and digits that starts with a small letter";

  test("an id with a capital first letter is refused", () => {
    expect(told(sheet({ trackers: [pool({ id: "Vigor" })] }))).toBe(`trackers.0.id: ${ID_RULE}`);
  });

  test("capitals and digits after the first letter are fine", () => {
    expect(told(sheet({ trackers: [pool({ id: "vigorNow2" })], ratings: [group({ id: "t9" })] }))).toBe("accepted");
  });

  test("an id of 24 characters is accepted, one of 25 is refused", () => {
    expect(told(sheet({ trackers: [pool({ id: "v".repeat(24) })] }))).toBe("accepted");
    expect(told(sheet({ trackers: [pool({ id: "v".repeat(25) })] }))).toBe(`trackers.0.id: ${ID_RULE}`);
  });

  test("an id that starts with a digit, has an underscore, a space or a letter outside a to z, or is empty, is refused", () => {
    for (const id of ["2vigor", "vigor_now", "vigor now", "stärke", ""]) expect(told(sheet({ trackers: [pool({ id })] })), `the id "${id}"`).toBe(`trackers.0.id: ${ID_RULE}`);
  });

  test("a rating group's id is held to the same rule", () => {
    expect(told(sheet({ ratings: [group({ id: "Talents" })] }))).toBe(`ratings.0.id: ${ID_RULE}`);
    expect(told(sheet({ ratings: [group({ id: "t".repeat(25) })] }))).toBe(`ratings.0.id: ${ID_RULE}`);
  });
});

describe("a line name at its edges", () => {
  const LINE_RULE = "must be a line's name as the sheet has it: words of letters, / or - with one space between them, the first with a capital letter";

  test("a line name with a digit is refused", () => {
    expect(told(sheet({ trackers: [pool({ line: "Vigor 2" })] }))).toBe(`trackers.0.line: ${LINE_RULE}`);
  });

  test("a line name with a small first letter is refused", () => {
    expect(told(sheet({ trackers: [pool({ line: "vigor" })] }))).toBe(`trackers.0.line: ${LINE_RULE}`);
  });

  test("a line name with a space at its end, or with two spaces in a row, is refused", () => {
    expect(told(sheet({ trackers: [pool({ line: "Vigor " })] }))).toBe(`trackers.0.line: ${LINE_RULE}`);
    // (Two spaces in a row part two pairs on one line of a sheet, so no line's name can have them.)
    expect(told(sheet({ trackers: [pool({ line: "Vigor  Now" })] }))).toBe(`trackers.0.line: ${LINE_RULE}`);
    expect(told(sheet({ trackers: [pool({ line: "Vigor Now" })] }))).toBe("accepted");
  });

  test("a line name of 40 letters is accepted, one of 41 is refused and the 40 is named", () => {
    expect(told(sheet({ trackers: [pool({ line: "V".padEnd(40, "i") })] }))).toBe("accepted");
    expect(told(sheet({ trackers: [pool({ line: "V".padEnd(41, "i") })] }))).toMatch(/^trackers\.0\.line: .*\b40\b/);
  });

  test("a line name with a bracket, an apostrophe, a colon or a space first, or an empty one, is refused", () => {
    for (const line of ["Vigor (now)", "Rider's Luck", "Vigor:", " Vigor", ""]) expect(told(sheet({ trackers: [pool({ line })] })), `the line "${line}"`).toBe(`trackers.0.line: ${LINE_RULE}`);
  });

  test("a line name with a tab, a space that does not break, an underscore, a full stop or a line end is refused", () => {
    for (const line of ["Vigor\tNow", "Vigor Now", "Vigor_Now", "Vigor.", "Vigor\n", "Vigor\nNow"]) expect(told(sheet({ trackers: [pool({ line })] })), JSON.stringify(line)).toBe(`trackers.0.line: ${LINE_RULE}`);
  });

  test("several words, a slash, a hyphen and letters of any alphabet are fine", () => {
    for (const line of ["Hit/Miss - Now", "Ärger", "Сила духа", "V"]) expect(told(sheet({ trackers: [pool({ line })] })), line).toBe("accepted");
  });

  test("the line of a rating group and the name of a list are held to the same rule", () => {
    expect(told(sheet({ ratings: [group({ line: "talents" })] }))).toBe(`ratings.0.line: ${LINE_RULE}`);
    expect(told(sheet({ lists: ["Gear", "Gear 2"] }))).toBe(`lists.1: ${LINE_RULE}`);
    expect(told(sheet({ lists: ["Gear "] }))).toBe(`lists.0: ${LINE_RULE}`);
  });
});

describe("how many entries a sheet may have", () => {
  const trackers = (n: number) => sheet({ trackers: letters(n).map((c) => pool({ id: c, line: lineOf(c) })) });
  const ratings = (n: number) => sheet({ ratings: letters(n).map((c) => group({ id: c, line: lineOf(c) })) });
  const lists = (n: number) => sheet({ lists: letters(n).map(lineOf) });

  test("12 trackers are accepted, 13 are refused and the 12 is named", () => {
    expect(told(trackers(12))).toBe("accepted");
    expect(told(trackers(13))).toMatch(/^trackers: .*\b12\b/);
  });

  test("12 rating groups are accepted, 13 are refused and the 12 is named", () => {
    expect(told(ratings(12))).toBe("accepted");
    expect(told(ratings(13))).toMatch(/^ratings: .*\b12\b/);
  });

  test("12 lists are accepted, 13 are refused and the 12 is named", () => {
    expect(told(lists(12))).toBe("accepted");
    expect(told(lists(13))).toMatch(/^lists: .*\b12\b/);
  });

  test("12 of each at once are accepted: the three limits do not share one count", () => {
    const all = sheet({
      trackers: letters(12).map((c) => pool({ id: `t${c}`, line: `Tracker ${c.toUpperCase()}` })),
      ratings: letters(12).map((c) => group({ id: `r${c}`, line: `Group ${c.toUpperCase()}` })),
      lists: letters(12).map((c) => `List ${c.toUpperCase()}`),
    });
    expect(told(all)).toBe("accepted");
  });
});

describe("the numbers of boxes and pools at their edges", () => {
  test("boxes in rows of 1 are refused, and the 2 is named", () => {
    expect(told(sheet({ trackers: [countBoxes({ group: 1 })] }))).toMatch(/^trackers\.0\.group: .*\b2\b/);
  });

  test("boxes in rows of 2 and in rows of 10 are accepted", () => {
    for (const size of [2, 10]) expect(told(sheet({ trackers: [countBoxes({ group: size })] })), `rows of ${size}`).toBe("accepted");
  });

  test("boxes in rows of 11 are refused, and the 10 is named", () => {
    expect(told(sheet({ trackers: [countBoxes({ group: 11 })] }))).toMatch(/^trackers\.0\.group: .*\b10\b/);
  });

  test("a penalty for every single box is accepted, one for every 0 boxes is refused and the 1 is named", () => {
    expect(told(sheet({ trackers: [countBoxes({ penalty: { name: "Hurt", every: 1 } })] }))).toBe("accepted");
    expect(told(sheet({ trackers: [countBoxes({ penalty: { name: "Hurt", every: 0 } })] }))).toMatch(/^trackers\.0\.penalty\.every: .*\b1\b/);
  });

  test("a low mark at 0 is refused, and the 0 is named", () => {
    expect(told(sheet({ trackers: [pool({ lowAt: 0 })] }))).toMatch(/^trackers\.0\.lowAt: .*\b0\b/);
  });

  test("a low mark at a hundredth, at a third and at the whole of the maximum is accepted", () => {
    for (const lowAt of [0.01, 0.34, 1]) expect(told(sheet({ trackers: [pool({ lowAt })] })), `a low mark at ${lowAt}`).toBe("accepted");
  });

  test("a low mark at 1.01 is refused, and the 1 is named", () => {
    expect(told(sheet({ trackers: [pool({ lowAt: 1.01 })] }))).toMatch(/^trackers\.0\.lowAt: .*\b1\b/);
  });

  test("a low mark under 0 is refused, and the 0 is named", () => {
    expect(told(sheet({ trackers: [pool({ lowAt: -0.5 })] }))).toMatch(/^trackers\.0\.lowAt: .*\b0\b/);
  });

  test("boxes in rows of two and a half, or of no boxes or fewer, are refused at the rows", () => {
    for (const size of [2.5, 0, -5]) expect(told(sheet({ trackers: [countBoxes({ group: size })] })), `rows of ${size}`).toMatch(/^trackers\.0\.group: /);
  });

  test("a penalty for every one and a half boxes, or for every minus one, is refused at that number", () => {
    for (const every of [1.5, -1]) expect(told(sheet({ trackers: [countBoxes({ penalty: { name: "Hurt", every } })] })), `every ${every}`).toMatch(/^trackers\.0\.penalty\.every: /);
  });

  test("a penalty needs its name and its number of boxes", () => {
    expect(firstMistake(sheet({ trackers: [countBoxes({ penalty: { every: 2 } })] }))?.path.join(".")).toBe("trackers.0.penalty.name");
    expect(firstMistake(sheet({ trackers: [countBoxes({ penalty: { name: "Hurt" } })] }))?.path.join(".")).toBe("trackers.0.penalty.every");
  });
});
