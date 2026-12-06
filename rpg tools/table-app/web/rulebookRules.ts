import type { RulebookFile, RulebookInfo } from "../shared/protocol.ts";

// What the Rulebooks page shows for a book and which PDFs it offers first. Kept apart from the page so that it can be tested.

/** How many PDFs the list shows at once; the rest are found by typing part of their name. */
export const SHOWN_FILES = 12;

const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);

/**
 * The PDFs to offer for a book. With something typed: the files whose path has every typed word, by name. With
 * nothing typed: the files whose path has words of the book's title first (the more the earlier), then the rest.
 */
export function offeredFiles(files: RulebookFile[], book: Pick<RulebookInfo, "title" | "systemName">, typed: string): RulebookFile[] {
  const wanted = words(typed);
  if (wanted.length) return files.filter((f) => wanted.every((w) => f.path.toLowerCase().includes(w)));
  const title = [...new Set([...words(book.title), ...words(book.systemName)])].filter((w) => w.length > 2);
  const score = (f: RulebookFile) => {
    const squeezed = f.path.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    return title.filter((w) => squeezed.includes(w)).length;
  };
  return files
    .map((f, i) => ({ f, i, s: score(f) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.f);
}

/** The short word on a book's line, and how it is coloured. */
export function bookState(book: RulebookInfo): { label: string; kind: "ok" | "bad" | "missing" } {
  if (book.working) return { label: "Reading…", kind: "missing" };
  if (book.ready) return { label: "At hand", kind: "ok" };
  if (book.problem) return { label: "Not usable", kind: "bad" };
  return { label: "Not chosen", kind: "missing" };
}
