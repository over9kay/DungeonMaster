// The rulebooks as text: the owner says which PDF is which book, the Table copies its pages to text files named by
// their printed page, and only those pages are opened to the Game Master.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import type { OpenPdf } from "../server/pdfText.ts";
import { Rulebooks, STAMP_FILE, TEXT_FOLDER, answerRulebooks, listPdfs, sourceFile, type Outcome } from "../server/rulebooks.ts";
import { loadPack, type Pack } from "../server/systems/registry.ts";
import type { ChosenBooks } from "../shared/books.ts";
import type { RulebooksInfo } from "../shared/protocol.ts";
import { makePdf } from "./pdfHelper.ts";
import { BOL, SYSTEMS_DIR } from "./tableHelpers.ts";

const SYSTEM = { format: 1, id: "tales", name: "Tales of the Loop Road", version: "0.1.0", words: { campaign: "mystery", character: "kid", characters: "kids", liveNumbers: "Condition and Luck" }, prose: { start: ["rules.md"] } };
const TABLE = "## Your rolls\n\nRoll in the open.\n\n## The players' rolls\n\nCount their sixes.\n\n## Fights\n\nThere are none.\n";
/** A book of four pages in the PDF: a cover without a number, then printed pages 1 to 3. */
const BOOKS = { format: 1, books: [{ id: "core", title: "Tales of the Loop Road", edition: "Second Edition", printing: "The 2019 PDF of 4 pages.", filePages: 4, pages: [{ file: 2, printed: 1 }] }] };
const PAGES = [["Tales of the Loop Road"], ["Chapter one", "Kids roll sixes to succeed, and this line is long enough to count as text."], ["Trouble: every kid has an Iron Will of two, written out here at some length."], ["Index", "Sixes, 1. Trouble, 2. And a little more so that the page counts as text."]];

let work: string;
let rules: string;
let systemsDir: string;
let chosen: ChosenBooks;
let opened: string[];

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
    save: (next) => (chosen = next),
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
  expect(table.remove("tales", "core")).toEqual({ ok: true, text: 'The Game Master no longer has "Tales of the Loop Road" at hand. Your PDF was not touched.' });
  expect(chosen).toEqual({});
  expect(fs.existsSync(dirOf())).toBe(false);
  expect(fs.existsSync(path.join(rules, "Tales", "Loop Road 2e.pdf"))).toBe(true);
  expect(table.ready(pack())).toEqual([]);
  expect(table.remove("tales", "nope")).toMatchObject({ ok: false });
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
  table.remove("tales", "core");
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
  const blocked = "End the evening first, then change the rulebooks.";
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
  await answerRulebooks(table, { type: "getRulebooks" }, null, answer);
  expect(answers[1].info.books[0].ready).toBe(true);

  answers.length = 0;
  await answerRulebooks(table, { type: "removeBook", system: "tales", book: "core" }, null, answer);
  expect(answers).toEqual([{ info: expect.objectContaining({ books: [expect.objectContaining({ file: null, ready: false })] }), said: expect.objectContaining({ ok: true }) }]);
});
