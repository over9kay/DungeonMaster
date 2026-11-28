import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { migrateToAppData } from "../server/dataMigration.ts";
import { readConfig, resolvePaths, type AppPaths } from "../server/paths.ts";

let project: string;
let program: string;
let paths: AppPaths;
const DAY = new Date("2026-11-28T12:00:00Z");

beforeEach(() => {
  // The old layout: <project>\rpg tools\table-app, with the data folder somewhere else.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-migrate-"));
  project = path.join(tmp, "BarbariansOfLemuria");
  program = path.join(project, "rpg tools", "table-app");
  fs.mkdirSync(program, { recursive: true });
  paths = resolvePaths({ program, env: { LEMURIA_DATA: path.join(tmp, "AppData", "Lemuria Table") }, home: path.join(tmp, "home") });
});

function oldFiles() {
  fs.writeFileSync(path.join(program, "settings.json"), '{"model":"opus"}');
  fs.writeFileSync(path.join(program, "cloudflare.env"), "CF");
  fs.writeFileSync(path.join(program, "azure.env"), "AZ");
  fs.writeFileSync(path.join(program, "azure-usage.json"), '{"used":1}');
  fs.mkdirSync(path.join(project, "rpg tools", "undo-history", "Saga", "point-0001"), { recursive: true });
  fs.writeFileSync(path.join(project, "rpg tools", "undo-history", "Saga", "point-0001", "party.md"), "PARTY");
  fs.mkdirSync(path.join(project, "rpg tools", "deleted campaigns", "Old (deleted 2026-11-26 1701)"), { recursive: true });
  fs.writeFileSync(path.join(project, "rpg tools", "deleted campaigns", "Old (deleted 2026-11-26 1701)", "party.md"), "OLD");
}

test("the old layout's settings, keys, undo copies and deleted campaigns are copied into the data folder", () => {
  oldFiles();
  const copied = migrateToAppData(paths, project, DAY);
  expect(copied.sort()).toEqual(["azure-usage.json", "azure.env", "cloudflare.env", "deleted campaigns", "settings.json", "undo-history"]);
  expect(fs.readFileSync(paths.settingsFile, "utf8")).toBe('{"model":"opus"}');
  expect(fs.readFileSync(paths.cloudflareEnv, "utf8")).toBe("CF");
  expect(fs.readFileSync(paths.azureEnv, "utf8")).toBe("AZ");
  expect(fs.readFileSync(paths.azureUsage, "utf8")).toBe('{"used":1}');
  expect(fs.readFileSync(path.join(paths.undoHistory, "Saga", "point-0001", "party.md"), "utf8")).toBe("PARTY");
  expect(fs.readFileSync(path.join(paths.deletedCampaigns, "Old (deleted 2026-11-26 1701)", "party.md"), "utf8")).toBe("OLD");
  // The originals stay where they were.
  expect(fs.existsSync(path.join(program, "cloudflare.env"))).toBe(true);
  expect(fs.existsSync(path.join(project, "rpg tools", "undo-history", "Saga"))).toBe(true);
  expect(readConfig(paths.configFile)).toEqual({ campaignsFolder: project, migrated: "2026-11-28" });
});

test("nothing already in the data folder is overwritten", () => {
  oldFiles();
  fs.mkdirSync(paths.appData, { recursive: true });
  fs.writeFileSync(paths.settingsFile, '{"model":"newer"}');
  fs.mkdirSync(paths.undoHistory);
  const copied = migrateToAppData(paths, project, DAY);
  expect(copied).not.toContain("settings.json");
  expect(copied).not.toContain("undo-history");
  expect(fs.readFileSync(paths.settingsFile, "utf8")).toBe('{"model":"newer"}');
  expect(fs.existsSync(path.join(paths.undoHistory, "Saga"))).toBe(false);
});

test("it runs once: a second start copies nothing, even when the old files changed", () => {
  oldFiles();
  migrateToAppData(paths, project, DAY);
  fs.rmSync(paths.cloudflareEnv);
  expect(migrateToAppData(paths, project, DAY)).toEqual([]);
  expect(fs.existsSync(paths.cloudflareEnv)).toBe(false);
});

test("a folder copy cut off halfway last time is thrown away and done again", () => {
  oldFiles();
  fs.mkdirSync(path.join(`${paths.undoHistory}.partial`, "Saga"), { recursive: true });
  fs.writeFileSync(path.join(`${paths.undoHistory}.partial`, "Saga", "half.md"), "HALF");
  expect(migrateToAppData(paths, project, DAY)).toContain("undo-history");
  expect(fs.existsSync(`${paths.undoHistory}.partial`)).toBe(false);
  expect(fs.existsSync(path.join(paths.undoHistory, "Saga", "half.md"))).toBe(false);
  expect(fs.readFileSync(path.join(paths.undoHistory, "Saga", "point-0001", "party.md"), "utf8")).toBe("PARTY");
});

test("a campaigns folder already chosen is kept", () => {
  fs.mkdirSync(paths.appData, { recursive: true });
  fs.writeFileSync(paths.configFile, JSON.stringify({ campaignsFolder: "D:\\Sagas" }));
  migrateToAppData(paths, project, DAY);
  expect(readConfig(paths.configFile)).toEqual({ campaignsFolder: "D:\\Sagas", migrated: "2026-11-28" });
});

test("a new PC without the old layout only notes that there was nothing to copy", () => {
  expect(migrateToAppData(paths, null, DAY)).toEqual([]);
  expect(readConfig(paths.configFile)).toEqual({ migrated: "2026-11-28" });
});
