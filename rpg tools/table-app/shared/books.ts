import { z } from "zod";

// books.json: the rulebooks a pack was written from. It names each book by title, edition and printing, and says
// where the printed page numbers stand in the PDF, so that "rulebook p. 67" in the pack leads to the right page of
// the owner's own file. The file is optional: a pack without it has no books to look things up in.

/** The books.json layout this Table reads. A higher number is from a newer Table. */
export const BOOKS_FORMAT = 1;
export const BOOK_ID = /^[a-z][a-z0-9-]{0,30}$/;

const line = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\r\n\t`]+$/, "must be one line of plain text");

const bookSchema = z.strictObject({
  /** The book's folder name in the text copy: "core". */
  id: z.string().regex(BOOK_ID),
  title: line(80),
  edition: line(80),
  /** How the owner tells this printing from another, in one sentence. */
  printing: line(200),
  /** How many pages the PDF of this printing has. A file with another number is another printing: its pages would not match. */
  filePages: z.number().int().min(1).max(5000),
  /**
   * Where the printed page numbers stand. From the PDF's page `file` on, the pages are numbered from `printed`
   * upwards, up to the next entry; `printed: null` begins a stretch without printed numbers. Pages before the first
   * entry have none.
   */
  pages: z
    .array(z.strictObject({ file: z.number().int().min(1), printed: z.number().int().min(1).max(9999).nullable() }))
    .min(1)
    .max(40),
});

export type Book = z.infer<typeof bookSchema>;

/** The printed number of a page of the PDF (pages count from 1), or null when it has none. */
export function printedPage(book: Pick<Book, "pages">, filePage: number): number | null {
  let printed: number | null = null;
  for (const stretch of book.pages) {
    if (stretch.file > filePage) break;
    printed = stretch.printed === null ? null : stretch.printed + (filePage - stretch.file);
  }
  return printed;
}

/** The name of a page's text file: by its printed number ("p0067.txt"), or by its place in the PDF where it has none ("pdf-0001.txt"). */
export function pageFileName(book: Pick<Book, "pages">, filePage: number): string {
  const printed = printedPage(book, filePage);
  return printed === null ? `pdf-${String(filePage).padStart(4, "0")}.txt` : `p${String(printed).padStart(4, "0")}.txt`;
}

export const booksSchema = z
  .strictObject({
    format: z.literal(BOOKS_FORMAT),
    books: z.array(bookSchema).min(1).max(12),
  })
  .superRefine((value, ctx) => {
    const ids = new Set<string>();
    value.books.forEach((book, i) => {
      if (ids.has(book.id)) ctx.addIssue({ code: "custom", path: ["books", i, "id"], message: "is the name of two books" });
      ids.add(book.id);
      const at = (key: string, message: string) => ctx.addIssue({ code: "custom", path: ["books", i, key], message });
      if (book.pages.some((s, n) => s.file > book.filePages || (n > 0 && s.file <= book.pages[n - 1].file))) {
        return at("pages", "must go up page by page and stay inside the file");
      }
      // Two pages of the file with one printed number would be one text file written twice.
      const seen = new Set<number>();
      for (let page = 1; page <= book.filePages; page++) {
        const printed = printedPage(book, page);
        if (printed === null) continue;
        // The file names have four digits, and the Game Master is told so.
        if (printed > 9999) return at("pages", "counts past page 9999");
        if (seen.has(printed)) return at("pages", `gives two pages the printed number ${printed}`);
        seen.add(printed);
      }
    });
  });

export type Books = z.infer<typeof booksSchema>;

/** Which file on this PC is which book, by game and book: the file's path inside the rulebooks folder. Kept in this PC's settings. */
export type ChosenBooks = Record<string, Record<string, string>>;

/** Reads the settings' "books" entry. Anything that is not a file for a book of a game is left out. */
export function readChosen(raw: unknown): ChosenBooks {
  const out = new Map<string, Record<string, string>>();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  for (const [system, books] of Object.entries(raw)) {
    if (!BOOK_ID.test(system) || !books || typeof books !== "object" || Array.isArray(books)) continue;
    const files = Object.entries(books).filter(([book, file]) => BOOK_ID.test(book) && typeof file === "string" && file);
    if (files.length) out.set(system, Object.fromEntries(files) as Record<string, string>);
  }
  return Object.fromEntries(out);
}

/** The file chosen for a book, or null. (Looked up by the book's own entry only: a game may be called "constructor".) */
export function chosenFile(chosen: ChosenBooks, system: string, book: string): string | null {
  const books = Object.hasOwn(chosen, system) ? chosen[system] : undefined;
  return books && Object.hasOwn(books, book) && typeof books[book] === "string" ? books[book] : null;
}

/** The choices with one book's file set, or taken away (null). */
export function withChosen(chosen: ChosenBooks, system: string, book: string, file: string | null): ChosenBooks {
  const all = new Map(Object.entries(chosen));
  const books = new Map(Object.entries(Object.hasOwn(chosen, system) ? chosen[system] : {}));
  if (file === null) books.delete(book);
  else books.set(book, file);
  if (books.size) all.set(system, Object.fromEntries(books));
  else all.delete(system);
  return Object.fromEntries(all);
}
