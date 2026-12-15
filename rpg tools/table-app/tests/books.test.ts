// books.json: the rulebooks a pack was written from, and where their printed page numbers stand in the PDF.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { loadSettings } from "../server/config.ts";
import { booksRule, buildTableNote } from "../server/table/round.ts";
import { loadPack } from "../server/systems/registry.ts";
import { booksSchema, chosenFile, pageFileName, printedPage, readChosen, withChosen } from "../shared/books.ts";
import { bookState, offeredFiles } from "../web/rulebookRules.ts";
import { applyServer, initialState } from "../web/store.ts";
import { bolGame } from "./helpers/tableHelpers.ts";

const BOOK = { id: "core", title: "Tales of the Loop Road", edition: "Second Edition", printing: "The 2019 PDF of 40 pages.", filePages: 40, pages: [{ file: 5, printed: 1 }] };
const books = (change: (b: any) => void = () => {}) => {
  const book = structuredClone(BOOK) as any;
  change(book);
  return { format: 1, books: [book] };
};
const issue = (value: unknown) => {
  const parsed = booksSchema.safeParse(value);
  return parsed.success ? null : `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}`;
};

test("printed page numbers begin where the pack says, and a page's file is named by its printed number", () => {
  expect(printedPage(BOOK, 4)).toBeNull();
  expect(printedPage(BOOK, 5)).toBe(1);
  expect(printedPage(BOOK, 40)).toBe(36);
  expect(pageFileName(BOOK, 1)).toBe("pdf-0001.txt");
  expect(pageFileName(BOOK, 5)).toBe("p0001.txt");
  expect(pageFileName(BOOK, 40)).toBe("p0036.txt");
  // A book with plates in the middle: numbers stop, then go on where the print goes on.
  const plates = { pages: [{ file: 3, printed: 1 }, { file: 13, printed: null }, { file: 17, printed: 11 }] };
  expect([2, 3, 12, 13, 16, 17, 20].map((p) => printedPage(plates, p))).toEqual([null, 1, 10, null, null, 11, 14]);
  expect(pageFileName(plates, 14)).toBe("pdf-0014.txt");
});

test("a books.json must describe each book fully, and its page numbers must be possible", () => {
  expect(issue(books())).toBeNull();
  expect(issue({ format: 1, books: [] })).toMatch(/^books/);
  expect(issue(books((b) => delete b.printing))).toMatch(/^books\.0\.printing/);
  expect(issue(books((b) => (b.title = "Two\nlines")))).toBe("books.0.title: must be one line of plain text");
  expect(issue(books((b) => (b.id = "Core Book")))).toMatch(/^books\.0\.id/);
  expect(issue(books((b) => (b.extra = true)))).not.toBeNull();
  // Numbers that begin after the file ends, or that do not go up.
  expect(issue(books((b) => (b.pages = [{ file: 41, printed: 1 }])))).toBe("books.0.pages: must go up page by page and stay inside the file");
  expect(issue(books((b) => (b.pages = [{ file: 5, printed: 1 }, { file: 5, printed: 9 }])))).toBe("books.0.pages: must go up page by page and stay inside the file");
  // Two pages with one printed number would be one text file written twice.
  expect(issue(books((b) => (b.pages = [{ file: 5, printed: 1 }, { file: 20, printed: 3 }])))).toBe("books.0.pages: gives two pages the printed number 3");
  expect(issue({ format: 1, books: [BOOK, BOOK] })).toBe("books.1.id: is the name of two books");
  // A stretch without printed numbers in the middle (plates) is fine.
  expect(issue(books((b) => (b.pages = [{ file: 3, printed: 1 }, { file: 13, printed: null }, { file: 17, printed: 11 }])))).toBeNull();
  // The file names have four digits: a run may not count past page 9999.
  expect(issue(books((b) => (b.pages = [{ file: 5, printed: 9990 }])))).toBe("books.0.pages: counts past page 9999");
  expect(issue(books((b) => (b.pages = [{ file: 5, printed: 9964 }])))).toBeNull();
});

test("a pack whose books.json has a mistake is refused in one plain sentence, like any other mistake in a pack", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "books-"));
  const pack = path.join(dir, "tales");
  fs.mkdirSync(pack);
  fs.writeFileSync(path.join(pack, "system.json"), JSON.stringify({ format: 8, id: "tales", name: "Tales", version: "0.1.0", words: { campaign: "mystery", character: "kid", characters: "kids", liveNumbers: "Luck" }, prose: { start: ["rules.md"] }, sheet: { trackers: [], ratings: [], lists: [] }, dice: { rolls: [{ id: "roll", name: "Roll", engine: "sum", dice: { count: 2, sides: 6 } }], gm: { examples: "Example: 2d6 -> {count:2,sides:6}." } } }));
  fs.writeFileSync(path.join(pack, "rules.md"), "# Tales\n");
  fs.writeFileSync(path.join(pack, "table.md"), "## Your rolls\n\nA.\n\n## The players' rolls\n\nB.\n\n## Fights\n\nC.\n");
  const problem = (content: string) => {
    fs.writeFileSync(path.join(pack, "books.json"), content);
    const state = loadPack(pack);
    return state.ok ? null : state.problem;
  };
  expect(loadPack(pack)).toMatchObject({ ok: true, pack: { books: [] } });
  expect(problem(JSON.stringify(books()))).toBeNull();
  expect(problem("{ nope")).toBe('The rules pack "tales" cannot be used: its books.json cannot be read (it is not valid JSON).');
  expect(problem(JSON.stringify({ format: 2, books: [] }))).toBe('The rules pack "tales" cannot be used: it was made for a newer version of the Table.');
  expect(problem(JSON.stringify(books((b) => (b.filePages = 0))))).toMatch(/^The rules pack "tales" cannot be used: its books\.json has a mistake at "books\.0\.filePages"/);
  expect(problem(JSON.stringify(books((b) => (b.colour = "red"))))).toBe('The rules pack "tales" cannot be used: its books.json has an entry this Table does not know (books.0.colour); it was made for a newer version of the Table, or the entry is misspelt.');
});

test("which file is which book is kept in the settings, and read back whatever stands there", () => {
  expect(readChosen({ bol: { core: "Lemuria\\book.pdf" }, fate: { core: "", extra: 7 }, "Not A Game": { core: "x.pdf" }, tales: "x", n: null })).toEqual({ bol: { core: "Lemuria\\book.pdf" } });
  for (const raw of [undefined, null, "x", 7, []]) expect(readChosen(raw)).toEqual({});
  // Names every object has of its own are games and books like any other, and never reach the object's own parts.
  const odd = readChosen(JSON.parse('{ "constructor": { "tostring": "a.pdf" }, "__proto__": { "core": "b.pdf" } }'));
  expect(Object.keys(odd)).toEqual(["constructor"]);
  expect(chosenFile(odd, "constructor", "tostring")).toBe("a.pdf");
  expect(chosenFile({}, "constructor", "name")).toBeNull();
  expect(chosenFile({ bol: {} }, "bol", "constructor")).toBeNull();
  expect(({} as Record<string, unknown>).core).toBeUndefined();

  let chosen = withChosen({}, "bol", "core", "a.pdf");
  chosen = withChosen(chosen, "bol", "companion", "b.pdf");
  chosen = withChosen(chosen, "fate", "core", "c.pdf");
  expect(chosen).toEqual({ bol: { core: "a.pdf", companion: "b.pdf" }, fate: { core: "c.pdf" } });
  chosen = withChosen(chosen, "fate", "core", null);
  expect(chosen).toEqual({ bol: { core: "a.pdf", companion: "b.pdf" } });
  expect(withChosen(chosen, "nope", "core", null)).toEqual(chosen);

  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "settings-")), "settings.json");
  expect(loadSettings(file).books).toEqual({});
  fs.writeFileSync(file, JSON.stringify({ sendImmediately: true, books: { bol: { core: "Lemuria\\book.pdf" } } }));
  expect(loadSettings(file)).toMatchObject({ sendImmediately: true, books: { bol: { core: "Lemuria\\book.pdf" } } });
});

test("the notes tell the GM of a rulebook only when one is at hand, as their last numbered point", () => {
  const base = { campaignFolder: "Saga", lanes: [], game: bolGame };
  const book = { title: "Barbarians of Lemuria", edition: "Mythic+ Edition", folder: "Rules\\.text\\bol\\core" };
  expect(buildTableNote(base)).not.toMatch(/rulebook/i);
  expect(buildTableNote({ ...base, books: [] })).toBe(buildTableNote(base));
  const withBook = buildTableNote({ ...base, books: [book] });
  expect(withBook).toBe(`${buildTableNote(base)}\n15. ${booksRule([book])}`);
  // With pictures there are two more points before it.
  expect(buildTableNote({ ...base, pictures: true, books: [book] })).toContain(`\n17. ${booksRule([book])}`);
  // Written-out instructions still come last.
  const written = buildTableNote({ ...base, books: [book], skillText: "RULES" });
  expect(written.indexOf("15. The rulebook is at hand")).toBeLessThan(written.indexOf("# Game Master instructions"));
  expect(written.indexOf("15. The rulebook is at hand")).toBeGreaterThan(0);

  const rule = booksRule([book]);
  expect(rule).toContain("The rulebook is at hand as text, page by page: *Barbarians of Lemuria, Mythic+ Edition* in the folder `Rules\\.text\\bol\\core`.");
  expect(rule).toContain("`p0067.txt` is page 67");
  expect(rule).toContain("never open a PDF itself");
  expect(rule).toContain("search that folder with Grep (`path` set to it): next to the folders rule 2 names, a search may name this one too.");
  // The pack speaks of pages "in the PDF file": here the files carry the printed number already.
  expect(rule).toContain("Use the skill's printed page numbers as they stand: nothing is added to them here.");
  const two = booksRule([book, { title: "Companion", edition: "First Edition", folder: "Rules\\.text\\bol\\companion" }]);
  expect(two).toContain("The rulebooks are at hand as text, page by page: *Barbarians of Lemuria, Mythic+ Edition* in the folder `Rules\\.text\\bol\\core`; *Companion, First Edition* in the folder `Rules\\.text\\bol\\companion`.");
  expect(two).toContain("search a book's folder with Grep (`path` set to it): next to the folders rule 2 names, a search may name these too.");
});

test("the Rulebooks page offers the likely PDFs first and finds any by a part of its name", () => {
  const files = ["Fate\\Fate Core.pdf", "Lemuria\\Barbarians of Lemuria Rulebook v1.pdf", "Lemuria\\ilide.info-barbarians-of-lemuria-explicit.pdf", "Shadowrun\\SR5 Core.pdf"].map((p) => ({ path: p, mb: 12 }));
  const book = { title: "Barbarians of Lemuria", systemName: "Barbarians of Lemuria" };
  expect(offeredFiles(files, book, "").map((f) => f.path)).toEqual([files[1].path, files[2].path, files[0].path, files[3].path]);
  expect(offeredFiles(files, book, "  ilide LEMURIA ").map((f) => f.path)).toEqual([files[2].path]);
  expect(offeredFiles(files, book, "core").map((f) => f.path)).toEqual([files[0].path, files[3].path]);
  expect(offeredFiles(files, book, "dragon")).toEqual([]);
  // A title without a word of its own in any path leaves the order as it was.
  expect(offeredFiles(files, { title: "Zzz", systemName: "Qqq" }, "").map((f) => f.path)).toEqual(files.map((f) => f.path));

  const info = { system: "bol", systemName: "Barbarians of Lemuria", id: "core", title: "T", edition: "E", printing: "P", file: null, ready: false };
  expect(bookState(info)).toEqual({ label: "Not chosen", kind: "missing" });
  expect(bookState({ ...info, file: "a.pdf", ready: true })).toEqual({ label: "At hand", kind: "ok" });
  expect(bookState({ ...info, file: "a.pdf", problem: "gone" })).toEqual({ label: "Not usable", kind: "bad" });
  expect(bookState({ ...info, file: "a.pdf", ready: true, working: true })).toEqual({ label: "Reading…", kind: "missing" });
});

test("the window keeps what the Rulebooks page was told, and counts the answers", () => {
  const info = { folder: "C:\\Work\\Rules", expected: "C:\\Work\\Rules", books: [], files: [] };
  let s = applyServer(initialState, { type: "rulebooks", rulebooks: info });
  expect(s.rulebooks).toEqual(info);
  expect(s.rulebooksSaid).toBeNull();
  s = applyServer(s, { type: "rulebooks", rulebooks: info, said: { ok: true, text: "Done." } });
  expect(s.rulebooksSaid).toEqual({ ok: true, text: "Done.", seq: 1 });
  // An answer without words keeps the last words; the same words again count as new.
  s = applyServer(s, { type: "rulebooks", rulebooks: info });
  expect(s.rulebooksSaid?.seq).toBe(1);
  s = applyServer(s, { type: "rulebooks", rulebooks: info, said: { ok: true, text: "Done." } });
  expect(s.rulebooksSaid?.seq).toBe(2);
  // The list of campaigns arriving again does not forget it.
  const again = applyServer(s, { type: "campaigns", campaigns: [], systems: [], settings: { sendImmediately: false }, speech: { status: "off", reason: "" }, pictures: null, voices: null, model: null });
  expect(again.rulebooks).toEqual(info);
  expect(again.rulebooksSaid?.seq).toBe(2);
});
