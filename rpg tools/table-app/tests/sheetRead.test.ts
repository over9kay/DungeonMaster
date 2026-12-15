// The general sheet reader on a made-up game ("Tales of the Loop Road", talesSheet.ts): how a character's block of
// party.md becomes "Key: value" pairs, and how the pairs become live numbers, groups of named numbers, lists and
// other lines. Small inputs first, one habit each, then the whole made-up party.
import { describe, expect, test } from "vitest";
import { NO_SHEET, sheetSchema, type SheetDef, type Tracker } from "../shared/sheet.ts";
import { linesOf, pairsOf, type TextLine } from "../server/sheet/lines.ts";
import { blankTracker, readCounterValue, readList, readPairValue, readRatings, readSheet, readSlots, readTags, readTickedValue } from "../server/sheet/read.ts";
import { TALES_PARTY, TALES_SHEET } from "./helpers/talesSheet.ts";

/** The mark some editors put at the very start of a file (U+FEFF), and the real minus sign (U+2212). */
const BOM = String.fromCharCode(0xfeff);
const MINUS = String.fromCharCode(0x2212);
/** The line break a word processor puts inside a paragraph (U+2028). It does not end a line of party.md. */
const SOFT_BREAK = String.fromCharCode(0x2028);

const pairs = (text: string, sheet: SheetDef = TALES_SHEET) => pairsOf(linesOf(text), sheet);
/** The pairs as [key, value], without where they stand. */
const written = (text: string, sheet: SheetDef = TALES_SHEET) => pairs(text, sheet).map((p) => [p.key, p.value]);
const read = (text: string, sheet: SheetDef = TALES_SHEET) => readSheet(pairs(text, sheet), sheet);
const tracker = (text: string, id: string, sheet: SheetDef = TALES_SHEET): Tracker | undefined => read(text, sheet).trackers.find((t) => t.id === id);

const isHeading = (line: TextLine) => line.text.replace(BOM, "").startsWith("## ");
/** The lines under the "## " heading that holds this name, up to the next heading. */
function blockOf(md: string, name: string): TextLine[] {
  const lines = linesOf(md);
  const from = lines.findIndex((l) => isHeading(l) && l.text.includes(name));
  if (from === -1) throw new Error(`no block of ${name}`);
  const next = lines.findIndex((l, i) => i > from && isHeading(l));
  return lines.slice(from + 1, next === -1 ? lines.length : next);
}
const sheetOf = (name: string, md: string = TALES_PARTY) => readSheet(pairsOf(blockOf(md, name), TALES_SHEET), TALES_SHEET);

/** The party as other editors save it. */
const SAVED: Record<string, string> = {
  "Windows line ends": TALES_PARTY.replace(/\n/g, "\r\n"),
  "a BOM at the start": BOM + TALES_PARTY,
  "a BOM and Windows line ends": BOM + TALES_PARTY.replace(/\n/g, "\r\n"),
  "old Mac line ends": TALES_PARTY.replace(/\n/g, "\r"),
};

/** What every reading of a tracker of the made-up game carries from its pack. */
const GRIT = { id: "grit", name: "Grit", short: "GR", onBox: true };
const LUCK = { id: "luck", name: "Luck", short: "LK", onBox: true };
const COIN = { id: "coin", name: "Coin" };
const WOUNDS = { id: "wounds", name: "Wounds", short: "W", onBox: true };
const STRAIN = { id: "strain", name: "Strain" };
const DREAD = { id: "dread", name: "Dread", short: "D", onBox: true };
const DECK = { id: "deckDamage", name: "Deck Damage" };
const HEAT = { id: "heat", name: "Heat", gmKept: true };
const SCARS = { id: "scars", name: "Scars" };
const TRUTHS = { id: "truths", name: "Truths" };
const WITHOUT_DECK = ["grit", "luck", "coin", "wounds", "strain", "dread", "heat", "scars", "truths"];

describe("the lines of a file", () => {
  test("every line comes with where it starts", () => {
    expect(linesOf("Grit: 7/9\nLuck: 3")).toStrictEqual([
      { start: 0, text: "Grit: 7/9" },
      { start: 10, text: "Luck: 3" },
    ]);
  });

  test("Windows, old Mac and Unix line ends each end a line and are not part of it", () => {
    expect(linesOf("a\r\nb\rc\nd")).toStrictEqual([
      { start: 0, text: "a" },
      { start: 3, text: "b" },
      { start: 5, text: "c" },
      { start: 7, text: "d" },
    ]);
  });
});

describe("the pairs of a line", () => {
  test("a Key: value line is one pair, and the place is where the value starts", () => {
    expect(pairs("Grit: 7/9")).toStrictEqual([{ key: "Grit", value: "7/9", at: 6 }]);
  });

  test("a key may be several words with a slash and a hyphen", () => {
    expect(written("Arcane Power / Fate-Craft: 11")).toStrictEqual([["Arcane Power / Fate-Craft", "11"]]);
  });

  test("a key may be written in any alphabet: German, accented, Cyrillic", () => {
    expect(written("Über Notiz: schuldet drei Runden\nÉclat: bright\nСила: 3")).toStrictEqual([
      ["Über Notiz", "schuldet drei Runden"],
      ["Éclat", "bright"],
      ["Сила", "3"],
    ]);
  });

  test("a line that starts with a small letter is not a pair", () => {
    expect(pairs("grit: 7/9")).toStrictEqual([]);
  });

  test("a line whose first words hold a digit, a bracket or an apostrophe is not a pair", () => {
    expect(pairs("Level 2: the cellar")).toStrictEqual([]);
    expect(pairs("Grit (now): 7/9")).toStrictEqual([]);
    expect(pairs("Mirela's Notes: none")).toStrictEqual([]);
  });

  test("two spaces before another key start a second pair on the line", () => {
    expect(pairs("Grit: 7/9  Wounds: 4/9")).toStrictEqual([
      { key: "Grit", value: "7/9", at: 6 },
      { key: "Wounds", value: "4/9", at: 19 },
    ]);
  });

  test("one space before another key does not start a pair", () => {
    expect(written("Grit: 7/9 Wounds: 4/9")).toStrictEqual([["Grit", "7/9 Wounds: 4/9"]]);
  });

  test("words with a digit or a small first letter after a gap do not start a pair", () => {
    expect(written("Notes: look in  Level 2: the cellar")).toStrictEqual([["Notes", "look in  Level 2: the cellar"]]);
    expect(written("Notes: she said  quietly: no")).toStrictEqual([["Notes", "she said  quietly: no"]]);
  });

  test("an indented pair is read, and the spaces around its value are not part of it", () => {
    expect(pairs("  Grit:   7 / 9   ")).toStrictEqual([{ key: "Grit", value: "7 / 9", at: 10 }]);
  });

  test("a second pair after a wider gap is found at its own place, whatever the spaces after its colon", () => {
    expect(pairs("Grit: 7/9    Wounds:   4/9")).toStrictEqual([
      { key: "Grit", value: "7/9", at: 6 },
      { key: "Wounds", value: "4/9", at: 23 },
    ]);
  });

  test("small words between two pairs stay with the first pair", () => {
    expect(written("Grit: 7/9  winded  Wounds: 4/9")).toStrictEqual([
      ["Grit", "7/9  winded"],
      ["Wounds", "4/9"],
    ]);
  });

  // The design: two or more spaces before another "Key: " start a new pair. A key has one space between its words,
  // so the word between the two gaps is no part of the next key: it stays with the pair before it.
  test("a capital word between two pairs on a line is not lost", () => {
    expect(written("Grit: 7/9  Winded  Wounds: 4/9")).toStrictEqual([
      ["Grit", "7/9  Winded"],
      ["Wounds", "4/9"],
    ]);
  });

  // Only \r\n, \r and \n end a line. A line that holds U+2028 is still one line with its pair.
  test("a soft line break inside a value does not hide the line", () => {
    expect(written(`Notes: first${SOFT_BREAK}second`).map(([key]) => key)).toStrictEqual(["Notes"]);
  });

  test("a line named in other capitals than the pack's is just another line", () => {
    const sheet = read("GRIT: 7/9\nDeck damage: [x][ ]");
    expect(sheet.trackers.find((t) => t.id === "grit")).toStrictEqual({ ...GRIT, kind: "none", of: "pool" });
    expect(sheet.trackers.some((t) => t.id === "deckDamage")).toBe(false);
    expect(sheet.rest).toStrictEqual([
      { name: "GRIT", value: "7/9" },
      { name: "Deck damage", value: "[x][ ]" },
    ]);
  });
});

describe("labels inside tags and slots", () => {
  test("a tags line keeps a label of its own after a gap", () => {
    expect(written("Truths: Motto: never pay twice;  Trouble: the lock guild wants her boat")).toStrictEqual([["Truths", "Motto: never pay twice;  Trouble: the lock guild wants her boat"]]);
  });

  test("a tracker, a rating group or a list of the pack after a gap ends a tags line", () => {
    expect(written("Truths: Ferry Pilot; Owes People   Luck: 3")).toStrictEqual([
      ["Truths", "Ferry Pilot; Owes People"],
      ["Luck", "3"],
    ]);
    expect(written("Truths: Old Sailor  Traits: Brawn 2")).toStrictEqual([
      ["Truths", "Old Sailor"],
      ["Traits", "Brawn 2"],
    ]);
    expect(written("Truths: Old Sailor  Gear: rope")).toStrictEqual([
      ["Truths", "Old Sailor"],
      ["Gear", "rope"],
    ]);
  });

  test("a line of the pack whose name is two words ends a tags line too", () => {
    expect(written("Truths: Old Sailor; Debts   Deck Damage: [x][ ]")).toStrictEqual([
      ["Truths", "Old Sailor; Debts"],
      ["Deck Damage", "[x][ ]"],
    ]);
  });

  test("capital words before a pack line stay in the tags, and the pack line still ends them", () => {
    expect(written("Truths: Old Sailor  Bad Debts  Luck: 3")).toStrictEqual([
      ["Truths", "Old Sailor  Bad Debts"],
      ["Luck", "3"],
    ]);
  });

  test("a slots line keeps a label of its own after a gap", () => {
    expect(written("Scars: Light (2): Cut;  Deep: Gash")).toStrictEqual([["Scars", "Light (2): Cut;  Deep: Gash"]]);
  });

  test("a tracker, a rating group or a list of the pack after a gap ends a slots line", () => {
    expect(written("Scars: Light (2): Cut  Grit: 7/9")).toStrictEqual([
      ["Scars", "Light (2): Cut"],
      ["Grit", "7/9"],
    ]);
    expect(written("Scars: Light (2): Cut  Traits: Brawn 2")).toStrictEqual([
      ["Scars", "Light (2): Cut"],
      ["Traits", "Brawn 2"],
    ]);
    expect(written("Scars: Light (2): Cut;  Deep (4): Gash   Gear: rope")).toStrictEqual([
      ["Scars", "Light (2): Cut;  Deep (4): Gash"],
      ["Gear", "rope"],
    ]);
  });

  test("a pack line still ends the tags after a label that stayed in them", () => {
    expect(written("Truths: Old Sailor;  Trouble: Debts   Luck: 3")).toStrictEqual([
      ["Truths", "Old Sailor;  Trouble: Debts"],
      ["Luck", "3"],
    ]);
  });

  test("a label in other capitals than the pack's line stays in the tags", () => {
    expect(written("Truths: Old Sailor;  GRIT: all gone")).toStrictEqual([["Truths", "Old Sailor;  GRIT: all gone"]]);
  });

  test("tags that follow another pair on the line keep their labels too", () => {
    expect(written("Grit: 7/9  Truths: Old Sailor;  Trouble: Debts")).toStrictEqual([
      ["Grit", "7/9"],
      ["Truths", "Old Sailor;  Trouble: Debts"],
    ]);
  });

  test("after a list or a number, any label after a gap starts a pair", () => {
    expect(written("Gear: rope  Label: x")).toStrictEqual([
      ["Gear", "rope"],
      ["Label", "x"],
    ]);
  });

  test("for a pack that does not name the line as tags, the label after the gap is a pair", () => {
    expect(written("Truths: Motto: never pay twice;  Trouble: debts", NO_SHEET)).toStrictEqual([
      ["Truths", "Motto: never pay twice;"],
      ["Trouble", "debts"],
    ]);
  });
});

describe("where each value stands in the file", () => {
  const found = (md: string) => pairs(md).map((p) => md.slice(p.at, p.at + p.value.length));
  const values = (md: string) => pairs(md).map((p) => p.value);

  /** Where the reader says the value of this pair stands, for the one line of the file that starts like this. */
  const placeOf = (md: string, key: string, value: string) => pairs(md).filter((p) => p.key === key && p.value === value).map((p) => p.at);

  test("the party has 52 pairs, and each value is found at its place", () => {
    // Counted by hand: 1 above the first heading, 17 for Mirela, 15 for Tobin, 14 for Oksa, 4 for Quill, 1 for Pepper.
    expect(pairs(TALES_PARTY)).toHaveLength(52);
    expect(found(TALES_PARTY)).toStrictEqual(values(TALES_PARTY));
  });

  test("with Windows or old Mac line ends and a BOM the same pairs are read, and each value is found at its place", () => {
    for (const [name, md] of Object.entries(SAVED)) {
      expect(written(md), name).toStrictEqual(written(TALES_PARTY));
      expect(found(md), name).toStrictEqual(values(md));
    }
  });

  test("the places are the ones a search of the file finds, however the file was saved", () => {
    for (const [name, md] of Object.entries({ plain: TALES_PARTY, ...SAVED })) {
      // The first pair of a line, the second pair of a line, the third pair of a line, and a key of two words.
      expect(placeOf(md, "Grit", "7/9"), name).toStrictEqual([md.indexOf("Grit: 7/9  Wounds: 4/9") + 6]);
      expect(placeOf(md, "Wounds", "4/9"), name).toStrictEqual([md.indexOf("Grit: 7/9  Wounds: 4/9") + 19]);
      expect(placeOf(md, "Coin", "125000"), name).toStrictEqual([md.indexOf("Coin: 125000") + 6]);
      expect(placeOf(md, "Deck Damage", "[x] [ ] [X] [ ]  scorched"), name).toStrictEqual([md.indexOf("[x] [ ] [X] [ ]  scorched")]);
      expect(placeOf(md, "Grit", "3/4"), name).toStrictEqual([md.lastIndexOf("3/4")]);
    }
  });

  test("a BOM and Windows line ends move the places on, and are not part of a key or a value", () => {
    expect(pairs(BOM + "Grit: 7/9  Wounds: 4/9\r\nLuck: 3\r\n")).toStrictEqual([
      { key: "Grit", value: "7/9", at: 7 },
      { key: "Wounds", value: "4/9", at: 20 },
      { key: "Luck", value: "3", at: 31 },
    ]);
  });

  test("the places inside one character's block are places in the whole file", () => {
    const md = SAVED["a BOM and Windows line ends"];
    const block = pairsOf(blockOf(md, "Tobin"), TALES_SHEET);
    expect(block.map((p) => p.key)).toContain("Deck Damage");
    for (const p of block) expect(md.slice(p.at, p.at + p.value.length)).toBe(p.value);
  });
});

describe("a pool", () => {
  test("is written current/maximum", () => {
    expect(readPairValue("13/15")).toStrictEqual({ first: 13, second: 15, firstLength: 2 });
  });

  test("may stand below zero", () => {
    expect(readPairValue("-3/12")).toStrictEqual({ first: -3, second: 12, firstLength: 2 });
  });

  test("may have spaces around the slash and words after the numbers", () => {
    expect(readPairValue("0 / 15")).toStrictEqual({ first: 0, second: 15, firstLength: 1 });
    expect(readPairValue("9/15 (winded)")).toStrictEqual({ first: 9, second: 15, firstLength: 1 });
  });

  test("words, blanks or a single number are not a pool", () => {
    for (const value of ["lots", "_/_", "13", "/15", ""]) expect(readPairValue(value), value).toBeNull();
  });

  test("is shown with its name, its label and its place on the box", () => {
    expect(tracker("Grit: 7/9", "grit")).toStrictEqual({ ...GRIT, kind: "pool", current: 7, max: 9 });
  });

  test("below zero, with spaces around the slash and words after it, is shown on the sheet as written", () => {
    expect(tracker("Grit: -3 / 12 (out cold)", "grit")).toStrictEqual({ ...GRIT, kind: "pool", current: -3, max: 12 });
  });

  test("written above its maximum is shown as written", () => {
    expect(tracker("Grit: 12/9", "grit")).toStrictEqual({ ...GRIT, kind: "pool", current: 12, max: 9 });
  });

  test("is shown as low at or under the share of its maximum that the pack names, and not above it", () => {
    const sheet = sheetSchema.parse({
      trackers: [
        { id: "grit", line: "Grit", kind: "pool", lowAt: 0.34 },
        { id: "nerve", line: "Nerve", kind: "pool", lowAt: 0.5 },
      ],
      ratings: [],
      lists: [],
    });
    const grit = { id: "grit", name: "Grit", kind: "pool" };
    expect(tracker("Grit: 5/15", "grit", sheet)).toStrictEqual({ ...grit, current: 5, max: 15, low: true });
    expect(tracker("Grit: 6/15", "grit", sheet)).toStrictEqual({ ...grit, current: 6, max: 15 });
    expect(tracker("Grit: 0/15", "grit", sheet)).toStrictEqual({ ...grit, current: 0, max: 15, low: true });
    expect(tracker("Grit: -2/15", "grit", sheet)).toStrictEqual({ ...grit, current: -2, max: 15, low: true });
    expect(tracker("Grit: 15/15", "grit", sheet)).toStrictEqual({ ...grit, current: 15, max: 15 });
    // Exactly at the share is low.
    expect(tracker("Nerve: 5/10", "nerve", sheet)).toStrictEqual({ id: "nerve", name: "Nerve", kind: "pool", current: 5, max: 10, low: true });
    expect(tracker("Nerve: 6/10", "nerve", sheet)).toStrictEqual({ id: "nerve", name: "Nerve", kind: "pool", current: 6, max: 10 });
  });

  test("of a pack that names no such share is never shown as low", () => {
    expect(tracker("Grit: 0/9", "grit")).toStrictEqual({ ...GRIT, kind: "pool", current: 0, max: 9 });
  });
});

describe("a counter", () => {
  test("is one whole number, which may stand below zero", () => {
    expect(readCounterValue("3")).toStrictEqual({ value: 3, length: 1 });
    expect(readCounterValue("-3")).toStrictEqual({ value: -3, length: 2 });
    expect(tracker("Coin: -40 (owed)", "coin")).toStrictEqual({ ...COIN, kind: "counter", value: -40 });
  });

  test("may have words or a currency sign after the number", () => {
    expect(readCounterValue("3 (refresh 3)")).toStrictEqual({ value: 3, length: 1 });
    expect(readCounterValue("4200¥")).toStrictEqual({ value: 4200, length: 4 });
  });

  test("a number with a comma, a point, a slash or a gap in it is not read as a counter", () => {
    for (const value of ["12,500¥", "4,200", "1.5", "6/23", "4 200", "lots", ""]) expect(readCounterValue(value), value).toBeNull();
  });

  test("a counter line with such a number shows a dash and keeps the text as written", () => {
    for (const value of ["12,500¥", "1.5", "6/23", "4 200"]) expect(tracker(`Coin: ${value}`, "coin"), value).toStrictEqual({ ...COIN, kind: "none", of: "counter", written: value });
  });

  test("shows the second number from the pack's bracket word beside it", () => {
    expect(tracker("Luck: 3 (refresh 2)", "luck")).toStrictEqual({ ...LUCK, kind: "counter", value: 3, aside: { word: "refresh", value: 2 } });
  });

  test("without the bracket, with another word in it, or for a counter whose pack names no such word, has nothing beside it", () => {
    expect(tracker("Luck: 3", "luck")).toStrictEqual({ ...LUCK, kind: "counter", value: 3 });
    expect(tracker("Luck: 3 (spent 2)", "luck")).toStrictEqual({ ...LUCK, kind: "counter", value: 3 });
    expect(tracker("Coin: 3 (refresh 2)", "coin")).toStrictEqual({ ...COIN, kind: "counter", value: 3 });
  });

  test("the number in the bracket alone is no counter", () => {
    expect(tracker("Luck: (refresh 3)", "luck")).toStrictEqual({ ...LUCK, kind: "none", of: "counter", written: "(refresh 3)" });
  });

  test("that the Game Master keeps is read like any other, and says who keeps it", () => {
    expect(tracker("Heat: 11", "heat")).toStrictEqual({ ...HEAT, kind: "counter", value: 11 });
  });
});

describe("counted boxes", () => {
  test("are written filled/size and drawn in the pack's rows", () => {
    expect(tracker("Wounds: 2/11", "wounds")).toStrictEqual({ ...WOUNDS, kind: "boxes", mode: "count", filled: 2, size: 11, group: 3 });
  });

  test("a number written above the size is shown as written", () => {
    expect(tracker("Strain: 13/11", "strain")).toStrictEqual({ ...STRAIN, kind: "boxes", mode: "count", filled: 13, size: 11 });
  });

  test("a number below zero cannot be read, and the text is kept as written", () => {
    expect(tracker("Wounds: -1/11", "wounds")).toStrictEqual({ ...WOUNDS, kind: "none", of: "boxes", written: "-1/11" });
  });

  test("boxes written in the other way than the pack's cannot be read, and the text is kept as written", () => {
    expect(tracker("Wounds: [x][ ][ ]", "wounds")).toStrictEqual({ ...WOUNDS, kind: "none", of: "boxes", written: "[x][ ][ ]" });
    expect(tracker("Dread: 2/5", "dread")).toStrictEqual({ ...DREAD, kind: "none", of: "boxes", written: "2/5" });
  });
});

describe("ticked boxes", () => {
  test("are one box each, an x for a ticked one", () => {
    expect(readTickedValue("[x][ ][ ]")?.ticked).toStrictEqual([true, false, false]);
  });

  test("a capital X counts as ticked", () => {
    expect(readTickedValue("[X][ ]")?.ticked).toStrictEqual([true, false]);
  });

  test("may have spaces or tabs between the boxes", () => {
    expect(readTickedValue("[x] [ ]\t[x]  [ ]")?.ticked).toStrictEqual([true, false, true, false]);
  });

  test("come with where each box's inner character stands", () => {
    expect(readTickedValue("[x][ ] [X]")).toStrictEqual({ ticked: [true, false, true], at: [1, 4, 8] });
  });

  test("may be one box or 24, but 25 are too many to read", () => {
    expect(readTickedValue("[ ]")?.ticked).toStrictEqual([false]);
    expect(readTickedValue("[x]".repeat(24))?.ticked).toStrictEqual(Array.from({ length: 24 }, () => true));
    expect(readTickedValue("[x]".repeat(25))).toBeNull();
    expect(readTickedValue("[ ] ".repeat(25).trim())).toBeNull();
  });

  test("no box at all, words before the first box, or a box with something else in it cannot be read", () => {
    for (const value of ["", "none", "note [x][ ]", "[x][-][ ]", "[x][]", "[ x ]"]) expect(readTickedValue(value), value).toBeNull();
  });

  test("may be followed by a note without a square bracket", () => {
    expect(readTickedValue("[x][ ]  scorched")?.ticked).toStrictEqual([true, false]);
  });

  test("a square bracket anywhere after the boxes makes the line unreadable", () => {
    expect(readTickedValue("[x][ ] see [2]")).toBeNull();
    expect(readTickedValue("[x][ ] and one more [ ]")).toBeNull();
    expect(readTickedValue("[x][ ] half [")).toBeNull();
    expect(tracker("Dread: [x][ ] see [2]", "dread")).toStrictEqual({ ...DREAD, kind: "none", of: "boxes", written: "[x][ ] see [2]" });
  });

  test("say what each box is worth when the pack asks for that, and nothing otherwise", () => {
    expect(tracker("Dread: [x][ ][ ]", "dread")).toStrictEqual({ ...DREAD, kind: "boxes", mode: "ticked", ticked: [true, false, false], values: [1, 2, 3] });
    expect(tracker("Deck Damage: [x][ ]", "deckDamage")).toStrictEqual({ ...DECK, kind: "boxes", mode: "ticked", ticked: [true, false] });
  });
});

describe("slots", () => {
  const slots = (value: string) => readSlots(value, "recovering");

  test("are split at semicolons, each a name, a number in brackets and a text", () => {
    expect(slots("Light (2): Split Lip; Deep (4): Gash")).toStrictEqual([
      { name: "Light", value: 2, text: "Split Lip" },
      { name: "Deep", value: 4, text: "Gash" },
    ]);
  });

  test("the bracket may hold a restriction after the number", () => {
    expect(slots("Deep (4, body): Gash")).toStrictEqual([{ name: "Deep", value: 4, restriction: "body", text: "Gash" }]);
  });

  test("the bracket may be left out", () => {
    expect(slots("Light: Split Lip")).toStrictEqual([{ name: "Light", text: "Split Lip" }]);
  });

  test("a dash or nothing is an empty slot", () => {
    expect(slots("Light (2): -; Deep (4):; Lasting (6)")).toStrictEqual([
      { name: "Light", value: 2, text: "" },
      { name: "Deep", value: 4, text: "" },
      { name: "Lasting", value: 6, text: "" },
    ]);
  });

  test("an empty slot may still carry a count or the mark", () => {
    expect(slots("Light (2): - [1]; Deep (4): (recovering)")).toStrictEqual([
      { name: "Light", value: 2, text: "", count: 1 },
      { name: "Deep", value: 4, text: "", marked: true },
    ]);
  });

  test("nothing between two semicolons, or after the last one, is no slot", () => {
    expect(slots("Light (2): Cut;; Deep (4): Gash;")).toStrictEqual([
      { name: "Light", value: 2, text: "Cut" },
      { name: "Deep", value: 4, text: "Gash" },
    ]);
  });

  test("a number in square brackets at the end is a count", () => {
    expect(slots("Light (2): Split Lip [1]")).toStrictEqual([{ name: "Light", value: 2, text: "Split Lip", count: 1 }]);
  });

  test("the pack's mark word in brackets at the end marks the slot, in any capitals", () => {
    expect(slots("Light (2): Split Lip (recovering)")).toStrictEqual([{ name: "Light", value: 2, text: "Split Lip", marked: true }]);
    expect(slots("Light (2): Split Lip (RECOVERING)")).toStrictEqual([{ name: "Light", value: 2, text: "Split Lip", marked: true }]);
  });

  test("a count and then the mark are both taken", () => {
    expect(slots("Light (2): Split Lip [1] (recovering)")).toStrictEqual([{ name: "Light", value: 2, text: "Split Lip", count: 1, marked: true }]);
  });

  test("the mark and then a count are both taken", () => {
    expect(slots("Light (2): Split Lip (recovering) [1]")).toStrictEqual([{ name: "Light", value: 2, text: "Split Lip", count: 1, marked: true }]);
  });

  test("another word in brackets, the mark word without brackets, or the word of a pack without a mark, is part of the text", () => {
    expect(slots("Light (2): Split Lip (stitched)")).toStrictEqual([{ name: "Light", value: 2, text: "Split Lip (stitched)" }]);
    expect(slots("Light (2): Split Lip (still recovering)")).toStrictEqual([{ name: "Light", value: 2, text: "Split Lip (still recovering)" }]);
    expect(slots("Light (2): slowly recovering")).toStrictEqual([{ name: "Light", value: 2, text: "slowly recovering" }]);
    expect(readSlots("Light (2): Split Lip (recovering)", undefined)).toStrictEqual([{ name: "Light", value: 2, text: "Split Lip (recovering)" }]);
  });

  test("the text may hold a colon of its own", () => {
    expect(slots("Light (2): Curse: the long one")).toStrictEqual([{ name: "Light", value: 2, text: "Curse: the long one" }]);
  });
});

describe("tags", () => {
  test("are split at semicolons, labels and colons staying in the text", () => {
    expect(readTags("Ferry Pilot Without a Ferry; Motto: never pay twice")).toStrictEqual([{ text: "Ferry Pilot Without a Ferry" }, { text: "Motto: never pay twice" }]);
  });

  test("nothing between two semicolons, or after the last one, is no tag", () => {
    expect(readTags("Old Sailor;; Debts;")).toStrictEqual([{ text: "Old Sailor" }, { text: "Debts" }]);
  });

  test("a number in square brackets at the end is a count, for each tag by itself", () => {
    expect(readTags("Owes the Wrong People [2]")).toStrictEqual([{ text: "Owes the Wrong People", count: 2 }]);
    expect(readTags("Old Sailor [1]; Debts; Never Lies [3]")).toStrictEqual([{ text: "Old Sailor", count: 1 }, { text: "Debts" }, { text: "Never Lies", count: 3 }]);
  });

  test("a number in round brackets at the end is not a count", () => {
    expect(readTags("Owes the Wrong People (2)")).toStrictEqual([{ text: "Owes the Wrong People (2)" }]);
  });

  test("a number in square brackets in the middle stays in the text", () => {
    expect(readTags("Owes [3] crowns to Voss")).toStrictEqual([{ text: "Owes [3] crowns to Voss" }]);
  });
});

describe("a line written twice", () => {
  test("the last line of a pool decides", () => {
    expect(tracker("Grit: 7/9\nNotes: hurt\nGrit: 6/9", "grit")).toStrictEqual({ ...GRIT, kind: "pool", current: 6, max: 9 });
  });

  test("the last line of a pool decides even when it cannot be read", () => {
    expect(tracker("Grit: 7/9\nGrit: lots", "grit")).toStrictEqual({ ...GRIT, kind: "none", of: "pool", written: "lots" });
  });

  test("the last line of a counter and of boxes decides", () => {
    const sheet = read("Luck: 3\nWounds: 2/9\nDread: [x][ ]\nLuck: 1\nWounds: 5/9\nDread: [x][x][ ]");
    expect(sheet.trackers.find((t) => t.id === "luck")).toStrictEqual({ ...LUCK, kind: "counter", value: 1 });
    expect(sheet.trackers.find((t) => t.id === "wounds")).toStrictEqual({ ...WOUNDS, kind: "boxes", mode: "count", filled: 5, size: 9, group: 3 });
    expect(sheet.trackers.find((t) => t.id === "dread")).toStrictEqual({ ...DREAD, kind: "boxes", mode: "ticked", ticked: [true, true, false], values: [1, 2, 3] });
  });

  test("the last line of a counter and of boxes decides even when it cannot be read, and the earlier one is shown nowhere", () => {
    const sheet = read("Luck: 3\nWounds: 2/9\nDread: [x][ ]\nLuck: lots\nWounds: some\nDread: gone");
    expect(sheet.trackers.find((t) => t.id === "luck")).toStrictEqual({ ...LUCK, kind: "none", of: "counter", written: "lots" });
    expect(sheet.trackers.find((t) => t.id === "wounds")).toStrictEqual({ ...WOUNDS, kind: "none", of: "boxes", written: "some" });
    expect(sheet.trackers.find((t) => t.id === "dread")).toStrictEqual({ ...DREAD, kind: "none", of: "boxes", written: "gone" });
    expect(sheet.penalties).toStrictEqual([{ name: "Hurt", value: 0 }]);
    expect(sheet.rest).toStrictEqual([]);
  });

  test("the last line of a rating group decides", () => {
    expect(read("Traits: Brawn 2\nTraits: Brawn 3 Wits 1").ratings).toStrictEqual([
      {
        id: "traits",
        name: "Traits",
        show: "plain",
        values: [
          { name: "Brawn", value: 3 },
          { name: "Wits", value: 1 },
        ],
      },
    ]);
  });

  test("the last line of a rating group decides even when it has no number", () => {
    const sheet = read("Notes: before\nTraits: Brawn 2\nTraits: Brawn _\nNotes: after");
    expect(sheet.ratings).toStrictEqual([]);
    expect(sheet.rest).toStrictEqual([
      { name: "Notes", value: "before" },
      { name: "Traits", value: "Brawn _" },
      { name: "Notes", value: "after" },
    ]);
  });

  test("a later rating line with numbers decides over an earlier one without", () => {
    const sheet = read("Traits: Brawn _\nTraits: Brawn 2");
    expect(sheet.ratings).toStrictEqual([{ id: "traits", name: "Traits", show: "plain", values: [{ name: "Brawn", value: 2 }] }]);
  });

  test("tags gather every line of theirs, in order", () => {
    expect(tracker("Truths: Old Sailor; Debts [1]\nGrit: 7/9\nTruths: Never Lies", "truths")).toStrictEqual({ ...TRUTHS, kind: "tags", tags: [{ text: "Old Sailor" }, { text: "Debts", count: 1 }, { text: "Never Lies" }] });
  });

  test("slots gather every line of theirs, in order", () => {
    expect(tracker("Scars: Light (2): Cut\nScars: Deep (4): -", "scars")).toStrictEqual({
      ...SCARS,
      kind: "slots",
      mark: "recovering",
      slots: [
        { name: "Light", value: 2, text: "Cut" },
        { name: "Deep", value: 4, text: "" },
      ],
    });
  });

  test("a list gathers every line of its own, in order", () => {
    expect(read("Gear: rope, hook\nGrit: 7/9\nGear: lantern").lists).toStrictEqual([{ name: "Gear", items: ["rope", "hook", "lantern"] }]);
  });
});

describe("a line that is missing", () => {
  test("a tracker without its line shows a dash and has no text as written", () => {
    const sheet = read("Grit: 7/9");
    expect(sheet.trackers.find((t) => t.id === "dread")).toStrictEqual({ ...DREAD, kind: "none", of: "boxes" });
    expect(sheet.trackers.find((t) => t.id === "scars")).toStrictEqual({ ...SCARS, kind: "none", of: "slots" });
    expect(sheet.trackers.find((t) => t.id === "truths")).toStrictEqual({ ...TRUTHS, kind: "none", of: "tags" });
  });

  test("an optional tracker without its line is left out", () => {
    expect(read("Grit: 7/9").trackers.map((t) => t.id)).toStrictEqual(WITHOUT_DECK);
  });

  test("an optional tracker with its line is shown in the pack's place, whatever the order on the sheet", () => {
    expect(read("Truths: Old Sailor\nDeck Damage: [ ][ ]\nGrit: 7/9").trackers.map((t) => t.id)).toStrictEqual(["grit", "luck", "coin", "wounds", "strain", "dread", "deckDamage", "heat", "scars", "truths"]);
  });

  test("the blank form of a tracker carries its name, its label and its place on the box", () => {
    expect(blankTracker(TALES_SHEET.trackers[0])).toStrictEqual({ ...GRIT, kind: "none", of: "pool" });
    expect(blankTracker(TALES_SHEET.trackers[7])).toStrictEqual({ ...HEAT, kind: "none", of: "counter" });
  });

  test("an optional tracker whose line is there and cannot be read is not left out: a dash, with the text as written", () => {
    const sheet = read("Deck Damage: fried");
    expect(sheet.trackers.find((t) => t.id === "deckDamage")).toStrictEqual({ ...DECK, kind: "none", of: "boxes", written: "fried" });
    expect(sheet.trackers.map((t) => t.id)).toStrictEqual(["grit", "luck", "coin", "wounds", "strain", "dread", "deckDamage", "heat", "scars", "truths"]);
  });

  test("a line with nothing after its colon is there: its text as written is empty, which is not the same as no line", () => {
    const sheet = read("Grit:\nLuck: \nDeck Damage:");
    expect(sheet.trackers.find((t) => t.id === "grit")).toStrictEqual({ ...GRIT, kind: "none", of: "pool", written: "" });
    expect(sheet.trackers.find((t) => t.id === "luck")).toStrictEqual({ ...LUCK, kind: "none", of: "counter", written: "" });
    expect(sheet.trackers.find((t) => t.id === "deckDamage")).toStrictEqual({ ...DECK, kind: "none", of: "boxes", written: "" });
  });
});

describe("rating groups", () => {
  const words = (value: string) => readRatings(value, {});
  const list = (value: string) => readRatings(value, { split: "list" });
  const decimal = (value: string) => readRatings(value, { split: "list", decimals: true });

  test("names and numbers follow each other", () => {
    expect(words("Brawn 2 Wits 0 Nerve 1")).toStrictEqual([
      { name: "Brawn", value: 2 },
      { name: "Wits", value: 0 },
      { name: "Nerve", value: 1 },
    ]);
  });

  test("a note in round brackets is dropped", () => {
    expect(words("Nerve 1 (2 on the water) Charm 0")).toStrictEqual([
      { name: "Nerve", value: 1 },
      { name: "Charm", value: 0 },
    ]);
  });

  test("a note between a name and its number is dropped too", () => {
    expect(words("Nerve (cold) 1 Charm 0")).toStrictEqual([
      { name: "Nerve", value: 1 },
      { name: "Charm", value: 0 },
    ]);
  });

  // The design: notes in round brackets are dropped, and a name may be several words. No run of spaces is left
  // where the note stood.
  test("a note between the words of a name leaves the name with single spaces", () => {
    expect(list("Fixing (engines) Things 2")).toStrictEqual([{ name: "Fixing Things", value: 2 }]);
  });

  test("a name may be several words, with hyphens and apostrophes", () => {
    expect(list("Boat Handling 3, Night-Walking 1, Liar's Dice 1")).toStrictEqual([
      { name: "Boat Handling", value: 3 },
      { name: "Night-Walking", value: 1 },
      { name: "Liar's Dice", value: 1 },
    ]);
  });

  test("a number may carry a plus or a hyphen as its minus", () => {
    expect(words("Charm +1 Nerve -1")).toStrictEqual([
      { name: "Charm", value: 1 },
      { name: "Nerve", value: -1 },
    ]);
  });

  test("a number may carry the real minus sign", () => {
    expect(words(`Wits ${MINUS}1`)).toStrictEqual([{ name: "Wits", value: -1 }]);
  });

  test("a number may have any number of digits", () => {
    expect(words("Brawn 1203 Wits 12")).toStrictEqual([
      { name: "Brawn", value: 1203 },
      { name: "Wits", value: 12 },
    ]);
  });

  test("a number with a decimal point is read when the group has decimals", () => {
    expect(decimal("Reflex 1.5, Sixth Sense 0.25, Iron Gut 2")).toStrictEqual([
      { name: "Reflex", value: 1.5 },
      { name: "Sixth Sense", value: 0.25 },
      { name: "Iron Gut", value: 2 },
    ]);
  });

  test("decimals are read in a group of words too, also below zero with either minus sign", () => {
    expect(readRatings(`Reflex 1.5 Sixth Sense -0.25 Iron Gut ${MINUS}2.5`, { decimals: true })).toStrictEqual([
      { name: "Reflex", value: 1.5 },
      { name: "Sixth Sense", value: -0.25 },
      { name: "Iron Gut", value: -2.5 },
    ]);
  });

  test("a decimal point is not read as a decimal in a group without decimals, and the next rating is still read", () => {
    for (const values of [list("Reflex 1.5, Sums 2"), words("Reflex 1.5 Sums 2")]) {
      expect(values).toContainEqual({ name: "Sums", value: 2 });
      // Whatever becomes of Reflex, it is not shown as 1.5, as 5 or as 15, and nothing else appears.
      expect(values.filter((v) => v.name !== "Sums" && !(v.name === "Reflex" && v.value === 1))).toStrictEqual([]);
    }
  });

  test("dice after a number leave the number", () => {
    expect(words("Brawl 2d6 Aim 1")).toStrictEqual([
      { name: "Brawl", value: 2 },
      { name: "Aim", value: 1 },
    ]);
    expect(list("Brawl 2d6, Aim 1")).toStrictEqual([
      { name: "Brawl", value: 2 },
      { name: "Aim", value: 1 },
    ]);
  });

  test("a number pair gives nothing, with or without a name before it", () => {
    expect(words("13/15")).toStrictEqual([]);
    expect(words("Grit 13/15")).toStrictEqual([]);
    expect(words("Grit -3/15")).toStrictEqual([]);
  });

  test("a number pair in one part of a list gives nothing, and the other parts are read", () => {
    expect(list("Sums 1/2, Hauling 2")).toStrictEqual([{ name: "Hauling", value: 2 }]);
  });

  test("a decimal number before a slash gives nothing in a group with decimals", () => {
    expect(decimal("Reflex 1.5/2")).toStrictEqual([]);
    expect(decimal("Reflex 1.55/2")).toStrictEqual([]);
    expect(readRatings("Reflex 1.5/2 Iron Gut 2", { decimals: true })).toStrictEqual([{ name: "Iron Gut", value: 2 }]);
  });

  test("a list has one rating per comma or semicolon part", () => {
    expect(list("Hauling 2, Brawling 3; Sums 1")).toStrictEqual([
      { name: "Hauling", value: 2 },
      { name: "Brawling", value: 3 },
      { name: "Sums", value: 1 },
    ]);
  });

  test("in a list only the first name and number of a part count", () => {
    expect(list("Scribe 3 since year 1203, Sums 1")).toStrictEqual([
      { name: "Scribe", value: 3 },
      { name: "Sums", value: 1 },
    ]);
  });

  test("in a list a comma inside a note makes no part, and a part without a number is skipped", () => {
    expect(list("Fixing Things 2 (pumps 3, engines 4), <skill rank>, Sums 1")).toStrictEqual([
      { name: "Fixing Things", value: 2 },
      { name: "Sums", value: 1 },
    ]);
  });

  test("a group is shown plain unless the pack says signed", () => {
    const signed = sheetSchema.parse({ trackers: [], ratings: [{ id: "traits", line: "Traits", show: "signed" }, { id: "skills", line: "Skills", split: "list" }], lists: [] });
    expect(read("Traits: Brawn 2\nSkills: Sums 1", signed).ratings).toStrictEqual([
      { id: "traits", name: "Traits", show: "signed", values: [{ name: "Brawn", value: 2 }] },
      { id: "skills", name: "Skills", show: "plain", values: [{ name: "Sums", value: 1 }] },
    ]);
  });

  test("a rating line without any number is no group and is shown with the other lines as written", () => {
    const sheet = read("Traits: Brawn _ Wits _\nSkills: Sums 1");
    expect(sheet.ratings.map((g) => g.id)).toStrictEqual(["skills"]);
    expect(sheet.rest).toStrictEqual([{ name: "Traits", value: "Brawn _ Wits _" }]);
  });
});

describe("lists and the other lines", () => {
  test("a list is split at commas", () => {
    expect(readList("rope, boat hook, tin lantern")).toStrictEqual(["rope", "boat hook", "tin lantern"]);
  });

  test("a comma inside round brackets does not split", () => {
    expect(readList("rope (30 paces, tarred), boat hook")).toStrictEqual(["rope (30 paces, tarred)", "boat hook"]);
  });

  test("when the line has a semicolon, only semicolons split", () => {
    expect(readList("deck (third-hand); picks, bent")).toStrictEqual(["deck (third-hand)", "picks, bent"]);
  });

  test("nothing between two commas or two semicolons is no item", () => {
    expect(readList("rope,, hook,")).toStrictEqual(["rope", "hook"]);
    expect(readList("rope;; hook;")).toStrictEqual(["rope", "hook"]);
  });

  // The design: ";" splits when present, otherwise "," outside round brackets. A semicolon inside round brackets is
  // part of its item, so it does not switch the splitting: "rope (tarred; 30 paces)" and "hook".
  test("a semicolon inside round brackets does not turn a list of two things into one", () => {
    expect(readList("rope (tarred; 30 paces), hook")).toStrictEqual(["rope (tarred; 30 paces)", "hook"]);
    expect(readList("rope (tarred; 30 paces); hook, line")).toStrictEqual(["rope (tarred; 30 paces)", "hook, line"]);
  });

  test("an empty list is left out, and the others come in the pack's order", () => {
    expect(read("Contacts: Pip\nGear: rope").lists.map((l) => l.name)).toStrictEqual(["Gear", "Contacts"]);
    expect(read("Contacts: Pip\nGear:").lists).toStrictEqual([{ name: "Contacts", items: ["Pip"] }]);
    expect(read("Gear: , ,").lists).toStrictEqual([]);
  });

  test("every line the pack does not name is kept, in sheet order, repeats and all", () => {
    expect(read("Notes: first\nGrit: 7/9  Mood: grim\nNotes: second\nNotes: first").rest).toStrictEqual([
      { name: "Notes", value: "first" },
      { name: "Mood", value: "grim" },
      { name: "Notes", value: "second" },
      { name: "Notes", value: "first" },
    ]);
  });

  test("a line the pack names is not among the other lines, readable or not", () => {
    expect(read("Grit: lots\nLuck: 3\nGear: rope\nTruths: Old Sailor\nScars: Light (2): -").rest).toStrictEqual([]);
  });
});

describe("penalties", () => {
  const TWO_NAMES = sheetSchema.parse({
    trackers: [
      { id: "body", line: "Body", kind: "boxes", mode: "count", penalty: { name: "Pain", every: 3 } },
      { id: "mind", line: "Mind", kind: "boxes", mode: "count", penalty: { name: "Fog", every: 2 } },
      { id: "soul", line: "Soul", kind: "boxes", mode: "count", penalty: { name: "Pain", every: 4 } },
      { id: "armour", line: "Armour", kind: "boxes", mode: "count" },
    ],
    ratings: [],
    lists: [],
  });

  test("two tracks of one penalty name give one penalty", () => {
    expect(read("Wounds: 4/9\nStrain: 3/6").penalties).toStrictEqual([{ name: "Hurt", value: -2 }]);
  });

  test("each track is counted by itself, not the boxes of all tracks together", () => {
    expect(read("Wounds: 2/9\nStrain: 2/6").penalties).toStrictEqual([{ name: "Hurt", value: 0 }]);
  });

  test("a penalty is a plain zero when no box is filled or the tracks have no lines", () => {
    expect(read("Wounds: 0/9\nStrain: 0/6").penalties).toStrictEqual([{ name: "Hurt", value: 0 }]);
    expect(read("Grit: 7/9").penalties).toStrictEqual([{ name: "Hurt", value: 0 }]);
  });

  test("a penalty whose only track is optional is still named, with zero, on a sheet without that track", () => {
    const sheet = sheetSchema.parse({ trackers: [{ id: "deck", line: "Deck", kind: "boxes", mode: "count", optional: true, penalty: { name: "Glitch", every: 2 } }], ratings: [], lists: [] });
    expect(read("Notes: no deck", sheet).penalties).toStrictEqual([{ name: "Glitch", value: 0 }]);
    expect(read("Deck: 5/6", sheet).penalties).toStrictEqual([{ name: "Glitch", value: -2 }]);
  });

  test("boxes filled above the size count as written", () => {
    expect(read("Wounds: 13/11\nStrain: 7/6").penalties).toStrictEqual([{ name: "Hurt", value: -6 }]);
  });

  test("only the last line of a track is counted", () => {
    expect(read("Wounds: 9/9\nWounds: 3/9").penalties).toStrictEqual([{ name: "Hurt", value: -1 }]);
  });

  test("an unreadable track adds nothing", () => {
    expect(read("Wounds: a few\nStrain: 3/6").penalties).toStrictEqual([{ name: "Hurt", value: -1 }]);
  });

  test("two penalty names give two penalties, each track by its own number of boxes", () => {
    expect(read("Body: 7/9\nMind: 5/6\nSoul: 9/12\nArmour: 6/6", TWO_NAMES).penalties).toStrictEqual([
      { name: "Pain", value: -4 },
      { name: "Fog", value: -2 },
    ]);
  });

  test("a pack without penalties gives none", () => {
    expect(read("Lifeblood: 3/9", sheetSchema.parse({ trackers: [{ id: "lifeblood", line: "Lifeblood", kind: "pool" }], ratings: [], lists: [] })).penalties).toStrictEqual([]);
  });
});

describe("a sheet better shown as written", () => {
  const NO_GROUPS = sheetSchema.parse({ trackers: [{ id: "grit", line: "Grit", kind: "pool" }], ratings: [], lists: ["Gear"] });

  test("when the pack names rating groups and none could be read", () => {
    expect(read("Grit: 7/9\nGear: rope\nNotes: still being made\nTraits: Brawn _").plain).toBe(true);
  });

  test("not when one rating group could be read", () => {
    expect(read("Skills: Sums 1").plain).toBe(false);
  });

  test("for a pack without rating groups, when nothing at all was read", () => {
    expect(read("just some prose\nmore of it", NO_GROUPS).plain).toBe(true);
  });

  test("for a pack without rating groups, not when a tracker, a list or another line was read", () => {
    expect(read("Grit: 3/4", NO_GROUPS).plain).toBe(false);
    expect(read("Gear: rope", NO_GROUPS).plain).toBe(false);
    expect(read("Notes: limps", NO_GROUPS).plain).toBe(false);
  });

  test("for a pack without rating groups, not when only tags or only slots were read", () => {
    const sheet = sheetSchema.parse({ trackers: [{ id: "scars", line: "Scars", kind: "slots" }, { id: "truths", line: "Truths", kind: "tags" }], ratings: [], lists: [] });
    expect(read("Truths: Old Sailor", sheet).plain).toBe(false);
    expect(read("Scars: Light (2): Cut", sheet).plain).toBe(false);
    expect(read("some prose", sheet).plain).toBe(true);
  });

  test("for a pack that names nothing at all, only when the sheet has no pair", () => {
    expect(read("just some prose", NO_SHEET).plain).toBe(true);
    expect(read("Notes: limps", NO_SHEET).plain).toBe(false);
  });

  test("when the pack names rating groups, even a sheet without any line of them", () => {
    expect(read("Grit: 7/9\nGear: rope").plain).toBe(true);
  });
});

describe("the made-up party", () => {
  test("the game uses every kind of tracker and both ways of writing boxes", () => {
    const kinds = TALES_SHEET.trackers.map((t) => (t.kind === "boxes" ? `boxes ${t.mode}` : t.kind));
    expect([...new Set(kinds)].sort()).toStrictEqual(["boxes count", "boxes ticked", "counter", "pool", "slots", "tags"]);
  });

  test("the file has its rules block without pairs, four characters and one companion", () => {
    const headings = linesOf(TALES_PARTY).filter(isHeading).map((l) => l.text);
    expect(headings.filter((h) => h === "## Table rules")).toHaveLength(1);
    expect(headings.filter((h) => /^## \S+ of [^(]+\(player: \S+\)$/.test(h))).toHaveLength(4);
    expect(headings.filter((h) => h.startsWith("## Companion: "))).toHaveLength(1);
    expect(headings).toHaveLength(6);
    expect(pairsOf(blockOf(TALES_PARTY, "Table rules"), TALES_SHEET)).toStrictEqual([]);
  });

  test("the file has every habit the reader is tried on", () => {
    for (const habit of ["Grit: 7/9  Wounds: 4/9", ";  Trouble: ", "[1] (recovering)", "(Recovering) [2]", "Coin: 12,500¥", "Coin: 125000", "Wounds: 13/11", "Deck Damage: ", `Wits ${MINUS}1`, "Nerve 1 (2 on the water)", "Reflex 1.5", "rope (30 paces, tarred)", "Über Notiz: ", "Éclat: "]) {
      expect(TALES_PARTY, habit).toContain(habit);
    }
    expect(blockOf(TALES_PARTY, "Mirela").filter((l) => l.text.startsWith("Truths: "))).toHaveLength(2);
    expect(blockOf(TALES_PARTY, "Oksa").some((l) => l.text.startsWith("Dread"))).toBe(false);
  });

  test("Mirela's trackers: two on one line, coin with a comma left as written, scars with counts and marks, tags from two lines", () => {
    expect(sheetOf("Mirela").trackers).toStrictEqual([
      { ...GRIT, kind: "pool", current: 7, max: 9 },
      { ...LUCK, kind: "counter", value: 3, aside: { word: "refresh", value: 3 } },
      { ...COIN, kind: "none", of: "counter", written: "12,500¥" },
      { ...WOUNDS, kind: "boxes", mode: "count", filled: 4, size: 9, group: 3 },
      { ...STRAIN, kind: "boxes", mode: "count", filled: 3, size: 6 },
      { ...DREAD, kind: "boxes", mode: "ticked", ticked: [true, true, false, false, false], values: [1, 2, 3, 4, 5] },
      { ...HEAT, kind: "counter", value: 2 },
      {
        ...SCARS,
        kind: "slots",
        mark: "recovering",
        slots: [
          { name: "Light", value: 2, text: "Split Lip", count: 1, marked: true },
          { name: "Deep", value: 4, restriction: "body", text: "" },
          { name: "Lasting", value: 6, text: "Bad Knee", count: 2, marked: true },
        ],
      },
      {
        ...TRUTHS,
        kind: "tags",
        tags: [{ text: "Ferry Pilot Without a Ferry" }, { text: "Owes the Wrong People", count: 1 }, { text: "Motto: never pay twice" }, { text: "Trouble: the lock guild wants her boat" }],
      },
    ]);
  });

  test("Mirela's ratings are read with the real minus, without the note, and with decimals", () => {
    expect(sheetOf("Mirela").ratings).toStrictEqual([
      {
        id: "traits",
        name: "Traits",
        show: "plain",
        values: [
          { name: "Brawn", value: 2 },
          { name: "Wits", value: -1 },
          { name: "Nerve", value: 1 },
          { name: "Charm", value: 0 },
        ],
      },
      {
        id: "skills",
        name: "Skills",
        show: "plain",
        values: [
          { name: "Boat Handling", value: 3 },
          { name: "Fixing Things", value: 2 },
          { name: "Night-Walking", value: 1 },
          { name: "Liar's Dice", value: 1 },
        ],
      },
      {
        id: "edges",
        name: "Edges",
        show: "plain",
        values: [
          { name: "Reflex", value: 1.5 },
          { name: "Sixth Sense", value: 0.5 },
          { name: "Iron Gut", value: 2 },
        ],
      },
    ]);
  });

  test("Mirela's lists keep the commas inside brackets, and her German and accented lines are among the other lines", () => {
    const sheet = sheetOf("Mirela");
    expect(sheet.lists).toStrictEqual([
      { name: "Gear", items: ["rope (30 paces, tarred)", "boat hook", "tin lantern"] },
      { name: "Contacts", items: ["Old Henrik", "the twins at the lock, both of them"] },
    ]);
    expect(sheet.rest).toStrictEqual([
      { name: "Über Notiz", value: "schuldet dem Wirt drei Runden" },
      { name: "Éclat", value: "bright on a good day" },
    ]);
  });

  test("Mirela's hurt is counted from both tracks, and her sheet is not shown as written", () => {
    const sheet = sheetOf("Mirela");
    expect(sheet.penalties).toStrictEqual([{ name: "Hurt", value: -2 }]);
    expect(sheet.plain).toBe(false);
  });

  test("Tobin's trackers: three on one line, wounds above the size as written, the optional deck track", () => {
    expect(sheetOf("Tobin").trackers).toStrictEqual([
      { ...GRIT, kind: "pool", current: 5, max: 5 },
      { ...LUCK, kind: "counter", value: 0, aside: { word: "refresh", value: 2 } },
      { ...COIN, kind: "counter", value: 125000 },
      { ...WOUNDS, kind: "boxes", mode: "count", filled: 13, size: 11, group: 3 },
      { ...STRAIN, kind: "boxes", mode: "count", filled: 0, size: 6 },
      { ...DREAD, kind: "boxes", mode: "ticked", ticked: [false, false, false, false, false], values: [1, 2, 3, 4, 5] },
      { ...DECK, kind: "boxes", mode: "ticked", ticked: [true, false, true, false] },
      { ...HEAT, kind: "counter", value: 11 },
      {
        ...SCARS,
        kind: "slots",
        mark: "recovering",
        slots: [
          { name: "Light", value: 2, text: "" },
          { name: "Deep", value: 4, text: "" },
        ],
      },
      { ...TRUTHS, kind: "tags", tags: [{ text: "Never Met a Lock He Liked" }] },
    ]);
  });

  test("Tobin's wounds count as written, his ratings are read with their signs and a decimal, and a semicolon list keeps its commas", () => {
    const sheet = sheetOf("Tobin");
    expect(sheet.penalties).toStrictEqual([{ name: "Hurt", value: -4 }]);
    expect(sheet.ratings).toStrictEqual([
      {
        id: "traits",
        name: "Traits",
        show: "plain",
        values: [
          { name: "Brawn", value: 0 },
          { name: "Wits", value: 3 },
          { name: "Nerve", value: -1 },
          { name: "Charm", value: 1 },
        ],
      },
      {
        id: "skills",
        name: "Skills",
        show: "plain",
        values: [
          { name: "Deck Running", value: 3 },
          { name: "Lock Work", value: 2 },
          { name: "Sums", value: 1 },
        ],
      },
      {
        id: "edges",
        name: "Edges",
        show: "plain",
        values: [
          { name: "Reflex", value: 2 },
          { name: "Cold Read", value: 1.25 },
        ],
      },
    ]);
    expect(sheet.rest).toStrictEqual([]);
    expect(sheet.plain).toBe(false);
    expect(sheet.lists).toStrictEqual([
      { name: "Gear", items: ["deck (third-hand)", "picks, bent"] },
      { name: "Contacts", items: ["Madame Voss (fence, Lantern Row)", "Pip"] },
    ]);
  });

  test("Oksa's trackers: a dash for the missing Dread and Truths, no deck track, the Grit written last", () => {
    expect(sheetOf("Oksa").trackers).toStrictEqual([
      { ...GRIT, kind: "pool", current: 6, max: 9 },
      { ...LUCK, kind: "counter", value: 1 },
      { ...COIN, kind: "counter", value: 40 },
      { ...WOUNDS, kind: "boxes", mode: "count", filled: 0, size: 9, group: 3 },
      { ...STRAIN, kind: "boxes", mode: "count", filled: 5, size: 6 },
      { ...DREAD, kind: "none", of: "boxes" },
      { ...HEAT, kind: "counter", value: 0 },
      { ...SCARS, kind: "slots", mark: "recovering", slots: [{ name: "Light", value: 2, text: "Burnt Hand" }] },
      { ...TRUTHS, kind: "none", of: "tags" },
    ]);
  });

  test("Oksa has only the groups and lists her sheet fills in, and her other lines in order, the repeated one twice", () => {
    const sheet = sheetOf("Oksa");
    expect(sheet.ratings).toStrictEqual([
      {
        id: "traits",
        name: "Traits",
        show: "plain",
        values: [
          { name: "Brawn", value: 3 },
          { name: "Wits", value: 0 },
          { name: "Nerve", value: 2 },
          { name: "Charm", value: -1 },
        ],
      },
      {
        id: "skills",
        name: "Skills",
        show: "plain",
        values: [
          { name: "Hauling", value: 2 },
          { name: "Brawling", value: 3 },
        ],
      },
    ]);
    expect(sheet.plain).toBe(false);
    expect(sheet.lists).toStrictEqual([{ name: "Gear", items: ["crowbar"] }]);
    expect(sheet.rest).toStrictEqual([
      { name: "She said", value: "I will not go back." },
      { name: "Notes", value: "first note" },
      { name: "Notes", value: "second note" },
    ]);
    expect(sheet.penalties).toStrictEqual([{ name: "Hurt", value: -1 }]);
  });

  test("Quill, still being made, is shown as written: a dash for every tracker, the blank lines among the other lines", () => {
    const sheet = sheetOf("Quill");
    expect(sheet.plain).toBe(true);
    expect(sheet.ratings).toStrictEqual([]);
    expect(sheet.lists).toStrictEqual([]);
    expect(sheet.trackers.map((t) => t.id)).toStrictEqual(WITHOUT_DECK);
    expect(sheet.trackers.map((t) => t.kind)).toStrictEqual(WITHOUT_DECK.map(() => "none"));
    expect(sheet.trackers[0]).toStrictEqual({ ...GRIT, kind: "none", of: "pool", written: "_/_" });
    expect(sheet.trackers[1]).toStrictEqual({ ...LUCK, kind: "none", of: "counter", written: "lots" });
    expect(sheet.rest).toStrictEqual([
      { name: "Traits", value: "Brawn _ Wits _ Nerve _ Charm _" },
      { name: "Skills", value: "<skill rank>, <skill rank>" },
    ]);
    expect(sheet.penalties).toStrictEqual([{ name: "Hurt", value: 0 }]);
  });

  test("the companion's block has one pair, and its prose is none", () => {
    expect(pairsOf(blockOf(TALES_PARTY, "Companion: Pepper"), TALES_SHEET).map((p) => [p.key, p.value])).toStrictEqual([["Grit", "3/4"]]);
    const sheet = sheetOf("Pepper");
    expect(sheet.trackers[0]).toStrictEqual({ ...GRIT, kind: "pool", current: 3, max: 4 });
    expect(sheet.trackers.slice(1).map((t) => t.kind)).toStrictEqual(WITHOUT_DECK.slice(1).map(() => "none"));
    expect(sheet.rest).toStrictEqual([]);
    expect(sheet.plain).toBe(true);
  });

  test("every character reads the same however the file was saved", () => {
    for (const md of Object.values(SAVED)) {
      for (const who of ["Mirela", "Tobin", "Oksa", "Quill", "Pepper"]) expect(sheetOf(who, md)).toStrictEqual(sheetOf(who));
    }
  });
});

describe("found by the review of the whole change", () => {
  test("a pair whose second number goes on as a group of digits or a decimal is no pair", () => {
    for (const value of ["950/1,500", "950/1.500", "7/9.5", "2/1'000"]) expect(readPairValue(value), value).toBeNull();
    expect(tracker("Grit: 950/1,500", "grit")).toMatchObject({ kind: "none", written: "950/1,500" });
    expect(tracker("Wounds: 2/1,000", "wounds")).toMatchObject({ kind: "none", written: "2/1,000" });
  });

  test("words, a bracket or another small number after a pair stay free text", () => {
    expect(readPairValue("9/15 (winded)")).toMatchObject({ first: 9, second: 15 });
    expect(readPairValue("13/15 2 temp")).toMatchObject({ first: 13, second: 15 });
    expect(readPairValue("13/15 100 gold")).toMatchObject({ first: 13, second: 15 });
    expect(readPairValue("13/15, winded")).toMatchObject({ first: 13, second: 15 });
    expect(readPairValue("13/15.")).toMatchObject({ first: 13, second: 15 });
  });

  test("a counter that goes on as another number after a space is no counter", () => {
    for (const value of ["3 - 4", "3 – 4", "3 -4", "3 +1", `3 ${MINUS} 4`, "3 - 4,000", "3 -4.5", "3 - 4/5"]) expect(readCounterValue(value), value).toBeNull();
    for (const value of ["3 - spent some", "6 (total 23)", "4200¥", "99 silver, 2 owed to Brack", "12k"]) expect(readCounterValue(value), value).not.toBeNull();
    // A note that starts with a number and goes on in words is a note.
    for (const value of ["4200 -500 owed", "4200 - 500 owed", "3 — 1 spent on the bridge", "12 +1 magic arrow"]) expect(readCounterValue(value), value).not.toBeNull();
  });

  test("a list of named numbers written without any comma is read word by word", () => {
    const list = { split: "list" } as const;
    expect(readRatings("Barbarian 2 Hunter 1 Mercenary 1 Sailor 0", list)).toStrictEqual([
      { name: "Barbarian", value: 2 },
      { name: "Hunter", value: 1 },
      { name: "Mercenary", value: 1 },
      { name: "Sailor", value: 0 },
    ]);
    expect(readRatings("Beast Tamer 1 / Sky-Pirate 2", list)).toStrictEqual([
      { name: "Beast Tamer", value: 1 },
      { name: "Sky-Pirate", value: 2 },
    ]);
    // Words in small letters after a number are a note, also when a number follows them.
    expect(readRatings("Barbarian 2 see page 30", list)).toStrictEqual([{ name: "Barbarian", value: 2 }]);
    expect(readRatings("Barbarian 2 and Hunter 1", list)).toStrictEqual([
      { name: "Barbarian", value: 2 },
      { name: "Hunter", value: 1 },
    ]);
    expect(readRatings("Soldier of Fortune 2 Thief 1", list)).toStrictEqual([
      { name: "Soldier of Fortune", value: 2 },
      { name: "Thief", value: 1 },
    ]);
    expect(readRatings("thief 2 sailor 1", list)).toStrictEqual([
      { name: "thief", value: 2 },
      { name: "sailor", value: 1 },
    ]);
    // With a comma, what follows a number in a part is still a note.
    expect(readRatings("Barbarian 2 Hunter 1, Sailor 0", list)).toStrictEqual([
      { name: "Barbarian", value: 2 },
      { name: "Sailor", value: 0 },
    ]);
  });
});
