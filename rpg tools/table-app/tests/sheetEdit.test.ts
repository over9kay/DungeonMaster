// A click on a live number (server/sheet/edit.ts): which characters of party.md change, where a click stops, and
// what is refused. First every case of the old editor's tests (partyEdit.test.ts) on Lemuria's sheet, then a made-up
// game with a tracker of every kind. All names and sheets here are invented.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { sheetSchema, type SheetDef } from "../shared/sheet.ts";
import { linesOf, pairsOf, type TextLine } from "../server/sheet/lines.ts";
import { readSheet } from "../server/sheet/read.ts";
import { changeTracker, toldForm, writePartyFile, type SheetChange } from "../server/sheet/edit.ts";
import { LEMURIA_SHEET, SESSION_1 } from "./helpers/lemuriaSheets.ts";

const md = SESSION_1;
// Written as an escape everywhere in this file: the sign itself cannot be seen in an editor, and a tool that saves
// the file may drop it without a word.
const BOM = "\uFEFF";

type Changed = ReturnType<typeof changeTracker>;

function ok(r: Changed) {
  if (!r.ok) throw new Error(`refused: ${r.reason}`);
  return r;
}

/** The click worked and changed the file to exactly this text. */
function expectChanged(r: Changed, text: string, from: string, to: string) {
  const c = ok(r);
  expect(c.text).toBe(text);
  expect(c.from).toBe(from);
  expect(c.to).toBe(to);
}

/** The click was taken and changed nothing: the same text, and the same state before and after. */
function expectUnchanged(r: Changed, text: string, told: string) {
  const c = ok(r);
  expect(c.text).toBe(text);
  expect(c.from).toBe(told);
  expect(c.to).toBe(told);
}

/** What the screen would show for one tracker of the block whose heading starts with this name. */
function shownAs(text: string, hero: string, sheet: SheetDef, id: string): string {
  const block: TextLine[] = [];
  let inside = false;
  for (const line of linesOf(text)) {
    if (line.text.startsWith("## ")) inside = line.text.slice(3).toLowerCase().startsWith(hero.toLowerCase());
    else if (inside) block.push(line);
  }
  const t = readSheet(pairsOf(block, sheet), sheet).trackers.find((x) => x.id === id);
  return t ? toldForm(t) : "(not on the sheet)";
}

const lemuria = (text: string, hero: string, id: "lifeblood" | "heroPoints", step: number) => changeTracker(text, hero, LEMURIA_SHEET, id, { step });

// ---- the old editor's cases, on Lemuria's sheet ----

test("a click on Lifeblood changes that one number; the rest of the line and the file stay as they were", () => {
  expect(md).toContain("Lifeblood: 13/15   Hero Points: 3/5");
  const r = ok(lemuria(md, "Bear", "lifeblood", -1));
  expect(r.from).toBe("13/15");
  expect(r.to).toBe("12/15");
  expect(r.name).toBe("Lifeblood");
  expect(r.text).toBe(md.replace("Lifeblood: 13/15   Hero Points: 3/5", "Lifeblood: 12/15   Hero Points: 3/5"));
});

test("the hero's name may be given in small letters, and Hero Points beside Lifeblood change alone", () => {
  const hp = ok(lemuria(md, "bear", "heroPoints", 1));
  expect(hp.name).toBe("Hero Points");
  expect(hp.from).toBe("3/5");
  expect(hp.to).toBe("4/5");
  expect(hp.text).toBe(md.replace("Lifeblood: 13/15   Hero Points: 3/5", "Lifeblood: 13/15   Hero Points: 4/5"));
  expect(shownAs(hp.text, "Bear", LEMURIA_SHEET, "heroPoints")).toBe(hp.to);
});

test("a click for Wolf changes Wolf's block and leaves Bear's alone", () => {
  expect(md).toContain("Lifeblood: 11/11   Hero Points: 2/5");
  const wolf = ok(lemuria(md, "Wolf", "lifeblood", -3));
  expect(wolf.text).toBe(md.replace("Lifeblood: 11/11   Hero Points: 2/5", "Lifeblood: 8/11   Hero Points: 2/5"));
  expect(shownAs(wolf.text, "Bear", LEMURIA_SHEET, "lifeblood")).toBe("13/15");
  expect(shownAs(wolf.text, "Wolf", LEMURIA_SHEET, "lifeblood")).toBe("8/11");
});

test("Windows line ends and a BOM in Lemuria's file are kept", () => {
  expect(md).not.toContain("\r");
  const crlf = BOM + md.replace(/\n/g, "\r\n");
  expect(crlf.charCodeAt(0)).toBe(0xfeff);
  const r = ok(lemuria(crlf, "Bear", "lifeblood", 2));
  expect(r.text).toBe(crlf.replace("Lifeblood: 13/15", "Lifeblood: 15/15"));
  expect(r.text.charCodeAt(0)).toBe(0xfeff);
  expect(r.text.length).toBe(crlf.length);
  expect(r.text.split("\r\n").length).toBe(crlf.split("\r\n").length);
  expect(r.text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
});

test("words after the pair survive, a number may go from one digit to two, and an indented line keeps its spacing below zero and back", () => {
  const text = "## Bear of Valgard (player: Anna)\nLifeblood: 9/15 (wounded)\n";
  expectChanged(lemuria(text, "Bear", "lifeblood", 1), "## Bear of Valgard (player: Anna)\nLifeblood: 10/15 (wounded)\n", "9/15", "10/15");
  const neg = ok(lemuria("## Bear\n  Lifeblood:  0 / 15\n", "Bear", "lifeblood", -2));
  expect(neg.text).toBe("## Bear\n  Lifeblood:  -2 / 15\n");
  expect(neg.from).toBe("0/15");
  expect(neg.to).toBe("-2/15");
  expectChanged(lemuria(neg.text, "Bear", "lifeblood", 3), "## Bear\n  Lifeblood:  1 / 15\n", "-2/15", "1/15");
});

test("with two Lifeblood lines in a block, the last one (the one shown) is changed", () => {
  const text = "## Bear\nLifeblood: 10/15\nNotes: hurt\nLifeblood: 7/15\n\n## Wolf\nLifeblood: 5/5\n";
  const r = ok(lemuria(text, "Bear", "lifeblood", -1));
  expect(r.text).toBe("## Bear\nLifeblood: 10/15\nNotes: hurt\nLifeblood: 6/15\n\n## Wolf\nLifeblood: 5/5\n");
  expect(r.from).toBe("7/15");
  expect(shownAs(r.text, "Bear", LEMURIA_SHEET, "lifeblood")).toBe("6/15");
});

test("a pair after two spaces counts, a line whose name only ends in Lifeblood does not", () => {
  const text = "## Bear\nMax Lifeblood: 20/20\nHero Points: 1/5  Lifeblood: 4/9\n";
  expectChanged(lemuria(text, "Bear", "lifeblood", 1), "## Bear\nMax Lifeblood: 20/20\nHero Points: 1/5  Lifeblood: 5/9\n", "4/9", "5/9");
});

test("a companion, a name nobody has and the table's rules are no characters, even with a Lifeblood line", () => {
  expect(lemuria(md, "Izzara", "lifeblood", -1).ok).toBe(false);
  expect(lemuria(md, "Nobody", "lifeblood", -1).ok).toBe(false);
  expect(lemuria("## Table rules\nLifeblood: 3/5\n", "Table rules", "lifeblood", -1).ok).toBe(false);
  expect(lemuria("## House rules\nLifeblood: 3/5\n", "House rules", "lifeblood", -1).ok).toBe(false);
  expect(lemuria("## Companion: Izzara\nLifeblood: 3/5\n", "Izzara", "lifeblood", -1).ok).toBe(false);
  expect(lemuria("## Companion: Izzara of Malakut\nLifeblood: 3/5\n", "Izzara", "lifeblood", -1).ok).toBe(false);
  expect(lemuria("## Companion: Izzara of Malakut\nLifeblood: 3/5\n", "Companion: Izzara", "lifeblood", -1).ok).toBe(false);
  // The same line under a character's heading is clicked: only the kind of heading made the difference above.
  expectChanged(lemuria("## Izzara of Malakut\nLifeblood: 3/5\n", "Izzara", "lifeblood", -1), "## Izzara of Malakut\nLifeblood: 2/5\n", "3/5", "2/5");
});

test("a character and a companion of one name: the click goes to the character, the companion's line stays", () => {
  const text = "## Companion: Bear of Urceb\nLifeblood: 4/5\n\n## Bear of Valgard\nLifeblood: 3/5\n\n## Table rules\nLifeblood: 1/5\n";
  expectChanged(lemuria(text, "Bear", "lifeblood", -1), "## Companion: Bear of Urceb\nLifeblood: 4/5\n\n## Bear of Valgard\nLifeblood: 2/5\n\n## Table rules\nLifeblood: 1/5\n", "3/5", "2/5");
});

test("two headings that start alike are two characters, two of one short name are refused", () => {
  const text = "## Bear of Valgard\nLifeblood: 3/5\n## Bear the Second\nLifeblood: 3/5\n";
  expectChanged(lemuria(text, "Bear", "lifeblood", -1), "## Bear of Valgard\nLifeblood: 2/5\n## Bear the Second\nLifeblood: 3/5\n", "3/5", "2/5");
  expect(lemuria("## Bear of Valgard\nLifeblood: 3/5\n## Bear of Urceb\nLifeblood: 3/5\n", "Bear", "lifeblood", -1).ok).toBe(false);
});

test("a sheet without the line, a last such line that is no number pair, and half a step are left to the Game Master", () => {
  expect(lemuria("## Bear\nHero Points: 3/5\n", "Bear", "lifeblood", -1).ok).toBe(false);
  expect(lemuria("## Bear\nLifeblood: 3/5\nLifeblood: unknown\n", "Bear", "lifeblood", -1).ok).toBe(false);
  expect(lemuria(md, "Bear", "lifeblood", 0.5).ok).toBe(false);
});

test("Lifeblood stops at its maximum and at minus its maximum; a number the Game Master set above is not pulled down by a plus", () => {
  const full = ok(lemuria("## Bear\nLifeblood: 15/15\n", "Bear", "lifeblood", 1));
  expect(full.from).toBe("15/15");
  expect(full.to).toBe("15/15");
  expect(full.text).toBe("## Bear\nLifeblood: 15/15\n");
  expectUnchanged(lemuria("## Bear\nLifeblood: -15/15\n", "Bear", "lifeblood", -1), "## Bear\nLifeblood: -15/15\n", "-15/15");
  expectChanged(lemuria("## Bear\nLifeblood: 14/15\n", "Bear", "lifeblood", 5), "## Bear\nLifeblood: 15/15\n", "14/15", "15/15");
  expectUnchanged(lemuria("## Bear\nLifeblood: 17/15\n", "Bear", "lifeblood", 1), "## Bear\nLifeblood: 17/15\n", "17/15");
  expectChanged(lemuria("## Bear\nLifeblood: 17/15\n", "Bear", "lifeblood", -1), "## Bear\nLifeblood: 16/15\n", "17/15", "16/15");
});

test("Hero Points stop at 0, may go above the written maximum, and stop at 99", () => {
  expectUnchanged(lemuria("## Bear\nHero Points: 0/5\n", "Bear", "heroPoints", -1), "## Bear\nHero Points: 0/5\n", "0/5");
  expectChanged(lemuria("## Bear\nHero Points: 5/5\n", "Bear", "heroPoints", 1), "## Bear\nHero Points: 6/5\n", "5/5", "6/5");
  expectUnchanged(lemuria("## Bear\nHero Points: 99/5\n", "Bear", "heroPoints", 1), "## Bear\nHero Points: 99/5\n", "99/5");
});

test("writePartyFile replaces party.md whole and leaves no temporary file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sheet-edit-"));
  try {
    fs.writeFileSync(path.join(dir, "party.md"), md);
    const r = ok(lemuria(md, "Bear", "lifeblood", -1));
    writePartyFile(dir, r.text);
    expect(fs.readFileSync(path.join(dir, "party.md"), "utf8")).toBe(r.text);
    expect(fs.readdirSync(dir)).toEqual(["party.md"]);
    expect(() => writePartyFile(path.join(dir, "missing", "deeper"), "x")).toThrow();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("on disk a click changes one byte of a file with a BOM and Windows line ends, and every other byte stays", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sheet-edit-"));
  try {
    const file = path.join(dir, "party.md");
    // EF BB BF is the BOM, 0D 0A a Windows line end, C3 A9 the e with an accent in "Mirela of Tarn\u00E9".
    const head = Buffer.from([0xef, 0xbb, 0xbf]);
    const before = Buffer.concat([head, Buffer.from("# The Company\r\n\r\n## Mirela of Tarn\u00E9\r\nVigor: 4/9   Luck: 2\r\n", "utf8")]);
    const after = Buffer.concat([head, Buffer.from("# The Company\r\n\r\n## Mirela of Tarn\u00E9\r\nVigor: 5/9   Luck: 2\r\n", "utf8")]);
    fs.writeFileSync(file, before);
    const r = ok(changeTracker(fs.readFileSync(file, "utf8"), "Mirela", GAME, "vigor", { step: 1 }));
    writePartyFile(dir, r.text);
    const written = fs.readFileSync(file);
    expect([...written]).toEqual([...after]);
    expect(written.length).toBe(before.length);
    expect([...written.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(fs.readdirSync(dir)).toEqual(["party.md"]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("when party.md cannot be replaced, writePartyFile throws and leaves no temporary file behind", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sheet-edit-"));
  try {
    // A folder stands where the file should be, with something in it: nothing can be renamed over it.
    fs.mkdirSync(path.join(dir, "party.md"));
    fs.writeFileSync(path.join(dir, "party.md", "kept.txt"), "kept");
    expect(() => writePartyFile(dir, "new text")).toThrow();
    expect(fs.readdirSync(dir)).toEqual(["party.md"]);
    expect(fs.readFileSync(path.join(dir, "party.md", "kept.txt"), "utf8")).toBe("kept");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---- a made-up game with a tracker of every kind ----

const GAME: SheetDef = sheetSchema.parse({
  trackers: [
    // 0 up to the written maximum.
    { id: "vigor", line: "Vigor", kind: "pool" },
    // As far below zero as the maximum is above.
    { id: "grit", line: "Grit", kind: "pool", lowest: "-max" },
    // Above the written maximum, up to 20.
    { id: "favour", line: "Favour", kind: "pool", highest: 20 },
    // Limits of the pack's own, whatever maximum is written.
    { id: "nerve", line: "Nerve", kind: "pool", lowest: 2, highest: 8 },
    { id: "luck", line: "Luck", kind: "counter", bracket: "refresh" },
    { id: "heat", line: "Heat", kind: "counter", lowest: -5, highest: 5 },
    { id: "coins", line: "Coins", kind: "counter" },
    { id: "bruises", line: "Bruises", kind: "boxes", mode: "count", group: 5 },
    { id: "strain", line: "Strain", kind: "boxes", mode: "ticked" },
    { id: "scars", line: "Scars", kind: "slots", mark: "healing" },
    { id: "traits", line: "Traits", kind: "tags" },
    { id: "ward", line: "Ward", kind: "pool", optional: true },
  ],
  ratings: [{ id: "talents", line: "Talents" }],
  lists: ["Gear"],
});

/** Trackers the Game Master keeps (shown without buttons), and one that is the players'. */
const KEPT: SheetDef = sheetSchema.parse({
  trackers: [
    { id: "renown", line: "Renown", kind: "pool", gmKept: true },
    { id: "debt", line: "Debt", kind: "counter", gmKept: true },
    { id: "curses", line: "Curses", kind: "boxes", mode: "count", gmKept: true },
    { id: "omens", line: "Omens", kind: "boxes", mode: "ticked", gmKept: true },
    { id: "pluck", line: "Pluck", kind: "pool" },
  ],
  ratings: [],
  lists: [],
});

const HEAD = "## Mirela of Tarn (player: Ines)";
/** Mirela's block with these lines. */
const sheetOf = (...lines: string[]) => [HEAD, ...lines, ""].join("\n");
/** A click on one of Mirela's trackers. */
const click = (text: string, id: string, change: SheetChange, sheet: SheetDef = GAME) => changeTracker(text, "Mirela", sheet, id, change);
const step = (text: string, id: string, n: number, sheet: SheetDef = GAME) => click(text, id, { step: n }, sheet);
const tick = (text: string, id: string, box: number, on: boolean, sheet: SheetDef = GAME) => click(text, id, { tick: box, on }, sheet);

// ---- every kind's click ----

test("a pool goes one up and one down", () => {
  expectChanged(step(sheetOf("Vigor: 4/9"), "vigor", 1), "## Mirela of Tarn (player: Ines)\nVigor: 5/9\n", "4/9", "5/9");
  expectChanged(step(sheetOf("Vigor: 4/9"), "vigor", -1), "## Mirela of Tarn (player: Ines)\nVigor: 3/9\n", "4/9", "3/9");
});

test("a counter goes one up and one down", () => {
  expectChanged(step(sheetOf("Luck: 3"), "luck", 1), "## Mirela of Tarn (player: Ines)\nLuck: 4\n", "3", "4");
  expectChanged(step(sheetOf("Luck: 3"), "luck", -1), "## Mirela of Tarn (player: Ines)\nLuck: 2\n", "3", "2");
});

test("a track of counted boxes fills one more box and empties one", () => {
  expectChanged(step(sheetOf("Bruises: 2/11"), "bruises", 1), "## Mirela of Tarn (player: Ines)\nBruises: 3/11\n", "2/11", "3/11");
  expectChanged(step(sheetOf("Bruises: 2/11"), "bruises", -1), "## Mirela of Tarn (player: Ines)\nBruises: 1/11\n", "2/11", "1/11");
});

test("a click on a box of a ticked track ticks that box, or clears it", () => {
  expectChanged(tick(sheetOf("Strain: [ ][ ][ ]"), "strain", 1, true), "## Mirela of Tarn (player: Ines)\nStrain: [ ][x][ ]\n", "[ ][ ][ ]", "[ ][x][ ]");
  expectChanged(tick(sheetOf("Strain: [x][x][ ]"), "strain", 0, false), "## Mirela of Tarn (player: Ines)\nStrain: [ ][x][ ]\n", "[x][x][ ]", "[ ][x][ ]");
});

test("the answer names the tracker by its line, for the Game Master to be told", () => {
  expect(ok(step(sheetOf("Bruises: 2/11"), "bruises", 1)).name).toBe("Bruises");
  expect(ok(tick(sheetOf("Strain: [ ][ ]"), "strain", 0, true)).name).toBe("Strain");
  expect(ok(step(sheetOf("Luck: 3"), "luck", 1)).name).toBe("Luck");
});

test("steps larger than one are taken whole when they stay inside the limits", () => {
  expectChanged(step(sheetOf("Vigor: 4/9"), "vigor", 3), sheetOf("Vigor: 7/9"), "4/9", "7/9");
  expectChanged(step(sheetOf("Vigor: 4/9"), "vigor", -4), sheetOf("Vigor: 0/9"), "4/9", "0/9");
  expectChanged(step(sheetOf("Coins: 40"), "coins", 25), sheetOf("Coins: 65"), "40", "65");
  expectChanged(step(sheetOf("Coins: 40"), "coins", -12), sheetOf("Coins: 28"), "40", "28");
  expectChanged(step(sheetOf("Bruises: 2/11"), "bruises", 6), sheetOf("Bruises: 8/11"), "2/11", "8/11");
  expectChanged(step(sheetOf("Bruises: 8/11"), "bruises", -2), sheetOf("Bruises: 6/11"), "8/11", "6/11");
});

// ---- where a click stops (point 10) ----

test("a pool without limits from the pack stops at its written maximum and at 0", () => {
  expectChanged(step(sheetOf("Vigor: 8/9"), "vigor", 5), sheetOf("Vigor: 9/9"), "8/9", "9/9");
  expectUnchanged(step(sheetOf("Vigor: 9/9"), "vigor", 1), sheetOf("Vigor: 9/9"), "9/9");
  expectChanged(step(sheetOf("Vigor: 1/9"), "vigor", -5), sheetOf("Vigor: 0/9"), "1/9", "0/9");
  expectUnchanged(step(sheetOf("Vigor: 0/9"), "vigor", -1), sheetOf("Vigor: 0/9"), "0/9");
});

test("a pool whose pack says \"-max\" goes below zero and stops at minus the maximum written on that sheet", () => {
  expectChanged(step(sheetOf("Grit: 0/6"), "grit", -1), sheetOf("Grit: -1/6"), "0/6", "-1/6");
  expectChanged(step(sheetOf("Grit: -5/6"), "grit", -3), sheetOf("Grit: -6/6"), "-5/6", "-6/6");
  expectUnchanged(step(sheetOf("Grit: -6/6"), "grit", -1), sheetOf("Grit: -6/6"), "-6/6");
  expectUnchanged(step(sheetOf("Grit: 6/6"), "grit", 1), sheetOf("Grit: 6/6"), "6/6");
  // The same number is the limit on one sheet and not on another.
  expectUnchanged(step(sheetOf("Grit: -3/3"), "grit", -1), sheetOf("Grit: -3/3"), "-3/3");
  expectChanged(step(sheetOf("Grit: -3/6"), "grit", -1), sheetOf("Grit: -4/6"), "-3/6", "-4/6");
});

test("a pool with a lowest or a highest number from the pack stops at those, not at 0 or the written maximum", () => {
  // Favour: highest 20, above any written maximum.
  expectChanged(step(sheetOf("Favour: 10/10"), "favour", 1), sheetOf("Favour: 11/10"), "10/10", "11/10");
  expectChanged(step(sheetOf("Favour: 19/10"), "favour", 5), sheetOf("Favour: 20/10"), "19/10", "20/10");
  expectUnchanged(step(sheetOf("Favour: 20/10"), "favour", 1), sheetOf("Favour: 20/10"), "20/10");
  expectUnchanged(step(sheetOf("Favour: 0/10"), "favour", -1), sheetOf("Favour: 0/10"), "0/10");
  // Nerve: lowest 2, highest 8, inside the written 0 to 10.
  expectChanged(step(sheetOf("Nerve: 7/10"), "nerve", 5), sheetOf("Nerve: 8/10"), "7/10", "8/10");
  expectUnchanged(step(sheetOf("Nerve: 8/10"), "nerve", 1), sheetOf("Nerve: 8/10"), "8/10");
  expectChanged(step(sheetOf("Nerve: 3/10"), "nerve", -5), sheetOf("Nerve: 2/10"), "3/10", "2/10");
  expectUnchanged(step(sheetOf("Nerve: 2/10"), "nerve", -1), sheetOf("Nerve: 2/10"), "2/10");
});

test("a counter stops at 0 and at 999999999, or at the lowest and highest numbers its pack gives", () => {
  expectChanged(step(sheetOf("Coins: 1"), "coins", -3), sheetOf("Coins: 0"), "1", "0");
  expectUnchanged(step(sheetOf("Coins: 0"), "coins", -1), sheetOf("Coins: 0"), "0");
  expectChanged(step(sheetOf("Coins: 999999998"), "coins", 5), sheetOf("Coins: 999999999"), "999999998", "999999999");
  expectUnchanged(step(sheetOf("Coins: 999999999"), "coins", 1), sheetOf("Coins: 999999999"), "999999999");
  // Heat: lowest -5, highest 5.
  expectChanged(step(sheetOf("Heat: 4"), "heat", 3), sheetOf("Heat: 5"), "4", "5");
  expectUnchanged(step(sheetOf("Heat: 5"), "heat", 1), sheetOf("Heat: 5"), "5");
  expectChanged(step(sheetOf("Heat: -4"), "heat", -3), sheetOf("Heat: -5"), "-4", "-5");
  expectUnchanged(step(sheetOf("Heat: -5"), "heat", -1), sheetOf("Heat: -5"), "-5");
});

test("counted boxes stop at none filled and at all filled", () => {
  expectChanged(step(sheetOf("Bruises: 10/11"), "bruises", 3), sheetOf("Bruises: 11/11"), "10/11", "11/11");
  expectUnchanged(step(sheetOf("Bruises: 11/11"), "bruises", 1), sheetOf("Bruises: 11/11"), "11/11");
  expectChanged(step(sheetOf("Bruises: 1/11"), "bruises", -3), sheetOf("Bruises: 0/11"), "1/11", "0/11");
  expectUnchanged(step(sheetOf("Bruises: 0/11"), "bruises", -1), sheetOf("Bruises: 0/11"), "0/11");
});

// ---- a number that is already beyond a limit ----

test("a pool written above its highest number: plus changes nothing, minus works", () => {
  expectUnchanged(step(sheetOf("Vigor: 12/9"), "vigor", 1), sheetOf("Vigor: 12/9"), "12/9");
  expectChanged(step(sheetOf("Vigor: 12/9"), "vigor", -1), sheetOf("Vigor: 11/9"), "12/9", "11/9");
  // Above the pack's highest, which is above the written maximum.
  expectUnchanged(step(sheetOf("Favour: 25/10"), "favour", 1), sheetOf("Favour: 25/10"), "25/10");
  expectChanged(step(sheetOf("Favour: 25/10"), "favour", -1), sheetOf("Favour: 24/10"), "25/10", "24/10");
  // Above the pack's highest, though inside the written maximum.
  expectUnchanged(step(sheetOf("Nerve: 9/10"), "nerve", 1), sheetOf("Nerve: 9/10"), "9/10");
  expectChanged(step(sheetOf("Nerve: 9/10"), "nerve", -1), sheetOf("Nerve: 8/10"), "9/10", "8/10");
});

test("a pool written below its lowest number: minus changes nothing, plus works", () => {
  // Below zero when zero is the lowest.
  expectUnchanged(step(sheetOf("Vigor: -3/9"), "vigor", -1), sheetOf("Vigor: -3/9"), "-3/9");
  expectChanged(step(sheetOf("Vigor: -3/9"), "vigor", 1), sheetOf("Vigor: -2/9"), "-3/9", "-2/9");
  // Below minus the maximum.
  expectUnchanged(step(sheetOf("Grit: -8/6"), "grit", -1), sheetOf("Grit: -8/6"), "-8/6");
  expectChanged(step(sheetOf("Grit: -8/6"), "grit", 1), sheetOf("Grit: -7/6"), "-8/6", "-7/6");
  // Below the pack's lowest, though above zero.
  expectUnchanged(step(sheetOf("Nerve: 1/10"), "nerve", -1), sheetOf("Nerve: 1/10"), "1/10");
  expectChanged(step(sheetOf("Nerve: 1/10"), "nerve", 1), sheetOf("Nerve: 2/10"), "1/10", "2/10");
});

test("a counter written below its lowest or above its highest number: the click away changes nothing, the click back works", () => {
  expectUnchanged(step(sheetOf("Coins: -3"), "coins", -1), sheetOf("Coins: -3"), "-3");
  expectChanged(step(sheetOf("Coins: -3"), "coins", 1), sheetOf("Coins: -2"), "-3", "-2");
  expectUnchanged(step(sheetOf("Heat: -9"), "heat", -1), sheetOf("Heat: -9"), "-9");
  expectChanged(step(sheetOf("Heat: -9"), "heat", 1), sheetOf("Heat: -8"), "-9", "-8");
  expectUnchanged(step(sheetOf("Heat: 9"), "heat", 1), sheetOf("Heat: 9"), "9");
  expectChanged(step(sheetOf("Heat: 9"), "heat", -1), sheetOf("Heat: 8"), "9", "8");
  expectUnchanged(step(sheetOf("Coins: 1234567890"), "coins", 1), sheetOf("Coins: 1234567890"), "1234567890");
  expectChanged(step(sheetOf("Coins: 1234567890"), "coins", -1), sheetOf("Coins: 1234567889"), "1234567890", "1234567889");
});

test("counted boxes written with more filled than there are: plus changes nothing, minus works; fewer than none cannot be read at all", () => {
  expectUnchanged(step(sheetOf("Bruises: 13/11"), "bruises", 1), sheetOf("Bruises: 13/11"), "13/11");
  expectChanged(step(sheetOf("Bruises: 13/11"), "bruises", -1), sheetOf("Bruises: 12/11"), "13/11", "12/11");
  expect(step(sheetOf("Bruises: -1/11"), "bruises", 1).ok).toBe(false);
  expect(step(sheetOf("Bruises: -1/11"), "bruises", -1).ok).toBe(false);
});

test("a large step away from the limit changes nothing for a number beyond it, a large step toward it is taken whole", () => {
  expectUnchanged(step(sheetOf("Vigor: 12/9"), "vigor", 5), sheetOf("Vigor: 12/9"), "12/9");
  expectChanged(step(sheetOf("Vigor: 12/9"), "vigor", -5), sheetOf("Vigor: 7/9"), "12/9", "7/9");
  expectUnchanged(step(sheetOf("Heat: -9"), "heat", -4), sheetOf("Heat: -9"), "-9");
  expectChanged(step(sheetOf("Heat: -9"), "heat", 6), sheetOf("Heat: -3"), "-9", "-3");
  expectChanged(step(sheetOf("Bruises: 13/11"), "bruises", -4), sheetOf("Bruises: 9/11"), "13/11", "9/11");
});

test("a step from beyond one limit that would cross the other stops at the other", () => {
  expectChanged(step(sheetOf("Vigor: 12/9"), "vigor", -40), sheetOf("Vigor: 0/9"), "12/9", "0/9");
  expectChanged(step(sheetOf("Vigor: -3/9"), "vigor", 40), sheetOf("Vigor: 9/9"), "-3/9", "9/9");
  expectChanged(step(sheetOf("Grit: 8/6"), "grit", -40), sheetOf("Grit: -6/6"), "8/6", "-6/6");
  expectChanged(step(sheetOf("Heat: -9"), "heat", 40), sheetOf("Heat: 5"), "-9", "5");
  expectChanged(step(sheetOf("Bruises: 13/11"), "bruises", -40), sheetOf("Bruises: 0/11"), "13/11", "0/11");
});

/** Limits in the mixes GAME does not have: one limit given and the other left to its default. */
const LIMITS: SheetDef = sheetSchema.parse({
  trackers: [
    // Below zero down to -4, up to the written maximum.
    { id: "depth", line: "Depth", kind: "pool", lowest: -4 },
    // Down to minus the written maximum, up to 4 whatever maximum is written.
    { id: "span", line: "Span", kind: "pool", lowest: "-max", highest: 4 },
    { id: "owed", line: "Owed", kind: "counter", lowest: -3 },
    { id: "rank", line: "Rank", kind: "counter", highest: 4 },
  ],
  ratings: [],
  lists: [],
});

test("a pool with only a lowest number from the pack still stops at its written maximum, and the other way round", () => {
  expectChanged(step(sheetOf("Depth: 0/6"), "depth", -1, LIMITS), sheetOf("Depth: -1/6"), "0/6", "-1/6");
  expectChanged(step(sheetOf("Depth: -3/6"), "depth", -5, LIMITS), sheetOf("Depth: -4/6"), "-3/6", "-4/6");
  expectUnchanged(step(sheetOf("Depth: -4/6"), "depth", -1, LIMITS), sheetOf("Depth: -4/6"), "-4/6");
  expectChanged(step(sheetOf("Depth: 5/6"), "depth", 5, LIMITS), sheetOf("Depth: 6/6"), "5/6", "6/6");
  expectUnchanged(step(sheetOf("Depth: 6/6"), "depth", 1, LIMITS), sheetOf("Depth: 6/6"), "6/6");
  // Already below -4: not pulled back, not pushed further.
  expectUnchanged(step(sheetOf("Depth: -6/6"), "depth", -1, LIMITS), sheetOf("Depth: -6/6"), "-6/6");
  expectChanged(step(sheetOf("Depth: -6/6"), "depth", 1, LIMITS), sheetOf("Depth: -5/6"), "-6/6", "-5/6");
});

test("a pool with \"-max\" and a highest number: down to minus the written maximum, up to the pack's number", () => {
  expectChanged(step(sheetOf("Span: 3/6"), "span", 5, LIMITS), sheetOf("Span: 4/6"), "3/6", "4/6");
  expectUnchanged(step(sheetOf("Span: 4/6"), "span", 1, LIMITS), sheetOf("Span: 4/6"), "4/6");
  expectChanged(step(sheetOf("Span: -5/6"), "span", -3, LIMITS), sheetOf("Span: -6/6"), "-5/6", "-6/6");
  expectUnchanged(step(sheetOf("Span: -6/6"), "span", -1, LIMITS), sheetOf("Span: -6/6"), "-6/6");
  // 5 is inside the written maximum and above the pack's 4.
  expectUnchanged(step(sheetOf("Span: 5/6"), "span", 1, LIMITS), sheetOf("Span: 5/6"), "5/6");
  expectChanged(step(sheetOf("Span: 5/6"), "span", -1, LIMITS), sheetOf("Span: 4/6"), "5/6", "4/6");
  // The pack's 4 also holds where the written maximum is lower.
  expectChanged(step(sheetOf("Span: 2/2"), "span", 5, LIMITS), sheetOf("Span: 4/2"), "2/2", "4/2");
  expectChanged(step(sheetOf("Span: -1/2"), "span", -5, LIMITS), sheetOf("Span: -2/2"), "-1/2", "-2/2");
});

test("a counter with only one limit from the pack keeps the default on its other side", () => {
  expectChanged(step(sheetOf("Owed: 0"), "owed", -1, LIMITS), sheetOf("Owed: -1"), "0", "-1");
  expectChanged(step(sheetOf("Owed: -2"), "owed", -5, LIMITS), sheetOf("Owed: -3"), "-2", "-3");
  expectUnchanged(step(sheetOf("Owed: -3"), "owed", -1, LIMITS), sheetOf("Owed: -3"), "-3");
  expectChanged(step(sheetOf("Owed: 999999998"), "owed", 5, LIMITS), sheetOf("Owed: 999999999"), "999999998", "999999999");
  expectChanged(step(sheetOf("Rank: 3"), "rank", 5, LIMITS), sheetOf("Rank: 4"), "3", "4");
  expectUnchanged(step(sheetOf("Rank: 4"), "rank", 1, LIMITS), sheetOf("Rank: 4"), "4");
  expectChanged(step(sheetOf("Rank: 1"), "rank", -3, LIMITS), sheetOf("Rank: 0"), "1", "0");
  expectUnchanged(step(sheetOf("Rank: 0"), "rank", -1, LIMITS), sheetOf("Rank: 0"), "0");
});

test("a maximum of 0 leaves nothing to click, and a number written above it can only come down", () => {
  expectUnchanged(step(sheetOf("Vigor: 0/0"), "vigor", 1), sheetOf("Vigor: 0/0"), "0/0");
  expectUnchanged(step(sheetOf("Vigor: 0/0"), "vigor", -1), sheetOf("Vigor: 0/0"), "0/0");
  expectUnchanged(step(sheetOf("Grit: 0/0"), "grit", -1), sheetOf("Grit: 0/0"), "0/0");
  expectUnchanged(step(sheetOf("Bruises: 0/0"), "bruises", 1), sheetOf("Bruises: 0/0"), "0/0");
  expectUnchanged(step(sheetOf("Bruises: 0/0"), "bruises", -1), sheetOf("Bruises: 0/0"), "0/0");
  expectUnchanged(step(sheetOf("Vigor: 2/0"), "vigor", 1), sheetOf("Vigor: 2/0"), "2/0");
  expectChanged(step(sheetOf("Vigor: 2/0"), "vigor", -1), sheetOf("Vigor: 1/0"), "2/0", "1/0");
});

test("the limit of one tracker is not the limit of its neighbour on the line", () => {
  // Vigor is full (9 of 9), Favour beside it may go to 20, and Luck has no limit near.
  const text = sheetOf("Vigor: 9/9   Favour: 9/9   Luck: 9");
  expectUnchanged(step(text, "vigor", 1), text, "9/9");
  expectChanged(step(text, "favour", 1), sheetOf("Vigor: 9/9   Favour: 10/9   Luck: 9"), "9/9", "10/9");
  expectChanged(step(text, "luck", 1), sheetOf("Vigor: 9/9   Favour: 9/9   Luck: 10"), "9", "10");
});

// ---- what is refused (point 11) ----

const FULL = sheetOf(
  "Talents: Sword 2 Lore 1",
  "Vigor: 4/9   Luck: 2 (refresh 3)",
  "Bruises: 2/11",
  "Strain: [x][ ][ ]",
  "Scars: Light (2): Split Lip; Deep (4): -",
  "Traits: Sworn to the Ferry Guild; Never Sleeps Indoors [1]",
  "Gear: rope; lamp",
);

// The refusals below say only "refused". This is their other half: on the very same sheet every right click is taken,
// so a refusal there comes from the click, not from a sheet that nothing could be clicked on.
test("on the sheet the refusals below use, the right click on each tracker is taken", () => {
  expectChanged(step(FULL, "vigor", 1), FULL.replace("Vigor: 4/9", "Vigor: 5/9"), "4/9", "5/9");
  expectChanged(step(FULL, "luck", -1), FULL.replace("Luck: 2 (refresh 3)", "Luck: 1 (refresh 3)"), "2", "1");
  expectChanged(step(FULL, "bruises", 1), FULL.replace("Bruises: 2/11", "Bruises: 3/11"), "2/11", "3/11");
  expectChanged(tick(FULL, "strain", 1, true), FULL.replace("Strain: [x][ ][ ]", "Strain: [x][x][ ]"), "[x][ ][ ]", "[x][x][ ]");
  expectChanged(tick(FULL, "strain", 0, false), FULL.replace("Strain: [x][ ][ ]", "Strain: [ ][ ][ ]"), "[x][ ][ ]", "[ ][ ][ ]");
});

test("a tracker the pack does not name is refused", () => {
  expect(step(FULL, "stamina", 1).ok).toBe(false);
  // The line's name is not the tracker's id, and neither is a rating group or a list.
  expect(step(FULL, "Vigor", 1).ok).toBe(false);
  expect(step(FULL, "talents", 1).ok).toBe(false);
  expect(step(FULL, "Gear", 1).ok).toBe(false);
});

test("slots and tags are the Game Master's: neither a step nor a tick is taken", () => {
  expect(step(FULL, "scars", 1).ok).toBe(false);
  expect(step(FULL, "scars", -1).ok).toBe(false);
  expect(tick(FULL, "scars", 0, true).ok).toBe(false);
  expect(step(FULL, "traits", 1).ok).toBe(false);
  expect(step(FULL, "traits", -1).ok).toBe(false);
  expect(tick(FULL, "traits", 1, false).ok).toBe(false);
});

test("a pool, a counter and boxes the Game Master keeps are refused; the others of that sheet take clicks", () => {
  const text = sheetOf("Renown: 3/5", "Debt: 40", "Curses: 1/4", "Omens: [ ][x]", "Pluck: 3/5");
  expect(step(text, "renown", 1, KEPT).ok).toBe(false);
  expect(step(text, "renown", -1, KEPT).ok).toBe(false);
  expect(step(text, "debt", 1, KEPT).ok).toBe(false);
  expect(step(text, "debt", -1, KEPT).ok).toBe(false);
  expect(step(text, "curses", 1, KEPT).ok).toBe(false);
  expect(tick(text, "omens", 0, true, KEPT).ok).toBe(false);
  expect(tick(text, "omens", 1, false, KEPT).ok).toBe(false);
  expectChanged(step(text, "pluck", 1, KEPT), sheetOf("Renown: 3/5", "Debt: 40", "Curses: 1/4", "Omens: [ ][x]", "Pluck: 4/5"), "3/5", "4/5");
});

test("the same lines are clicked when the pack does not say the Game Master keeps them", () => {
  // KEPT without its gmKept marks: nothing else differs, so the refusals above come from that mark alone.
  const open = sheetSchema.parse({
    trackers: [
      { id: "renown", line: "Renown", kind: "pool" },
      { id: "debt", line: "Debt", kind: "counter" },
      { id: "curses", line: "Curses", kind: "boxes", mode: "count" },
      { id: "omens", line: "Omens", kind: "boxes", mode: "ticked" },
      { id: "pluck", line: "Pluck", kind: "pool" },
    ],
    ratings: [],
    lists: [],
  });
  const text = sheetOf("Renown: 3/5", "Debt: 40", "Curses: 1/4", "Omens: [ ][x]", "Pluck: 3/5");
  expectChanged(step(text, "renown", 1, open), sheetOf("Renown: 4/5", "Debt: 40", "Curses: 1/4", "Omens: [ ][x]", "Pluck: 3/5"), "3/5", "4/5");
  expectChanged(step(text, "debt", -1, open), sheetOf("Renown: 3/5", "Debt: 39", "Curses: 1/4", "Omens: [ ][x]", "Pluck: 3/5"), "40", "39");
  expectChanged(step(text, "curses", 1, open), sheetOf("Renown: 3/5", "Debt: 40", "Curses: 2/4", "Omens: [ ][x]", "Pluck: 3/5"), "1/4", "2/4");
  expectChanged(tick(text, "omens", 0, true, open), sheetOf("Renown: 3/5", "Debt: 40", "Curses: 1/4", "Omens: [x][x]", "Pluck: 3/5"), "[ ][x]", "[x][x]");
});

test("a kept tracker is refused even for a click that would change nothing", () => {
  expect(step(sheetOf("Renown: 5/5"), "renown", 1, KEPT).ok).toBe(false);
  expect(tick(sheetOf("Omens: [ ][x]"), "omens", 1, true, KEPT).ok).toBe(false);
});

test("a step on a ticked track is refused", () => {
  expect(step(FULL, "strain", 1).ok).toBe(false);
  expect(step(FULL, "strain", -1).ok).toBe(false);
});

test("a tick on a pool, on a counter or on counted boxes is refused", () => {
  expect(tick(FULL, "vigor", 0, true).ok).toBe(false);
  expect(tick(FULL, "vigor", 0, false).ok).toBe(false);
  expect(tick(FULL, "luck", 0, true).ok).toBe(false);
  expect(tick(FULL, "luck", 0, false).ok).toBe(false);
  expect(tick(FULL, "bruises", 0, true).ok).toBe(false);
  expect(tick(FULL, "bruises", 2, false).ok).toBe(false);
});

test("a box number outside the track is refused", () => {
  // Three boxes: 0, 1 and 2.
  expect(tick(FULL, "strain", -1, true).ok).toBe(false);
  expect(tick(FULL, "strain", 3, true).ok).toBe(false);
  expect(tick(FULL, "strain", 3, false).ok).toBe(false);
  expect(tick(FULL, "strain", 24, true).ok).toBe(false);
  expect(ok(tick(FULL, "strain", 2, true)).to).toBe("[x][ ][x]");
});

test("a box number that is not whole, or a tick that says neither on nor off, is refused", () => {
  expect(tick(FULL, "strain", 1.5, true).ok).toBe(false);
  expect(tick(FULL, "strain", Number.NaN, true).ok).toBe(false);
  expect(click(FULL, "strain", { tick: 1, on: "yes" } as unknown as SheetChange).ok).toBe(false);
  expect(click(FULL, "strain", { tick: "1", on: true } as unknown as SheetChange).ok).toBe(false);
});

test("a step that is not a whole number is refused, for every kind that takes steps", () => {
  for (const id of ["vigor", "luck", "bruises"]) {
    expect(step(FULL, id, 0.5).ok).toBe(false);
    expect(step(FULL, id, -1.5).ok).toBe(false);
    expect(step(FULL, id, Number.NaN).ok).toBe(false);
    expect(step(FULL, id, Number.POSITIVE_INFINITY).ok).toBe(false);
    expect(click(FULL, id, { step: "1" } as unknown as SheetChange).ok).toBe(false);
    expect(click(FULL, id, {} as unknown as SheetChange).ok).toBe(false);
  }
});

test("a click for a character the file does not have is refused", () => {
  expect(changeTracker(FULL, "Oskar", GAME, "vigor", { step: 1 }).ok).toBe(false);
  expect(changeTracker(FULL, "", GAME, "vigor", { step: 1 }).ok).toBe(false);
  expect(changeTracker("", "Mirela", GAME, "vigor", { step: 1 }).ok).toBe(false);
  expect(changeTracker("Vigor: 4/9\n", "Mirela", GAME, "vigor", { step: 1 }).ok).toBe(false);
});

test("the character is found by the short name, whatever capitals the click or the heading uses, with or without a place and a player", () => {
  expectChanged(changeTracker(sheetOf("Vigor: 4/9"), "mirela", GAME, "vigor", { step: 1 }), sheetOf("Vigor: 5/9"), "4/9", "5/9");
  expectChanged(changeTracker(sheetOf("Vigor: 4/9"), "MIRELA", GAME, "vigor", { step: 1 }), sheetOf("Vigor: 5/9"), "4/9", "5/9");
  expectChanged(changeTracker("## MIRELA of Tarn\nVigor: 4/9\n", "Mirela", GAME, "vigor", { step: 1 }), "## MIRELA of Tarn\nVigor: 5/9\n", "4/9", "5/9");
  expectChanged(changeTracker("## Mirela\nVigor: 4/9\n", "Mirela", GAME, "vigor", { step: 1 }), "## Mirela\nVigor: 5/9\n", "4/9", "5/9");
  expectChanged(changeTracker("## Mirela (player: Ines)\nVigor: 4/9\n", "Mirela", GAME, "vigor", { step: 1 }), "## Mirela (player: Ines)\nVigor: 5/9\n", "4/9", "5/9");
});

test("the short name is the whole of what stands before \" of \": not a part of it, and not the heading with its place", () => {
  const text = "## Old Mirela of Tarn (player: Ines)\nVigor: 4/9\n";
  expectChanged(changeTracker(text, "old mirela", GAME, "vigor", { step: 1 }), "## Old Mirela of Tarn (player: Ines)\nVigor: 5/9\n", "4/9", "5/9");
  expect(changeTracker(text, "Mirela", GAME, "vigor", { step: 1 }).ok).toBe(false);
  expect(changeTracker(text, "Old", GAME, "vigor", { step: 1 }).ok).toBe(false);
  expect(changeTracker(sheetOf("Vigor: 4/9"), "Mirela of Tarn", GAME, "vigor", { step: 1 }).ok).toBe(false);
});

test("two blocks of one short name are refused, also when their capitals differ", () => {
  expect(changeTracker("## Mirela of Tarn\nVigor: 4/9\n\n## Mirela of Fenn\nVigor: 4/9\n", "Mirela", GAME, "vigor", { step: 1 }).ok).toBe(false);
  expect(changeTracker("## Mirela of Tarn\nVigor: 4/9\n\n## MIRELA of Fenn\nLuck: 2\n", "Mirela", GAME, "vigor", { step: 1 }).ok).toBe(false);
  expect(changeTracker("## Mirela of Tarn\nVigor: 4/9\n\n## Mirela of Tarn\n", "Mirela", GAME, "vigor", { step: 1 }).ok).toBe(false);
});

test("a tracker whose line the sheet does not have is refused, optional or not", () => {
  expect(step(sheetOf("Luck: 3"), "vigor", 1).ok).toBe(false);
  expect(tick(sheetOf("Luck: 3"), "strain", 0, true).ok).toBe(false);
  expect(step(sheetOf("Luck: 3"), "ward", 1).ok).toBe(false);
  // An optional tracker that is on the sheet is clicked like any other.
  expectChanged(step(sheetOf("Ward: 2/3"), "ward", 1), sheetOf("Ward: 3/3"), "2/3", "3/3");
});

test("a line that belongs to another block is not the character's", () => {
  expect(step("## Mirela of Tarn\nGear: rope\n\n## Oskar of Fenn\nVigor: 4/9\n", "vigor", 1).ok).toBe(false);
  expect(step("## Mirela of Tarn\nGear: rope\n\n## Table rules\nVigor: 4/9\n", "vigor", 1).ok).toBe(false);
  expect(step("## Mirela of Tarn\nGear: rope\n\n## Companion: Brack of Tarn\nVigor: 4/9\n", "vigor", 1).ok).toBe(false);
  expect(step("Vigor: 4/9\n\n## Mirela of Tarn\nGear: rope\n", "vigor", 1).ok).toBe(false);
});

test("a character's block ends at the next heading of any kind: her own line is clicked, the same line further down is not hers", () => {
  // Mirela is found each time (her Luck is clicked), so the refused Vigor click is about where her block ends.
  for (const next of ["## Oskar of Fenn", "## Table rules", "## House rules", "## Companion: Brack of Tarn"]) {
    const text = `Vigor: 1/9\n\n## Mirela of Tarn\nLuck: 3\n\n${next}\nVigor: 4/9\nLuck: 7\n`;
    expect(step(text, "vigor", 1).ok).toBe(false);
    expectChanged(step(text, "luck", 1), `Vigor: 1/9\n\n## Mirela of Tarn\nLuck: 4\n\n${next}\nVigor: 4/9\nLuck: 7\n`, "3", "4");
  }
});

test("the heading may carry the player before the name, a description after the player, or a place with \" of \" in it", () => {
  expectChanged(changeTracker("## Mirela of Tarn (player: Ines), a ferrywoman of the old guild\nLuck: 3\n", "Mirela", GAME, "luck", { step: 1 }), "## Mirela of Tarn (player: Ines), a ferrywoman of the old guild\nLuck: 4\n", "3", "4");
  expectChanged(changeTracker("## Mirela (player: Ines), a daughter of Tarn\nLuck: 3\n", "Mirela", GAME, "luck", { step: 1 }), "## Mirela (player: Ines), a daughter of Tarn\nLuck: 4\n", "3", "4");
  expectChanged(changeTracker("## Mirela of the Hills of Tarn\nLuck: 3\n", "Mirela", GAME, "luck", { step: 1 }), "## Mirela of the Hills of Tarn\nLuck: 4\n", "3", "4");
  expectChanged(changeTracker("## Mirela of Tarn   \nLuck: 3\n", "Mirela", GAME, "luck", { step: 1 }), "## Mirela of Tarn   \nLuck: 4\n", "3", "4");
});

test("a bare name and the same name with a place are two blocks of one short name: refused", () => {
  expect(changeTracker("## Mirela\nLuck: 3\n\n## Mirela of Tarn\nLuck: 5\n", "Mirela", GAME, "luck", { step: 1 }).ok).toBe(false);
  expect(changeTracker("## Mirela of Tarn (player: Ines)\nLuck: 3\n\n## Oskar of Fenn\nLuck: 1\n\n## mirela (player: Jo)\nLuck: 5\n", "Mirela", GAME, "luck", { step: 1 }).ok).toBe(false);
  // The other character of that file is still clicked.
  expectChanged(changeTracker("## Mirela\nLuck: 3\n\n## Oskar of Fenn\nLuck: 1\n\n## Mirela of Tarn\nLuck: 5\n", "Oskar", GAME, "luck", { step: 1 }), "## Mirela\nLuck: 3\n\n## Oskar of Fenn\nLuck: 2\n\n## Mirela of Tarn\nLuck: 5\n", "1", "2");
});

test("one space between two pairs does not part them: the first keeps its tail, the second is no line of its own", () => {
  const text = "## Mirela of Tarn\nVigor: 4/9 Luck: 3\n";
  expectChanged(step(text, "vigor", 1), "## Mirela of Tarn\nVigor: 5/9 Luck: 3\n", "4/9", "5/9");
  expect(step(text, "luck", 1).ok).toBe(false);
  // With two spaces it is a line of its own.
  expectChanged(step("## Mirela of Tarn\nVigor: 4/9  Luck: 3\n", "luck", 1), "## Mirela of Tarn\nVigor: 4/9  Luck: 4\n", "3", "4");
});

test("a pair that follows plain words after two spaces is found and changed", () => {
  expectChanged(step("## Mirela of Tarn\nshe is worn out  Vigor: 4/9\n", "vigor", 1), "## Mirela of Tarn\nshe is worn out  Vigor: 5/9\n", "4/9", "5/9");
});

test("a line whose name differs from the pack's in capitals is not the tracker's line", () => {
  expect(step(sheetOf("vigor: 4/9"), "vigor", 1).ok).toBe(false);
  expect(step(sheetOf("VIGOR: 4/9"), "vigor", 1).ok).toBe(false);
  // Such a line after the real one does not count as the last line of the tracker.
  expectChanged(step(sheetOf("Vigor: 4/9", "VIGOR: 1/9"), "vigor", 1), sheetOf("Vigor: 5/9", "VIGOR: 1/9"), "4/9", "5/9");
});

test("a counter line that is not one whole number is refused, in each of the forms a number may take", () => {
  // U+00A5 is the yen sign.
  expect(step(sheetOf("Coins: 12,500¥"), "coins", 1).ok).toBe(false);
  expect(step(sheetOf("Coins: 1.5"), "coins", 1).ok).toBe(false);
  expect(step(sheetOf("Coins: 6/23"), "coins", 1).ok).toBe(false);
  expect(step(sheetOf("Coins: 4 200"), "coins", -1).ok).toBe(false);
  expect(step(sheetOf("Coins: a few"), "coins", 1).ok).toBe(false);
  expect(step(sheetOf("Coins:"), "coins", 1).ok).toBe(false);
});

test("a pool or box line that cannot be read is refused: no pair, a later square bracket, more than 24 boxes", () => {
  expect(step(sheetOf("Vigor: lots"), "vigor", 1).ok).toBe(false);
  expect(step(sheetOf("Vigor: 4"), "vigor", 1).ok).toBe(false);
  expect(step(sheetOf("Vigor: _/_"), "vigor", 1).ok).toBe(false);
  expect(step(sheetOf("Bruises: two of eleven"), "bruises", 1).ok).toBe(false);
  expect(tick(sheetOf("Strain: none"), "strain", 0, true).ok).toBe(false);
  expect(tick(sheetOf("Strain: 2/3"), "strain", 0, true).ok).toBe(false);
  expect(tick(sheetOf("Strain: [x][ ][ ] see [notes]"), "strain", 1, true).ok).toBe(false);
  expect(tick(sheetOf("Strain: [x][ ][?]"), "strain", 1, true).ok).toBe(false);
  expect(tick(sheetOf("Strain: " + "[ ]".repeat(25)), "strain", 0, true).ok).toBe(false);
});

test("when the last line of a tracker cannot be read, an earlier readable one is not changed instead", () => {
  expect(step(sheetOf("Luck: 3", "Luck: plenty"), "luck", 1).ok).toBe(false);
  expect(step(sheetOf("Bruises: 2/11", "Bruises: -"), "bruises", 1).ok).toBe(false);
  expect(tick(sheetOf("Strain: [ ][ ]", "Strain: [ ][ ] [see below"), "strain", 0, true).ok).toBe(false);
});

// ---- byte for byte (point 11) ----

test("Windows line ends are kept by a click of every kind", () => {
  const text = "# The Company\r\n\r\n## Mirela of Tarn (player: Ines)\r\nVigor: 4/9   Luck: 2 (refresh 3)\r\nBruises: 9/11\r\nStrain: [x][ ][ ]\r\n\r\n## Oskar of Fenn\r\nVigor: 4/9\r\n";
  expectChanged(step(text, "vigor", 1), "# The Company\r\n\r\n## Mirela of Tarn (player: Ines)\r\nVigor: 5/9   Luck: 2 (refresh 3)\r\nBruises: 9/11\r\nStrain: [x][ ][ ]\r\n\r\n## Oskar of Fenn\r\nVigor: 4/9\r\n", "4/9", "5/9");
  expectChanged(step(text, "luck", -1), "# The Company\r\n\r\n## Mirela of Tarn (player: Ines)\r\nVigor: 4/9   Luck: 1 (refresh 3)\r\nBruises: 9/11\r\nStrain: [x][ ][ ]\r\n\r\n## Oskar of Fenn\r\nVigor: 4/9\r\n", "2", "1");
  expectChanged(step(text, "bruises", 1), "# The Company\r\n\r\n## Mirela of Tarn (player: Ines)\r\nVigor: 4/9   Luck: 2 (refresh 3)\r\nBruises: 10/11\r\nStrain: [x][ ][ ]\r\n\r\n## Oskar of Fenn\r\nVigor: 4/9\r\n", "9/11", "10/11");
  expectChanged(tick(text, "strain", 2, true), "# The Company\r\n\r\n## Mirela of Tarn (player: Ines)\r\nVigor: 4/9   Luck: 2 (refresh 3)\r\nBruises: 9/11\r\nStrain: [x][ ][x]\r\n\r\n## Oskar of Fenn\r\nVigor: 4/9\r\n", "[x][ ][ ]", "[x][ ][x]");
});

test("a BOM at the start of the file is kept, with either kind of line end", () => {
  const text = "\uFEFF# The Company\n\n## Mirela of Tarn\nLuck: 9\nStrain: [ ][ ]\n";
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(ok(step(text, "luck", 1)).text.charCodeAt(0)).toBe(0xfeff);
  expect(ok(step(text, "luck", 1)).text.charAt(1)).toBe("#");
  expectChanged(step(text, "luck", 1), "\uFEFF# The Company\n\n## Mirela of Tarn\nLuck: 10\nStrain: [ ][ ]\n", "9", "10");
  expectChanged(tick(text, "strain", 0, true), "\uFEFF# The Company\n\n## Mirela of Tarn\nLuck: 9\nStrain: [x][ ]\n", "[ ][ ]", "[x][ ]");
  const windows = "\uFEFF# The Company\r\n\r\n## Mirela of Tarn\r\nGrit: 0/15\r\n";
  expectChanged(step(windows, "grit", -1), "\uFEFF# The Company\r\n\r\n## Mirela of Tarn\r\nGrit: -1/15\r\n", "0/15", "-1/15");
});

// (This was a bug until the editor took the BOM off the file's first line: the heading was not seen as one, and the
// click came back refused with "no character called Mirela".)
test("a BOM right before the character's heading does not hide the character", () => {
  const text = "\uFEFF## Mirela of Tarn\nLuck: 9\n";
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text.charAt(1)).toBe("#");
  expectChanged(step(text, "luck", 1), "\uFEFF## Mirela of Tarn\nLuck: 10\n", "9", "10");
});

test("without the BOM, a heading on the file's first line is found, and two blocks of one short name are refused", () => {
  expectChanged(step("## Mirela of Tarn\nLuck: 9\n", "luck", 1), "## Mirela of Tarn\nLuck: 10\n", "9", "10");
  expect(step("## Mirela of Tarn\nLuck: 9\n\n## Mirela of Fenn\nLuck: 5\n", "luck", 1).ok).toBe(false);
});

// (The same bug as above, until it was fixed: the first of the two blocks was hidden by the BOM, so the click was not
// refused and changed the second block.)
test("two blocks of one short name are refused also when a BOM stands before the first heading", () => {
  const text = "\uFEFF## Mirela of Tarn\nLuck: 9\n\n## Mirela of Fenn\nLuck: 5\n";
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text.charAt(1)).toBe("#");
  expect(step(text, "luck", 1).ok).toBe(false);
});

test("bare carriage returns as line ends are kept, and a file that does not end with a line end still does not", () => {
  expectChanged(step("## Mirela of Tarn\rLuck: 3\rGear: rope\r", "luck", 1), "## Mirela of Tarn\rLuck: 4\rGear: rope\r", "3", "4");
  expectChanged(step("## Mirela of Tarn\nLuck: 3", "luck", 1), "## Mirela of Tarn\nLuck: 4", "3", "4");
  expectChanged(tick("## Mirela of Tarn\nStrain: [ ][ ]", "strain", 1, true), "## Mirela of Tarn\nStrain: [ ][x]", "[ ][ ]", "[ ][x]");
});

test("a file with Windows, Unix and old Mac line ends mixed keeps each of them", () => {
  const text = "# The Company\r\n\n## Mirela of Tarn\r\nVigor: 9/12\nLuck: 9\rStrain: [ ][ ]\r\n\r## Oskar of Fenn\nLuck: 1";
  expectChanged(step(text, "vigor", 1), "# The Company\r\n\n## Mirela of Tarn\r\nVigor: 10/12\nLuck: 9\rStrain: [ ][ ]\r\n\r## Oskar of Fenn\nLuck: 1", "9/12", "10/12");
  expectChanged(step(text, "luck", 1), "# The Company\r\n\n## Mirela of Tarn\r\nVigor: 9/12\nLuck: 10\rStrain: [ ][ ]\r\n\r## Oskar of Fenn\nLuck: 1", "9", "10");
  expectChanged(tick(text, "strain", 1, true), "# The Company\r\n\n## Mirela of Tarn\r\nVigor: 9/12\nLuck: 9\rStrain: [ ][x]\r\n\r## Oskar of Fenn\nLuck: 1", "[ ][ ]", "[ ][x]");
});

test("a changed file differs from the old one in the number's own characters only, whatever stands around it", () => {
  // Everything before the number and everything after it is the same run of characters, cut from the old text.
  const text = "\uFEFF# The Company \u{1F3B2}\r\n\r\n## Mirela of Tarn (player: Ines)\r\n\tTalents: Sword 2  Lore 1\r\n  Vigor:  9 / 12 (winded)   Luck: 99 left   Strain: [x] [ ]\t[ ] frayed\r\nGear: rope; lamp\r\n\r\n## Oskar of Fenn\r\nVigor: 9/12\r\n";
  const cut = (at: string, length: number, put: string) => text.slice(0, text.indexOf(at)) + put + text.slice(text.indexOf(at) + length);
  expect(ok(step(text, "vigor", 1)).text).toBe(cut("9 / 12 (winded)", 1, "10"));
  expect(ok(step(text, "luck", 1)).text).toBe(cut("99 left", 2, "100"));
  expect(ok(step(text, "luck", -90)).text).toBe(cut("99 left", 2, "9"));
  expect(ok(tick(text, "strain", 2, true)).text).toBe(cut(" ] frayed", 1, "x"));
  expect(ok(tick(text, "strain", 0, false)).text).toBe(cut("x] [ ]", 1, " "));
  // And the cut is where it should be: the first Vigor of the file is Mirela's.
  expect(cut("9 / 12 (winded)", 1, "10")).toContain("  Vigor:  10 / 12 (winded)   Luck: 99 left   Strain: [x] [ ]\t[ ] frayed\r\n");
  expect(ok(step(text, "vigor", 1)).text.endsWith("## Oskar of Fenn\r\nVigor: 9/12\r\n")).toBe(true);
});

// (The design does not decide whether zeros in front are kept. This holds what the Table does today: the whole
// run of digits is the number, and the new number is written plainly.)
test("a number written with zeros in front is read as the number and written back without them", () => {
  expectChanged(step("## Mirela of Tarn\nVigor: 07/09 (old form)\n", "vigor", 1), "## Mirela of Tarn\nVigor: 8/09 (old form)\n", "7/9", "8/9");
  expectChanged(step("## Mirela of Tarn\nLuck: 007\n", "luck", 1), "## Mirela of Tarn\nLuck: 8\n", "7", "8");
  // At its limit nothing is written, so the zeros stay.
  expectUnchanged(step("## Mirela of Tarn\nVigor: 09/9\n", "vigor", 1), "## Mirela of Tarn\nVigor: 09/9\n", "9/9");
});

test("a line name with a slash, a hyphen and several words is found and changed, also behind another pair", () => {
  const odd = sheetSchema.parse({
    trackers: [
      { id: "tide", line: "Wind-Power / Tide", kind: "counter" },
      { id: "spare", line: "Spare Luck", kind: "pool" },
      { id: "marks", line: "Marks", kind: "tags" },
    ],
    ratings: [],
    lists: [],
  });
  const text = "## Mirela of Tarn\nSpare Luck: 2/4   Wind-Power / Tide: 11\n";
  expectChanged(changeTracker(text, "Mirela", odd, "tide", { step: 1 }), "## Mirela of Tarn\nSpare Luck: 2/4   Wind-Power / Tide: 12\n", "11", "12");
  expectChanged(changeTracker(text, "Mirela", odd, "spare", { step: -1 }), "## Mirela of Tarn\nSpare Luck: 1/4   Wind-Power / Tide: 11\n", "2/4", "1/4");
  // Behind a tags line, a line of two words that the pack names starts a pair; a label the pack does not name stays in the tags.
  const tags = "## Mirela of Tarn\nMarks: Oath: Keep the Ferry;  Spare Words: None   Spare Luck: 2/4\n";
  expectChanged(changeTracker(tags, "Mirela", odd, "spare", { step: 1 }), "## Mirela of Tarn\nMarks: Oath: Keep the Ferry;  Spare Words: None   Spare Luck: 3/4\n", "2/4", "3/4");
  // A lookalike that only ends in the line's name is not that line.
  expect(changeTracker("## Mirela of Tarn\nNo Spare Luck: 2/4\n", "Mirela", odd, "spare", { step: 1 }).ok).toBe(false);
});

test("a label inside a tags or slots line that the pack does not name is no line: the tracker's real line above is the one clicked", () => {
  // "Trouble" and "Deep" are words of the tags and the slots, not lines of the pack.
  const text = "## Mirela of Tarn\nLuck: 3\nTraits: Motto: Never Kneel;  Bad Luck: 9\nScars: Light (2): Split Lip;  Deep: 7\n";
  expectChanged(step(text, "luck", 1), "## Mirela of Tarn\nLuck: 4\nTraits: Motto: Never Kneel;  Bad Luck: 9\nScars: Light (2): Split Lip;  Deep: 7\n", "3", "4");
});

test("a tracker's line named inside a slots line after a gap is that tracker's line, and being the last one it decides", () => {
  // Points 2 and 4 together: "Vigor" is a line the pack names, so it starts a pair there, and the last Vigor line decides.
  expect(step("## Mirela of Tarn\nVigor: 4/9\nScars: Light (2): Split Lip;  Vigor: sapped\n", "vigor", 1).ok).toBe(false);
  expectChanged(step("## Mirela of Tarn\nVigor: 4/9\nScars: Light (2): Split Lip;  Vigor: 2/9\n", "vigor", 1), "## Mirela of Tarn\nVigor: 4/9\nScars: Light (2): Split Lip;  Vigor: 3/9\n", "2/9", "3/9");
});

// Points 11 and 12: a pool's numbers stop at 12 digits, as a counter's do. A longer number could not be counted
// exactly ("+1" on 9007199254740994 would write 9007199254740996), so its line is left to the Game Master.
test("a pool number too long to count exactly is refused, never changed by another amount", () => {
  expect(step("## Mirela of Tarn\nVigor: 9007199254740994/9007199254740999\n", "vigor", 1).ok).toBe(false);
});

test("a pool of 22 digits is refused, not told as 1e+21", () => {
  expect(step("## Mirela of Tarn\nVigor: 1000000000000000000000/1000000000000000000000\n", "vigor", -1).ok).toBe(false);
});

// The other half: the longest numbers that are read work, and one digit more on either side is refused.
test("a pool of twelve digits is stepped by one and told in full, one of thirteen is refused", () => {
  expectChanged(step("## Mirela of Tarn\nVigor: 999999999998/999999999999\n", "vigor", 1), "## Mirela of Tarn\nVigor: 999999999999/999999999999\n", "999999999998/999999999999", "999999999999/999999999999");
  expectChanged(step("## Mirela of Tarn\nCoins: 999999999999\n", "coins", -1), "## Mirela of Tarn\nCoins: 999999999998\n", "999999999999", "999999999998");
  expect(step("## Mirela of Tarn\nVigor: 1000000000000/9999999999999\n", "vigor", 1).ok).toBe(false);
  expect(step("## Mirela of Tarn\nVigor: 5/1000000000000\n", "vigor", 1).ok).toBe(false);
  expect(step("## Mirela of Tarn\nVigor: 1000000000000/5\n", "vigor", -1).ok).toBe(false);
});

// Points 3 and 11: the line separator U+2028 (it comes along with text pasted from a word processor) in the words
// after a number does not make the pair vanish. The design does not name this sign; it says that free text may
// follow the pair and that the words after the number stay.
test("a line separator sign in the words after a number does not hide the number", () => {
  const text = "## Mirela of Tarn\nVigor: 4/9 (hurt\u2028badly)\n";
  expectChanged(step(text, "vigor", 1), "## Mirela of Tarn\nVigor: 5/9 (hurt\u2028badly)\n", "4/9", "5/9");
});

// The other half: the same line with an ordinary space is clicked.
test("the same words with an ordinary space after the number are kept by a click", () => {
  expectChanged(step("## Mirela of Tarn\nVigor: 4/9 (hurt badly)\n", "vigor", 1), "## Mirela of Tarn\nVigor: 5/9 (hurt badly)\n", "4/9", "5/9");
});

test("a tracker that stands twice in a block: the last line is the one changed, and its boxes are the ones counted", () => {
  const counter = "## Mirela of Tarn\nLuck: 5\nGear: rope; lamp\nLuck: 2 (refresh 3)\n";
  expectChanged(step(counter, "luck", 1), "## Mirela of Tarn\nLuck: 5\nGear: rope; lamp\nLuck: 3 (refresh 3)\n", "2", "3");
  const boxes = "## Mirela of Tarn\nStrain: [ ][ ][ ]\nStrain: [ ][ ]\n";
  expectChanged(tick(boxes, "strain", 0, true), "## Mirela of Tarn\nStrain: [ ][ ][ ]\nStrain: [x][ ]\n", "[ ][ ]", "[x][ ]");
  expect(tick(boxes, "strain", 2, true).ok).toBe(false);
});

test("a pool that stands twice on one line: the last one is changed", () => {
  const text = "## Mirela of Tarn\nVigor: 1/9   Vigor: 4/9\n";
  expectChanged(step(text, "vigor", 1), "## Mirela of Tarn\nVigor: 1/9   Vigor: 5/9\n", "4/9", "5/9");
});

test("a pool and a counter on one line: only the clicked one changes", () => {
  const text = "## Mirela of Tarn\nVigor: 4/9   Luck: 4 (refresh 3)\n";
  expectChanged(step(text, "vigor", 1), "## Mirela of Tarn\nVigor: 5/9   Luck: 4 (refresh 3)\n", "4/9", "5/9");
  expectChanged(step(text, "luck", 1), "## Mirela of Tarn\nVigor: 4/9   Luck: 5 (refresh 3)\n", "4", "5");
});

test("a pool whose number grows by a digit pushes the counter after it along, and that counter is still found", () => {
  const text = "## Mirela of Tarn\nVigor: 9/15   Luck: 4\n";
  const grown = ok(step(text, "vigor", 1));
  expect(grown.text).toBe("## Mirela of Tarn\nVigor: 10/15   Luck: 4\n");
  expectChanged(step(grown.text, "luck", -1), "## Mirela of Tarn\nVigor: 10/15   Luck: 3\n", "4", "3");
});

test("a counter followed by text keeps the text: \"3 (refresh 3)\" becomes \"4 (refresh 3)\"", () => {
  expectChanged(step("## Mirela of Tarn\nLuck: 3 (refresh 3)\n", "luck", 1), "## Mirela of Tarn\nLuck: 4 (refresh 3)\n", "3", "4");
  expectChanged(step("## Mirela of Tarn\nLuck: 3 (refresh 3)\n", "luck", -1), "## Mirela of Tarn\nLuck: 2 (refresh 3)\n", "3", "2");
});

test("a counter with a sign of money or words right behind it keeps them", () => {
  // U+00A5 is the yen sign.
  expectChanged(step("## Mirela of Tarn\nCoins: 4200¥\n", "coins", -1), "## Mirela of Tarn\nCoins: 4199¥\n", "4200", "4199");
  expectChanged(step("## Mirela of Tarn\nCoins: 99 silver, 2 owed to Brack\n", "coins", 1), "## Mirela of Tarn\nCoins: 100 silver, 2 owed to Brack\n", "99", "100");
});

test("a pool's number grows and shrinks by a digit: \"9/15\" becomes \"10/15\", and \"10/15\" becomes \"9/15\"", () => {
  expectChanged(step("## Mirela of Tarn\nGrit: 9/15 (winded)   Luck: 2\n", "grit", 1), "## Mirela of Tarn\nGrit: 10/15 (winded)   Luck: 2\n", "9/15", "10/15");
  expectChanged(step("## Mirela of Tarn\nGrit: 10/15 (winded)   Luck: 2\n", "grit", -1), "## Mirela of Tarn\nGrit: 9/15 (winded)   Luck: 2\n", "10/15", "9/15");
});

test("a pool's number gains and loses a minus sign: \"0/15\" becomes \"-1/15\" when the pack says \"-max\", and back", () => {
  expectChanged(step("## Mirela of Tarn\nGrit: 0/15 (winded)   Luck: 2\n", "grit", -1), "## Mirela of Tarn\nGrit: -1/15 (winded)   Luck: 2\n", "0/15", "-1/15");
  expectChanged(step("## Mirela of Tarn\nGrit: -1/15 (winded)   Luck: 2\n", "grit", 1), "## Mirela of Tarn\nGrit: 0/15 (winded)   Luck: 2\n", "-1/15", "0/15");
});

test("a counter and counted boxes grow and shrink by a digit, and a counter by a minus sign", () => {
  expectChanged(step("## Mirela of Tarn\nCoins: 9 left\n", "coins", 1), "## Mirela of Tarn\nCoins: 10 left\n", "9", "10");
  expectChanged(step("## Mirela of Tarn\nCoins: 10 left\n", "coins", -1), "## Mirela of Tarn\nCoins: 9 left\n", "10", "9");
  expectChanged(step("## Mirela of Tarn\nHeat: 0 (calm)\n", "heat", -1), "## Mirela of Tarn\nHeat: -1 (calm)\n", "0", "-1");
  expectChanged(step("## Mirela of Tarn\nHeat: -1 (calm)\n", "heat", 1), "## Mirela of Tarn\nHeat: 0 (calm)\n", "-1", "0");
  expectChanged(step("## Mirela of Tarn\nBruises: 9 / 11 (sore)\n", "bruises", 1), "## Mirela of Tarn\nBruises: 10 / 11 (sore)\n", "9/11", "10/11");
  expectChanged(step("## Mirela of Tarn\nBruises: 10 / 11 (sore)\n", "bruises", -1), "## Mirela of Tarn\nBruises: 9 / 11 (sore)\n", "10/11", "9/11");
});

test("ticking box 2 (the click counts it as 1) of \"[x][ ] [ ]<tab>[ ]\" keeps the spacing, and so does every other box", () => {
  const text = "## Mirela of Tarn\nStrain: [x][ ] [ ]\t[ ]\n";
  expectChanged(tick(text, "strain", 1, true), "## Mirela of Tarn\nStrain: [x][x] [ ]\t[ ]\n", "[x][ ][ ][ ]", "[x][x][ ][ ]");
  expectChanged(tick(text, "strain", 2, true), "## Mirela of Tarn\nStrain: [x][ ] [x]\t[ ]\n", "[x][ ][ ][ ]", "[x][ ][x][ ]");
  expectChanged(tick(text, "strain", 3, true), "## Mirela of Tarn\nStrain: [x][ ] [ ]\t[x]\n", "[x][ ][ ][ ]", "[x][ ][ ][x]");
  expectChanged(tick(text, "strain", 0, false), "## Mirela of Tarn\nStrain: [ ][ ] [ ]\t[ ]\n", "[x][ ][ ][ ]", "[ ][ ][ ][ ]");
});

test("a box ticked with a capital X is cleared to \"[ ]\", and a new tick beside it leaves the capital X as it is", () => {
  expectChanged(tick("## Mirela of Tarn\nStrain: [X][x][ ]\n", "strain", 0, false), "## Mirela of Tarn\nStrain: [ ][x][ ]\n", "[x][x][ ]", "[ ][x][ ]");
  expectChanged(tick("## Mirela of Tarn\nStrain: [X][ ][ ]\n", "strain", 2, true), "## Mirela of Tarn\nStrain: [X][ ][x]\n", "[x][ ][ ]", "[x][ ][x]");
});

test("a box that already is as wanted comes back ok with the text unchanged, capital X and all", () => {
  const text = "## Mirela of Tarn\nStrain: [X][x][ ]\n";
  expectUnchanged(tick(text, "strain", 0, true), "## Mirela of Tarn\nStrain: [X][x][ ]\n", "[x][x][ ]");
  expectUnchanged(tick(text, "strain", 1, true), "## Mirela of Tarn\nStrain: [X][x][ ]\n", "[x][x][ ]");
  expectUnchanged(tick(text, "strain", 2, false), "## Mirela of Tarn\nStrain: [X][x][ ]\n", "[x][x][ ]");
});

test("a note after the boxes survives a tick", () => {
  const text = "## Mirela of Tarn\nStrain: [ ][ ][ ] shaken since the bridge\n";
  expectChanged(tick(text, "strain", 2, true), "## Mirela of Tarn\nStrain: [ ][ ][x] shaken since the bridge\n", "[ ][ ][ ]", "[ ][ ][x]");
});

test("a ticked track between two other pairs on one line: only the clicked one changes", () => {
  const text = "## Mirela of Tarn\nLuck: 3   Strain: [ ][x][ ]   Vigor: 4/9\n";
  expectChanged(tick(text, "strain", 0, true), "## Mirela of Tarn\nLuck: 3   Strain: [x][x][ ]   Vigor: 4/9\n", "[ ][x][ ]", "[x][x][ ]");
  expectChanged(tick(text, "strain", 1, false), "## Mirela of Tarn\nLuck: 3   Strain: [ ][ ][ ]   Vigor: 4/9\n", "[ ][x][ ]", "[ ][ ][ ]");
  expectChanged(step(text, "vigor", -1), "## Mirela of Tarn\nLuck: 3   Strain: [ ][x][ ]   Vigor: 3/9\n", "4/9", "3/9");
});

test("the first and the last of 24 boxes can be ticked, a 25th cannot", () => {
  const text = "## Mirela of Tarn\nStrain: " + "[ ]".repeat(24) + "\n";
  expectChanged(tick(text, "strain", 23, true), "## Mirela of Tarn\nStrain: " + "[ ]".repeat(23) + "[x]\n", "[ ]".repeat(24), "[ ]".repeat(23) + "[x]");
  expectChanged(tick(text, "strain", 0, true), "## Mirela of Tarn\nStrain: [x]" + "[ ]".repeat(23) + "\n", "[ ]".repeat(24), "[x]" + "[ ]".repeat(23));
  expect(tick(text, "strain", 24, true).ok).toBe(false);
});

test("the same line in other blocks stays, and so do signs outside the plain alphabet earlier in the file", () => {
  // U+1F3B2 is a die (two code units in the file's text), U+00FC a u with two dots, U+00DF a sharp s.
  const text = "# The Company \u{1F3B2}\n\nGrüße: bring dice\n\n## Oskar of Fenn\nVigor: 4/9\n\n## Mirela of Tarn\nVigor: 4/9\n\n## Table rules\nVigor: 4/9\n";
  const want = "# The Company \u{1F3B2}\n\nGrüße: bring dice\n\n## Oskar of Fenn\nVigor: 4/9\n\n## Mirela of Tarn\nVigor: 5/9\n\n## Table rules\nVigor: 4/9\n";
  expectChanged(step(text, "vigor", 1), want, "4/9", "5/9");
});

test("indentation, spaces around the number and spaces at the end of the line stay", () => {
  const text = "## Mirela of Tarn\n\t  Vigor:   4 / 9   \nGear: rope\n";
  expectChanged(step(text, "vigor", 1), "## Mirela of Tarn\n\t  Vigor:   5 / 9   \nGear: rope\n", "4/9", "5/9");
  const boxes = "## Mirela of Tarn\n    Strain:\t[ ] [ ]  \n";
  expectChanged(tick(boxes, "strain", 1, true), "## Mirela of Tarn\n    Strain:\t[ ] [x]  \n", "[ ][ ]", "[ ][x]");
});

test("a tags line with a label and a colon of its own, or a slots line, does not hide the number after it on the line", () => {
  const tags = "## Mirela of Tarn\nTraits: Motto: Never Kneel;  Trouble: Old Debts   Luck: 3\n";
  expectChanged(step(tags, "luck", 1), "## Mirela of Tarn\nTraits: Motto: Never Kneel;  Trouble: Old Debts   Luck: 4\n", "3", "4");
  const slots = "## Mirela of Tarn\nScars: Light (2): Split Lip (healing); Deep (4): -   Vigor: 4/9 (resting)\n";
  expectChanged(step(slots, "vigor", 1), "## Mirela of Tarn\nScars: Light (2): Split Lip (healing); Deep (4): -   Vigor: 5/9 (resting)\n", "4/9", "5/9");
});

test("line names in another alphabet are found and changed like any other", () => {
  const other = sheetSchema.parse({
    trackers: [
      { id: "sila", line: "Сила", kind: "pool" },
      { id: "udacha", line: "Удача", kind: "counter" },
      { id: "energie", line: "Énergie vitale", kind: "boxes", mode: "ticked" },
    ],
    ratings: [],
    lists: [],
  });
  const text = "## Мирела of Tarn\nСила: 4/9   Удача: 2\nÉnergie vitale: [ ][ ]\n";
  expectChanged(changeTracker(text, "мирела", other, "sila", { step: 1 }), "## Мирела of Tarn\nСила: 5/9   Удача: 2\nÉnergie vitale: [ ][ ]\n", "4/9", "5/9");
  expectChanged(changeTracker(text, "Мирела", other, "udacha", { step: 1 }), "## Мирела of Tarn\nСила: 4/9   Удача: 3\nÉnergie vitale: [ ][ ]\n", "2", "3");
  expectChanged(changeTracker(text, "Мирела", other, "energie", { tick: 1, on: true }), "## Мирела of Tarn\nСила: 4/9   Удача: 2\nÉnergie vitale: [ ][x]\n", "[ ][ ]", "[ ][x]");
});

test("several clicks one after another each change their own number in the file the last one left", () => {
  let text = "## Mirela of Tarn (player: Ines)\r\nVigor: 9/12   Luck: 9 (refresh 3)\r\nBruises: 9/11\r\nStrain: [ ] [ ]\r\n";
  text = ok(step(text, "vigor", 1)).text;
  text = ok(step(text, "luck", 1)).text;
  text = ok(step(text, "bruises", 1)).text;
  text = ok(tick(text, "strain", 1, true)).text;
  expect(text).toBe("## Mirela of Tarn (player: Ines)\r\nVigor: 10/12   Luck: 10 (refresh 3)\r\nBruises: 10/11\r\nStrain: [ ] [x]\r\n");
  text = ok(step(text, "vigor", -1)).text;
  text = ok(step(text, "luck", -1)).text;
  text = ok(step(text, "bruises", -1)).text;
  text = ok(tick(text, "strain", 1, false)).text;
  expect(text).toBe("## Mirela of Tarn (player: Ines)\r\nVigor: 9/12   Luck: 9 (refresh 3)\r\nBruises: 9/11\r\nStrain: [ ] [ ]\r\n");
});

// ---- the told form (point 12) ----

const base = (id: string, name: string) => ({ id, name });

test("a pool is told as current, slash, maximum", () => {
  expect(toldForm({ ...base("vigor", "Vigor"), kind: "pool", current: 13, max: 15 })).toBe("13/15");
  expect(toldForm({ ...base("grit", "Grit"), kind: "pool", current: -3, max: 12, low: true })).toBe("-3/12");
  expect(toldForm({ ...base("favour", "Favour"), kind: "pool", current: 17, max: 15 })).toBe("17/15");
});

test("a counter is told as its number alone, without the second number beside it", () => {
  expect(toldForm({ ...base("luck", "Luck"), kind: "counter", value: 3 })).toBe("3");
  expect(toldForm({ ...base("luck", "Luck"), kind: "counter", value: 3, aside: { word: "refresh", value: 3 } })).toBe("3");
  expect(toldForm({ ...base("heat", "Heat"), kind: "counter", value: -2 })).toBe("-2");
});

test("counted boxes are told as filled, slash, size, also when more are filled than there are", () => {
  expect(toldForm({ ...base("bruises", "Bruises"), kind: "boxes", mode: "count", filled: 2, size: 11 })).toBe("2/11");
  expect(toldForm({ ...base("bruises", "Bruises"), kind: "boxes", mode: "count", filled: 13, size: 11, group: 5 })).toBe("13/11");
});

test("ticked boxes are told box by box with a small x and nothing between", () => {
  expect(toldForm({ ...base("strain", "Strain"), kind: "boxes", mode: "ticked", ticked: [true, false, false] })).toBe("[x][ ][ ]");
  expect(toldForm({ ...base("strain", "Strain"), kind: "boxes", mode: "ticked", ticked: [false], values: [1] })).toBe("[ ]");
  expect(toldForm({ ...base("strain", "Strain"), kind: "boxes", mode: "ticked", ticked: [true, true] })).toBe("[x][x]");
});

test("what a click tells is in the told form, however the line is written, and matches what the screen shows", () => {
  const text = sheetOf("Vigor:  4 / 9 (winded)", "Grit: -2/6", "Luck: 3 (refresh 5)", "Bruises: 2 /11 sore", "Strain: [X] [ ]\t[x] frayed");
  const told = (id: string) => shownAs(text, "Mirela", GAME, id);
  expect([told("vigor"), told("grit"), told("luck"), told("bruises"), told("strain")]).toEqual(["4/9", "-2/6", "3", "2/11", "[x][ ][x]"]);
  const pool = ok(step(text, "vigor", 1));
  expect([pool.from, pool.to]).toEqual(["4/9", "5/9"]);
  const below = ok(step(text, "grit", -1));
  expect([below.from, below.to]).toEqual(["-2/6", "-3/6"]);
  const counter = ok(step(text, "luck", 1));
  expect([counter.from, counter.to]).toEqual(["3", "4"]);
  const count = ok(step(text, "bruises", 1));
  expect([count.from, count.to]).toEqual(["2/11", "3/11"]);
  const ticked = ok(tick(text, "strain", 1, true));
  expect([ticked.from, ticked.to]).toEqual(["[x][ ][x]", "[x][x][x]"]);
  expect(shownAs(ticked.text, "Mirela", GAME, "strain")).toBe(ticked.to);
});

// Found by the review of the whole change: a second number that goes on as a group of digits or a decimal is no
// pair, so a click leaves the line alone instead of counting against the wrong maximum.
test("a pool or a counted track whose second number goes on as another number is not clicked", () => {
  for (const line of ["Vigor: 950/1,500", "Vigor: 7/9.5", "Vigor: 2/1'000"]) {
    expect(step(`## Mirela of Tarn\n${line}\n`, "vigor", -1).ok, line).toBe(false);
    expect(step(`## Mirela of Tarn\n${line}\n`, "vigor", 1).ok, line).toBe(false);
  }
  expectChanged(step("## Mirela of Tarn\nVigor: 13/15 100 gold\n", "vigor", -1), "## Mirela of Tarn\nVigor: 12/15 100 gold\n", "13/15", "12/15");
});

test("a counter that goes on as another number after a space is not clicked", () => {
  for (const line of ["Coins: 3 - 4", "Coins: 3 +1"]) expect(step(`## Mirela of Tarn\n${line}\n`, "coins", 1).ok, line).toBe(false);
  expectChanged(step("## Mirela of Tarn\nCoins: 3 - spent some\n", "coins", 1), "## Mirela of Tarn\nCoins: 4 - spent some\n", "3", "4");
});
