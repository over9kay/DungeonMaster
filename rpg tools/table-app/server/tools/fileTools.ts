import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { tool, type SdkMcpToolDefinition } from "@anthropic-ai/claude-agent-sdk";
import { denyReason, isPathAllowed, type GmAccess } from "../gm/permissions.ts";

// The file tools the Table gives a Game Master that is not Claude (Google's, through the Antigravity CLI). They carry
// the names and arguments of Claude's own (Read, Write, Edit, Glob, Grep), so the Table's notes and the GM skill read
// the same for every AI, and every call goes through the same gate as Claude's (permissions.ts): the saga being played
// to read and write, the game's pack and the chosen rulebooks' pages to read, nothing else.

/** At most this much of a file is read at once. */
const MAX_READ_BYTES = 4 * 1024 * 1024;
const DEFAULT_LINES = 2000;
const MAX_LINE = 2000;
/** A search looks at no more than this many entries, so a huge folder cannot hold the GM up. */
const MAX_VISITED = 20_000;
const MAX_DEPTH = 24;
/** Files larger than this are not searched for words. */
const MAX_GREP_BYTES = 2 * 1024 * 1024;
const DEFAULT_HEAD = 250;

type Result = { content: { type: "text"; text: string }[]; isError?: boolean };
const ok = (text: string): Result => ({ content: [{ type: "text", text }] });
const fail = (text: string): Result => ({ content: [{ type: "text", text }], isError: true });

const PATH_NOTE = "A path from the working folder, as the Table's notes give it (the campaign folder, then the file), or a full path.";

/** Where a path the GM wrote really is: relative paths start in the working folder, as for Claude. */
const full = (access: GmAccess, p: string) => path.resolve(access.workFolder, p);

/** A glob pattern as a regular expression over a path with forward slashes. Windows names are compared without case. */
export function globToRegExp(pattern: string): RegExp {
  let re = "";
  let i = 0;
  let braces = 0;
  const p = pattern.replace(/\\/g, "/");
  while (i < p.length) {
    const c = p[i];
    if (c === "*") {
      if (p[i + 1] === "*") {
        // "**/" is any number of folders (none too); "**" alone is anything.
        if (p[i + 2] === "/") {
          re += "(?:[^/]*/)*";
          i += 3;
        } else {
          re += ".*";
          i += 2;
        }
        continue;
      }
      re += "[^/]*";
    } else if (c === "?") {
      re += "[^/]";
    } else if (c === "{") {
      braces++;
      re += "(?:";
    } else if (c === "}" && braces > 0) {
      braces--;
      re += ")";
    } else if (c === "," && braces > 0) {
      re += "|";
    } else if (c === "[") {
      const end = p.indexOf("]", i + 1);
      if (end === -1) {
        re += "\\[";
      } else {
        const body = p.slice(i + 1, end).replace(/^!/, "^").replace(/\\/g, "\\\\");
        re += `[${body}]`;
        i = end;
      }
    } else {
      re += /[.+^$()|\\]/.test(c) ? `\\${c}` : c;
    }
    i++;
  }
  while (braces-- > 0) re += ")";
  return new RegExp(`^${re}$`, "i");
}

/** Every file under `dir` (a file itself is its own list), the ones the GM may see only, newest first. */
function filesUnder(dir: string, tool: "Glob" | "Grep", access: GmAccess): { files: string[]; cut: boolean } {
  const out: { file: string; at: number }[] = [];
  let visited = 0;
  let cut = false;
  let stat: fs.Stats;
  try {
    stat = fs.statSync(dir);
  } catch {
    return { files: [], cut: false };
  }
  if (stat.isFile()) return { files: isPathAllowed(tool, dir, access) ? [dir] : [], cut: false };
  const walk = (folder: string, depth: number) => {
    if (depth > MAX_DEPTH) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(folder, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (++visited > MAX_VISITED) {
        cut = true;
        return;
      }
      const p = path.join(folder, entry.name);
      // Links are never followed: they could lead anywhere.
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        // A closed folder (another tool's, the undo history) is not even looked into.
        if (isPathAllowed(tool, p, access)) walk(p, depth + 1);
      } else if (entry.isFile() && isPathAllowed(tool, p, access)) {
        let at = 0;
        try {
          at = fs.statSync(p).mtimeMs;
        } catch {
          // gone meanwhile: listed all the same
        }
        out.push({ file: p, at });
      }
      if (cut) return;
    }
  };
  walk(dir, 0);
  out.sort((a, b) => b.at - a.at);
  return { files: out.map((f) => f.file), cut };
}

/** The relative path of a file below the searched folder, with forward slashes, for matching a pattern. */
const relUnder = (base: string, file: string) => path.relative(base, file).split(path.sep).join("/");

function readText(file: string): { text: string } | { problem: string } {
  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
  } catch {
    return { problem: "File does not exist." };
  }
  if (stat.isDirectory()) return { problem: "That is a folder, not a file. Use Glob to list it." };
  if (stat.size > MAX_READ_BYTES) return { problem: "That file is too large to read here." };
  try {
    return { text: fs.readFileSync(file, "utf8") };
  } catch {
    return { problem: "The file could not be read." };
  }
}

/** The GM's file tools, each checked against what this evening's GM may touch. */
export function fileToolList(access: GmAccess): SdkMcpToolDefinition<any>[] {
  const gate = (name: string, input: Record<string, unknown>) => denyReason(name, input, access);

  const read = tool(
    "Read",
    "Reads a text file: the campaign's files, the game's pack, a rulebook's pages. Lines come numbered. For a long file, give `offset` (the first line, from 1) and `limit` (how many lines).",
    {
      file_path: z.string().describe(PATH_NOTE),
      offset: z.number().int().min(1).optional().describe("The line to start at, from 1."),
      limit: z.number().int().min(1).max(10_000).optional().describe("How many lines to read."),
    },
    async (args) => {
      const why = gate("Read", args);
      if (why) return fail(why);
      const got = readText(full(access, args.file_path));
      if ("problem" in got) return fail(got.problem);
      const text = got.text.replace(/^﻿/, "");
      if (text.length === 0) return ok("(The file is empty.)");
      const lines = text.split(/\r?\n/);
      if (lines.length > 1 && lines.at(-1) === "") lines.pop();
      const from = (args.offset ?? 1) - 1;
      const count = args.limit ?? DEFAULT_LINES;
      if (from >= lines.length) return ok(`(The file has only ${lines.length} lines.)`);
      const shown = lines.slice(from, from + count).map((line, i) => {
        const cut = line.length > MAX_LINE ? `${line.slice(0, MAX_LINE)}…` : line;
        return `${String(from + i + 1).padStart(6)}\t${cut}`;
      });
      const more = from + count < lines.length ? `\n(${lines.length - from - count} more lines: read on with offset ${from + count + 1}.)` : "";
      return ok(shown.join("\n") + more);
    },
  );

  const write = tool(
    "Write",
    "Writes a whole file in the campaign folder, replacing it if it is there; folders on the way are made. To change part of a file (a number on the sheet), use Edit instead.",
    {
      file_path: z.string().describe(PATH_NOTE),
      content: z.string().describe("The whole text of the file."),
    },
    async (args) => {
      const why = gate("Write", args);
      if (why) return fail(why);
      const file = full(access, args.file_path);
      try {
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) return fail("That is a folder, not a file.");
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, args.content, "utf8");
      } catch {
        return fail("The file could not be written. Is it open in another program?");
      }
      return ok(`Written: ${args.file_path}`);
    },
  );

  const edit = tool(
    "Edit",
    "Changes part of a file in the campaign folder: `old_string` (exactly as in the file, with enough around it to be found only once) becomes `new_string`. Everything else stays as it was. `replace_all` changes every place it is found.",
    {
      file_path: z.string().describe(PATH_NOTE),
      old_string: z.string().min(1).describe("The text to replace, exactly as it stands in the file."),
      new_string: z.string().describe("What it becomes."),
      replace_all: z.boolean().optional().describe("Replace every place, not only one."),
    },
    async (args) => {
      const why = gate("Edit", args);
      if (why) return fail(why);
      if (args.old_string === args.new_string) return fail("old_string and new_string are the same: nothing to change.");
      const file = full(access, args.file_path);
      const got = readText(file);
      if ("problem" in got) return fail(got.problem);
      let { old_string: from, new_string: to } = args;
      // A file written with Windows line ends: the GM's text has plain ones.
      if (!got.text.includes(from) && got.text.includes("\r\n") && from.includes("\n") && !from.includes("\r\n")) {
        from = from.replace(/\n/g, "\r\n");
        to = to.replace(/\r?\n/g, "\r\n");
      }
      const count = got.text.split(from).length - 1;
      if (count === 0) return fail("old_string was not found in the file. Read the file again and copy the text exactly.");
      if (count > 1 && !args.replace_all) return fail(`old_string is in the file ${count} times. Give more of the text around it, or set replace_all.`);
      const changed = args.replace_all ? got.text.split(from).join(to) : got.text.replace(from, () => to);
      try {
        fs.writeFileSync(file, changed, "utf8");
      } catch {
        return fail("The file could not be written. Is it open in another program?");
      }
      return ok(`Changed ${args.replace_all ? count : 1} place${args.replace_all && count > 1 ? "s" : ""} in ${args.file_path}.`);
    },
  );

  const glob = tool(
    "Glob",
    "Lists the files in a folder whose names match a pattern (`*.md`, `**/*.md`, `transcripts/*`), newest first. `path` must name the folder to look in.",
    {
      pattern: z.string().min(1).describe("The pattern, below the folder: * is any name, ** any folders."),
      path: z.string().optional().describe("The folder to look in (required)."),
    },
    async (args) => {
      const why = gate("Glob", args);
      if (why) return fail(why);
      const base = full(access, args.path!);
      const match = globToRegExp(args.pattern);
      const { files, cut } = filesUnder(base, "Glob", access);
      const found = files.filter((f) => match.test(relUnder(base, f)) || match.test(path.basename(f)));
      if (!found.length) return ok("No files found.");
      const shown = found.slice(0, 500);
      const more = found.length > shown.length ? `\n(${found.length - shown.length} more not shown: name a narrower pattern.)` : "";
      return ok(shown.join("\n") + more + (cut ? "\n(The folder is very large: not all of it was looked at.)" : ""));
    },
  );

  const grep = tool(
    "Grep",
    "Searches the files in a folder for text (a regular expression). `path` must name the folder (or one file). By default it lists the files that match; `output_mode: \"content\"` shows the lines, with their numbers.",
    {
      pattern: z.string().min(1).describe("What to look for: a regular expression."),
      path: z.string().optional().describe("The folder or file to search (required)."),
      glob: z.string().optional().describe("Only files whose names match this pattern, e.g. *.md"),
      "-i": z.boolean().optional().describe("Ignore upper and lower case."),
      output_mode: z.enum(["files_with_matches", "content", "count"]).optional(),
      head_limit: z.number().int().min(1).max(2000).optional().describe("At most this many lines or files."),
    },
    async (args) => {
      const why = gate("Grep", args);
      if (why) return fail(why);
      let re: RegExp;
      try {
        re = new RegExp(args.pattern, args["-i"] ? "i" : "");
      } catch {
        return fail("That pattern is not a valid regular expression.");
      }
      const base = full(access, args.path!);
      const only = args.glob ? globToRegExp(args.glob) : null;
      const { files, cut } = filesUnder(base, "Grep", access);
      const mode = args.output_mode ?? "files_with_matches";
      const limit = args.head_limit ?? DEFAULT_HEAD;
      const lines: string[] = [];
      let hits = 0;
      for (const file of files) {
        if (only && !only.test(relUnder(base, file)) && !only.test(path.basename(file))) continue;
        let text: string;
        try {
          if (fs.statSync(file).size > MAX_GREP_BYTES) continue;
          const buf = fs.readFileSync(file);
          // Pictures and other non-text files are passed over.
          if (buf.includes(0)) continue;
          text = buf.toString("utf8");
        } catch {
          continue;
        }
        const rows = text.split(/\r?\n/);
        const matching = rows.flatMap((row, i) => (re.test(row) ? [i] : []));
        if (!matching.length) continue;
        hits++;
        if (mode === "files_with_matches") lines.push(file);
        else if (mode === "count") lines.push(`${file}:${matching.length}`);
        else for (const i of matching) lines.push(`${file}:${i + 1}:${rows[i].length > MAX_LINE ? `${rows[i].slice(0, MAX_LINE)}…` : rows[i]}`);
        if (lines.length >= limit) break;
      }
      if (!hits) return ok("No matches found.");
      const more = lines.length >= limit ? `\n(Stopped at ${limit}: narrow the search, or raise head_limit.)` : "";
      return ok(lines.slice(0, limit).join("\n") + more + (cut ? "\n(The folder is very large: not all of it was searched.)" : ""));
    },
  );

  return [read, write, edit, glob, grep];
}
