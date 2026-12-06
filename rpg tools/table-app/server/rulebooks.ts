import fs from "node:fs";
import path from "node:path";
import { chosenFile, pageFileName, printedPage, withChosen, type Book, type ChosenBooks } from "../shared/books.ts";
import type { ClientMsg, RulebookFile, RulebookInfo, RulebooksInfo } from "../shared/protocol.ts";
import { openPdf as openPdfFile, type OpenPdf } from "./pdfText.ts";
import { loadPacks, type Pack } from "./systems/registry.ts";

// The rulebooks as text. The owner's books are PDFs in the `Rules` folder; the Game Master cannot open those. For a
// book the owner has chosen, the Table reads the PDF once and writes one small text file per page into
// `Rules\.text\<game>\<book>`, named by the printed page number, which the Game Master can search and read.
//
// Which file on this PC is which book is the owner's choice, kept in this PC's settings. Only chosen books are
// copied, and only their copies are opened to the Game Master. The copy is made from the owner's own file, stays
// inside their Rules folder (which is in no git and no Setup), and can be deleted at any time.

/** The folder inside the rulebooks folder that holds the text copies. */
export const TEXT_FOLDER = ".text";
/** In each copy's folder: what it was made from, so that the Table knows whether it is still right. */
export const STAMP_FILE = "copy.json";
const STAMP_FORMAT = 1;
const README = "README.txt";
const README_TEXT =
  "This folder was made by the Table. It holds the text of the rulebooks chosen on the Table's Rulebooks page, one\r\n" +
  "small file per page, so that the Game Master can look things up. It is made from your own PDFs, on this PC, and\r\n" +
  "never leaves it. You can delete it at any time: choosing a book again makes it anew.\r\n";
/** No more PDFs than this are offered for choosing. */
const MAX_FILES = 3000;

/** A book the Game Master may look things up in this evening. */
export interface EveningBook {
  title: string;
  edition: string;
  /** The folder of its pages (a full path). */
  dir: string;
}

export interface RulebooksDeps {
  /** The owner's rulebooks folder, or null when there is none. Asked every time: the welcome may change it. */
  rulesDir: () => string | null;
  /** Where the rulebooks folder would be: said on the page when there is none. */
  expected: () => string;
  /** The folder of the games' packs. */
  systemsDir: string;
  chosen: () => ChosenBooks;
  save: (chosen: ChosenBooks) => void;
  /** Replaces how a PDF is read (tests). */
  openPdf?: (file: string) => Promise<OpenPdf>;
  now?: () => Date;
}

export interface Outcome {
  ok: boolean;
  /** One plain sentence or two for the page. */
  text: string;
}

interface Stamp {
  format: number;
  /** The file the copy was made from, as a path inside the rulebooks folder. */
  source: string;
  size: number;
  mtimeMs: number;
  /** The book as the pack described it when the copy was made. */
  filePages: number;
  pages: Book["pages"];
  made: string;
}

/** True when `child` lies inside `parent` (and is not `parent` itself). */
function inside(child: string, parent: string): boolean {
  const rel = path.relative(parent, child);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/**
 * The full path of a PDF named by its path inside the rulebooks folder, or null when it is no such file: outside
 * the folder (also by way of a link), inside the text copies, not a PDF, or not there.
 */
export function sourceFile(rules: string, rel: unknown): string | null {
  if (typeof rel !== "string" || !rel.trim() || path.isAbsolute(rel) || /^[\\/]/.test(rel)) return null;
  const full = path.resolve(rules, rel);
  if (!inside(full, rules) || !/\.pdf$/i.test(full)) return null;
  if (path.relative(rules, full).split(/[\\/]/).some((name) => name.startsWith("."))) return null;
  try {
    const real = fs.realpathSync.native(full);
    if (!inside(real, fs.realpathSync.native(rules)) || !fs.statSync(real).isFile()) return null;
  } catch {
    return null;
  }
  return full;
}

/** The PDFs in the rulebooks folder and its subfolders, by path. Folders whose name starts with a dot are not looked into, and links are not followed. */
export function listPdfs(rules: string, limit = MAX_FILES): { files: RulebookFile[]; more: boolean } {
  const files: RulebookFile[] = [];
  let more = false;
  const walk = (dir: string, rel: string): void => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith(".") || entry.isSymbolicLink()) continue;
      const r = rel ? `${rel}\\${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), r);
      else if (entry.isFile() && /\.pdf$/i.test(entry.name)) {
        if (files.length >= limit) {
          more = true;
          return;
        }
        let size = 0;
        try {
          size = fs.statSync(path.join(dir, entry.name)).size;
        } catch {
          continue;
        }
        files.push({ path: r, mb: Math.max(1, Math.round(size / 1_000_000)) });
      }
    }
  };
  walk(rules, "");
  return { files, more };
}

/**
 * Answers one message of the Rulebooks page. `blocked` says why nothing may be changed right now (an evening is
 * being played), or is null. The page is told at once that a book is being read, and again when it is done.
 */
export async function answerRulebooks(
  rulebooks: Rulebooks,
  msg: Extract<ClientMsg, { type: "getRulebooks" | "chooseBook" | "removeBook" }>,
  blocked: string | null,
  answer: (info: RulebooksInfo, said?: Outcome) => void,
): Promise<void> {
  if (msg.type === "getRulebooks") {
    // A book whose file changed is read again before the page is shown, unless the pages are in use.
    if (!blocked) await rulebooks.refresh();
    return answer(rulebooks.info());
  }
  if (blocked) return answer(rulebooks.info(), { ok: false, text: blocked });
  if (msg.type === "removeBook") {
    const said = rulebooks.remove(msg.system, msg.book);
    return answer(rulebooks.info(), said);
  }
  const reading = rulebooks.choose(msg.system, msg.book, msg.file);
  answer(rulebooks.info());
  const said = await reading;
  answer(rulebooks.info(), said);
}

export class Rulebooks {
  /** The book being read right now. */
  private working: { system: string; book: string } | null = null;
  /** One book is read at a time. */
  private queue: Promise<unknown> = Promise.resolve();
  /** Why a chosen book's copy could not be made again, by "game/book". */
  private failed = new Map<string, string>();

  constructor(private readonly deps: RulebooksDeps) {}

  /** The usable packs that name books. */
  private packs(): Pack[] {
    return [...loadPacks(this.deps.systemsDir).values()].flatMap((state) => (state.ok && state.pack.books.length ? [state.pack] : []));
  }

  private find(system: unknown, book: unknown): { pack: Pack; book: Book } | null {
    const pack = this.packs().find((p) => p.id === system);
    const found = pack?.books.find((b) => b.id === book);
    return pack && found ? { pack, book: found } : null;
  }

  private dir(rules: string, system: string, book: string): string {
    return path.join(rules, TEXT_FOLDER, system, book);
  }

  private stamp(dir: string): Stamp | null {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(dir, STAMP_FILE), "utf8")) as Stamp;
      return raw && typeof raw === "object" && raw.format === STAMP_FORMAT ? raw : null;
    } catch {
      return null;
    }
  }

  /** How a book stands: no file chosen, its file gone, its copy to be made (again), or ready. */
  private state(rules: string, pack: Pack, book: Book): { file: string | null; state: "none" | "gone" | "stale" | "ready" } {
    const file = chosenFile(this.deps.chosen(), pack.id, book.id);
    if (!file) return { file: null, state: "none" };
    const source = sourceFile(rules, file);
    if (!source) return { file, state: "gone" };
    const stamp = this.stamp(this.dir(rules, pack.id, book.id));
    let stat: fs.Stats;
    try {
      stat = fs.statSync(source);
    } catch {
      return { file, state: "gone" };
    }
    const current =
      stamp !== null &&
      stamp.source.toLowerCase() === file.toLowerCase() &&
      stamp.size === stat.size &&
      stamp.mtimeMs === stat.mtimeMs &&
      stamp.filePages === book.filePages &&
      JSON.stringify(stamp.pages) === JSON.stringify(book.pages);
    return { file, state: current ? "ready" : "stale" };
  }

  /** What the Rulebooks page shows. */
  info(): RulebooksInfo {
    const rules = this.deps.rulesDir();
    const books: RulebookInfo[] = [];
    for (const pack of this.packs()) {
      for (const book of pack.books) {
        const base = { system: pack.id, systemName: pack.system.name, id: book.id, title: book.title, edition: book.edition, printing: book.printing };
        const working = this.working?.system === pack.id && this.working.book === book.id;
        if (!rules) {
          books.push({ ...base, file: null, ready: false });
          continue;
        }
        const { file, state } = this.state(rules, pack, book);
        const problem =
          state === "gone"
            ? `The file "${file}" is no longer in the rulebooks folder. Choose the book again.`
            : state === "stale"
              ? (this.failed.get(`${pack.id}/${book.id}`) ?? (working ? undefined : "The file has changed since the Table read it. Choose it again."))
              : undefined;
        books.push({ ...base, file, ready: state === "ready", ...(problem ? { problem } : {}), ...(working ? { working: true } : {}) });
      }
    }
    const listed = rules ? listPdfs(rules) : { files: [], more: false };
    return { folder: rules, expected: this.deps.expected(), books, files: listed.files, ...(listed.more ? { more: true } : {}) };
  }

  /** The books of a game that can be looked things up in right now. Nothing is read or written here. */
  ready(pack: Pack): EveningBook[] {
    const rules = this.deps.rulesDir();
    if (!rules) return [];
    return pack.books.flatMap((book) =>
      this.state(rules, pack, book).state === "ready" ? [{ title: book.title, edition: book.edition, dir: this.dir(rules, pack.id, book.id) }] : [],
    );
  }

  /** Makes again every copy whose file or whose description in the pack has changed. Never throws. */
  async refresh(): Promise<void> {
    const rules = this.deps.rulesDir();
    if (!rules) return;
    for (const pack of this.packs()) {
      for (const book of pack.books) {
        const { file, state } = this.state(rules, pack, book);
        if (state !== "stale" || !file) continue;
        const problem = await this.make(rules, pack, book, file).catch((err) => {
          console.error("Could not read a rulebook:", err);
          return "The Table could not read this file again. Choose it again.";
        });
        if (problem) this.failed.set(`${pack.id}/${book.id}`, problem);
      }
    }
  }

  /** The owner says which file is a book. The file is read and its copy made before the choice is kept. */
  async choose(system: unknown, bookId: unknown, file: unknown): Promise<Outcome> {
    const rules = this.deps.rulesDir();
    if (!rules) return { ok: false, text: `There is no rulebooks folder. Put your rulebook PDFs into ${this.deps.expected()} and look again.` };
    const found = this.find(system, bookId);
    if (!found) return { ok: false, text: "That book is not one a rules pack on this PC names." };
    const { pack, book } = found;
    if (typeof file !== "string" || !sourceFile(rules, file)) return { ok: false, text: "That file is not a PDF in the rulebooks folder." };
    const rel = path.relative(rules, path.resolve(rules, file));
    try {
      const problem = await this.make(rules, pack, book, rel);
      if (problem) return { ok: false, text: problem };
    } catch (err) {
      console.error("Could not read a rulebook:", err);
      return { ok: false, text: `"${path.basename(rel)}" could not be turned into text. Look at the black window for details.` };
    }
    this.deps.save(withChosen(this.deps.chosen(), pack.id, book.id, rel));
    return { ok: true, text: `"${path.basename(rel)}" is now "${book.title}, ${book.edition}". The Game Master can look things up in it from the next evening on.` };
  }

  /** The Game Master no longer gets this book. Its text copy is removed; the owner's PDF is never touched. */
  remove(system: unknown, bookId: unknown): Outcome {
    const found = this.find(system, bookId);
    if (!found) return { ok: false, text: "That book is not one a rules pack on this PC names." };
    const { pack, book } = found;
    this.deps.save(withChosen(this.deps.chosen(), pack.id, book.id, null));
    this.failed.delete(`${pack.id}/${book.id}`);
    const rules = this.deps.rulesDir();
    if (rules) {
      try {
        this.clear(this.dir(rules, pack.id, book.id));
      } catch (err) {
        console.error("Could not remove a rulebook's text copy:", err);
      }
    }
    return { ok: true, text: `The Game Master no longer has "${book.title}" at hand. Your PDF was not touched.` };
  }

  /** Removes a copy's folder, if the Table made it: a folder without the Table's stamp that holds anything is left alone. */
  private clear(dir: string): boolean {
    if (!fs.existsSync(dir)) return true;
    if (!fs.existsSync(path.join(dir, STAMP_FILE)) && fs.readdirSync(dir).length > 0) return false;
    fs.rmSync(dir, { recursive: true, force: true });
    return true;
  }

  /** Reads the PDF and writes its pages. Returns null when done, or why this file cannot be the book. */
  private make(rules: string, pack: Pack, book: Book, rel: string): Promise<string | null> {
    // Said at once, so that the page can show it before the reading has begun.
    this.working = { system: pack.id, book: book.id };
    const run = this.queue.then(() => this.makeNow(rules, pack, book, rel));
    this.queue = run.catch(() => {});
    return run;
  }

  private async makeNow(rules: string, pack: Pack, book: Book, rel: string): Promise<string | null> {
    const source = sourceFile(rules, rel);
    const name = path.basename(rel);
    this.working = { system: pack.id, book: book.id };
    try {
      if (!source) return `The file "${rel}" is no longer in the rulebooks folder.`;
      const stat = fs.statSync(source);
      let pdf: OpenPdf;
      try {
        pdf = await (this.deps.openPdf ?? openPdfFile)(source);
      } catch (err) {
        console.error(`Could not open ${source}:`, err);
        return `"${name}" could not be read as a PDF. It may be damaged or locked with a password.`;
      }
      const pages: string[] = [];
      try {
        if (pdf.pages !== book.filePages) {
          return `"${name}" has ${pdf.pages} pages, and "${book.title}, ${book.edition}" as the rules pack knows it has ${book.filePages}. It is another edition or printing, so its page numbers would not match.`;
        }
        for (let n = 1; n <= pdf.pages; n++) pages.push(await pdf.text(n));
      } finally {
        await pdf.close().catch(() => {});
      }
      // A scan holds pictures of pages: there is nothing to search in it.
      if (pages.filter((text) => text.length >= 40).length * 3 < pages.length) {
        return `"${name}" is a scan: it holds pictures of its pages and hardly any text, so nothing can be looked up in it.`;
      }

      const dir = this.dir(rules, pack.id, book.id);
      const fresh = `${dir}.new`;
      if (!this.clear(fresh) || (fs.existsSync(dir) && !fs.existsSync(path.join(dir, STAMP_FILE)) && fs.readdirSync(dir).length > 0)) {
        return `The folder ${dir} is in the way: the Table did not make it. Move it away and choose the book again.`;
      }
      fs.mkdirSync(fresh, { recursive: true });
      const stamp: Stamp = { format: STAMP_FORMAT, source: rel, size: stat.size, mtimeMs: stat.mtimeMs, filePages: book.filePages, pages: book.pages, made: (this.deps.now?.() ?? new Date()).toISOString() };
      // The stamp first: a folder left half written is known as the Table's own and cleared next time.
      fs.writeFileSync(path.join(fresh, STAMP_FILE), JSON.stringify(stamp, null, 2) + "\n");
      pages.forEach((text, i) => {
        const printed = printedPage(book, i + 1);
        const where = printed === null ? `A page without a printed number (page ${i + 1} of the PDF).` : `Printed page ${printed} (page ${i + 1} of the PDF).`;
        fs.writeFileSync(path.join(fresh, pageFileName(book, i + 1)), `[${book.title}, ${book.edition}. ${where}]\n\n${text}\n`);
      });
      this.clear(dir);
      fs.renameSync(fresh, dir);
      const readme = path.join(rules, TEXT_FOLDER, README);
      if (!fs.existsSync(readme)) fs.writeFileSync(readme, README_TEXT);
      this.failed.delete(`${pack.id}/${book.id}`);
      return null;
    } finally {
      this.working = null;
    }
  }
}
