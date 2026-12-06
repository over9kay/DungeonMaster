import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { campaignsPlace, legacyCampaignsFolder, placesOf, readConfig, readConfigStatus, resolvePaths, rulebooksPlace, validateCampaignsFolder, writeConfig } from "../server/paths.ts";

const HOME = "C:\\Users\\Kay";
const PROGRAM = "C:\\AIProjects\\BarbariansOfLemuria\\rpg tools\\table-app";
const INSTALLED = "C:\\Users\\Kay\\AppData\\Local\\Programs\\Lemuria Table\\resources\\app";
const APPDATA = "C:\\Users\\Kay\\AppData\\Roaming";

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-paths-"));
});

const none = () => false;

test("app data defaults to %APPDATA%\\Lemuria Table, and LEMURIA_DATA overrides it", () => {
  expect(resolvePaths({ program: INSTALLED, env: { APPDATA }, home: HOME, exists: none }).appData).toBe(`${APPDATA}\\Lemuria Table`);
  expect(resolvePaths({ program: INSTALLED, env: {}, home: HOME, exists: none }).appData).toBe(`${HOME}\\AppData\\Roaming\\Lemuria Table`);
  expect(resolvePaths({ program: INSTALLED, env: { APPDATA, LEMURIA_DATA: tmp }, home: HOME, exists: none }).appData).toBe(tmp);
});

test("files live in app data, never in the program folder", () => {
  const p = resolvePaths({ program: PROGRAM, env: { LEMURIA_DATA: tmp }, home: HOME, exists: none });
  expect(p.configFile).toBe(path.win32.join(tmp, "config.json"));
  expect(p.settingsFile).toBe(path.win32.join(tmp, "settings.json"));
  expect(p.cloudflareEnv).toBe(path.win32.join(tmp, "cloudflare.env"));
  expect(p.azureEnv).toBe(path.win32.join(tmp, "azure.env"));
  expect(p.azureUsage).toBe(path.win32.join(tmp, "azure-usage.json"));
  expect(p.quitFlag).toBe(path.win32.join(tmp, "quit.flag"));
  expect(p.undoHistory).toBe(path.win32.join(tmp, "undo-history"));
  expect(p.deletedCampaigns).toBe(path.win32.join(tmp, "deleted campaigns"));
  expect(p.privateDirs).toEqual([PROGRAM, tmp, `${HOME}\\AppData\\Local\\Lemuria Table\\addons`, `${HOME}\\.claude`]);
  expect(resolvePaths({ program: PROGRAM, env: { LEMURIA_DATA: tmp, LOCALAPPDATA: "D:\\Local" }, home: HOME, exists: none }).addons).toBe("D:\\Local\\Lemuria Table\\addons");
  expect(resolvePaths({ program: PROGRAM, env: { LEMURIA_DATA: tmp, LEMURIA_ADDONS: "E:\\Addons" }, home: HOME, exists: none }).addons).toBe("E:\\Addons");
});

test("the old layout is recognised from where the program sits", () => {
  expect(legacyCampaignsFolder(PROGRAM)).toBe("C:\\AIProjects\\BarbariansOfLemuria");
  expect(legacyCampaignsFolder("D:\\x\\RPG Tools\\table-app")).toBe("D:\\x");
  expect(legacyCampaignsFolder(INSTALLED)).toBeNull();
});

test("campaigns folder: LEMURIA_CAMPAIGNS, then config.json, then the old layout, then Documents", () => {
  const env = { LEMURIA_DATA: tmp };
  expect(resolvePaths({ program: INSTALLED, env, home: HOME, exists: none }).campaigns).toBe(`${HOME}\\Documents\\Lemuria Table`);
  expect(resolvePaths({ program: PROGRAM, env, home: HOME, exists: none }).campaigns).toBe("C:\\AIProjects\\BarbariansOfLemuria");
  writeConfig(path.join(tmp, "config.json"), { campaignsFolder: "D:\\Sagas" });
  expect(resolvePaths({ program: PROGRAM, env, home: HOME, exists: none }).campaigns).toBe("D:\\Sagas");
  expect(resolvePaths({ program: PROGRAM, env: { ...env, LEMURIA_CAMPAIGNS: "E:\\Other" }, home: HOME, exists: none }).campaigns).toBe("E:\\Other");
});

test("a campaigns folder in config.json that is not allowed is ignored", () => {
  for (const bad of ["C:\\", HOME, "C:\\Windows", tmp, `${tmp}\\sub`, "relative\\folder", ""]) {
    writeConfig(path.join(tmp, "config.json"), { campaignsFolder: bad });
    const p = resolvePaths({ program: INSTALLED, env: { LEMURIA_DATA: tmp }, home: HOME, exists: none });
    expect(p.campaigns).toBe(`${HOME}\\Documents\\Lemuria Table`);
  }
});

test("the GM skill backup: rpg tools\\GMSkill (the source) when it has SKILL.md, otherwise the bundled <program>\\gm-skill", () => {
  const GMSKILL = "C:\\AIProjects\\BarbariansOfLemuria\\rpg tools\\GMSkill";
  // This checkout: the source wins, even while a bundled copy from the last build is there too.
  const both = (p: string) => p === `${GMSKILL}\\SKILL.md` || p === `${PROGRAM}\\gm-skill\\SKILL.md`;
  expect(resolvePaths({ program: PROGRAM, env: { LEMURIA_DATA: tmp }, home: HOME, exists: both }).skillBackup).toBe(GMSKILL);
  // GMSkill without its SKILL.md does not count.
  const onlyBundled = (p: string) => p === `${PROGRAM}\\gm-skill\\SKILL.md`;
  expect(resolvePaths({ program: PROGRAM, env: { LEMURIA_DATA: tmp }, home: HOME, exists: onlyBundled }).skillBackup).toBe(`${PROGRAM}\\gm-skill`);
  // Installed by Setup.exe: no GMSkill beside the program, so the bundled copy.
  const installed = (p: string) => p === `${INSTALLED}\\gm-skill\\SKILL.md`;
  expect(resolvePaths({ program: INSTALLED, env: { LEMURIA_DATA: tmp }, home: HOME, exists: installed }).skillBackup).toBe(`${INSTALLED}\\gm-skill`);
  expect(resolvePaths({ program: INSTALLED, env: { LEMURIA_DATA: tmp }, home: HOME, exists: none }).skillBackup).toBe(`${INSTALLED}\\gm-skill`);
  // LEMURIA_SKILL names another skill folder, for trying a changed skill on throwaway folders: it wins over both.
  expect(resolvePaths({ program: PROGRAM, env: { LEMURIA_DATA: tmp, LEMURIA_SKILL: "D:\\try\\skill" }, home: HOME, exists: both }).skillBackup).toBe("D:\\try\\skill");
  expect(resolvePaths({ program: PROGRAM, env: { LEMURIA_DATA: tmp, LEMURIA_SKILL: "" }, home: HOME, exists: both }).skillBackup).toBe(GMSKILL);
});

test("validateCampaignsFolder refuses places the GM must never roam", () => {
  const opts = { home: HOME, program: PROGRAM, appData: `${APPDATA}\\Lemuria Table` };
  for (const bad of [
    "C:\\",
    "D:\\",
    HOME,
    "c:\\users\\kay\\",
    "C:\\Users",
    "C:\\Windows",
    "C:\\Windows\\System32",
    "C:\\Program Files",
    "C:\\Program Files (x86)\\Thing",
    "C:\\ProgramData",
    PROGRAM,
    `${PROGRAM}\\server`,
    `${APPDATA}\\Lemuria Table`,
    `${APPDATA}\\Lemuria Table\\x`,
    "\\\\server\\share",
    "relative",
    "",
  ]) {
    expect(validateCampaignsFolder(bad, opts), bad).not.toBeNull();
  }
  for (const good of ["C:\\AIProjects\\BarbariansOfLemuria", `${HOME}\\Documents\\Lemuria Table`, "D:\\Sagas"]) {
    expect(validateCampaignsFolder(good, opts), good).toBeNull();
  }
});

test("writeConfig keeps other keys and never overwrites a config.json it cannot read", () => {
  const file = path.join(tmp, "config.json");
  expect(readConfig(file)).toEqual({});
  writeConfig(file, { campaignsFolder: "D:\\Sagas" });
  writeConfig(file, { migrated: "2026-11-28" });
  expect(readConfig(file)).toEqual({ campaignsFolder: "D:\\Sagas", migrated: "2026-11-28" });
  fs.writeFileSync(file, "{ oops");
  expect(readConfig(file)).toEqual({});
  writeConfig(file, { migrated: "later" });
  expect(fs.readFileSync(file, "utf8")).toBe("{ oops");
});

test("readConfig keeps welcome claude/addons and drops other values", () => {
  const file = path.join(tmp, "config.json");
  for (const step of ["claude", "addons"]) {
    fs.writeFileSync(file, JSON.stringify({ campaignsFolder: "D:\\Sagas", welcome: step }));
    expect(readConfig(file)).toEqual({ campaignsFolder: "D:\\Sagas", welcome: step });
  }
  for (const other of ["folder", "done", "", 3, true, null, { step: "claude" }]) {
    fs.writeFileSync(file, JSON.stringify({ campaignsFolder: "D:\\Sagas", welcome: other }));
    expect(readConfig(file), String(other)).toEqual({ campaignsFolder: "D:\\Sagas" });
  }
});

test("writeConfig({welcome: undefined}) removes the key and keeps campaignsFolder", () => {
  const file = path.join(tmp, "config.json");
  writeConfig(file, { campaignsFolder: "D:\\Sagas", welcome: "claude" });
  expect(readConfig(file).welcome).toBe("claude");
  expect(writeConfig(file, { welcome: undefined })).toBe(true);
  expect(JSON.parse(fs.readFileSync(file, "utf8"))).toEqual({ campaignsFolder: "D:\\Sagas" });
});

test("readConfigStatus missing/ok/damaged", () => {
  const file = path.join(tmp, "config.json");
  expect(readConfigStatus(file)).toBe("missing");
  writeConfig(file, { migrated: "2026-11-28" });
  expect(readConfigStatus(file)).toBe("ok");
  fs.writeFileSync(file, "\uFEFF{}");
  expect(readConfigStatus(file)).toBe("ok");
  for (const bad of ["{ oops", "[]", "null", "3", ""]) {
    fs.writeFileSync(file, bad);
    expect(readConfigStatus(file), bad).toBe("damaged");
  }
});

test("Claude's own settings folder (and anything in it) is never a campaigns folder", () => {
  const opts = { home: HOME, program: PROGRAM, appData: `${APPDATA}\\Lemuria Table`, claudeDir: `${HOME}\\.claude` };
  expect(validateCampaignsFolder(`${HOME}\\.claude`, opts)).toMatch(/Claude's own settings folder/);
  expect(validateCampaignsFolder(`${HOME}\\.CLAUDE\\skills`, opts)).toMatch(/Claude's own settings folder/);
  expect(validateCampaignsFolder("D:\\Elsewhere", { ...opts, claudeDir: "D:\\Elsewhere" })).toMatch(/Claude's own settings folder/);
  expect(validateCampaignsFolder(`${HOME}\\.claudette`, opts)).toBeNull();
});

test("a mapped network drive, as its real path \\\\server\\share, is accepted; a typed one still needs a drive letter", () => {
  const opts = { home: HOME, program: PROGRAM, appData: `${APPDATA}\\Lemuria Table`, claudeDir: `${HOME}\\.claude` };
  expect(validateCampaignsFolder("\\\\nas\\games\\Sagas", opts, true)).toBeNull();
  expect(validateCampaignsFolder("\\\\nas\\games\\Sagas", opts)).not.toBeNull();
  expect(validateCampaignsFolder("\\\\?\\C:\\Windows", opts, true)).not.toBeNull();
  expect(validateCampaignsFolder("\\\\nas\\games\\", opts, true)).not.toBeNull();
});

test("a network path that leads back to this PC is refused, so it cannot sneak past the folder checks", () => {
  const opts = { home: HOME, program: PROGRAM, appData: `${APPDATA}\\Lemuria Table`, claudeDir: `${HOME}\\.claude`, thisPc: { names: ["KAYS-PC"], addresses: ["192.168.1.20"] } };
  for (const loop of [
    "\\\\localhost\\C$\\Users\\Kay\\.claude",
    "\\\\127.0.0.1\\C$\\Users\\Kay",
    "\\\\127.1.2.3\\share\\x",
    "\\\\[::1]\\C$\\x",
    "\\\\kays-pc\\Sagas",
    "\\\\KAYS-PC.local\\Sagas",
    "\\\\192.168.1.20\\Sagas",
    "\\\\nas\\ADMIN$\\x",
  ]) {
    expect(validateCampaignsFolder(loop, opts, true), loop).toMatch(/leads back to this PC|cannot be the campaigns folder/);
  }
  expect(validateCampaignsFolder("\\\\nas\\games\\Sagas", opts, true)).toBeNull();
});


// ---------- the three places: where the GM works, where the sagas are, where the rulebooks are ----------

test("the sagas are in the working folder's Campaigns folder when it has one, otherwise in the working folder itself", () => {
  const WORK = "C:\\AIProjects\\BarbariansOfLemuria";
  const env = { LEMURIA_DATA: tmp };
  const flat = resolvePaths({ program: PROGRAM, env, home: HOME, exists: none });
  expect(flat.workFolder).toBe(WORK);
  expect(flat.campaigns).toBe(WORK);
  expect(flat.rulebooks).toBeNull();

  const dirs = (list: string[]) => (p: string) => list.includes(p);
  const tidy = resolvePaths({ program: PROGRAM, env, home: HOME, exists: none, isDir: dirs([`${WORK}\\Campaigns`, `${WORK}\\Rules`]) });
  // The working folder stays what it was: Claude keeps its memory of every evening under its name.
  expect(tidy.workFolder).toBe(WORK);
  expect(tidy.campaigns).toBe(`${WORK}\\Campaigns`);
  expect(tidy.rulebooks).toBe(`${WORK}\\Rules`);
  // The GM's closed folders are unchanged by it.
  expect(tidy.privateDirs).toEqual(flat.privateDirs);
});

test("a folder called Campaigns that is itself a saga is a saga, not the place for sagas", () => {
  const WORK = "D:\\Sagas";
  writeConfig(path.join(tmp, "config.json"), { campaignsFolder: WORK });
  const p = resolvePaths({
    program: INSTALLED,
    env: { LEMURIA_DATA: tmp },
    home: HOME,
    exists: (f) => f === `${WORK}\\Campaigns\\party.md`,
    isDir: (f) => f === `${WORK}\\Campaigns`,
  });
  expect(p.workFolder).toBe(WORK);
  expect(p.campaigns).toBe(WORK);
});

test("campaignsPlace and rulebooksPlace look on the disk", () => {
  expect(campaignsPlace(tmp)).toBe(tmp);
  expect(rulebooksPlace(tmp)).toBeNull();
  fs.mkdirSync(path.join(tmp, "Campaigns"));
  fs.mkdirSync(path.join(tmp, "Rules"));
  expect(campaignsPlace(tmp)).toBe(path.win32.join(tmp, "Campaigns"));
  expect(rulebooksPlace(tmp)).toBe(path.win32.join(tmp, "Rules"));
  // A file of that name is not a folder.
  const other = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-paths-"));
  fs.writeFileSync(path.join(other, "Campaigns"), "");
  fs.writeFileSync(path.join(other, "Rules"), "");
  expect(campaignsPlace(other)).toBe(other);
  expect(rulebooksPlace(other)).toBeNull();
  // A saga that happens to be called Campaigns.
  fs.writeFileSync(path.join(tmp, "Campaigns", "party.md"), "# Party\n");
  expect(campaignsPlace(tmp)).toBe(tmp);
});

test("a folder called Rules that is itself a saga is a saga, not the rulebooks", () => {
  fs.mkdirSync(path.join(tmp, "Rules"));
  expect(rulebooksPlace(tmp)).toBe(path.win32.join(tmp, "Rules"));
  fs.writeFileSync(path.join(tmp, "Rules", "party.md"), "# Party\n");
  // Else every saga's GM could read this one, notes and all.
  expect(rulebooksPlace(tmp)).toBeNull();
  const WORK = "D:\\Sagas";
  expect(rulebooksPlace(WORK, { isDir: (f) => f === `${WORK}\\Rules`, exists: (f) => f === `${WORK}\\Rules\\party.md` })).toBeNull();
  expect(rulebooksPlace(WORK, { isDir: (f) => f === `${WORK}\\Rules`, exists: none })).toBe(`${WORK}\\Rules`);
});

test("placesOf gives the three places of a working folder in one go, as the start and the welcome both use them", () => {
  expect(placesOf(tmp)).toEqual({ workFolder: tmp, campaigns: tmp, rulebooks: null });
  fs.mkdirSync(path.join(tmp, "Campaigns"));
  fs.mkdirSync(path.join(tmp, "Rules"));
  expect(placesOf(tmp)).toEqual({ workFolder: tmp, campaigns: path.win32.join(tmp, "Campaigns"), rulebooks: path.win32.join(tmp, "Rules") });
  const WORK = "C:\\AIProjects\\BarbariansOfLemuria";
  const tidy = resolvePaths({ program: PROGRAM, env: { LEMURIA_DATA: tmp }, home: HOME, exists: none, isDir: (p) => [`${WORK}\\Campaigns`, `${WORK}\\Rules`].includes(p) });
  expect({ workFolder: tidy.workFolder, campaigns: tidy.campaigns, rulebooks: tidy.rulebooks }).toEqual(placesOf(WORK, { isDir: (p) => [`${WORK}\\Campaigns`, `${WORK}\\Rules`].includes(p), exists: none }));
});
