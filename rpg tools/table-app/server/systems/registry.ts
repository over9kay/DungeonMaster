import fs from "node:fs";
import path from "node:path";
import { BOOKS_FORMAT, booksSchema, type Book } from "../../shared/books.ts";
import { SYSTEM_FORMAT, SYSTEM_ID, systemSchema, type System } from "../../shared/system.ts";
import { onDiskAnyCase } from "../pathRules.ts";

// The packs: one folder per game in the skill folder's "systems". Each is read and checked whenever it is asked
// for, so a corrected pack needs no restart. A pack with a mistake is never half used: it is reported in one plain
// sentence, its campaigns cannot be started, and the other games go on working.

/** The Table's own passages of a pack, from its table.md: where each goes in the notes for the Game Master. */
export interface TablePassages {
  /** About the GM's own rolls with roll_dice. */
  gmRolls: string;
  /** How to read the rolls the players make with the Table's dice. */
  playerRolls: string;
  /** How a fight is put on the players' screen. */
  fights: string;
}

/** The headings of table.md, as they must stand there. */
const TABLE_HEADINGS: Record<keyof TablePassages, string> = {
  gmRolls: "Your rolls",
  playerRolls: "The players' rolls",
  fights: "Fights",
};
const TABLE_FILE = "table.md";
const SYSTEM_FILE = "system.json";
/** The rulebooks the pack was written from. A pack may have none. */
export const BOOKS_FILE = "books.json";

export interface Pack {
  /** The pack's folder name: "bol". */
  id: string;
  /** The pack's folder (a full path). */
  dir: string;
  system: System;
  table: TablePassages;
  /** The rulebooks the pack was written from (its books.json); empty when it names none. */
  books: Book[];
}

export type PackState =
  | { ok: true; pack: Pack }
  /** `problem` is one plain sentence for the start screen. */
  | { ok: false; id: string; problem: string };

const NEWER = "it was made for a newer version of the Table";
const OLDER = "it was made for an older version of the Table";

function readText(file: string): string {
  return fs.readFileSync(file, "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");
}

/** A file of the pack, read as Windows opens it: whatever capitals its name has on disk. */
function readPackFile(dir: string, name: string): string {
  const file = path.join(dir, name);
  return readText(onDiskAnyCase(file) ?? file);
}

/** The passages under the "## " headings of a table.md. */
export function tablePassages(text: string): Map<string, string> {
  const out = new Map<string, string>();
  let heading: string | null = null;
  let body: string[] = [];
  const close = () => {
    if (heading !== null) out.set(heading, body.join("\n").trim());
  };
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const m = /^## (.+?)\s*$/.exec(line);
    if (m) {
      close();
      heading = m[1];
      body = [];
    } else if (heading !== null) body.push(line);
  }
  close();
  return out;
}

/** What is wrong with a system.json's content, in words the owner can act on. */
function mistake(raw: unknown): string | null {
  const format = raw && typeof raw === "object" ? (raw as { format?: unknown }).format : undefined;
  if (typeof format === "number" && format > SYSTEM_FORMAT) return NEWER;
  if (typeof format === "number" && Number.isInteger(format) && format >= 1 && format < SYSTEM_FORMAT) return OLDER;
  const parsed = systemSchema.safeParse(raw);
  if (parsed.success) return null;
  const issue = parsed.error.issues[0];
  const where = issue.path.length ? issue.path.join(".") : "the file";
  if (issue.code === "unrecognized_keys") return `its ${SYSTEM_FILE} has an entry this Table does not know (${[...issue.path, ...issue.keys].join(".")}); ${NEWER}, or the entry is misspelt`;
  return `its ${SYSTEM_FILE} has a mistake at "${where}" (${issue.message})`;
}

/** The pack's books.json: its books, none when the file is not there, or what is wrong with it. */
function readBooks(dir: string): { books: Book[] } | { wrong: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(readPackFile(dir, BOOKS_FILE));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { books: [] };
    return { wrong: `its ${BOOKS_FILE} cannot be read (it is not valid JSON)` };
  }
  if (raw && typeof raw === "object" && typeof (raw as { format?: unknown }).format === "number" && (raw as { format: number }).format > BOOKS_FORMAT) return { wrong: NEWER };
  const parsed = booksSchema.safeParse(raw);
  if (parsed.success) return { books: parsed.data.books };
  const issue = parsed.error.issues[0];
  if (issue.code === "unrecognized_keys") return { wrong: `its ${BOOKS_FILE} has an entry this Table does not know (${[...issue.path, ...issue.keys].join(".")}); ${NEWER}, or the entry is misspelt` };
  return { wrong: `its ${BOOKS_FILE} has a mistake at "${issue.path.length ? issue.path.join(".") : "the file"}" (${issue.message})` };
}

/** Reads and checks one pack folder. */
export function loadPack(dir: string): PackState {
  const id = path.basename(dir);
  const fail = (what: string): PackState => ({ ok: false, id, problem: `The rules pack "${id}" cannot be used: ${what}.` });
  let raw: unknown;
  try {
    raw = JSON.parse(readPackFile(dir, SYSTEM_FILE));
  } catch (err) {
    return fail((err as NodeJS.ErrnoException).code === "ENOENT" ? `it has no ${SYSTEM_FILE}` : `its ${SYSTEM_FILE} cannot be read (it is not valid JSON)`);
  }
  const wrong = mistake(raw);
  if (wrong) return fail(wrong);
  const system = systemSchema.parse(raw);
  if (system.id !== id) return fail(`its ${SYSTEM_FILE} names it "${system.id}", but its folder is called "${id}"`);
  if (system.prose.start[0] !== "rules.md") return fail(`the first of its files for the Game Master must be rules.md`);
  for (const name of new Set([...system.prose.start, TABLE_FILE])) {
    let text: string;
    try {
      text = readPackFile(dir, name);
    } catch {
      return fail(`its file ${name} is missing`);
    }
    if (!text.trim()) return fail(`its file ${name} is empty`);
  }
  const passages = tablePassages(readPackFile(dir, TABLE_FILE));
  const table = {} as TablePassages;
  for (const key of Object.keys(TABLE_HEADINGS) as (keyof TablePassages)[]) {
    const text = passages.get(TABLE_HEADINGS[key]);
    if (!text) return fail(`its ${TABLE_FILE} has nothing under the heading "${TABLE_HEADINGS[key]}"`);
    table[key] = text;
  }
  const books = readBooks(dir);
  if ("wrong" in books) return fail(books.wrong);
  return { ok: true, pack: { id, dir, system, table, books: books.books } };
}

/** Every pack folder in `systemsDir`, by its folder name. A folder whose name could not be a pack's is not one. */
export function loadPacks(systemsDir: string): Map<string, PackState> {
  const out = new Map<string, PackState>();
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(systemsDir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isDirectory() && SYSTEM_ID.test(entry.name)) out.set(entry.name, loadPack(path.join(systemsDir, entry.name)));
  }
  return out;
}

/** The pack a campaign is played with, or why it cannot be played. */
export function packFor(systemsDir: string, id: string): PackState {
  if (!SYSTEM_ID.test(id)) return { ok: false, id, problem: `"${id}" is not the name of a rules pack.` };
  if (!fs.existsSync(path.join(systemsDir, id))) return { ok: false, id, problem: `The rules pack "${id}" is not on this PC. Packs come with the Table's Setup (install the newest one); a game that has no pack can only be played in an ordinary chat.` };
  return loadPack(path.join(systemsDir, id));
}

/**
 * The pack's prose for the Game Master as one text: its start files in order, each under its own name, so the core
 * skill's pointers ("read the pack's characters.md") lead somewhere. Read fresh, at the start of an evening.
 */
export function startProse(pack: Pack): string {
  return pack.system.prose.start.map((name) => `(The pack's file \`${name}\`:)\n\n${readPackFile(pack.dir, name).trim()}`).join("\n\n");
}

/**
 * The pack's .md files that are not handed over at the start: the Game Master opens them when a scene needs them.
 * Windows opens a file whatever capitals its name has, so a start file is known here in any capitals too.
 */
export function laterProse(pack: Pack): string[] {
  let names: string[];
  try {
    names = fs.readdirSync(pack.dir);
  } catch {
    return [];
  }
  return names.filter((name) => /\.md$/i.test(name) && name.toLowerCase() !== TABLE_FILE && !pack.system.prose.start.includes(name.toLowerCase())).sort();
}
