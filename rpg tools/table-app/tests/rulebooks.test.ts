// The rulebooks as text: the owner says which PDF is which book, the Table copies its pages to text files named by
// their printed page, and only those pages are opened to the Game Master.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { OpenPdf } from "../server/rulebooks/pdfText.ts";
import { EVENING_FIRST, Rulebooks, STAMP_FILE, TEXT_FOLDER, answerRulebooks, listPdfs, notAtHandNote, sourceFile, type Outcome } from "../server/rulebooks/rulebooks.ts";
import { loadPack, type Pack } from "../server/systems/registry.ts";
import type { ChosenBooks } from "../shared/books.ts";
import type { RulebooksInfo } from "../shared/protocol.ts";
import { makePdf } from "./helpers/pdfHelper.ts";
import { BOL, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";

const SYSTEM = { format: 8, id: "tales", name: "Tales of the Loop Road", version: "0.1.0", words: { campaign: "mystery", character: "kid", characters: "kids", liveNumbers: "Condition and Luck" }, prose: { start: ["rules.md"] }, sheet: { trackers: [], ratings: [], lists: [] }, dice: { rolls: [{ id: "roll", name: "Roll", engine: "sum", dice: { count: 2, sides: 6 } }], gm: { examples: "Example: 2d6 -> {count:2,sides:6}." } } };
const TABLE = "## Your rolls\n\nRoll in the open.\n\n## The players' rolls\n\nCount their sixes.\n\n## Fights\n\nThere are none.\n";
/** A book of four pages in the PDF: a cover without a number, then printed pages 1 to 3. */
const BOOKS = { format: 1, books: [{ id: "core", title: "Tales of the Loop Road", edition: "Second Edition", printing: "The 2019 PDF of 4 pages.", filePages: 4, pages: [{ file: 2, printed: 1 }] }] };
const PAGES = [["Tales of the Loop Road"], ["Chapter one", "Kids roll sixes to succeed, and this line is long enough to count as text."], ["Trouble: every kid has an Iron Will of two, written out here at some length."], ["Index", "Sixes, 1. Trouble, 2. And a little more so that the page counts as text."]];

let work: string;
let rules: string;
let systemsDir: string;
let chosen: ChosenBooks;
let opened: string[];
/** False: the settings file cannot be written. */
let canSave: boolean;
/** True: an evening is being played. */
let playing: boolean;

function pack(): Pack {
  const state = loadPack(path.join(systemsDir, "tales"));
  if (!state.ok) throw new Error(state.problem);
  return state.pack;
}

/** A reader that gives these pages for any file, so a test need not make a PDF. */
const pagesOf = (pages: string[]) => async (file: string): Promise<OpenPdf> => {
  opened.push(path.basename(file));
  return { pages: pages.length, text: async (n) => pages[n - 1], close: async () => {} };
};

function books(over: { openPdf?: (file: string) => Promise<OpenPdf>; rulesDir?: () => string | null } = {}) {
  return new Rulebooks({
    rulesDir: over.rulesDir ?? (() => rules),
    expected: () => path.join(work, "Rules"),
    systemsDir,
    chosen: () => chosen,
    save: (next) => {
      if (canSave) chosen = next;
      return canSave;
    },
    blocked: () => (playing ? EVENING_FIRST : null),
    retryMs: 1,
    now: () => new Date("2026-12-06T10:00:00Z"),
    ...(over.openPdf ? { openPdf: over.openPdf } : {}),
  });
}
const dirOf = () => path.join(rules, TEXT_FOLDER, "tales", "core");
const text = (name: string) => fs.readFileSync(path.join(dirOf(), name), "utf8");

beforeEach(() => {
  work = fs.mkdtempSync(path.join(os.tmpdir(), "rulebooks-"));
  rules = path.join(work, "Rules");
  fs.mkdirSync(path.join(rules, "Tales"), { recursive: true });
  fs.writeFileSync(path.join(rules, "Tales", "Loop Road 2e.pdf"), makePdf(PAGES));
  systemsDir = path.join(work, "systems");
  fs.mkdirSync(path.join(systemsDir, "tales"), { recursive: true });
  fs.writeFileSync(path.join(systemsDir, "tales", "system.json"), JSON.stringify(SYSTEM));
  fs.writeFileSync(path.join(systemsDir, "tales", "rules.md"), "# Tales\n\nThe rules.\n");
  fs.writeFileSync(path.join(systemsDir, "tales", "table.md"), TABLE);
  fs.writeFileSync(path.join(systemsDir, "tales", "books.json"), JSON.stringify(BOOKS));
  chosen = {};
  opened = [];
  canSave = true;
  playing = false;
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("the Lemuria pack names its rulebook, with the page where the printed numbers begin", () => {
  expect(BOL.books).toEqual([expect.objectContaining({ id: "core", title: "Barbarians of Lemuria", edition: "Mythic+ Edition", filePages: 234, pages: [{ file: 3, printed: 1 }] })]);
  expect(fs.existsSync(path.join(SYSTEMS_DIR, "bol", "books.json"))).toBe(true);
});

test("choosing a book reads the real PDF and writes one text file per page, named by the printed page", async () => {
  const table = books();
  expect(table.ready(pack())).toEqual([]);
  const said = await table.choose("tales", "core", "Tales\\Loop Road 2e.pdf");
  expect(said).toEqual({ ok: true, text: '"Loop Road 2e.pdf" is now "Tales of the Loop Road, Second Edition". The Game Master can look things up in it from the next evening on.' });
  // The cover has no printed number and is named by its place in the PDF; the rest by their printed page.
  expect(fs.readdirSync(dirOf()).sort()).toEqual([STAMP_FILE, "p0001.txt", "p0002.txt", "p0003.txt", "pdf-0001.txt"]);
  expect(text("pdf-0001.txt")).toBe("[Tales of the Loop Road, Second Edition. A page without a printed number (page 1 of the PDF).]\n\nTales of the Loop Road\n");
  expect(text("p0001.txt")).toBe("[Tales of the Loop Road, Second Edition. Printed page 1 (page 2 of the PDF).]\n\nChapter one\nKids roll sixes to succeed, and this line is long enough to count as text.\n");
  expect(text("p0003.txt")).toContain("Printed page 3 (page 4 of the PDF)");
  // The choice is kept in this PC's settings, as the file's path inside the rulebooks folder.
  expect(chosen).toEqual({ tales: { core: "Tales\\Loop Road 2e.pdf" } });
  // From now on the Game Master of that game gets the book's pages, and nothing else of the rulebooks folder.
  expect(table.ready(pack())).toEqual([{ title: "Tales of the Loop Road", edition: "Second Edition", dir: dirOf() }]);
  expect(table.ready(BOL)).toEqual([]);
  // The folder says what it is, for an owner who finds it.
  expect(fs.readFileSync(path.join(rules, TEXT_FOLDER, "README.txt"), "utf8")).toContain("made by the Table");
  // The PDF itself was only read.
  expect(fs.readFileSync(path.join(rules, "Tales", "Loop Road 2e.pdf")).equals(makePdf(PAGES))).toBe(true);
});

test("the page shows each book a pack names, how it stands, and the PDFs to choose from", async () => {
  const table = books();
  fs.writeFileSync(path.join(rules, "other.pdf"), "x");
  fs.writeFileSync(path.join(rules, "notes.txt"), "x");
  let info = table.info();
  expect(info.folder).toBe(rules);
  expect(info.files).toEqual([{ path: "other.pdf", mb: 1 }, { path: "Tales\\Loop Road 2e.pdf", mb: 1 }]);
  // Lemuria's book and this one: every usable pack's books are listed.
  expect(info.books).toEqual([
    { system: "tales", systemName: "Tales of the Loop Road", id: "core", title: "Tales of the Loop Road", edition: "Second Edition", printing: "The 2019 PDF of 4 pages.", file: null, ready: false },
  ]);
  await table.choose("tales", "core", "Tales/Loop Road 2e.pdf");
  info = table.info();
  expect(info.books[0]).toMatchObject({ file: "Tales\\Loop Road 2e.pdf", ready: true });
  expect(info.books[0].problem).toBeUndefined();
  // The text copies are never offered as books.
  expect(info.files.map((f) => f.path)).toEqual(["other.pdf", "Tales\\Loop Road 2e.pdf"]);
});

test("a file with another number of pages is another printing and is refused: its page numbers would not match", async () => {
  const table = books({ openPdf: pagesOf(["one", "two"]) });
  const said = await table.choose("tales", "core", "Tales\\Loop Road 2e.pdf");
  expect(said).toEqual({ ok: false, text: '"Loop Road 2e.pdf" has 2 pages, and "Tales of the Loop Road, Second Edition" as the rules pack knows it has 4. It is another edition or printing, so its page numbers would not match.' });
  expect(chosen).toEqual({});
  expect(fs.existsSync(path.join(rules, TEXT_FOLDER))).toBe(false);
  expect(table.ready(pack())).toEqual([]);
});

test("a scan (pages without text) is refused, and so is a file that is no PDF", async () => {
  const scan = await books({ openPdf: pagesOf(["", "", "", "A little"]) }).choose("tales", "core", "Tales\\Loop Road 2e.pdf");
  expect(scan).toEqual({ ok: false, text: '"Loop Road 2e.pdf" is a scan: it holds pictures of its pages and hardly any text, so nothing can be looked up in it.' });
  fs.writeFileSync(path.join(rules, "broken.pdf"), "not a PDF");
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const broken = await books().choose("tales", "core", "broken.pdf");
  error.mockRestore();
  expect(broken).toEqual({ ok: false, text: '"broken.pdf" could not be read as a PDF. It may be damaged or locked with a password.' });
  expect(chosen).toEqual({});
  expect(fs.existsSync(dirOf())).toBe(false);
});

test("only a PDF inside the rulebooks folder can be chosen: no other file, no path out of it, no link, no text copy", async () => {
  const table = books({ openPdf: pagesOf(PAGES.map((p) => p.join(" "))) });
  const outside = path.join(work, "secret.pdf");
  fs.writeFileSync(outside, makePdf(PAGES));
  fs.writeFileSync(path.join(rules, "notes.txt"), "x");
  fs.mkdirSync(path.join(rules, TEXT_FOLDER, "x"), { recursive: true });
  fs.writeFileSync(path.join(rules, TEXT_FOLDER, "x", "copy.pdf"), "x");
  fs.symlinkSync(work, path.join(rules, "out"), "junction");
  for (const file of ["..\\secret.pdf", outside, "notes.txt", "Tales", ".text\\x\\copy.pdf", "out\\secret.pdf", "missing.pdf", "\\\\server\\share\\book.pdf", "", 7, null]) {
    expect(await table.choose("tales", "core", file), String(file)).toEqual({ ok: false, text: "That file is not a PDF in the rulebooks folder." });
    expect(sourceFile(rules, file), String(file)).toBeNull();
  }
  expect(await table.choose("tales", "nope", "Tales\\Loop Road 2e.pdf")).toEqual({ ok: false, text: "That book is not one a rules pack on this PC names." });
  expect(await table.choose("constructor", "core", "Tales\\Loop Road 2e.pdf")).toMatchObject({ ok: false });
  expect(opened).toEqual([]);
  expect(chosen).toEqual({});
  // The list of PDFs does not follow the link out of the folder either, and leaves the text copies out.
  expect(listPdfs(rules).files.map((f) => f.path)).toEqual(["Tales\\Loop Road 2e.pdf"]);
});

test("without a rulebooks folder nothing can be chosen, and the page says where the folder belongs", async () => {
  const table = books({ rulesDir: () => null });
  expect(table.info()).toEqual({ folder: null, expected: path.join(work, "Rules"), books: [expect.objectContaining({ id: "core", file: null, ready: false })], files: [] });
  expect(await table.choose("tales", "core", "Tales\\Loop Road 2e.pdf")).toEqual({ ok: false, text: `There is no rulebooks folder. Put your rulebook PDFs into ${path.join(work, "Rules")} and look again.` });
  expect(table.ready(pack())).toEqual([]);
  await table.refresh();
});

test("a book taken away is no longer the Game Master's: its pages are removed, the PDF stays", async () => {
  const table = books();
  await table.choose("tales", "core", "Tales\\Loop Road 2e.pdf");
  expect(await table.remove("tales", "core")).toEqual({ ok: true, text: 'The Game Master no longer has "Tales of the Loop Road" at hand. Your PDF was not touched.' });
  expect(chosen).toEqual({});
  expect(fs.existsSync(dirOf())).toBe(false);
  expect(fs.existsSync(path.join(rules, "Tales", "Loop Road 2e.pdf"))).toBe(true);
  expect(table.ready(pack())).toEqual([]);
  expect(await table.remove("tales", "nope")).toMatchObject({ ok: false });
});

test("a changed PDF or a changed description in the pack makes the copy stale: it is not handed over, and is made again", async () => {
  const table = books();
  await table.choose("tales", "core", "Tales\\Loop Road 2e.pdf");
  const pdf = path.join(rules, "Tales", "Loop Road 2e.pdf");
  // The PDF is replaced by another printing with the same number of pages.
  const other = PAGES.map((p, i) => (i === 1 ? ["Chapter one, corrected", "Kids roll fives and sixes to succeed, as the second printing has it."] : p));
  fs.writeFileSync(pdf, makePdf(other));
  fs.utimesSync(pdf, new Date("2027-01-01T00:00:00Z"), new Date("2027-01-01T00:00:00Z"));
  expect(table.ready(pack())).toEqual([]);
  expect(table.info().books[0]).toMatchObject({ ready: false, problem: "The file has changed since the Table read it. Choose it again." });
  await table.refresh();
  expect(table.ready(pack())).toHaveLength(1);
  expect(text("p0001.txt")).toContain("corrected");

  // The pack now says the printed numbers begin a page later (a Table update): the files are named anew.
  fs.writeFileSync(path.join(systemsDir, "tales", "books.json"), JSON.stringify({ ...BOOKS, books: [{ ...BOOKS.books[0], pages: [{ file: 3, printed: 1 }] }] }));
  expect(table.ready(pack())).toEqual([]);
  await table.refresh();
  expect(fs.readdirSync(dirOf()).sort()).toEqual([STAMP_FILE, "p0001.txt", "p0002.txt", "pdf-0001.txt", "pdf-0002.txt"]);
  expect(table.ready(pack())).toHaveLength(1);

  // The file is gone: the page says so, and nothing is handed over.
  fs.rmSync(pdf);
  expect(table.ready(pack())).toEqual([]);
  expect(table.info().books[0]).toMatchObject({ ready: false, problem: 'The file "Tales\\Loop Road 2e.pdf" is no longer in the rulebooks folder. Choose the book again.' });
  await table.refresh();
});

test("a stale copy that cannot be made again says why on the page", async () => {
  await books().choose("tales", "core", "Tales\\Loop Road 2e.pdf");
  const pdf = path.join(rules, "Tales", "Loop Road 2e.pdf");
  fs.writeFileSync(pdf, makePdf([["Only one page now"]]));
  const table = books();
  await table.refresh();
  expect(table.info().books[0]).toMatchObject({ ready: false, problem: expect.stringContaining("has 1 pages") });
  expect(table.ready(pack())).toEqual([]);
});

test("choosing another file for a book replaces its pages whole", async () => {
  const first = books({ openPdf: pagesOf(["cover of the first file, and long enough to count as a page of text", "first one, and long enough to count as a page of text", "first two, and long enough to count as a page of text", "first three, and long enough to count as a page of text"]) });
  expect(await first.choose("tales", "core", "Tales\\Loop Road 2e.pdf")).toMatchObject({ ok: true });
  fs.writeFileSync(path.join(rules, "second.pdf"), "x");
  // The new description has fewer numbered pages: nothing of the old copy may be left behind.
  fs.writeFileSync(path.join(systemsDir, "tales", "books.json"), JSON.stringify({ ...BOOKS, books: [{ ...BOOKS.books[0], pages: [{ file: 4, printed: 1 }] }] }));
  const second = books({ openPdf: pagesOf(["second a, and long enough to count as a page of text", "second b, and long enough to count as a page of text", "second c, and long enough to count as a page of text", "second d, and long enough to count as a page of text"]) });
  expect(await second.choose("tales", "core", "second.pdf")).toMatchObject({ ok: true });
  expect(fs.readdirSync(dirOf()).sort()).toEqual([STAMP_FILE, "p0001.txt", "pdf-0001.txt", "pdf-0002.txt", "pdf-0003.txt"]);
  expect(text("p0001.txt")).toContain("second d");
  expect(chosen).toEqual({ tales: { core: "second.pdf" } });
  expect(fs.existsSync(`${dirOf()}.new`)).toBe(false);
});

test("a folder the Table did not make is never cleared to make room for a copy", async () => {
  fs.mkdirSync(dirOf(), { recursive: true });
  fs.writeFileSync(path.join(dirOf(), "my own notes.txt"), "mine");
  const table = books();
  const said = await table.choose("tales", "core", "Tales\\Loop Road 2e.pdf");
  expect(said).toEqual({ ok: false, text: `The folder ${dirOf()} is in the way: the Table did not make it. Move it away and choose the book again.` });
  expect(fs.readFileSync(path.join(dirOf(), "my own notes.txt"), "utf8")).toBe("mine");
  expect(chosen).toEqual({});
  // Taking the book away leaves that folder alone as well.
  chosen = { tales: { core: "Tales\\Loop Road 2e.pdf" } };
  expect(await table.remove("tales", "core")).toEqual({ ok: true, text: 'The Game Master no longer has "Tales of the Loop Road" at hand. Your PDF was not touched.' });
  expect(fs.existsSync(path.join(dirOf(), "my own notes.txt"))).toBe(true);
});

test("a copy left half written by a Table that was closed is cleared and made again", async () => {
  fs.mkdirSync(`${dirOf()}.new`, { recursive: true });
  fs.writeFileSync(path.join(`${dirOf()}.new`, STAMP_FILE), "{}");
  fs.writeFileSync(path.join(`${dirOf()}.new`, "p0009.txt"), "left over");
  const table = books();
  expect(await table.choose("tales", "core", "Tales\\Loop Road 2e.pdf")).toMatchObject({ ok: true });
  expect(fs.existsSync(path.join(dirOf(), "p0009.txt"))).toBe(false);
  expect(fs.existsSync(`${dirOf()}.new`)).toBe(false);
});

test("a pack with a mistake names no books, and a pack without books.json has none", () => {
  fs.writeFileSync(path.join(systemsDir, "tales", "books.json"), "{ not json");
  expect(books().info().books).toEqual([]);
  fs.rmSync(path.join(systemsDir, "tales", "books.json"));
  expect(books().info().books).toEqual([]);
  expect(pack().books).toEqual([]);
});

test("the page is told at once that a book is being read, and then how it went; during an evening nothing is changed", async () => {
  const table = books();
  const answers: { info: RulebooksInfo; said?: Outcome }[] = [];
  const answer = (info: RulebooksInfo, said?: Outcome) => void answers.push({ info, ...(said ? { said } : {}) });
  await answerRulebooks(table, { type: "chooseBook", system: "tales", book: "core", file: "Tales\\Loop Road 2e.pdf" }, null, answer);
  expect(answers).toHaveLength(2);
  expect(answers[0].info.books[0]).toMatchObject({ working: true, ready: false });
  expect(answers[0].said).toBeUndefined();
  expect(answers[1].info.books[0]).toMatchObject({ ready: true, file: "Tales\\Loop Road 2e.pdf" });
  expect(answers[1].info.books[0].working).toBeUndefined();
  expect(answers[1].said).toMatchObject({ ok: true });

  // While an evening is played the Game Master's pages stay as they are.
  answers.length = 0;
  const blocked = EVENING_FIRST;
  expect(blocked).toBe("End the evening first, then change the rulebooks.");
  await answerRulebooks(table, { type: "removeBook", system: "tales", book: "core" }, blocked, answer);
  await answerRulebooks(table, { type: "chooseBook", system: "tales", book: "core", file: "Tales\\Loop Road 2e.pdf" }, blocked, answer);
  expect(answers.map((a) => a.said)).toEqual([{ ok: false, text: blocked }, { ok: false, text: blocked }]);
  expect(table.ready(pack())).toHaveLength(1);
  // Looking is always allowed; a stale copy is then left for later.
  const pdf = path.join(rules, "Tales", "Loop Road 2e.pdf");
  fs.utimesSync(pdf, new Date("2027-01-01T00:00:00Z"), new Date("2027-01-01T00:00:00Z"));
  answers.length = 0;
  await answerRulebooks(table, { type: "getRulebooks" }, blocked, answer);
  expect(answers[0].info.books[0].ready).toBe(false);
  // Looking with no evening on: the page is answered at once, with the book marked as being read, and again when it is read.
  await answerRulebooks(table, { type: "getRulebooks" }, null, answer);
  expect(answers).toHaveLength(3);
  expect(answers[1].info.books[0]).toMatchObject({ ready: false, working: true });
  expect(answers[1].info.books[0].problem).toBeUndefined();
  expect(answers[2].info.books[0]).toMatchObject({ ready: true });
  expect(answers[2].info.books[0].working).toBeUndefined();
  // With nothing to read there is one answer.
  answers.length = 0;
  await answerRulebooks(table, { type: "getRulebooks" }, null, answer);
  expect(answers).toHaveLength(1);

  answers.length = 0;
  await answerRulebooks(table, { type: "removeBook", system: "tales", book: "core" }, null, answer);
  expect(answers).toEqual([{ info: expect.objectContaining({ books: [expect.objectContaining({ file: null, ready: false })] }), said: expect.objectContaining({ ok: true }) }]);
});

/** Four pages of text, each long enough to count, that name where they come from. */
const four = (from: string) => ["cover", "one", "two", "three"].map((page) => `${from} ${page}, and long enough to count as a page of text`);
const PDF = "Tales\\Loop Road 2e.pdf";
/** The PDF on the disk (the Table keeps it by its Windows path, with a backslash). */
const pdfOnDisk = () => path.join(rules, ...PDF.split("\\"));
const touch = (year: number) => fs.utimesSync(pdfOnDisk(), new Date(`${year}-01-01T00:00:00Z`), new Date(`${year}-01-01T00:00:00Z`));
const fails = (code: string) => Object.assign(new Error(`a test's ${code}`), { code });

test("a book taken away while it is still being read does not come back", async () => {
  const table = books();
  const reading = table.choose("tales", "core", PDF);
  const gone = table.remove("tales", "core");
  expect(await reading).toMatchObject({ ok: true });
  expect(await gone).toMatchObject({ ok: true });
  expect(chosen).toEqual({});
  expect(fs.existsSync(dirOf())).toBe(false);
  expect(table.info().books[0]).toMatchObject({ file: null, ready: false });
  expect(table.info().books[0].working).toBeUndefined();
});

test("looking twice at once reads a changed book once", async () => {
  const table = books({ openPdf: pagesOf(four("first")) });
  await table.choose("tales", "core", PDF);
  opened = [];
  touch(2027);
  const [one, two] = [table.refresh(), table.refresh()];
  expect(two).toBe(one);
  expect(table.info().books[0]).toMatchObject({ working: true });
  expect(await one).toBe(true);
  expect(opened).toEqual(["Loop Road 2e.pdf"]);
  expect(table.ready(pack())).toHaveLength(1);
  // Nothing has changed since: nothing is read.
  expect(await table.refresh()).toBe(false);
  expect(opened).toHaveLength(1);
});

test("a file that cannot be the book is not read again until it or the pack's description changes; choosing it always reads it", async () => {
  await books().choose("tales", "core", PDF);
  // Another printing under the same name: three pages.
  const table = books({ openPdf: pagesOf(four("other").slice(1)) });
  touch(2027);
  await table.refresh();
  expect(opened).toHaveLength(1);
  expect(table.info().books[0]).toMatchObject({ ready: false, problem: expect.stringContaining("has 3 pages") });
  await table.refresh();
  await table.refresh();
  expect(opened).toHaveLength(1);
  expect(table.info().books[0]).toMatchObject({ ready: false, problem: expect.stringContaining("has 3 pages") });
  // The file changed again: it is read again.
  touch(2028);
  await table.refresh();
  expect(opened).toHaveLength(2);
  // The pack describes the book anew (a Table update): read again.
  fs.writeFileSync(path.join(systemsDir, "tales", "books.json"), JSON.stringify({ ...BOOKS, books: [{ ...BOOKS.books[0], pages: [{ file: 3, printed: 1 }] }] }));
  await table.refresh();
  expect(opened).toHaveLength(3);
  await table.refresh();
  expect(opened).toHaveLength(3);
  expect(await table.choose("tales", "core", PDF)).toMatchObject({ ok: false, text: expect.stringContaining("has 3 pages") });
  expect(opened).toHaveLength(4);
});

test("an evening that begins while a book is being read keeps the pages its Game Master was given", async () => {
  await books({ openPdf: pagesOf(four("first")) }).choose("tales", "core", PDF);
  fs.writeFileSync(path.join(rules, "second.pdf"), "x");
  /** A reader during whose reading the evening begins. */
  const slow = async (file: string): Promise<OpenPdf> => {
    const pdf = await pagesOf(four("second"))(file);
    return { ...pdf, text: async (n) => ((playing = true), pdf.text(n)) };
  };
  const table = books({ openPdf: slow });
  // The owner is at the table by now: the answer is a sentence of its own, marked so that it is said there too.
  expect(await table.choose("tales", "core", "second.pdf")).toEqual({ ok: false, text: '"second.pdf" was not taken as a rulebook: an evening began while the Table was still reading it. Choose it again after the evening.', overtaken: true });
  expect(chosen).toEqual({ tales: { core: PDF } });
  expect(text("p0001.txt")).toContain("first one");
  expect(fs.readdirSync(path.dirname(dirOf()))).toEqual(["core"]);
  expect(table.ready(pack())).toHaveLength(1);
  // Taking a book away waits its turn too, and looks again when its turn has come.
  expect(await table.remove("tales", "core")).toEqual({ ok: false, text: EVENING_FIRST });
  expect(table.ready(pack())).toHaveLength(1);

  // The same for a changed file that is read again by itself. It is nothing wrong with the file, so it is read again after the evening.
  playing = false;
  touch(2027);
  opened = [];
  expect(await table.refresh()).toBe(true);
  expect(text("p0001.txt")).toContain("first one");
  expect(table.info().books[0]).toMatchObject({ ready: false, problem: "The file has changed since the Table read it. Choose it again." });
  expect(table.notAtHand(pack())).toEqual(["Tales of the Loop Road"]);
  // During the evening nothing is read at all.
  expect(await table.refresh()).toBe(false);
  expect(opened).toHaveLength(1);
  playing = false;
  const after = books({ openPdf: pagesOf(four("second")) });
  expect(await after.refresh()).toBe(true);
  expect(text("p0001.txt")).toContain("second one");
  expect(after.notAtHand(pack())).toEqual([]);
});

test("a folder another program holds for a moment is tried again, and the pages change places whole", async () => {
  await books({ openPdf: pagesOf(four("first")) }).choose("tales", "core", PDF);
  touch(2027);
  const real = fs.renameSync;
  let refused = 0;
  vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
    if (refused++ < 2) throw fails("EPERM");
    return real(from, to);
  });
  const table = books({ openPdf: pagesOf(four("second")) });
  expect(await table.refresh()).toBe(true);
  expect(refused).toBeGreaterThan(2);
  expect(text("p0001.txt")).toContain("second one");
  expect(fs.readdirSync(path.dirname(dirOf()))).toEqual(["core"]);
  expect(table.ready(pack())).toHaveLength(1);
});

test("when the new pages cannot be put in place the old ones are put back, and a choice is not kept", async () => {
  await books({ openPdf: pagesOf(four("first")) }).choose("tales", "core", PDF);
  fs.writeFileSync(path.join(rules, "second.pdf"), "x");
  const real = fs.renameSync;
  // The new folder cannot be moved; everything else can.
  vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
    if (String(from).endsWith(".new")) throw fails("EIO");
    return real(from, to);
  });
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const table = books({ openPdf: pagesOf(four("second")) });
  expect(await table.choose("tales", "core", "second.pdf")).toEqual({ ok: false, text: '"second.pdf" could not be turned into text. The Table\'s log says why.' });
  expect(errors).toHaveBeenCalled();
  expect(chosen).toEqual({ tales: { core: PDF } });
  expect(text("p0001.txt")).toContain("first one");
  expect(fs.readdirSync(path.dirname(dirOf()))).toEqual(["core"]);
  expect(table.ready(pack())).toHaveLength(1);

  // The same when a changed file is read again by itself: the page says so, and the next look tries again.
  touch(2027);
  await table.refresh();
  expect(table.info().books[0]).toMatchObject({ ready: false, problem: "The Table could not read this file again. Choose it again." });
  expect(text("p0001.txt")).toContain("first one");
  vi.restoreAllMocks();
  expect(await table.refresh()).toBe(true);
  expect(text("p0001.txt")).toContain("second one");
  expect(table.info().books[0]).toMatchObject({ ready: true });
  expect(table.info().books[0].problem).toBeUndefined();
});

test("what a swap that was cut off left behind is cleared at the next reading", async () => {
  await books({ openPdf: pagesOf(four("first")) }).choose("tales", "core", PDF);
  // The Table was closed between the two moves: the copy lies aside, and nothing is in its place.
  fs.renameSync(dirOf(), `${dirOf()}.old`);
  const table = books({ openPdf: pagesOf(four("second")) });
  expect(table.ready(pack())).toEqual([]);
  expect(await table.refresh()).toBe(true);
  expect(fs.readdirSync(path.dirname(dirOf()))).toEqual(["core"]);
  expect(text("p0001.txt")).toContain("second one");
});

test("a removal that stops half way leaves a folder the Table still knows as its own", async () => {
  const table = books();
  await table.choose("tales", "core", PDF);
  const real = fs.rmSync;
  vi.spyOn(fs, "rmSync").mockImplementation((target, options) => {
    if (String(target).endsWith("p0002.txt")) throw fails("EBUSY");
    return real(target, options);
  });
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  // The book is taken away all the same, and the owner is told which folder is left.
  expect(await table.remove("tales", "core")).toEqual({
    ok: true,
    text: `The Game Master no longer has "Tales of the Loop Road" at hand. Your PDF was not touched. The Table could not remove all of its text, though: you can delete the folder ${dirOf()} yourself.`,
  });
  expect(errors).toHaveBeenCalled();
  expect(chosen).toEqual({});
  expect(table.ready(pack())).toEqual([]);
  // The stamp goes last, so what is left is still the Table's own and makes way for the next copy.
  expect(fs.readdirSync(dirOf())).toEqual(expect.arrayContaining([STAMP_FILE, "p0002.txt"]));
  vi.restoreAllMocks();
  expect(await table.choose("tales", "core", PDF)).toMatchObject({ ok: true });
  expect(fs.readdirSync(dirOf()).sort()).toEqual([STAMP_FILE, "p0001.txt", "p0002.txt", "p0003.txt", "pdf-0001.txt"]);
});

test("taking a book away also removes what a reading left beside it, and a folder in the way is named as it is", async () => {
  const table = books();
  await table.choose("tales", "core", PDF);
  for (const left of [`${dirOf()}.new`, `${dirOf()}.old`]) {
    fs.mkdirSync(left);
    fs.writeFileSync(path.join(left, STAMP_FILE), "{}");
    fs.writeFileSync(path.join(left, "p0009.txt"), "left over");
  }
  expect(await table.remove("tales", "core")).toMatchObject({ ok: true });
  expect(fs.readdirSync(path.dirname(dirOf()))).toEqual([]);

  // A folder the Table did not make where the new pages would be written: it is that folder the sentence names.
  fs.mkdirSync(`${dirOf()}.new`);
  fs.writeFileSync(path.join(`${dirOf()}.new`, "my own notes.txt"), "mine");
  expect(await table.choose("tales", "core", PDF)).toEqual({ ok: false, text: `The folder ${dirOf()}.new is in the way: the Table did not make it. Move it away and choose the book again.` });
  expect(fs.readFileSync(path.join(`${dirOf()}.new`, "my own notes.txt"), "utf8")).toBe("mine");
  expect(chosen).toEqual({});
});

test("a stamp that is not whole makes the copy stale, not the page hang", async () => {
  const table = books();
  await table.choose("tales", "core", PDF);
  for (const stamp of ['{ "format": 1 }', '{ "format": 1, "source": 7, "size": "x" }', "null", "[1]"]) {
    fs.writeFileSync(path.join(dirOf(), STAMP_FILE), stamp);
    expect(table.info().books[0], stamp).toMatchObject({ ready: false, file: PDF });
    expect(table.ready(pack()), stamp).toEqual([]);
    expect(await table.refresh(), stamp).toBe(true);
    expect(table.ready(pack()), stamp).toHaveLength(1);
  }
});

test("a choice that cannot be kept in the settings changes nothing, and says so", async () => {
  const table = books();
  canSave = false;
  const notKept = "The Table could not keep this choice, because its settings file could not be written. Nothing was changed. The Table's log says why.";
  expect(await table.choose("tales", "core", PDF)).toEqual({ ok: false, text: notKept });
  expect(chosen).toEqual({});
  expect(fs.existsSync(dirOf())).toBe(false);
  expect(fs.existsSync(`${dirOf()}.new`)).toBe(false);
  expect(table.info().books[0]).toMatchObject({ file: null, ready: false });

  canSave = true;
  expect(await table.choose("tales", "core", PDF)).toMatchObject({ ok: true });
  canSave = false;
  expect(await table.remove("tales", "core")).toEqual({ ok: false, text: notKept });
  expect(chosen).toEqual({ tales: { core: PDF } });
  expect(table.ready(pack())).toHaveLength(1);
});

test("the evening is told which chosen books are not at hand", async () => {
  const table = books();
  expect(table.notAtHand(pack())).toEqual([]);
  await table.choose("tales", "core", PDF);
  expect(table.notAtHand(pack())).toEqual([]);
  touch(2027);
  expect(table.notAtHand(pack())).toEqual(["Tales of the Loop Road"]);
  // The PDF is as it was, and the text copy is gone (the owner may delete it at any time).
  touch(2026);
  await table.refresh();
  expect(table.notAtHand(pack())).toEqual([]);
  fs.rmSync(path.join(rules, TEXT_FOLDER), { recursive: true });
  expect(table.notAtHand(pack())).toEqual(["Tales of the Loop Road"]);
  fs.rmSync(pdfOnDisk());
  expect(table.notAtHand(pack())).toEqual(["Tales of the Loop Road"]);
  // The rulebooks folder itself is gone.
  expect(books({ rulesDir: () => null }).notAtHand(pack())).toEqual(["Tales of the Loop Road"]);

  expect(notAtHandNote([])).toBeNull();
  expect(notAtHandNote(["Tales of the Loop Road"])).toBe(
    'The rulebook "Tales of the Loop Road" is not at hand this evening (the Table has no up-to-date text of it right now), so the Game Master rules from its own summary. Look at Rulebooks on the start page after the evening.',
  );
  expect(notAtHandNote(["One", "Two"])).toBe(
    'The rulebooks "One" and "Two" are not at hand this evening (the Table has no up-to-date text of them right now), so the Game Master rules from its own summary. Look at Rulebooks on the start page after the evening.',
  );
});

test("a choice is never held while the Table waits for a folder: an evening that begins then gets the old book", async () => {
  await books({ openPdf: pagesOf(four("first")) }).choose("tales", "core", PDF);
  fs.writeFileSync(path.join(rules, "second.pdf"), "x");
  const table = books({ openPdf: pagesOf(four("second")) });
  /** What an evening that begins during the wait is given. */
  let evening: { books: number; missing: string[]; chosen: ChosenBooks } | null = null;
  vi.spyOn(fs, "renameSync").mockImplementationOnce(() => {
    // After the refusal, while the Table waits to try again, the evening begins.
    queueMicrotask(() => {
      evening = { books: table.ready(pack()).length, missing: table.notAtHand(pack()), chosen };
      playing = true;
    });
    throw fails("EPERM");
  });
  expect(await table.choose("tales", "core", "second.pdf")).toEqual({ ok: false, text: '"second.pdf" was not taken as a rulebook: an evening began while the Table was still reading it. Choose it again after the evening.', overtaken: true });
  expect(evening).toEqual({ books: 1, missing: [], chosen: { tales: { core: PDF } } });
  expect(chosen).toEqual({ tales: { core: PDF } });
  expect(text("p0001.txt")).toContain("first one");
  expect(fs.readdirSync(path.dirname(dirOf()))).toEqual(["core"]);
  expect(table.ready(pack())).toHaveLength(1);
});

test("a choice that fails takes back only its own book, in its own turn: a book taken away right behind it stays away", async () => {
  await books({ openPdf: pagesOf(four("first")) }).choose("tales", "core", PDF);
  fs.writeFileSync(path.join(rules, "second.pdf"), "x");
  const real = fs.renameSync;
  /** True: another game's book is chosen in the moment between the choice being kept and taken back. */
  let meanwhile = false;
  vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
    if (String(from).endsWith(".new")) {
      if (meanwhile) chosen = { ...chosen, other: { core: "Other.pdf" } };
      throw fails("EIO");
    }
    return real(from, to);
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const table = books({ openPdf: pagesOf(four("second")) });
  const choosing = table.choose("tales", "core", "second.pdf");
  const gone = table.remove("tales", "core");
  expect(await choosing).toMatchObject({ ok: false });
  expect(await gone).toMatchObject({ ok: true });
  expect(chosen).toEqual({});
  expect(fs.existsSync(dirOf())).toBe(false);
  expect(table.ready(pack())).toEqual([]);

  // Another game's choice made meanwhile is not put back to what it was either.
  chosen = { tales: { core: PDF } };
  meanwhile = true;
  expect(await books({ openPdf: pagesOf(four("second")) }).choose("tales", "core", "second.pdf")).toMatchObject({ ok: false });
  expect(chosen).toEqual({ tales: { core: PDF }, other: { core: "Other.pdf" } });
});

test("a page that asks while a book is being read for another window is told when the reading is done; an overtaken choice is said at the table", async () => {
  const table = books();
  const answers: { info: RulebooksInfo; said?: Outcome }[] = [];
  const answer = (info: RulebooksInfo, said?: Outcome) => void answers.push({ info, ...(said ? { said } : {}) });
  const told: string[] = [];
  // Another window chose the book; this page only looks.
  const elsewhere = table.choose("tales", "core", PDF);
  await answerRulebooks(table, { type: "getRulebooks" }, null, answer);
  expect(answers).toHaveLength(2);
  expect(answers[0].info.books[0]).toMatchObject({ working: true, ready: false });
  expect(answers[1].info.books[0]).toMatchObject({ ready: true });
  expect(answers[1].info.books[0].working).toBeUndefined();
  expect(await elsewhere).toMatchObject({ ok: true });

  // An evening begins while a second file is being read: the answer goes to the page and to the table, without the mark.
  fs.writeFileSync(path.join(rules, "second.pdf"), "x");
  const slow = books({
    openPdf: async (file) => {
      playing = true;
      return pagesOf(four("second"))(file);
    },
  });
  answers.length = 0;
  await answerRulebooks(slow, { type: "chooseBook", system: "tales", book: "core", file: "second.pdf" }, null, answer, (line) => void told.push(line));
  const sentence = '"second.pdf" was not taken as a rulebook: an evening began while the Table was still reading it. Choose it again after the evening.';
  expect(answers[1].said).toEqual({ ok: false, text: sentence });
  expect(told).toEqual([sentence]);
  // An ordinary refusal is for the page alone.
  playing = false;
  answers.length = 0;
  await answerRulebooks(books({ openPdf: pagesOf(["only one page"]) }), { type: "chooseBook", system: "tales", book: "core", file: "second.pdf" }, null, answer, (line) => void told.push(line));
  expect(answers[1].said).toMatchObject({ ok: false, text: expect.stringContaining("has 1 pages") });
  expect(told).toHaveLength(1);
});

test("a choice that could not be taken back at once is taken back at the next step, to the file the book had", async () => {
  await books({ openPdf: pagesOf(four("first")) }).choose("tales", "core", PDF);
  fs.writeFileSync(path.join(rules, "second.pdf"), "x");
  const real = fs.renameSync;
  let calls = 0;
  vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
    if (calls++ === 0) {
      // The folder is held, and for this moment the settings cannot be written either.
      canSave = false;
      queueMicrotask(() => (canSave = true));
      throw fails("EPERM");
    }
    if (String(from).endsWith(".new")) throw fails("EIO");
    return real(from, to);
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const table = books({ openPdf: pagesOf(four("second")) });
  expect(await table.choose("tales", "core", "second.pdf")).toEqual({ ok: false, text: '"second.pdf" could not be turned into text. The Table\'s log says why.' });
  expect(calls).toBeGreaterThan(1);
  expect(chosen).toEqual({ tales: { core: PDF } });
  expect(text("p0001.txt")).toContain("first one");
  expect(table.ready(pack())).toHaveLength(1);

  // The settings stay unwritable: the answer says that the choice now stands, so that the owner is not told a half truth.
  calls = 0;
  vi.mocked(fs.renameSync).mockImplementation(() => {
    canSave = false;
    throw fails("EIO");
  });
  expect(await table.choose("tales", "core", "second.pdf")).toEqual({
    ok: false,
    text: '"second.pdf" could not be turned into text. The Table\'s log says why. The Table could not take the choice back, though: "second.pdf" is named as this book\'s file now. Choose the book again.',
  });
  expect(chosen).toEqual({ tales: { core: "second.pdf" } });
});

test("a page that looks is told when every reading is done, also one asked for while it waited", async () => {
  // Two books, so that one can be read while the other waits.
  const two = { format: 1, books: [BOOKS.books[0], { ...BOOKS.books[0], id: "companion", title: "Loop Road Companion" }] };
  fs.writeFileSync(path.join(systemsDir, "tales", "books.json"), JSON.stringify(two));
  let second: Promise<Outcome> | null = null;
  const table: Rulebooks = books({
    openPdf: async (file) => {
      const pdf = await pagesOf(four("a book"))(file);
      return {
        ...pdf,
        text: async (n) => {
          // While the first book is being read, and the page already waits for it, another window chooses the second.
          if (n === 2 && !second) {
            await new Promise((resolve) => setTimeout(resolve, 10));
            second = table.choose("tales", "companion", PDF);
          }
          return pdf.text(n);
        },
      };
    },
  });
  const answers: RulebooksInfo[] = [];
  const first = table.choose("tales", "core", PDF);
  await answerRulebooks(table, { type: "getRulebooks" }, null, (info) => void answers.push(info));
  expect(await first).toMatchObject({ ok: true });
  expect(await second).toMatchObject({ ok: true });
  expect(answers).toHaveLength(2);
  expect(answers[0].books.map((b) => b.working)).toEqual([true, undefined]);
  expect(answers[1].books.map((b) => [b.ready, b.working])).toEqual([[true, undefined], [true, undefined]]);
});

test("choosing again the file a book already has, overtaken by an evening, says that it is still the book's file", async () => {
  await books({ openPdf: pagesOf(four("first")) }).choose("tales", "core", PDF);
  const table = books({
    openPdf: async (file) => {
      playing = true;
      return pagesOf(four("first"))(file);
    },
  });
  expect(await table.choose("tales", "core", PDF)).toEqual({
    ok: false,
    text: '"Loop Road 2e.pdf" was not read again: an evening began while the Table was still reading it. It is still this book\'s file. Look at Rulebooks after the evening.',
    overtaken: true,
  });
  expect(chosen).toEqual({ tales: { core: PDF } });
  expect(table.ready(pack())).toHaveLength(1);
});
