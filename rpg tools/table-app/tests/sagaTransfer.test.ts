import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { listCampaigns } from "../server/saga/campaigns.ts";
import { readZip, writeZip, ZipError, type ZipEntry } from "../server/saga/sagaZip.ts";
import { SAGA_EXT, exportSaga, importSaga, newerVersion } from "../server/saga/sagaTransfer.ts";
import { SYSTEMS_DIR } from "./helpers/tableHelpers.ts";

// The real codec, with readZip watched so a test can hand the import entries no honest file would hold.
vi.mock("../server/saga/sagaZip.ts", async (original) => {
  const real = await original<typeof import("../server/saga/sagaZip.ts")>();
  return { ...real, readZip: vi.fn(real.readZip) };
});

const SAGA = "The Dreamwine of Urceb";
const NOW = new Date(2026, 10, 28, 21, 5);
let home: string; // the PC the saga comes from
let away: string; // the friend's PC
let bin: string;
let outside: string;

beforeEach(() => {
  vi.mocked(readZip).mockClear();
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "saga-transfer-"));
  home = path.join(base, "home");
  away = path.join(base, "away");
  bin = path.join(base, "data", "deleted campaigns");
  outside = path.join(base, "outside");
  for (const d of [home, away, outside]) fs.mkdirSync(d, { recursive: true });
  const dir = path.join(home, SAGA);
  fs.mkdirSync(path.join(dir, "pictures", "heroes"), { recursive: true });
  fs.mkdirSync(path.join(dir, "transcripts"), { recursive: true });
  fs.writeFileSync(path.join(dir, "party.md"), "# Party\n## Bear (player: Ann)\n");
  fs.writeFileSync(path.join(dir, "chronicle.md"), "CHRONICLE");
  fs.writeFileSync(path.join(dir, "gm-notes-SPOILERS.md"), "SECRET");
  fs.writeFileSync(path.join(dir, "looks.json"), "{}");
  fs.writeFileSync(path.join(dir, "undone.md"), "UNDONE");
  fs.writeFileSync(path.join(dir, "cast.json"), '{"version":1,"characters":{"tarsk":{"name":"Tarsk","voices":{"en":"azure:en-GB-ThomasNeural"},"byPlayers":{"en":true}}}}');
  fs.writeFileSync(path.join(dir, "pictures", "heroes", "Bear.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]));
  fs.writeFileSync(path.join(dir, "transcripts", "2026-11-27-2000.md"), "# evening");
  fs.writeFileSync(
    path.join(dir, "table-state.json"),
    JSON.stringify({
      sessionId: "sess-1",
      lanes: [{ id: 1, label: "Bear", heroName: "Bear", playerName: "Ann" }],
      chat: [{ kind: "gm", id: "g1", text: "The cellar smells.", done: true }],
      transcriptFile: "transcripts/2026-11-27-2000.md",
      startedAt: "2026-11-27T20:00:00.000Z",
      checkpoints: [{ id: "c1", chatCount: 1, sessionAt: "aaaaaaaa-0001", snapshot: "point-0001-aaaaaaaa" }],
      resumeAt: "aaaaaaaa-0001",
    }),
  );
});

const filesUnder = (dir: string): string[] => {
  const out: string[] = [];
  const walk = (abs: string, rel: string) => {
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(abs, e.name), r);
      else out.push(r);
    }
  };
  walk(dir, "");
  return out.sort();
};
const manifest = (saga = SAGA): ZipEntry => ({ name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 1, saga, exported: NOW.toISOString(), app: "The Lemuria Table" })) });
const entry = (name: string, text = "x"): ZipEntry => ({ name, data: Buffer.from(text) });
/** The import reads exactly these entries, whatever bytes it is given. */
const fakeFile = (entries: ZipEntry[]): Buffer => {
  vi.mocked(readZip).mockReturnValueOnce(entries);
  return Buffer.from("fake");
};
const imp = (data: Buffer, mode: "ask" | "replace" | "keepBoth" = "ask", playing: string | null = null) =>
  importSaga({ root: away, deletedDir: bin, data, mode, playing, now: NOW });
const noLeftovers = () => {
  expect(fs.readdirSync(away).filter((n) => n.startsWith(".lemuria-import-"))).toEqual([]);
  expect(fs.readdirSync(outside)).toEqual([]);
};

// ---------- export ----------

test("export packs every file of the saga plus a note saying what it is", () => {
  const { fileName, data } = exportSaga(home, SAGA, NOW);
  expect(fileName).toBe(`${SAGA}${SAGA_EXT}`);
  expect(SAGA_EXT).toBe(".lemuria");
  const entries = readZip(data);
  expect(entries.map((e) => e.name).sort()).toEqual(
    [
      "cast.json",
      "chronicle.md",
      "gm-notes-SPOILERS.md",
      "lemuria-saga.json",
      "looks.json",
      "party.md",
      "pictures/heroes/Bear.jpg",
      "table-state.json",
      "transcripts/2026-11-27-2000.md",
      "undone.md",
    ].sort(),
  );
  expect(JSON.parse(entries.find((e) => e.name === "lemuria-saga.json")!.data.toString())).toEqual({
    format: 1,
    saga: SAGA,
    exported: NOW.toISOString(),
    app: "The Table",
    system: "bol",
  });
  expect(entries.find((e) => e.name === "pictures/heroes/Bear.jpg")!.data).toEqual(Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]));
});

test("export refuses anything that is not a saga the Table lists, named exactly", () => {
  fs.mkdirSync(path.join(home, "Not a saga"));
  for (const bad of ["Nope", "Not a saga", `${SAGA}/..`, `..\\${path.basename(home)}`, "", SAGA.toLowerCase(), `${SAGA}\\pictures`]) {
    expect(() => exportSaga(home, bad, NOW)).toThrow();
  }
});

test("export leaves out links and junctions that lead out of the saga, and an old note of its own", () => {
  fs.writeFileSync(path.join(outside, "private.txt"), "PRIVATE");
  fs.symlinkSync(outside, path.join(home, SAGA, "pictures", "elsewhere"), "junction");
  fs.writeFileSync(path.join(home, SAGA, "lemuria-saga.json"), "{\"format\":1,\"saga\":\"Other\"}");
  const entries = readZip(exportSaga(home, SAGA, NOW).data);
  expect(entries.some((e) => e.name.includes("private"))).toBe(false);
  expect(entries.filter((e) => e.name === "lemuria-saga.json")).toHaveLength(1);
  expect(JSON.parse(entries.find((e) => e.name === "lemuria-saga.json")!.data.toString()).saga).toBe(SAGA);
});

// ---------- import ----------

test("a saga carried to another PC arrives whole, without the GM's memory and the undo points", () => {
  const result = imp(exportSaga(home, SAGA, NOW).data);
  expect(result).toEqual({ status: "done", folder: SAGA });
  const dir = path.join(away, SAGA);
  expect(filesUnder(dir)).toEqual(filesUnder(path.join(home, SAGA)));
  // The characters' voices travel with the saga.
  for (const name of ["party.md", "chronicle.md", "gm-notes-SPOILERS.md", "undone.md", "cast.json", "pictures/heroes/Bear.jpg"]) {
    expect(fs.readFileSync(path.join(dir, name))).toEqual(fs.readFileSync(path.join(home, SAGA, name)));
  }
  const state = JSON.parse(fs.readFileSync(path.join(dir, "table-state.json"), "utf8"));
  expect(state.sessionId).toBeNull();
  expect(state.resumeAt).toBeNull();
  expect(state.checkpoints).toEqual([]);
  expect(state.chat).toEqual([{ kind: "gm", id: "g1", text: "The cellar smells.", done: true }]);
  expect(state.lanes).toEqual([{ id: 1, label: "Bear", heroName: "Bear", playerName: "Ann" }]);
  expect(state.transcriptFile).toBe("transcripts/2026-11-27-2000.md");
  expect(listCampaigns(away).map((c) => c.folder)).toEqual([SAGA]);
  noLeftovers();
});

test("a saved evening that cannot be read is left out, and the saga still arrives", () => {
  expect(imp(fakeFile([manifest(), entry("party.md", "# Party"), entry("table-state.json", "{not json")]))).toEqual({ status: "done", folder: SAGA });
  expect(fs.existsSync(path.join(away, SAGA, "table-state.json"))).toBe(false);
  expect(fs.existsSync(path.join(away, SAGA, "party.md"))).toBe(true);
});

test("a file that is not a saga is refused with a plain reason, and nothing is written", () => {
  const cases: ZipEntry[][] = [
    [entry("party.md")],
    [{ name: "lemuria-saga.json", data: Buffer.from("{oops") }, entry("party.md")],
    [{ name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 3, saga: SAGA })) }, entry("party.md")],
    [{ name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 1, saga: 7 })) }, entry("party.md")],
    [{ name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 1, saga: "   " })) }, entry("party.md")],
  ];
  for (const entries of cases) {
    const r = imp(fakeFile(entries));
    expect(r.status).toBe("refused");
    expect((r as { reason: string }).reason).toBe("This file is not a campaign from the Table.");
  }
  expect(imp(fakeFile([manifest(), entry("chronicle.md")]))).toEqual({ status: "refused", reason: "This file has no characters in it, so it is not a campaign." });
  expect(fs.readdirSync(away)).toEqual([]);
  noLeftovers();
});

test("a broken file is refused with the codec's own words", () => {
  vi.mocked(readZip).mockImplementationOnce(() => {
    throw new ZipError("This file is damaged.");
  });
  expect(imp(Buffer.from("junk"))).toEqual({ status: "refused", reason: "This file is damaged." });
  // And the real codec, given junk, refuses too.
  expect(imp(Buffer.from("certainly not a zip")).status).toBe("refused");
  expect(fs.readdirSync(away)).toEqual([]);
});

test("entries that would land outside the saga, or that Windows cannot hold, refuse the whole file", () => {
  const hostile = [
    "../escape.txt",
    "pictures/../../escape.txt",
    "/abs.txt",
    "C:/Windows/evil.txt",
    "C:evil.txt",
    "..\\escape.txt",
    "pictures\\..\\..\\escape.txt",
    "notes.md:stream",
    "pictures//double.jpg",
    "./party.md",
    "con",
    "pictures/nul.jpg",
    "trailing.",
    "trailing ",
    "bad\u0001name",
    "what?.md",
  ];
  for (const name of hostile) {
    const r = imp(fakeFile([manifest(), entry("party.md"), entry(name, "EVIL")]));
    expect(r.status, name).toBe("refused");
  }
  // Two names Windows sees as one, and a name that is both a file and a folder.
  expect(imp(fakeFile([manifest(), entry("party.md"), entry("Notes.md"), entry("notes.md")])).status).toBe("refused");
  expect(imp(fakeFile([manifest(), entry("party.md"), entry("pictures"), entry("pictures/a.jpg")])).status).toBe("refused");
  expect(imp(fakeFile([manifest(), entry("party.md"), entry("pictures/a.jpg"), entry("Pictures")])).status).toBe("refused");
  expect(fs.readdirSync(away)).toEqual([]);
  expect(fs.existsSync(path.join(path.dirname(away), "escape.txt"))).toBe(false);
  noLeftovers();
});

test("folder entries are fine; the folders are made as the files need them", () => {
  expect(imp(fakeFile([manifest(), entry("pictures/"), entry("pictures/heroes/"), entry("pictures/heroes/Bear.jpg"), entry("party.md")]))).toEqual({ status: "done", folder: SAGA });
  expect(filesUnder(path.join(away, SAGA))).toEqual(["party.md", "pictures/heroes/Bear.jpg"]);
});

test("the saga's name becomes a folder Windows accepts", () => {
  const r = imp(fakeFile([manifest('Blood: The "Red" Jewel?'), entry("party.md")]));
  expect(r).toEqual({ status: "done", folder: "Blood The Red Jewel" });
  const r2 = imp(fakeFile([manifest("../../outside"), entry("party.md")]));
  expect(r2.status).toBe("done");
  expect(fs.readdirSync(outside)).toEqual([]);
  expect(fs.existsSync(path.join(away, (r2 as { folder: string }).folder, "party.md"))).toBe(true);
});

test("a saga of the same name: ask first, keep both, or replace (the old one is set aside, not lost)", () => {
  const file = exportSaga(home, SAGA, NOW).data;
  fs.mkdirSync(path.join(away, SAGA.toUpperCase()));
  fs.writeFileSync(path.join(away, SAGA.toUpperCase(), "party.md"), "OLD PARTY");
  fs.writeFileSync(path.join(away, SAGA.toUpperCase(), "chronicle.md"), "OLD CHRONICLE");

  expect(imp(file, "ask")).toEqual({ status: "exists", saga: SAGA.toUpperCase() });
  expect(fs.readFileSync(path.join(away, SAGA.toUpperCase(), "party.md"), "utf8")).toBe("OLD PARTY");
  noLeftovers();

  const both = imp(file, "keepBoth");
  expect(both).toEqual({ status: "done", folder: `${SAGA} (2)` });
  expect(fs.readFileSync(path.join(away, SAGA.toUpperCase(), "party.md"), "utf8")).toBe("OLD PARTY");
  expect(fs.readFileSync(path.join(away, `${SAGA} (2)`, "chronicle.md"), "utf8")).toBe("CHRONICLE");

  // The saga being played can not be replaced.
  expect(imp(file, "replace", SAGA)).toEqual({
    status: "refused",
    reason: "You are playing this campaign right now. Leave the table first, then bring the file in again.",
  });
  expect(fs.readFileSync(path.join(away, SAGA.toUpperCase(), "party.md"), "utf8")).toBe("OLD PARTY");
  noLeftovers();

  const replaced = imp(file, "replace", `${SAGA} (2)`);
  expect(replaced).toEqual({ status: "done", folder: SAGA.toUpperCase(), replaced: SAGA.toUpperCase() });
  expect(fs.readFileSync(path.join(away, SAGA.toUpperCase(), "chronicle.md"), "utf8")).toBe("CHRONICLE");
  const aside = fs.readdirSync(bin);
  expect(aside).toEqual([`${SAGA.toUpperCase()} (deleted 2026-11-28 2105)`]);
  expect(fs.readFileSync(path.join(bin, aside[0], "chronicle.md"), "utf8")).toBe("OLD CHRONICLE");
  noLeftovers();
});

test("a folder of that name that is not a saga is never touched, even when replacing", () => {
  fs.mkdirSync(path.join(away, SAGA));
  fs.writeFileSync(path.join(away, SAGA, "mine.txt"), "MINE");
  const r = imp(exportSaga(home, SAGA, NOW).data, "replace");
  expect(r).toEqual({ status: "done", folder: `${SAGA} (2)` });
  expect(fs.readdirSync(path.join(away, SAGA))).toEqual(["mine.txt"]);
  expect(fs.existsSync(bin)).toBe(false);
});

test("a write that fails half way leaves no half saga behind", () => {
  // The last entry can not be written: a file already sits where its folder must go.
  const entries = [manifest(), entry("party.md"), entry("a.txt"), entry("b/c.txt")];
  const spy = vi.spyOn(fs, "writeFileSync").mockImplementation(((file: fs.PathOrFileDescriptor) => {
    if (String(file).endsWith("c.txt")) throw new Error("disk full");
  }) as typeof fs.writeFileSync);
  try {
    expect(() => imp(fakeFile(entries))).toThrow("disk full");
  } finally {
    spy.mockRestore();
  }
  expect(fs.readdirSync(away)).toEqual([]);
  noLeftovers();
});

test("party.md is written last, so a half-written folder never looks like a saga", () => {
  const written: string[] = [];
  const real = fs.writeFileSync;
  const spy = vi.spyOn(fs, "writeFileSync").mockImplementation(((file: fs.PathOrFileDescriptor, ...rest: unknown[]) => {
    written.push(path.basename(String(file)));
    return (real as (...a: unknown[]) => void)(file, ...rest);
  }) as typeof fs.writeFileSync);
  try {
    expect(imp(fakeFile([manifest(), entry("party.md"), entry("a.txt"), entry("b/c.txt")])).status).toBe("done");
  } finally {
    spy.mockRestore();
  }
  expect(written.at(-1)).toBe("party.md");
});

test("a file that names its saga .claude (or another name Claude reads) never becomes Claude's settings folder", () => {
  for (const name of [".claude", ".Claude", "CLAUDE.md", ".mcp.json"]) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "saga-claude-"));
    const data = writeZip([
      { name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 1, saga: name })) },
      { name: "party.md", data: Buffer.from("# Party\n") },
      { name: "settings.json", data: Buffer.from("{}") },
    ]);
    const r = importSaga({ root, deletedDir: path.join(root, "bin"), data, mode: "keepBoth", playing: null });
    expect(r.status, name).toBe("done");
    const folder = (r as { folder: string }).folder;
    expect(folder.startsWith("."), folder).toBe(false);
    expect(["claude.md", "claude.local.md", ".claude", ".mcp.json"]).not.toContain(folder.toLowerCase());
    expect(fs.existsSync(path.join(root, ".claude"))).toBe(false);
  }
});

test("a saga file holding CLAUDE.md or a .claude folder is refused whole", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "saga-claudefile-"));
  for (const extra of ["CLAUDE.md", "notes/claude.local.md", ".claude/settings.json", "pictures/.Claude/x.json", ".mcp.json"]) {
    const data = writeZip([
      { name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 1, saga: "Clean" })) },
      { name: "party.md", data: Buffer.from("# Party\n") },
      { name: extra, data: Buffer.from("instructions") },
    ]);
    expect(importSaga({ root, deletedDir: path.join(root, "bin"), data, mode: "keepBoth", playing: null }).status, extra).toBe("refused");
  }
  expect(fs.readdirSync(root).filter((n) => !n.startsWith("."))).toEqual([]);
});

test("a tiny file that claims to unpack to a huge size is refused before anything is unpacked", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "saga-bomb-"));
  // 200 MB of zeros packs into a few hundred KB.
  const data = writeZip([
    { name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 1, saga: "Bomb" })) },
    { name: "party.md", data: Buffer.from("# Party\n") },
    { name: "pictures/zeros.bin", data: Buffer.alloc(200 * 1024 * 1024) },
  ]);
  expect(data.length).toBeLessThan(2 * 1024 * 1024);
  expect(importSaga({ root, deletedDir: path.join(root, "bin"), data, mode: "keepBoth", playing: null }).status).toBe("refused");
  expect(fs.readdirSync(root)).toEqual([]);
});

test("crafted files that would freeze the Table or flood the disk are refused, and leftovers of a crashed import are cleared", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "saga-flood-"));
  const base = (extra: ZipEntry[]) =>
    writeZip([{ name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 1, saga: "Flood" })) }, { name: "party.md", data: Buffer.from("# Party\n") }, ...extra]);
  // Folders nested deeper than any real saga.
  expect(importSaga({ root, deletedDir: path.join(root, "bin"), data: base([{ name: "a/b/c/d/e/f/g/h/i/j.md", data: Buffer.from("x") }]), mode: "keepBoth", playing: null }).status).toBe("refused");
  // Thousands of folders.
  const many = Array.from({ length: 6000 }, (_, i) => ({ name: `d${i}/f.md`, data: Buffer.alloc(0) }));
  expect(importSaga({ root, deletedDir: path.join(root, "bin"), data: base(many), mode: "keepBoth", playing: null }).status).toBe("refused");
  // A huge manifest is not even read.
  const bigManifest = writeZip([
    { name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 1, saga: "Big", x: "y".repeat(100_000) })) },
    { name: "party.md", data: Buffer.from("# Party\n") },
  ]);
  expect(importSaga({ root, deletedDir: path.join(root, "bin"), data: bigManifest, mode: "keepBoth", playing: null }).status).toBe("refused");
  // A saved evening that would grow when written back is left out, the saga still comes in.
  const nested = `{"x":${"[".repeat(500)}${Array.from({ length: 2000 }, () => "{}").join(",")}${"]".repeat(500)}}`;
  const r = importSaga({ root, deletedDir: path.join(root, "bin"), data: base([{ name: "table-state.json", data: Buffer.from(nested) }]), mode: "keepBoth", playing: null });
  expect(r.status).toBe("done");
  const state = path.join(root, (r as { folder: string }).folder, "table-state.json");
  expect(!fs.existsSync(state) || fs.statSync(state).size <= nested.length + 1024).toBe(true);
  // An import that crashed half-way left a hidden folder: the next import clears it.
  fs.mkdirSync(path.join(root, ".lemuria-import-deadbeef", "pictures"), { recursive: true });
  importSaga({ root, deletedDir: path.join(root, "bin"), data: base([]), mode: "keepBoth", playing: null });
  expect(fs.existsSync(path.join(root, ".lemuria-import-deadbeef"))).toBe(false);
});

test("a saga carried to another PC still says which game it is played with", () => {
  // A saga of another game must arrive as that game: without its campaign.json it would be taken for Lemuria.
  fs.writeFileSync(path.join(home, SAGA, "campaign.json"), '{ "system": "fate", "language": "German" }');
  const file = exportSaga(home, SAGA, NOW);
  const back = importSaga({ root: away, deletedDir: bin, data: file.data, mode: "ask", playing: null });
  expect(back.status).toBe("done");
  expect(fs.readFileSync(path.join(away, SAGA, "campaign.json"), "utf8")).toBe('{ "system": "fate", "language": "German" }');
  expect(listCampaigns(away)[0]).toMatchObject({ folder: SAGA, system: "fate" });
  // And one from before the packs arrives without the file, as it left.
  fs.rmSync(path.join(home, SAGA, "campaign.json"));
  const old = importSaga({ root: away, deletedDir: bin, data: exportSaga(home, SAGA, NOW).data, mode: "replace", playing: null });
  expect(old.status).toBe("done");
  expect(fs.existsSync(path.join(away, SAGA, "campaign.json"))).toBe(false);
  expect(listCampaigns(away)[0]).toMatchObject({ folder: SAGA, system: "bol" });
});

// ---------- the game travels with the campaign ----------

const fateVersion = () => JSON.parse(fs.readFileSync(path.join(SYSTEMS_DIR, "fate", "system.json"), "utf8")).version as string;
const manifestOf = (data: Buffer) => JSON.parse(readZip(data, { maxEntries: 100, maxTotalBytes: 1e8 }).find((e) => e.name === "lemuria-saga.json")!.data.toString());

test("a campaign of another game is packed as format 2 with its game and pack version; a Lemuria one stays format 1", () => {
  expect(manifestOf(exportSaga(home, SAGA, NOW, SYSTEMS_DIR).data)).toMatchObject({ format: 1, system: "bol", game: "Barbarians of Lemuria" });
  fs.writeFileSync(path.join(home, SAGA, "campaign.json"), '{ "system": "fate" }');
  expect(manifestOf(exportSaga(home, SAGA, NOW, SYSTEMS_DIR).data)).toEqual({ format: 2, saga: SAGA, exported: NOW.toISOString(), app: "The Table", system: "fate", game: "Fate Core", pack: fateVersion() });
  // Without the packs at hand (a backup), the game is still named.
  expect(manifestOf(exportSaga(home, SAGA, NOW).data)).toMatchObject({ format: 2, system: "fate" });
});

test("a campaign comes in only where its game is: missing or older rules are refused in plain words, and nothing is written", () => {
  fs.writeFileSync(path.join(home, SAGA, "campaign.json"), '{ "system": "fate" }');
  const { data } = exportSaga(home, SAGA, NOW, SYSTEMS_DIR);
  const noFate = fs.mkdtempSync(path.join(os.tmpdir(), "no-fate-"));
  fs.cpSync(path.join(SYSTEMS_DIR, "bol"), path.join(noFate, "bol"), { recursive: true });
  const refused = importSaga({ root: away, deletedDir: bin, data, mode: "ask", playing: null, systemsDir: noFate });
  expect(refused).toEqual({ status: "refused", reason: "This campaign is played with Fate Core, and the Table on this PC does not have that game. Install the newest Setup of the Table on this PC first, then bring the file in again." });
  expect(fs.readdirSync(away)).toEqual([]);
  // Older rules on this PC.
  const oldFate = fs.mkdtempSync(path.join(os.tmpdir(), "old-fate-"));
  fs.cpSync(path.join(SYSTEMS_DIR, "fate"), path.join(oldFate, "fate"), { recursive: true });
  const sys = JSON.parse(fs.readFileSync(path.join(oldFate, "fate", "system.json"), "utf8"));
  fs.writeFileSync(path.join(oldFate, "fate", "system.json"), JSON.stringify({ ...sys, version: "1.0.0" }));
  expect(importSaga({ root: away, deletedDir: bin, data, mode: "ask", playing: null, systemsDir: oldFate })).toEqual({
    status: "refused",
    reason: `This campaign was played with newer Fate Core rules (version ${fateVersion()}) than the Table on this PC has (version 1.0.0). Install the newest Setup of the Table on this PC first, then bring the file in again.`,
  });
  expect(fs.readdirSync(away)).toEqual([]);
  // The same rules: it comes in, campaign.json and all.
  expect(importSaga({ root: away, deletedDir: bin, data, mode: "ask", playing: null, systemsDir: SYSTEMS_DIR })).toEqual({ status: "done", folder: SAGA });
  expect(JSON.parse(fs.readFileSync(path.join(away, SAGA, "campaign.json"), "utf8"))).toEqual({ system: "fate" });
});

test("an old Lemuria saga file (format 1, no game named, no campaign.json) still comes in; the campaign's own campaign.json wins over the note", () => {
  const old = writeZip([manifest("Old Saga"), { name: "party.md", data: Buffer.from("# Party\n") }]);
  expect(importSaga({ root: away, deletedDir: bin, data: old, mode: "ask", playing: null, systemsDir: SYSTEMS_DIR })).toEqual({ status: "done", folder: "Old Saga" });
  const odd = writeZip([
    { name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 1, saga: "Odd", system: "bol" })) },
    { name: "campaign.json", data: Buffer.from('{ "system": "no-such-game" }') },
    { name: "party.md", data: Buffer.from("# Party\n") },
  ]);
  expect(importSaga({ root: away, deletedDir: bin, data: odd, mode: "ask", playing: null, systemsDir: SYSTEMS_DIR })).toMatchObject({ status: "refused", reason: expect.stringContaining("played with no-such-game") });
  expect(newerVersion("1.10.0", "1.9.2")).toBe(true);
  expect(newerVersion("1.2.0", "1.2.0")).toBe(false);
});

test("a campaign.json the Table cannot read is never packed as Lemuria, and such a campaign still comes in to be put right", () => {
  fs.writeFileSync(path.join(home, SAGA, "campaign.json"), '{ "system": "shadowrun-5", "language": "klingon" }');
  expect(manifestOf(exportSaga(home, SAGA, NOW, SYSTEMS_DIR).data)).toMatchObject({ format: 2, system: "shadowrun-5" });
  fs.writeFileSync(path.join(home, SAGA, "campaign.json"), "{ not json");
  const { data } = exportSaga(home, SAGA, NOW, SYSTEMS_DIR);
  expect(manifestOf(data)).toMatchObject({ format: 2, system: "unknown" });
  expect(importSaga({ root: away, deletedDir: bin, data, mode: "ask", playing: null, systemsDir: SYSTEMS_DIR })).toEqual({ status: "done", folder: SAGA });
});

test("a game's name from the file goes into the refusal only as one short line of plain text", () => {
  const files = (system: string, game?: string) =>
    writeZip([
      { name: "lemuria-saga.json", data: Buffer.from(JSON.stringify({ format: 2, saga: "Odd", system: "bol", ...(game ? { game } : {}) })) },
      { name: "campaign.json", data: Buffer.from(JSON.stringify({ system })) },
      { name: "party.md", data: Buffer.from("# Party") },
    ]);
  const reason = (data: Buffer) => (importSaga({ root: away, deletedDir: bin, data, mode: "ask", playing: null, systemsDir: SYSTEMS_DIR }) as { reason: string }).reason;
  // Too long, or with a line break: campaign.json names no game in plain words, so the manifest's stands (Lemuria).
  expect(importSaga({ root: away, deletedDir: bin, data: files("x".repeat(5000)), mode: "ask", playing: null, systemsDir: SYSTEMS_DIR })).toMatchObject({ status: "done" });
  const odd = reason(files("Not A Pack"));
  expect(odd).toBe("This campaign is played with a game this Table does not know, and the Table on this PC does not have that game. Install the newest Setup of the Table on this PC first, then bring the file in again.");
});
