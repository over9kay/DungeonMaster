import fs from "node:fs";
import path from "node:path";
import { chosenFile, pageFileName, printedPage, withChosen, type Book, type ChosenBooks } from "../../shared/books.ts";
import type { ClientMsg, RulebookFile, RulebookInfo, RulebooksInfo } from "../../shared/protocol.ts";
import { openPdf as openPdfFile, type OpenPdf } from "./pdfText.ts";
import { loadPacks, type Pack } from "../systems/registry.ts";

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
/** Said when an evening is being played: its Game Master was given the pages as they are. */
export const EVENING_FIRST = "End the evening first, then change the rulebooks.";
const NOT_KEPT = "The Table could not keep this choice, because its settings file could not be written. Nothing was changed. The Table's log says why.";
/** Windows refuses to move or remove a folder while another program (a virus scanner, the search index) looks into it. */
const HELD = new Set(["EPERM", "EBUSY", "EACCES", "ENOTEMPTY"]);
const SWAP_TRIES = 5;
const REMOVE = { recursive: true, force: true, maxRetries: 4, retryDelay: 100 } as const;
/** No more PDFs than this are offered for choosing. */
const MAX_FILES = 3000;

/** A book the Game Master may look things up in this evening. */
export interface EveningBook {
  title: string;
  edition: string;
  /** The folder of its pages (a full path). */
  dir: string;
}

/** What an evening says at its start when books chosen for its game are not at hand, or null when none is missing. */
export function notAtHandNote(titles: string[]): string | null {
  if (titles.length === 0) return null;
  const one = titles.length === 1;
  const names = titles.map((title) => `"${title}"`).join(" and ");
  return `${one ? "The rulebook" : "The rulebooks"} ${names} ${one ? "is" : "are"} not at hand this evening (the Table has no up-to-date text of ${one ? "it" : "them"} right now), so the Game Master rules from its own summary. Look at Rulebooks on the start page after the evening.`;
}

export interface RulebooksDeps {
  /** The owner's rulebooks folder, or null when there is none. Asked every time: the welcome may change it. */
  rulesDir: () => string | null;
  /** Where the rulebooks folder would be: said on the page when there is none. */
  expected: () => string;
  /** The folder of the games' packs. */
  systemsDir: string;
  chosen: () => ChosenBooks;
  /** Keeps the choices in this PC's settings. False when they could not be written: then nothing is changed. */
  save: (chosen: ChosenBooks) => boolean;
  /**
   * Why no book may be changed right now (an evening is being played), or null. Asked again right before a copy is
   * put in place or removed: reading a book takes a while, and an evening may have begun meanwhile.
   */
  blocked?: () => string | null;
  /** Replaces how a PDF is read (tests). */
  openPdf?: (file: string) => Promise<OpenPdf>;
  now?: () => Date;
  /** How long to wait before trying once more when another program holds a folder (tests). */
  retryMs?: number;
}

export interface Outcome {
  ok: boolean;
  /** One plain sentence or two for the page. */
  text: string;
  /** An evening began while the chosen book was still being read: the owner is at the table by now and is told there too. */
  overtaken?: true;
}

/** Keeps the owner's choice of a file for a book, and takes that back. */
interface Choice {
  /** False when the settings could not be written. */
  keep: () => boolean;
  undo: () => void;
}

/** How making a copy went: null when it is in place, or why not. `later`: nothing is wrong with the file, it is only not the time. */
type Made = null | { text: string; later?: true };

interface Stamp {
  format: number;
  /** The file the copy was made from, as a path inside the rulebooks folder. */
  source: string;
  size: number;
  mtimeMs: number;
  /** The book's page count and page numbering as the pack gave them when the copy was made (not its title or edition). */
  filePages: number;
  pages: Book["pages"];
  made: string;
}

/**
 * A PDF is kept by its path inside the rulebooks folder, as Windows writes it ("Fate\Core.pdf"). Where the Table runs
 * on another system (the tests in a cloud session) the backslashes are that system's separators when the disk is asked.
 */
const onDisk = (rel: string): string => (path.sep === "/" ? rel.replace(/\\/g, "/") : rel);
/** A path inside the rulebooks folder as the Table keeps it: with Windows' backslashes. */
const asKept = (rel: string): string => (path.sep === "/" ? rel.replace(/\//g, "\\") : rel);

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
  const full = path.resolve(rules, onDisk(rel));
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
 * being played, the welcome is not finished), or is null. The page is answered at once, with the books that are
 * being read marked so, and again when the reading is done.
 */
export async function answerRulebooks(
  rulebooks: Rulebooks,
  msg: Extract<ClientMsg, { type: "getRulebooks" | "chooseBook" | "removeBook" }>,
  blocked: string | null,
  answer: (info: RulebooksInfo, said?: { ok: boolean; text: string }) => void,
  /** Says a line at the table (a choice that an evening overtook). */
  tell?: (text: string) => void,
): Promise<void> {
  if (msg.type === "getRulebooks") {
    if (blocked) return answer(rulebooks.info());
    // A book whose file changed is read again. The page is not kept waiting for that.
    const refreshing = rulebooks.refresh();
    const first = rulebooks.info();
    answer(first);
    // Also a book that another window (or this one, before it lost contact) had the Table read: this page is told when that is done.
    const busy = first.books.some((book) => book.working);
    const read = await refreshing;
    if (!read && !busy) return;
    // A reading asked for while this one was waited for is waited for too: the page is not left on "Reading…".
    let last = rulebooks.info();
    while (last.books.some((book) => book.working)) {
      await rulebooks.idle();
      last = rulebooks.info();
    }
    answer(last);
    return;
  }
  if (blocked) return answer(rulebooks.info(), { ok: false, text: blocked });
  if (msg.type === "removeBook") {
    const said = await rulebooks.remove(msg.system, msg.book);
    return answer(rulebooks.info(), said);
  }
  const reading = rulebooks.choose(msg.system, msg.book, msg.file);
  answer(rulebooks.info());
  const said = await reading;
  if (said.overtaken) tell?.(said.text);
  answer(rulebooks.info(), { ok: said.ok, text: said.text });
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class Rulebooks {
  /** The books being read or waiting to be read, by "game/book", with how many readings each. */
  private working = new Map<string, number>();
  /** One thing at a time: reading a book, putting its copy in place, taking a book away. */
  private queue: Promise<unknown> = Promise.resolve();
  /** Why a chosen book's copy could not be made again, by "game/book", and for which file and description that holds. */
  private failed = new Map<string, { text: string; mark: string }>();
  /** The look at all books that is under way, if any: a second caller gets the same one. */
  private refreshing: Promise<boolean> | null = null;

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

  /** The stamp of a copy, or null when there is none or it is not whole: such a copy is made again. */
  private stamp(dir: string): Stamp | null {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(dir, STAMP_FILE), "utf8")) as Partial<Stamp> | null;
      if (!raw || typeof raw !== "object" || raw.format !== STAMP_FORMAT) return null;
      const whole = typeof raw.source === "string" && [raw.size, raw.mtimeMs, raw.filePages].every((n) => typeof n === "number" && Number.isFinite(n)) && Array.isArray(raw.pages);
      return whole ? (raw as Stamp) : null;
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

  /** What a failed reading holds for: this file as it is now, and the book's page count and numbering as the pack gives them now. */
  private mark(rules: string, book: Book, file: string): string {
    try {
      const stat = fs.statSync(path.resolve(rules, onDisk(file)));
      return JSON.stringify([file.toLowerCase(), stat.size, stat.mtimeMs, book.filePages, book.pages]);
    } catch {
      return "";
    }
  }

  /** What the Rulebooks page shows. */
  info(): RulebooksInfo {
    const rules = this.deps.rulesDir();
    const books: RulebookInfo[] = [];
    for (const pack of this.packs()) {
      for (const book of pack.books) {
        const base = { system: pack.id, systemName: pack.system.name, id: book.id, title: book.title, edition: book.edition, printing: book.printing };
        const key = `${pack.id}/${book.id}`;
        const working = this.working.has(key);
        if (!rules) {
          books.push({ ...base, file: null, ready: false });
          continue;
        }
        const { file, state } = this.state(rules, pack, book);
        const problem =
          state === "gone"
            ? `The file "${file}" is no longer in the rulebooks folder. Choose the book again.`
            : state === "stale"
              ? (this.failed.get(key)?.text ?? (working ? undefined : "The file has changed since the Table read it. Choose it again."))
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

  /** The titles of the books chosen for a game that cannot be looked things up in right now: there is no up-to-date text copy of them. */
  notAtHand(pack: Pack): string[] {
    const rules = this.deps.rulesDir();
    return pack.books.flatMap((book) => {
      if (!chosenFile(this.deps.chosen(), pack.id, book.id)) return [];
      return rules && this.state(rules, pack, book).state === "ready" ? [] : [book.title];
    });
  }

  /**
   * Makes again every copy whose file, or whose page count or page numbering in the pack, has changed. Never throws. True when a book
   * was read. While one look is under way a second caller gets that one, so no book is read twice.
   */
  refresh(): Promise<boolean> {
    this.refreshing ??= this.refreshNow()
      .catch((err) => {
        console.error("Could not look after the rulebooks:", err);
        return false;
      })
      .finally(() => {
        this.refreshing = null;
      });
    return this.refreshing;
  }

  private async refreshNow(): Promise<boolean> {
    const rules = this.deps.rulesDir();
    if (!rules || this.deps.blocked?.()) return false;
    const readings: Promise<void>[] = [];
    for (const pack of this.packs()) {
      for (const book of pack.books) {
        const key = `${pack.id}/${book.id}`;
        let file: string | null = null;
        try {
          const now = this.state(rules, pack, book);
          if (now.state === "stale") file = now.file;
        } catch (err) {
          console.error("Could not look at a rulebook:", err);
        }
        if (!file) continue;
        // A file that cannot be the book is not read again until it, or the pack's numbers for the book, change.
        const mark = this.mark(rules, book, file);
        if (mark && this.failed.get(key)?.mark === mark) continue;
        const chosen = file;
        readings.push(
          this.reading(key, async () => {
            // Looked at again when its turn has come: a choice made meanwhile may have put it right.
            const now = this.state(rules, pack, book);
            return now.state === "stale" && now.file === chosen ? this.makeNow(rules, pack, book, chosen) : null;
          }).then(
            (made) => {
              // An evening that began meanwhile is nothing wrong with the file: it is read again afterwards.
              if (made && !made.later) this.failed.set(key, { text: made.text, mark });
            },
            (err) => {
              console.error("Could not read a rulebook:", err);
              // What went wrong may pass (a folder held by another program): tried again at the next look.
              this.failed.set(key, { text: "The Table could not read this file again. Choose it again.", mark: "" });
            },
          ),
        );
      }
    }
    await Promise.all(readings);
    return readings.length > 0;
  }

  /** The owner says which file is a book. The file is read and its copy made; the choice is kept as the copy is put in place. */
  async choose(system: unknown, bookId: unknown, file: unknown): Promise<Outcome> {
    const rules = this.deps.rulesDir();
    if (!rules) return { ok: false, text: `There is no rulebooks folder. Put your rulebook PDFs into ${this.deps.expected()} and look again.` };
    const found = this.find(system, bookId);
    if (!found) return { ok: false, text: "That book is not one a rules pack on this PC names." };
    const { pack, book } = found;
    if (typeof file !== "string" || !sourceFile(rules, file)) return { ok: false, text: "That file is not a PDF in the rulebooks folder." };
    const rel = asKept(path.relative(rules, path.resolve(rules, onDisk(file))));
    const name = path.basename(onDisk(rel));
    const put = (to: string | null) => this.deps.save(withChosen(this.deps.chosen(), pack.id, book.id, to));
    /** The file this book had before the choice. Looked up once: until this choice is done only it changes the book's entry. */
    let had: string | null | undefined;
    /** True while the settings name the new file. */
    let kept = false;
    const choice: Choice = {
      keep: () => {
        if (had === undefined) had = chosenFile(this.deps.chosen(), pack.id, book.id);
        if (!put(rel)) return false;
        kept = true;
        return true;
      },
      // Only this book's entry goes back: another book may have been chosen or taken away meanwhile. When the
      // settings cannot be written just now, the undo stays owed and is tried again at the next step.
      undo: () => {
        if (kept && put(had ?? null)) kept = false;
      },
    };
    /** Said after a failure when the choice could not be taken back either (the settings file could not be written twice over). */
    const stuck = () => (kept ? ` The Table could not take the choice back, though: "${name}" is named as this book's file now. Choose the book again.` : "");
    try {
      const problem = await this.reading(`${pack.id}/${book.id}`, () => this.makeNow(rules, pack, book, rel, choice));
      if (problem?.later) {
        // The owner is at the table by now: a sentence that is true there and on this page after the evening.
        const same = chosenFile(this.deps.chosen(), pack.id, book.id)?.toLowerCase() === rel.toLowerCase();
        const text = same
          ? `"${name}" was not read again: an evening began while the Table was still reading it. It is still this book's file. Look at Rulebooks after the evening.`
          : `"${name}" was not taken as a rulebook: an evening began while the Table was still reading it. Choose it again after the evening.`;
        return { ok: false, text: kept ? text + stuck() : text, overtaken: true };
      }
      if (problem) return { ok: false, text: problem.text + stuck() };
    } catch (err) {
      console.error("Could not read a rulebook:", err);
      choice.undo();
      return { ok: false, text: `"${name}" could not be turned into text. The Table's log says why.${stuck()}` };
    }
    return { ok: true, text: `"${name}" is now "${book.title}, ${book.edition}". The Game Master can look things up in it from the next evening on.` };
  }

  /**
   * The Game Master no longer gets this book. Its text copy is removed; the owner's PDF is never touched. It waits
   * its turn behind a book that is being read, so that a book taken away does not come back.
   */
  remove(system: unknown, bookId: unknown): Promise<Outcome> {
    const found = this.find(system, bookId);
    if (!found) return Promise.resolve({ ok: false, text: "That book is not one a rules pack on this PC names." });
    const { pack, book } = found;
    return this.inTurn((): Outcome => {
      const why = this.deps.blocked?.();
      if (why) return { ok: false, text: why };
      if (!this.deps.save(withChosen(this.deps.chosen(), pack.id, book.id, null))) return { ok: false, text: NOT_KEPT };
      this.failed.delete(`${pack.id}/${book.id}`);
      const rules = this.deps.rulesDir();
      let left = "";
      if (rules) {
        const dir = this.dir(rules, pack.id, book.id);
        // Also what a reading that was cut off left beside it.
        for (const folder of [dir, `${dir}.new`, `${dir}.old`]) {
          try {
            this.clear(folder);
          } catch (err) {
            console.error("Could not remove a rulebook's text copy:", err);
            left ||= folder;
          }
        }
      }
      const still = left ? ` The Table could not remove all of its text, though: you can delete the folder ${left} yourself.` : "";
      return { ok: true, text: `The Game Master no longer has "${book.title}" at hand. Your PDF was not touched.${still}` };
    });
  }

  /** True when the Table may empty this folder: it is not there, holds nothing, or carries the Table's stamp. */
  private mine(dir: string): boolean {
    if (!fs.existsSync(dir)) return true;
    const names = fs.readdirSync(dir);
    return names.length === 0 || names.includes(STAMP_FILE);
  }

  /**
   * Removes a copy's folder, if the Table made it: a folder without the Table's stamp that holds anything is left
   * alone (false). The stamp goes last, so a removal that stops half way leaves a folder still known as the Table's.
   */
  private clear(dir: string): boolean {
    if (!this.mine(dir)) return false;
    if (!fs.existsSync(dir)) return true;
    for (const name of fs.readdirSync(dir)) if (name !== STAMP_FILE) fs.rmSync(path.join(dir, name), REMOVE);
    fs.rmSync(dir, REMOVE);
    return true;
  }

  /** Done when everything asked for so far is done: every book marked as being read has been read. Never throws. */
  idle(): Promise<void> {
    return this.queue.then(() => {});
  }

  /** Runs one thing after everything asked for before it. */
  private inTurn<T>(run: () => T | Promise<T>): Promise<T> {
    const turn = this.queue.then(run);
    this.queue = turn.catch(() => {});
    return turn;
  }

  /** Reads one book in its turn. The book is marked as being read at once, so that the page can show it before the reading has begun. */
  private reading(key: string, run: () => Promise<Made>): Promise<Made> {
    this.working.set(key, (this.working.get(key) ?? 0) + 1);
    return this.inTurn(run).finally(() => {
      const left = (this.working.get(key) ?? 1) - 1;
      if (left > 0) this.working.set(key, left);
      else this.working.delete(key);
    });
  }

  /**
   * Reads the PDF, writes its pages beside the copy in use and puts them in its place. Returns null when done, or
   * why not. `choice` keeps the owner's choice: when the pages are whole and nothing stands in the way, right before
   * they are put in place, so a choice that cannot be kept changes nothing. When they then cannot be put in place the
   * choice is undone at once: it is never kept across a wait, during which an evening may begin.
   */
  private async makeNow(rules: string, pack: Pack, book: Book, rel: string, choice?: Choice): Promise<Made> {
    const source = sourceFile(rules, rel);
    const name = path.basename(onDisk(rel));
    if (!source) return { text: `The file "${rel}" is no longer in the rulebooks folder.` };
    const stat = fs.statSync(source);
    let pdf: OpenPdf;
    try {
      pdf = await (this.deps.openPdf ?? openPdfFile)(source);
    } catch (err) {
      console.error(`Could not open ${source}:`, err);
      return { text: `"${name}" could not be read as a PDF. It may be damaged or locked with a password.` };
    }
    const pages: string[] = [];
    try {
      if (pdf.pages !== book.filePages) {
        return { text: `"${name}" has ${pdf.pages} pages, and "${book.title}, ${book.edition}" as the rules pack knows it has ${book.filePages}. It is another edition or printing, so its page numbers would not match.` };
      }
      for (let n = 1; n <= pdf.pages; n++) pages.push(await pdf.text(n));
    } finally {
      await pdf.close().catch(() => {});
    }
    // A scan holds pictures of pages: there is nothing to search in it.
    if (pages.filter((text) => text.length >= 40).length * 3 < pages.length) {
      return { text: `"${name}" is a scan: it holds pictures of its pages and hardly any text, so nothing can be looked up in it.` };
    }

    const dir = this.dir(rules, pack.id, book.id);
    const fresh = `${dir}.new`;
    const old = `${dir}.old`;
    // What a reading that was cut off left behind is cleared first. Nothing the Table did not make is ever emptied.
    for (const folder of [fresh, old]) {
      if (!this.clear(folder)) return { text: `The folder ${folder} is in the way: the Table did not make it. Move it away and choose the book again.` };
    }
    if (!this.mine(dir)) return { text: `The folder ${dir} is in the way: the Table did not make it. Move it away and choose the book again.` };
    fs.mkdirSync(fresh, { recursive: true });
    const stamp: Stamp = { format: STAMP_FORMAT, source: rel, size: stat.size, mtimeMs: stat.mtimeMs, filePages: book.filePages, pages: book.pages, made: (this.deps.now?.() ?? new Date()).toISOString() };
    // The stamp first: a folder left half written is known as the Table's own and cleared next time.
    fs.writeFileSync(path.join(fresh, STAMP_FILE), JSON.stringify(stamp, null, 2) + "\n");
    pages.forEach((text, i) => {
      const printed = printedPage(book, i + 1);
      const where = printed === null ? `A page without a printed number (page ${i + 1} of the PDF).` : `Printed page ${printed} (page ${i + 1} of the PDF).`;
      fs.writeFileSync(path.join(fresh, pageFileName(book, i + 1)), `[${book.title}, ${book.edition}. ${where}]\n\n${text}\n`);
    });

    for (let attempt = 1; ; attempt++) {
      // Reading took a while. An evening that began meanwhile gave its Game Master the pages as they are: they stay.
      // From this look to the end of the swap nothing waits, so an evening cannot begin in between.
      // (An undo that could not be written after the last try is tried again first.)
      choice?.undo();
      const why = this.deps.blocked?.();
      if (why) {
        this.discard(fresh);
        return { text: why, later: true };
      }
      if (choice && !choice.keep()) {
        this.discard(fresh);
        return { text: NOT_KEPT };
      }
      try {
        this.swap(dir, fresh, old);
        break;
      } catch (err) {
        // The old pages are back in place, so the old choice is too, before anything waits.
        choice?.undo();
        const held = HELD.has((err as NodeJS.ErrnoException).code ?? "");
        if (!held || attempt >= SWAP_TRIES) {
          this.discard(fresh);
          throw err;
        }
        await wait(this.deps.retryMs ?? 200);
      }
    }
    // The copy that was in use until now. Left behind when it cannot be removed, and cleared at the next reading.
    this.discard(old);
    try {
      const readme = path.join(rules, TEXT_FOLDER, README);
      if (!fs.existsSync(readme)) fs.writeFileSync(readme, README_TEXT);
    } catch (err) {
      console.error("Could not write the note in the rulebooks' text folder:", err);
    }
    this.failed.delete(`${pack.id}/${book.id}`);
    return null;
  }

  /** Puts the new pages in the place of the copy in use, which is moved aside first and moved back when that fails. */
  private swap(dir: string, fresh: string, old: string): void {
    const had = fs.existsSync(dir);
    if (had) fs.renameSync(dir, old);
    try {
      fs.renameSync(fresh, dir);
    } catch (err) {
      if (had) {
        try {
          fs.renameSync(old, dir);
        } catch (back) {
          console.error("Could not put a rulebook's text copy back:", back);
        }
      }
      throw err;
    }
  }

  /** Removes a folder of the Table's own that is no longer needed. When that fails it is cleared at the next reading. */
  private discard(dir: string): void {
    try {
      this.clear(dir);
    } catch (err) {
      console.error("Could not remove a rulebook's text folder (it is cleared the next time):", err);
    }
  }
}
