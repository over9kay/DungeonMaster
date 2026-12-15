import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import {
  backupFileName,
  backupFolderFor,
  backupTime,
  gitRootFor,
  lastBackupTime,
  makeBackup,
  pruneBackups,
  type BackupOptions,
  type GitRunner,
} from "../server/saga/backup.ts";
import { readConfig } from "../server/paths.ts";
import { importSaga } from "../server/saga/sagaTransfer.ts";
import { readZip, writeZip } from "../server/saga/sagaZip.ts";

// Everything happens in throwaway folders: a fake "rpg tools" checkout, fake app data, fake sagas.
let base: string;
let tools: string;
let program: string;
let appData: string;
let campaigns: string;
let folder: string;
const NOW = new Date(2026, 10, 29, 21, 5);

function saga(name: string, secret = "SECRET") {
  const dir = path.join(campaigns, name);
  fs.mkdirSync(path.join(dir, "pictures"), { recursive: true });
  fs.writeFileSync(path.join(dir, "party.md"), "# Party\n## Bear (player: Ann)\n");
  fs.writeFileSync(path.join(dir, "gm-notes-SPOILERS.md"), secret);
  fs.writeFileSync(path.join(dir, "pictures", "a.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0x00]));
}

beforeEach(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-backup-"));
  tools = path.join(base, "rpg tools");
  program = path.join(tools, "table-app");
  appData = path.join(base, "data");
  campaigns = path.join(base, "campaigns");
  folder = path.join(base, "backups");
  for (const d of [program, appData, campaigns, path.join(tools, "GMSkill"), path.join(tools, "docs", "archive")]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(tools, "GMSkill", "SKILL.md"), "skill");
  // The skill is a whole folder: its core and one pack per game.
  fs.mkdirSync(path.join(tools, "GMSkill", "systems", "bol"), { recursive: true });
  fs.writeFileSync(path.join(tools, "GMSkill", "systems", "bol", "rules.md"), "the game's rules");
  fs.writeFileSync(path.join(tools, "docs", "STATUS.md"), "status");
  fs.writeFileSync(path.join(tools, "docs", "archive", "old plan.md"), "old");
  fs.writeFileSync(path.join(tools, "docs", "keys.env"), "KEY=1");
  fs.writeFileSync(path.join(tools, "CLAUDE.md"), "rules");
  fs.writeFileSync(path.join(tools, "Playing at a friend's place.md"), "friend");
  fs.writeFileSync(path.join(tools, "Start the Table.cmd"), "npm start");
  fs.writeFileSync(path.join(appData, "config.json"), "{}");
  fs.writeFileSync(path.join(appData, "settings.json"), "{}");
  fs.writeFileSync(path.join(appData, "cloudflare.env"), "TOKEN=x");
  fs.writeFileSync(path.join(appData, "azure.env"), "KEY=x");
  fs.mkdirSync(path.join(appData, "logs"));
  fs.writeFileSync(path.join(appData, "logs", "table.log"), "log");
  fs.mkdirSync(path.join(appData, "window"));
  fs.writeFileSync(path.join(appData, "window", "state.json"), "{}");
  saga("The Dreamwine of Urceb");
  saga("Ashes of Kroth");
});

const opts = (more: Partial<BackupOptions> = {}): BackupOptions => ({
  folder,
  campaigns,
  appData,
  program,
  now: () => NOW,
  git: vi.fn<GitRunner>(async () => {}),
  log: () => {},
  ...more,
});

const entriesOf = (file: string) => readZip(fs.readFileSync(file), { maxEntries: 100000, maxTotalBytes: 1024 * 1024 * 1024 });
const namesOf = (file: string) => entriesOf(file).map((e) => e.name).sort();
const textOf = (file: string, name: string) => entriesOf(file).find((e) => e.name === name)?.data.toString("utf8");
const filesIn = (dir: string) => (fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []);

test("the name of a backup carries its local date and time, and is read back", () => {
  expect(backupFileName(NOW)).toBe("Lemuria backup 2026-11-29 2105.zip");
  expect(backupTime("Lemuria backup 2026-11-29 2105.zip")?.getTime()).toBe(NOW.getTime());
  for (const other of ["Lemuria backup 2026-11-29 2105.zip.partial", "notes.txt", "Lemuria backup old.zip", "lemuria backup 2026-11-29 2105.zip", "Lemuria backup 2026-13-01 2105.zip"]) {
    expect(backupTime(other), other).toBeNull();
  }
});

test("a backup holds every saga as a saga file, the two data files, the rpg tools files and a README", async () => {
  const result = await makeBackup(opts());
  expect(result.status).toBe("done");
  if (result.status !== "done") return;
  expect(result.file).toBe(path.join(folder, "Lemuria backup 2026-11-29 2105.zip"));
  expect(filesIn(folder)).toEqual(["Lemuria backup 2026-11-29 2105.zip"]);
  expect(result.text).toContain(folder);
  expect(namesOf(result.file)).toEqual(
    [
      "README.txt",
      "data/config.json",
      "data/settings.json",
      "rpg-tools/CLAUDE.md",
      "rpg-tools/GMSkill/SKILL.md",
      "rpg-tools/GMSkill/systems/bol/rules.md",
      "rpg-tools/Playing at a friend's place.md",
      "rpg-tools/Start the Table.cmd",
      "rpg-tools/docs/STATUS.md",
      "rpg-tools/docs/archive/old plan.md",
      "sagas/Ashes of Kroth.lemuria",
      "sagas/The Dreamwine of Urceb.lemuria",
    ].sort(),
  );
  // Each saga file imports back on another PC.
  const away = path.join(base, "away");
  fs.mkdirSync(away);
  for (const name of ["sagas/Ashes of Kroth.lemuria", "sagas/The Dreamwine of Urceb.lemuria"]) {
    const data = entriesOf(result.file).find((e) => e.name === name)!.data;
    const back = importSaga({ root: away, deletedDir: path.join(base, "bin"), data, mode: "ask", playing: null });
    expect(back.status, name).toBe("done");
  }
  expect(fs.readFileSync(path.join(away, "Ashes of Kroth", "gm-notes-SPOILERS.md"), "utf8")).toBe("SECRET");
  const readme = textOf(result.file, "README.txt")!;
  expect(readme).toContain("Import a campaign");
  // No code part here: the program folder is not a git repository.
  expect(readme).toMatch(/code was not included/i);
});

test("never the keys, the log or the window folder", async () => {
  const result = await makeBackup(opts());
  if (result.status !== "done") throw new Error(result.text);
  const names = namesOf(result.file);
  expect(names.some((n) => n.endsWith(".env"))).toBe(false);
  expect(names.some((n) => /log|window/i.test(n))).toBe(false);
  const all = entriesOf(result.file).map((e) => e.data.toString("latin1")).join("\n");
  expect(all).not.toContain("TOKEN=x");
  expect(all).not.toContain("KEY=x");
});

test("an installed copy (not inside rpg tools) has no rpg-tools part", async () => {
  const installed = path.join(base, "Programs", "The Lemuria Table");
  fs.mkdirSync(installed, { recursive: true });
  const result = await makeBackup(opts({ program: installed }));
  if (result.status !== "done") throw new Error(result.text);
  expect(namesOf(result.file).some((n) => n.startsWith("rpg-tools/"))).toBe(false);
});

test("no git bundle when the program folder is not a git repository; git is not even asked", async () => {
  const git = vi.fn<GitRunner>(async () => {});
  const result = await makeBackup(opts({ git }));
  if (result.status !== "done") throw new Error(result.text);
  expect(git).not.toHaveBeenCalled();
  expect(namesOf(result.file).some((n) => n.startsWith("code/"))).toBe(false);
});

test("a git repository goes in as a bundle of all branches", async () => {
  fs.mkdirSync(path.join(program, ".git"));
  const git = vi.fn<GitRunner>(async (args) => {
    fs.writeFileSync(args[2], "BUNDLE");
  });
  const result = await makeBackup(opts({ git }));
  if (result.status !== "done") throw new Error(result.text);
  expect(git).toHaveBeenCalledTimes(1);
  const [args, cwd] = git.mock.calls[0];
  expect(args[0]).toBe("bundle");
  expect(args[1]).toBe("create");
  expect(args[3]).toBe("--all");
  expect(cwd).toBe(program);
  expect(textOf(result.file, "code/table-app.bundle")).toBe("BUNDLE");
  // The temporary bundle is gone.
  expect(fs.existsSync(args[2])).toBe(false);
});

test("git missing or failing: the backup is still made, without the code, and says so", async () => {
  fs.mkdirSync(path.join(program, ".git"));
  const git = vi.fn<GitRunner>(async () => {
    throw Object.assign(new Error("spawn git ENOENT"), { code: "ENOENT" });
  });
  const result = await makeBackup(opts({ git }));
  if (result.status !== "done") throw new Error(result.text);
  expect(namesOf(result.file).some((n) => n.startsWith("code/"))).toBe(false);
  expect(textOf(result.file, "README.txt")).toMatch(/git is not installed/i);
});

test("a saga that can not be packed is skipped and named in the README", async () => {
  const { exportSaga } = await import("../server/saga/sagaTransfer.ts");
  const result = await makeBackup(
    opts({
      exportSaga: (root, f) => {
        if (f === "Ashes of Kroth") throw new Error("disk trouble");
        return exportSaga(root, f);
      },
    }),
  );
  if (result.status !== "done") throw new Error(result.text);
  const names = namesOf(result.file);
  expect(names).toContain("sagas/The Dreamwine of Urceb.lemuria");
  expect(names).not.toContain("sagas/Ashes of Kroth.lemuria");
  expect(textOf(result.file, "README.txt")).toContain("Ashes of Kroth");
  expect(result.text).toContain("Ashes of Kroth");
});

test("at most one backup an hour, unless asked for", async () => {
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, backupFileName(new Date(2026, 10, 29, 20, 30))), "old");
  const skipped = await makeBackup(opts());
  expect(skipped.status).toBe("skipped");
  expect(filesIn(folder)).toEqual(["Lemuria backup 2026-11-29 2030.zip"]);
  const asked = await makeBackup(opts({ force: true }));
  expect(asked.status).toBe("done");
  expect(filesIn(folder)).toEqual(["Lemuria backup 2026-11-29 2030.zip", "Lemuria backup 2026-11-29 2105.zip"]);
});

test("an hour after the newest backup, the next one is made; foreign files do not count", async () => {
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, backupFileName(new Date(2026, 10, 29, 20, 4))), "old");
  fs.writeFileSync(path.join(folder, "notes.txt"), "mine");
  expect((await makeBackup(opts())).status).toBe("done");
});

test("the last backup's time is read from the names; none when the folder is missing or empty", () => {
  expect(lastBackupTime(folder)).toBeNull();
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, "notes.txt"), "x");
  expect(lastBackupTime(folder)).toBeNull();
  fs.writeFileSync(path.join(folder, backupFileName(new Date(2026, 9, 1, 10, 0))), "x");
  fs.writeFileSync(path.join(folder, backupFileName(new Date(2026, 10, 2, 9, 15))), "x");
  expect(lastBackupTime(folder)?.getTime()).toBe(new Date(2026, 10, 2, 9, 15).getTime());
});

test("keeps the 20 newest and the newest of each earlier month; never touches other files", () => {
  fs.mkdirSync(folder);
  const made: Date[] = [];
  // 25 backups in November (one a day), 3 in October, 2 in August.
  for (let d = 1; d <= 25; d++) made.push(new Date(2026, 10, d, 20, 0));
  made.push(new Date(2026, 9, 3, 20, 0), new Date(2026, 9, 17, 20, 0), new Date(2026, 9, 30, 20, 0));
  made.push(new Date(2026, 7, 1, 20, 0), new Date(2026, 7, 9, 20, 0));
  for (const d of made) fs.writeFileSync(path.join(folder, backupFileName(d)), "x");
  const foreign = ["notes.txt", "Lemuria backup old.zip", "Lemuria backup 2025-01-01 1000.zip.bak"];
  for (const f of foreign) fs.writeFileSync(path.join(folder, f), "mine");
  fs.mkdirSync(path.join(folder, "Lemuria backup 2020-01-01 1000.zip")); // a folder with a backup's name stays too

  const removed = pruneBackups(folder);
  const kept = filesIn(folder);
  const expected = [
    ...Array.from({ length: 20 }, (_, i) => backupFileName(new Date(2026, 10, 25 - i, 20, 0))),
    backupFileName(new Date(2026, 9, 30, 20, 0)),
    backupFileName(new Date(2026, 7, 9, 20, 0)),
    ...foreign,
    "Lemuria backup 2020-01-01 1000.zip",
  ].sort();
  expect(kept).toEqual(expected);
  expect(removed.length).toBe(made.length - 22);
});

test("an automatic backup prunes old ones afterwards", async () => {
  fs.mkdirSync(folder);
  for (let d = 1; d <= 22; d++) fs.writeFileSync(path.join(folder, backupFileName(new Date(2026, 10, d, 8, 0))), "x");
  const result = await makeBackup(opts());
  expect(result.status).toBe("done");
  // 22 November backups + 1 new: the 20 newest stay (all the same month, so nothing more).
  expect(filesIn(folder).length).toBe(20);
  expect(filesIn(folder)).toContain("Lemuria backup 2026-11-29 2105.zip");
});

test("a failed write never leaves a partial file behind", async () => {
  const result = await makeBackup(
    opts({
      writeFile: async (file, data) => {
        fs.writeFileSync(file, data.subarray(0, 10));
        throw new Error("the disk is full");
      },
    }),
  );
  expect(result.status).toBe("failed");
  expect(filesIn(folder)).toEqual([]);
});

test("a failed rename never leaves a partial file behind either", async () => {
  fs.mkdirSync(path.join(folder, "Lemuria backup 2026-11-29 2105.zip"), { recursive: true });
  fs.writeFileSync(path.join(folder, "Lemuria backup 2026-11-29 2105.zip", "inside"), "x");
  const result = await makeBackup(opts({ force: true }));
  expect(result.status).toBe("failed");
  expect(filesIn(folder)).toEqual(["Lemuria backup 2026-11-29 2105.zip"]);
});

test("a partial file left by an earlier, cut-off backup is cleared; other files stay", async () => {
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, "Lemuria backup 2026-11-01 1000.zip.partial"), "half");
  fs.writeFileSync(path.join(folder, "my.partial"), "mine");
  expect((await makeBackup(opts())).status).toBe("done");
  expect(filesIn(folder)).toEqual(["Lemuria backup 2026-11-29 2105.zip", "my.partial"]);
});

test("a backup that runs out of time stops, says so and leaves nothing behind", async () => {
  let t = 0;
  const result = await makeBackup(
    opts({
      clock: () => (t += 20_000),
      timeLimitMs: 30_000,
    }),
  );
  expect(result.status).toBe("failed");
  expect(result.text).toMatch(/too long/i);
  expect(filesIn(folder).filter((f) => f.includes("partial"))).toEqual([]);
});

test("a backup whose file is fully written is kept, even when writing took longer than planned (a slow drive)", async () => {
  let t = 0;
  const result = await makeBackup(
    opts({
      clock: () => t,
      timeLimitMs: 30_000,
      // The slow drive: the time is used up while the file is written.
      writeFile: async (file: string, data: Buffer) => {
        t += 60_000;
        fs.writeFileSync(file, data);
      },
    }),
  );
  expect(result.status).toBe("done");
  expect(filesIn(folder).filter((f) => f.endsWith(".zip"))).toHaveLength(1);
  expect(filesIn(folder).filter((f) => f.includes("partial"))).toEqual([]);
});

test("a backup folder that can not be written gives a plain sentence and never throws", async () => {
  const blocker = path.join(base, "not a folder");
  fs.writeFileSync(blocker, "x");
  const result = await makeBackup(opts({ folder: path.join(blocker, "backups"), force: true }));
  expect(result.status).toBe("failed");
  expect(result.text).toContain(path.join(blocker, "backups"));
  expect(result.text).not.toMatch(/ENOTDIR|EEXIST|ENOENT|Error/);
});

test("the backup folder comes from config.json, otherwise Documents\\Lemuria Table Backups", () => {
  const docs = "C:\\Users\\Ann\\Documents";
  expect(backupFolderFor({}, docs)).toBe("C:\\Users\\Ann\\Documents\\Lemuria Table Backups");
  expect(backupFolderFor({ backupFolder: "D:\\Lemuria Table Backups" }, docs)).toBe("D:\\Lemuria Table Backups");
  // Not a full path: the default is used.
  expect(backupFolderFor({ backupFolder: "backups" }, docs)).toBe("C:\\Users\\Ann\\Documents\\Lemuria Table Backups");
  const file = path.join(appData, "config.json");
  fs.writeFileSync(file, JSON.stringify({ campaignsFolder: "D:\\Sagas", backupFolder: "D:\\Lemuria Table Backups" }));
  expect(readConfig(file).backupFolder).toBe("D:\\Lemuria Table Backups");
  fs.writeFileSync(file, JSON.stringify({ backupFolder: 3 }));
  expect(readConfig(file).backupFolder).toBeUndefined();
});

test("stored entries are kept as they are, and read back", () => {
  const data = Buffer.from("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
  const packed = writeZip([{ name: "a.txt", data }]);
  const stored = writeZip([{ name: "a.txt", data, store: true }]);
  expect(stored.length).toBeGreaterThan(packed.length);
  expect(readZip(stored)[0].data.equals(data)).toBe(true);
});

test("Back up now twice in the same minute: the newer backup replaces the older one", async () => {
  expect((await makeBackup(opts({ force: true }))).status).toBe("done");
  saga("A Third Saga");
  const second = await makeBackup(opts({ force: true }));
  if (second.status !== "done") throw new Error(second.text);
  expect(filesIn(folder)).toEqual(["Lemuria backup 2026-11-29 2105.zip"]);
  expect(namesOf(second.file)).toContain("sagas/A Third Saga.lemuria");
});

const hasGit = (() => {
  try {
    execFileSync("git", ["--version"], { stdio: "ignore", windowsHide: true });
    return true;
  } catch {
    return false;
  }
})();

test.skipIf(!hasGit)("with the real git, the bundle holds the program's history", async () => {
  const run = (...args: string[]) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", ...args], { cwd: program, stdio: "pipe", windowsHide: true });
  run("init", "-q");
  fs.writeFileSync(path.join(program, "a.txt"), "hello");
  run("add", "a.txt");
  run("commit", "-q", "-m", "first");
  const result = await makeBackup(opts({ git: undefined }));
  if (result.status !== "done") throw new Error(result.text);
  const bundle = path.join(base, "check.bundle");
  fs.writeFileSync(bundle, entriesOf(result.file).find((e) => e.name === "code/table-app.bundle")!.data);
  expect(() => run("bundle", "verify", bundle)).not.toThrow();
});

// ---- the sagas in a folder of their own, and the whole project in one repository ----

test("no sagas found: no backup file is made and the earlier backups stay", async () => {
  fs.mkdirSync(folder, { recursive: true });
  const earlier = path.join(folder, "Lemuria backup 2026-11-01 2000.zip");
  fs.writeFileSync(earlier, "earlier");
  const empty = path.join(base, "nothing here");
  fs.mkdirSync(empty);
  const git = vi.fn<GitRunner>(async () => {});
  const result = await makeBackup(opts({ campaigns: empty, git }));
  expect(result.status).toBe("skipped");
  expect(result.text).toContain("No backup was made");
  expect(result.text).toContain(empty);
  expect(filesIn(folder)).toEqual(["Lemuria backup 2026-11-01 2000.zip"]);
  expect(fs.readFileSync(earlier, "utf8")).toBe("earlier");
  expect(git).not.toHaveBeenCalled();
});

test("a campaigns folder that is missing altogether makes no backup either", async () => {
  const result = await makeBackup(opts({ campaigns: path.join(base, "gone") }));
  expect(result.status).toBe("skipped");
  expect(filesIn(folder)).toEqual([]);
});

test("when no saga at all can be packed the backup fails and nothing is written", async () => {
  const result = await makeBackup(
    opts({
      exportSaga: () => {
        throw new Error("disk trouble");
      },
    }),
  );
  expect(result.status).toBe("failed");
  expect(result.text).toContain("Ashes of Kroth");
  expect(filesIn(folder)).toEqual([]);
});

test("gitRootFor: the program's own repository, the whole project's, or none", () => {
  const P = "C:\\Proj\\rpg tools\\table-app";
  const has = (...dirs: string[]) => (p: string) => dirs.includes(p);
  expect(gitRootFor(P, has("C:\\Proj\\rpg tools\\table-app\\.git"))).toEqual({ root: P, whole: false });
  expect(gitRootFor(P, has("C:\\Proj\\.git"))).toEqual({ root: "C:\\Proj", whole: true });
  // Both: the nearer one is the program's.
  expect(gitRootFor(P, has("C:\\Proj\\.git", "C:\\Proj\\rpg tools\\table-app\\.git"))).toEqual({ root: P, whole: false });
  expect(gitRootFor(P, has())).toBeNull();
  // An installed copy is never looked for two folders up: that could be anyone's repository.
  expect(gitRootFor("C:\\Users\\Kay\\AppData\\Local\\Programs\\The Lemuria Table", has("C:\\Users\\Kay\\AppData\\.git"))).toBeNull();
  expect(gitRootFor("C:\\Proj\\RPG Tools\\table-app", has("C:\\Proj\\.git"))).toEqual({ root: "C:\\Proj", whole: true });
});

test("the whole project in one repository goes in as project.bundle, made in the project folder", async () => {
  fs.mkdirSync(path.join(base, ".git"));
  const git = vi.fn<GitRunner>(async (args) => {
    fs.writeFileSync(args[2], "WHOLE");
  });
  const result = await makeBackup(opts({ git }));
  if (result.status !== "done") throw new Error(result.text);
  expect(git).toHaveBeenCalledTimes(1);
  const [args, cwd] = git.mock.calls[0];
  expect(args.slice(0, 2)).toEqual(["bundle", "create"]);
  expect(args[3]).toBe("--all");
  expect(path.resolve(cwd)).toBe(path.resolve(base));
  const names = namesOf(result.file);
  expect(names).toContain("code/project.bundle");
  expect(names).not.toContain("code/table-app.bundle");
  expect(textOf(result.file, "code/project.bundle")).toBe("WHOLE");
  const readme = textOf(result.file, "README.txt")!;
  expect(readme).toContain("project.bundle");
  expect(readme).toMatch(/whole project's history/);
  expect(readme).toContain("rpg tools\\table-app");
  expect(readme).not.toContain("table-app.bundle");
  // The sagas still go in as saga files: the bundle only holds what was committed.
  expect(names).toContain("sagas/Ashes of Kroth.lemuria");
});

test("sagas kept in a Campaigns folder are backed up from there", async () => {
  const inner = path.join(base, "work", "Campaigns");
  fs.mkdirSync(inner, { recursive: true });
  fs.renameSync(path.join(campaigns, "Ashes of Kroth"), path.join(inner, "Ashes of Kroth"));
  const result = await makeBackup(opts({ campaigns: inner }));
  if (result.status !== "done") throw new Error(result.text);
  expect(namesOf(result.file).filter((n) => n.startsWith("sagas/"))).toEqual(["sagas/Ashes of Kroth.lemuria"]);
});

test("sagas still lying directly in the working folder are in the backup too, and named", async () => {
  const work = path.join(base, "work");
  const inner = path.join(work, "Campaigns");
  fs.mkdirSync(inner, { recursive: true });
  fs.renameSync(path.join(campaigns, "Ashes of Kroth"), path.join(inner, "Ashes of Kroth"));
  fs.renameSync(path.join(campaigns, "The Dreamwine of Urceb"), path.join(work, "The Dreamwine of Urceb"));
  const result = await makeBackup(opts({ campaigns: inner, workFolder: work }));
  if (result.status !== "done") throw new Error(result.text);
  expect(namesOf(result.file).filter((n) => n.startsWith("sagas/"))).toEqual(["sagas/Ashes of Kroth.lemuria", "sagas/outside the campaigns folder/The Dreamwine of Urceb.lemuria"]);
  expect(result.text).toContain("It also holds The Dreamwine of Urceb, which lies outside the campaigns folder (in the backup: sagas\\outside the campaigns folder).");
  const readme = textOf(result.file, "README.txt")!;
  expect(readme).toContain("Every saga, one file each: Ashes of Kroth, The Dreamwine of Urceb.");
  expect(readme).toMatch(/Of these, The Dreamwine of Urceb lay outside the campaigns folder/);
  expect(readme).toContain("Their files are in sagas\\outside the campaigns folder.");
  // It comes back as the saga it was.
  const away = path.join(base, "elsewhere");
  fs.mkdirSync(away);
  const data = entriesOf(result.file).find((e) => e.name === "sagas/outside the campaigns folder/The Dreamwine of Urceb.lemuria")!.data;
  expect(importSaga({ root: away, deletedDir: path.join(base, "bin"), data, mode: "ask", playing: null }).status).toBe("done");
  expect(fs.readFileSync(path.join(away, "The Dreamwine of Urceb", "gm-notes-SPOILERS.md"), "utf8")).toBe("SECRET");
});

test("only stray sagas left: they alone are a reason to make the backup", async () => {
  const work = path.join(base, "work");
  const inner = path.join(work, "Campaigns");
  fs.mkdirSync(inner, { recursive: true });
  fs.renameSync(path.join(campaigns, "Ashes of Kroth"), path.join(work, "Ashes of Kroth"));
  const result = await makeBackup(opts({ campaigns: inner, workFolder: work }));
  if (result.status !== "done") throw new Error(result.text);
  expect(namesOf(result.file).filter((n) => n.startsWith("sagas/"))).toEqual(["sagas/outside the campaigns folder/Ashes of Kroth.lemuria"]);
});

test("a stray saga with the name of a saga in the campaigns folder gets a file of its own", async () => {
  const work = path.join(base, "work");
  const inner = path.join(work, "Campaigns");
  fs.mkdirSync(inner, { recursive: true });
  fs.renameSync(path.join(campaigns, "Ashes of Kroth"), path.join(inner, "Ashes of Kroth"));
  fs.mkdirSync(path.join(work, "Ashes of Kroth"));
  fs.writeFileSync(path.join(work, "Ashes of Kroth", "party.md"), "# Party\n## Wolf (player: Ben)\n");
  const result = await makeBackup(opts({ campaigns: inner, workFolder: work }));
  if (result.status !== "done") throw new Error(result.text);
  // Each in its own place, so it is plain which is the saga that is played and which the folder left outside.
  expect(namesOf(result.file).filter((n) => n.startsWith("sagas/"))).toEqual(["sagas/Ashes of Kroth.lemuria", "sagas/outside the campaigns folder/Ashes of Kroth.lemuria"]);
  const played = entriesOf(result.file).find((e) => e.name === "sagas/Ashes of Kroth.lemuria")!.data;
  const away = path.join(base, "elsewhere");
  fs.mkdirSync(away);
  expect(importSaga({ root: away, deletedDir: path.join(base, "bin"), data: played, mode: "ask", playing: null }).status).toBe("done");
  expect(fs.readFileSync(path.join(away, "Ashes of Kroth", "party.md"), "utf8")).toContain("Bear");
});

test("a working folder that is the campaigns folder is read once, whatever its spelling", async () => {
  const result = await makeBackup(opts({ workFolder: campaigns.toUpperCase() }));
  if (result.status !== "done") throw new Error(result.text);
  expect(namesOf(result.file).filter((n) => n.startsWith("sagas/"))).toEqual(["sagas/Ashes of Kroth.lemuria", "sagas/The Dreamwine of Urceb.lemuria"]);
  expect(result.text).not.toContain("outside the campaigns folder");
  expect(textOf(result.file, "README.txt")!).not.toContain("outside the campaigns folder");
});

test("without the code in it, the README does not tell how to restore the code from it", async () => {
  const result = await makeBackup(opts());
  if (result.status !== "done") throw new Error(result.text);
  const readme = textOf(result.file, "README.txt")!;
  expect(readme).toMatch(/code was not included/i);
  expect(readme).toContain("Code: not in this backup.");
  expect(readme).not.toContain("git clone");
});

test("an installed program is never taken for part of someone's repository two folders up", () => {
  const has = (...dirs: string[]) => (p: string) => dirs.includes(p);
  const INSTALLED = "C:\\Users\\Kay\\AppData\\Local\\Programs\\Lemuria Table\\resources\\app";
  expect(gitRootFor(INSTALLED, has("C:\\Users\\Kay\\AppData\\Local\\Programs\\Lemuria Table\\.git"))).toBeNull();
  expect(gitRootFor(INSTALLED, has("C:\\Users\\Kay\\AppData\\Local\\.git"))).toBeNull();
  // A program folder that merely sits beside a folder called "rpg tools" is not inside it.
  expect(gitRootFor("C:\\Proj\\table-app", has("C:\\.git"))).toBeNull();
});
