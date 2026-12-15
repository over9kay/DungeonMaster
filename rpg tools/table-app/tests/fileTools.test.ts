import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { fileToolList, globToRegExp } from "../server/tools/fileTools.ts";
import { callTool } from "../server/tools/mcpHttp.ts";
import type { GmAccess } from "../server/gm/permissions.ts";

// The file tools a GM that is not Claude gets: Claude's names and arguments, Claude's gate.

let root: string;
let saga: string;
let access: GmAccess;
let tools: ReturnType<typeof fileToolList>;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "file-tools-"));
  saga = path.join(root, "Campaigns", "Saga");
  fs.mkdirSync(path.join(saga, "transcripts"), { recursive: true });
  fs.mkdirSync(path.join(root, "Campaigns", "Other"), { recursive: true });
  fs.mkdirSync(path.join(root, "pack"), { recursive: true });
  fs.writeFileSync(path.join(saga, "party.md"), "## Kord (player: Ann)\r\nLifeblood: 10/12\r\nHero Points: 3\r\n");
  fs.writeFileSync(path.join(saga, "chronicle.md"), "# Chronicle\nThe dragon of Urceb woke.\n");
  fs.writeFileSync(path.join(saga, "undone.md"), "The dragon was slain (undone).\n");
  fs.writeFileSync(path.join(saga, "transcripts", "2026-12-01.md"), "The dragon roared.\n");
  fs.writeFileSync(path.join(root, "Campaigns", "Other", "gm-notes-SPOILERS.md"), "The dragon is the king.\n");
  fs.writeFileSync(path.join(root, "pack", "rules.md"), "Dragons have 20 Lifeblood.\n");
  access = { workFolder: root, campaignDir: saga, skillsDir: path.join(root, "pack"), noSkills: true };
  tools = fileToolList(access);
});

afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

const run = async (name: string, args: Record<string, unknown>) => {
  const out = await callTool(tools, name, args);
  return { text: (out.content as { text: string }[]).map((c) => c.text).join(""), error: out.isError === true };
};

test("the tools carry Claude's names", () => {
  expect(tools.map((t) => t.name)).toEqual(["Read", "Write", "Edit", "Glob", "Grep"]);
});

test("Read gives numbered lines of the saga and the pack, from the working folder or a full path", async () => {
  const party = await run("Read", { file_path: "Campaigns/Saga/party.md" });
  expect(party.error).toBe(false);
  expect(party.text).toBe("     1\t## Kord (player: Ann)\n     2\tLifeblood: 10/12\n     3\tHero Points: 3");
  expect((await run("Read", { file_path: path.join(saga, "party.md"), offset: 2, limit: 1 })).text).toBe("     2\tLifeblood: 10/12\n(1 more lines: read on with offset 3.)");
  expect((await run("Read", { file_path: path.join(root, "pack", "rules.md") })).text).toContain("Dragons have 20");
  expect((await run("Read", { file_path: "Campaigns/Saga/nothing.md" })).text).toBe("File does not exist.");
});

test("Read refuses another saga, the undone record and anything outside", async () => {
  for (const p of ["Campaigns/Other/gm-notes-SPOILERS.md", "Campaigns/Saga/undone.md", "../outside.txt", path.join(os.homedir(), ".gemini", "oauth_creds.json")]) {
    const got = await run("Read", { file_path: p });
    expect(got).toEqual({ text: "Not available at the table.", error: true });
  }
});

test("Write writes inside the saga only, and never the Table's own files or an AI's instruction files", async () => {
  expect((await run("Write", { file_path: "Campaigns/Saga/npcs/villain.md", content: "Tarsk" })).error).toBe(false);
  expect(fs.readFileSync(path.join(saga, "npcs", "villain.md"), "utf8")).toBe("Tarsk");
  for (const p of ["Campaigns/Other/x.md", "pack/rules.md", "Campaigns/Saga/fight.json", "Campaigns/Saga/campaign.json", "Campaigns/Saga/cast.json", "Campaigns/Saga/AGENTS.md", "Campaigns/Saga/GEMINI.md", "Campaigns/Saga/.agents/rules.md", "Campaigns/Saga/CLAUDE.md"]) {
    expect(await run("Write", { file_path: p, content: "x" }), p).toEqual({ text: "Not available at the table.", error: true });
  }
  expect(fs.existsSync(path.join(saga, "AGENTS.md"))).toBe(false);
});

test("Edit changes one place exactly, keeps Windows line ends, and refuses unclear changes", async () => {
  const edit = (old_string: string, new_string: string, replace_all?: boolean) => run("Edit", { file_path: "Campaigns/Saga/party.md", old_string, new_string, ...(replace_all ? { replace_all } : {}) });
  expect(await edit("Lifeblood: 10/12", "Lifeblood: 8/12")).toEqual({ text: "Changed 1 place in Campaigns/Saga/party.md.", error: false });
  expect(fs.readFileSync(path.join(saga, "party.md"), "utf8")).toBe("## Kord (player: Ann)\r\nLifeblood: 8/12\r\nHero Points: 3\r\n");
  // The GM writes plain line ends; the file keeps its own.
  expect((await edit("Lifeblood: 8/12\nHero Points: 3", "Lifeblood: 8/12\nHero Points: 2")).error).toBe(false);
  expect(fs.readFileSync(path.join(saga, "party.md"), "utf8")).toBe("## Kord (player: Ann)\r\nLifeblood: 8/12\r\nHero Points: 2\r\n");
  expect((await edit("Mana: 3", "Mana: 2")).text).toMatch(/was not found/);
  expect((await edit(": ", ":  ")).text).toMatch(/is in the file 3 times/);
  expect((await edit("Hero", "Hero", false)).text).toMatch(/the same/);
  expect((await run("Edit", { file_path: "Campaigns/Saga/undone.md", old_string: "slain", new_string: "alive" })).text).toBe("Not available at the table.");
});

test("Glob and Grep search one named folder and never show the undone record or other sagas", async () => {
  const glob = await run("Glob", { pattern: "**/*.md", path: "Campaigns/Saga" });
  const files = glob.text.split("\n").map((f) => path.basename(f)).sort();
  expect(files).toEqual(["2026-12-01.md", "chronicle.md", "party.md"]);
  expect((await run("Glob", { pattern: "*.md" })).text).toMatch(/^Not available at the table\. Search inside one folder/);
  expect((await run("Glob", { pattern: "**/*.md", path: "Campaigns" })).text).toMatch(/Search inside one folder/);

  const grep = await run("Grep", { pattern: "dragon", path: "Campaigns/Saga", "-i": true, output_mode: "content" });
  expect(grep.text.split("\n").map((l) => l.replace(/^.*[\\/]/, "")).sort()).toEqual(["2026-12-01.md:1:The dragon roared.", "chronicle.md:2:The dragon of Urceb woke."]);
  expect((await run("Grep", { pattern: "dragon", path: "Campaigns/Saga", glob: "chron*", output_mode: "count" })).text).toMatch(/chronicle\.md:1$/);
  expect((await run("Grep", { pattern: "king", path: "Campaigns/Other" })).text).toBe("Not available at the table.");
  expect((await run("Grep", { pattern: "(", path: "Campaigns/Saga" })).text).toMatch(/not a valid regular expression/);
});

test("arguments are checked as Claude's tool server checks them", async () => {
  expect((await run("Read", {})).text).toMatch(/^The arguments were not right: file_path/);
  expect((await run("Nope", {})).text).toMatch(/no tool called Nope/);
});

test("glob patterns", () => {
  expect(globToRegExp("**/*.md").test("a/b/c.md")).toBe(true);
  expect(globToRegExp("**/*.md").test("c.md")).toBe(true);
  expect(globToRegExp("*.md").test("a/c.md")).toBe(false);
  expect(globToRegExp("*.{md,txt}").test("p0067.TXT")).toBe(true);
  expect(globToRegExp("p00?7.txt").test("p0067.txt")).toBe(true);
  expect(globToRegExp("[!a]*").test("b.md")).toBe(true);
  expect(globToRegExp("a.b").test("axb")).toBe(false);
});
