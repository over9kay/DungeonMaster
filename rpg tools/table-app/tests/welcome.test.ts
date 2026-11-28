import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { readConfig, validateCampaignsFolder, writeConfig } from "../server/paths.ts";
import { prepareCampaignsFolder, startupFolderPlan, Welcome, welcomeStart, type WelcomeDeps, type WelcomeStart } from "../server/welcome.ts";
import type { ServerMsg, WelcomeInfo } from "../shared/protocol.ts";

const win = path.win32;
const HOME = "C:\\Users\\Kay";
const PROGRAM = "C:\\AIProjects\\BarbariansOfLemuria\\rpg tools\\table-app";
const LEGACY = "C:\\AIProjects\\BarbariansOfLemuria";
const APPDATA = "C:\\Users\\Kay\\AppData\\Roaming\\Lemuria Table";
const where = { home: HOME, program: PROGRAM, appData: APPDATA };

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-welcome-"));
});

// ---- welcomeStart ----

const yes = () => true;
const no = () => false;
const start = (o: Partial<Parameters<typeof welcomeStart>[0]>) =>
  welcomeStart({ config: {}, status: "ok", env: {}, exists: yes, ...where, ...o });

test("this PC's config → null", () => {
  expect(start({ config: { campaignsFolder: LEGACY, migrated: "2026-11-28" } })).toBeNull();
});

test("{migrated} only → folder", () => {
  expect(start({ config: { migrated: "2026-11-28" } })).toEqual({ step: "folder", repair: false });
  expect(start({ config: {}, status: "missing" })).toEqual({ step: "folder", repair: false });
});

test("marker claude → claude", () => {
  expect(start({ config: { campaignsFolder: "D:\\Sagas", welcome: "claude" } })).toEqual({ step: "claude", repair: false });
  expect(start({ config: { campaignsFolder: "D:\\Sagas", welcome: "addons" } })).toEqual({ step: "addons", repair: false });
  // A folder chosen in a welcome left half-way and gone since is chosen again (never quietly made again at start).
  expect(start({ config: { campaignsFolder: "D:\\Sagas", welcome: "claude" }, exists: no })).toEqual({ step: "folder", repair: false });
  expect(startupFolderPlan(start({ config: { campaignsFolder: "D:\\Sagas", welcome: "claude" }, exists: no }), "D:\\Sagas", null).mkdir).toBe(false);
  // A marker with a folder that is not allowed (a hand-edited config.json) also goes back to the folder step.
  expect(start({ config: { campaignsFolder: "C:\\", welcome: "addons" } })).toEqual({ step: "folder", repair: false });
});

test("damaged → null", () => {
  expect(start({ config: {}, status: "damaged" })).toBeNull();
  expect(start({ config: {}, status: "damaged", env: { LEMURIA_WELCOME: "1" } })).toBeNull();
});

test("LEMURIA_CAMPAIGNS → null", () => {
  expect(start({ config: {}, env: { LEMURIA_CAMPAIGNS: "D:\\Sagas" } })).toBeNull();
  expect(start({ config: {}, env: { LEMURIA_CAMPAIGNS: "D:\\Sagas", LEMURIA_WELCOME: "1" } })).toBeNull();
});

test("campaignsFolder C:\\ → folder", () => {
  for (const bad of ["C:\\", HOME, "C:\\Windows", PROGRAM, APPDATA, "relative"]) {
    expect(start({ config: { campaignsFolder: bad, migrated: "x" } }), bad).toEqual({ step: "folder", repair: false });
  }
});

test("valid but missing → folder + repair", () => {
  const exists = vi.fn((p: string) => p !== "D:\\Sagas");
  expect(start({ config: { campaignsFolder: "D:\\Sagas" }, exists })).toEqual({ step: "folder", repair: true });
  expect(exists).toHaveBeenCalledWith("D:\\Sagas");
});

test("LEMURIA_WELCOME=1 → folder", () => {
  expect(start({ config: { campaignsFolder: LEGACY, migrated: "x" }, env: { LEMURIA_WELCOME: "1" } })).toEqual({ step: "folder", repair: false });
  expect(start({ config: { campaignsFolder: LEGACY, welcome: "addons" }, env: { LEMURIA_WELCOME: "1" } })).toEqual({ step: "folder", repair: false });
  expect(start({ config: { campaignsFolder: LEGACY }, env: { LEMURIA_WELCOME: "0" } })).toBeNull();
});

// ---- startupFolderPlan ----

test("folder pending → no mkdir, no migrateLegacy", () => {
  expect(startupFolderPlan({ step: "folder", repair: false }, LEGACY, LEGACY)).toEqual({ mkdir: false, migrateLegacy: false });
  expect(startupFolderPlan({ step: "folder", repair: true }, "D:\\Sagas", LEGACY)).toEqual({ mkdir: false, migrateLegacy: false });
});

test("migrateLegacy only for the legacy root, also on the start after the welcome", () => {
  expect(startupFolderPlan(null, LEGACY, LEGACY)).toEqual({ mkdir: true, migrateLegacy: true });
  expect(startupFolderPlan(null, LEGACY.toLowerCase() + "\\", LEGACY)).toEqual({ mkdir: true, migrateLegacy: true });
  expect(startupFolderPlan({ step: "claude", repair: false }, LEGACY, LEGACY)).toEqual({ mkdir: true, migrateLegacy: true });
  expect(startupFolderPlan({ step: "addons", repair: false }, LEGACY, LEGACY)).toEqual({ mkdir: true, migrateLegacy: true });
  // A folder chosen in the welcome is never touched.
  expect(startupFolderPlan({ step: "claude", repair: false }, "D:\\Sagas", LEGACY)).toEqual({ mkdir: true, migrateLegacy: false });
  expect(startupFolderPlan(null, "D:\\Sagas", LEGACY)).toEqual({ mkdir: true, migrateLegacy: false });
  expect(startupFolderPlan(null, `${HOME}\\Documents\\Lemuria Table`, null)).toEqual({ mkdir: true, migrateLegacy: false });
});

// ---- prepareCampaignsFolder ----

/** Every file and folder under dir, with each file's bytes, to prove nothing changed. */
function tree(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      const rel = path.relative(dir, full);
      if (e.isDirectory()) {
        out[rel + "\\"] = "";
        walk(full);
      } else out[rel] = fs.readFileSync(full).toString("base64");
    }
  };
  walk(dir);
  return out;
}

function saga(root: string, name: string) {
  fs.mkdirSync(path.join(root, name), { recursive: true });
  fs.writeFileSync(path.join(root, name, "party.md"), "# Party\n");
}

test("refuses C:\\, home, Program Files, program, appData", () => {
  for (const bad of ["C:\\", HOME, "C:\\Program Files", PROGRAM, APPDATA, `${APPDATA}\\Sagas`]) {
    const probe = vi.fn();
    expect(prepareCampaignsFolder(bad, { ...where, probe }), bad).toEqual({ problem: validateCampaignsFolder(bad, where) });
    expect(probe).not.toHaveBeenCalled();
  }
});

test("junction to a refused folder refused (realpath stub)", () => {
  const dir = path.join(tmp, "Sagas");
  fs.mkdirSync(dir);
  const probe = vi.fn();
  const result = prepareCampaignsFolder(dir, { ...where, realpath: () => "C:\\Windows\\System32", probe });
  expect(result).toEqual({ problem: "Windows' own folders cannot be the campaigns folder." });
  expect(probe).not.toHaveBeenCalled();
  expect(prepareCampaignsFolder(dir, { ...where, realpath: () => PROGRAM })).toEqual({ problem: "The Table's program folder cannot be the campaigns folder." });
});

test("missing parent refused, nothing created", () => {
  const before = tree(tmp);
  expect(prepareCampaignsFolder(path.join(tmp, "a", "b"), where)).toEqual({
    problem: "That folder does not exist, and neither does the folder around it. Check the path.",
  });
  expect(tree(tmp)).toEqual(before);
});

test("missing folder with parent created", () => {
  const dir = path.join(tmp, "Lemuria Table");
  expect(prepareCampaignsFolder(dir, where)).toEqual({ dir: win.resolve(dir), sagas: [] });
  expect(fs.statSync(dir).isDirectory()).toBe(true);
  expect(fs.readdirSync(dir)).toEqual([]);
});

test("saga folder itself refused", () => {
  saga(tmp, "The Dreamwine of Urceb");
  const before = tree(tmp);
  expect(prepareCampaignsFolder(path.join(tmp, "The Dreamwine of Urceb"), where)).toEqual({
    problem: "This is one saga's folder. Choose the folder that holds your sagas.",
  });
  expect(tree(tmp)).toEqual(before);
});

test("unwritable (EACCES stub) refused", () => {
  const probe = () => {
    throw Object.assign(new Error("EACCES: permission denied"), { code: "EACCES" });
  };
  expect(prepareCampaignsFolder(tmp, { ...where, probe })).toEqual({ problem: "The Table cannot write in this folder. Choose another one." });
});

test("old BarbariansOfLemuria-style folder lists its sagas and skips rpg tools", () => {
  saga(tmp, "The Dreamwine of Urceb");
  saga(tmp, "Ice and Iron");
  saga(tmp, "rpg tools");
  fs.mkdirSync(path.join(tmp, "rpg tools", "table-app"), { recursive: true });
  fs.mkdirSync(path.join(tmp, "notes"));
  fs.writeFileSync(path.join(tmp, "README.md"), "hello");
  const result = prepareCampaignsFolder(tmp, where);
  expect("sagas" in result && [...result.sagas].sort()).toEqual(["Ice and Iron", "The Dreamwine of Urceb"]);
});

test("tree byte-identical before/after, including a legacy campaign\\party.md", () => {
  saga(tmp, "campaign");
  fs.writeFileSync(path.join(tmp, "campaign", "chronicle.md"), "Once, in Lemuria…\n");
  fs.writeFileSync(path.join(tmp, "session-01-transcript.md"), "GM: hello\n");
  saga(tmp, "Ice and Iron");
  fs.mkdirSync(path.join(tmp, "rpg tools", "undo-history"), { recursive: true });
  const before = tree(tmp);
  const result = prepareCampaignsFolder(tmp, where);
  expect(result).toEqual({ dir: win.resolve(tmp), sagas: expect.arrayContaining(["campaign", "Ice and Iron"]) });
  expect(tree(tmp)).toEqual(before);
});

test("surrounding quotes stripped", () => {
  saga(tmp, "Ice and Iron");
  expect(prepareCampaignsFolder(`  "${tmp}"  `, where)).toEqual({ dir: win.resolve(tmp), sagas: ["Ice and Iron"] });
  expect(prepareCampaignsFolder(`"${tmp}\\"`, where)).toEqual({ dir: win.resolve(tmp), sagas: ["Ice and Iron"] });
});

// ---- Welcome ----

function setup(o: { start?: WelcomeStart | null; campaigns?: string; pick?: WelcomeDeps["pickFolder"]; setRoot?: (dir: string) => boolean } = {}) {
  const configFile = path.join(tmp, "data", "config.json");
  const sent: ServerMsg[] = [];
  const order: string[] = [];
  const setRoot = vi.fn((dir: string) => {
    order.push("setRoot");
    return o.setRoot ? o.setRoot(dir) : true;
  });
  const announceSnapshot = vi.fn(() => void order.push("snapshot"));
  const welcome = new Welcome({
    configFile,
    ...where,
    suggested: path.join(tmp, "Lemuria Table"),
    campaigns: o.campaigns ?? path.join(tmp, "Lemuria Table"),
    start: o.start === undefined ? { step: "folder", repair: false } : o.start,
    pickFolder: o.pick,
    setRoot,
    broadcast: (msg) => {
      sent.push(structuredClone(msg));
      if (msg.type === "welcome") order.push(msg.welcome ? "welcome" : "welcome null");
    },
    announceSnapshot,
  });
  const welcomes = () => sent.filter((m): m is Extract<ServerMsg, { type: "welcome" }> => m.type === "welcome").map((m) => m.welcome);
  return { welcome, configFile, sent, order, setRoot, announceSnapshot, welcomes };
}

test("no welcome pending → info null, not active", () => {
  const { welcome } = setup({ start: null });
  expect(welcome.info()).toBeNull();
  expect(welcome.active).toBe(false);
});

test("the folder step offers the suggested folder", () => {
  const { welcome } = setup({ pick: async () => null });
  expect(welcome.active).toBe(true);
  expect(welcome.info()).toEqual<WelcomeInfo>({
    step: "folder",
    repair: false,
    chosen: null,
    suggested: path.join(tmp, "Lemuria Table"),
    canPick: true,
    sagas: [],
    problem: null,
    busy: false,
  });
  expect(setup().welcome.info()?.canPick).toBe(false);
});

test("writeConfig before setRoot (order spy); marker claude; snapshot broadcast", async () => {
  const s = setup();
  const dir = path.join(tmp, "Lemuria Table");
  s.setRoot.mockImplementation((d: string) => {
    s.order.push("setRoot");
    // The pointer is saved before the Table switches over, so a crash in between resumes correctly.
    expect(readConfig(s.configFile)).toEqual({ campaignsFolder: win.resolve(dir), welcome: "claude" });
    return true;
  });
  await s.welcome.handle({ type: "welcomeFolder", choice: "suggested" });
  expect(s.setRoot).toHaveBeenCalledWith(win.resolve(dir));
  expect(s.order).toEqual(["setRoot", "snapshot", "welcome"]);
  expect(s.announceSnapshot).toHaveBeenCalledTimes(1);
  expect(s.welcome.info()).toMatchObject({ step: "folder", chosen: win.resolve(dir), sagas: [], problem: null, busy: false });
  expect(s.welcomes().at(-1)).toMatchObject({ step: "folder", chosen: win.resolve(dir) });
  expect(readConfig(s.configFile)).toEqual({ campaignsFolder: win.resolve(dir), welcome: "claude" });
});

test("a typed folder lists its sagas", async () => {
  saga(tmp, "Ice and Iron");
  const s = setup();
  await s.welcome.handle({ type: "welcomeFolder", choice: "typed", folder: `"${tmp}"` });
  expect(s.welcome.info()).toMatchObject({ chosen: win.resolve(tmp), sagas: ["Ice and Iron"], problem: null });
});

test("a refused folder shows the problem and changes nothing", async () => {
  const s = setup();
  await s.welcome.handle({ type: "welcomeFolder", choice: "typed", folder: "C:\\" });
  expect(s.welcome.info()).toMatchObject({ chosen: null, problem: validateCampaignsFolder("C:\\", where) });
  expect(s.setRoot).not.toHaveBeenCalled();
  expect(fs.existsSync(s.configFile)).toBe(false);
  expect(s.welcomes().at(-1)?.problem).toBe(validateCampaignsFolder("C:\\", where));
});

test("writeConfig false → problem, setRoot not called", async () => {
  const s = setup();
  fs.mkdirSync(path.dirname(s.configFile), { recursive: true });
  fs.writeFileSync(s.configFile, "{ oops");
  await s.welcome.handle({ type: "welcomeFolder", choice: "typed", folder: tmp });
  expect(s.welcome.info()).toMatchObject({ chosen: null, problem: "The Table could not save its settings. Nothing was changed." });
  expect(s.setRoot).not.toHaveBeenCalled();
  expect(s.announceSnapshot).not.toHaveBeenCalled();
  expect(fs.readFileSync(s.configFile, "utf8")).toBe("{ oops");
});

test("setRoot refused → problem, the old settings are put back", async () => {
  const s = setup({ setRoot: () => false });
  writeConfig(s.configFile, { campaignsFolder: "D:\\Old", migrated: "x" });
  await s.welcome.handle({ type: "welcomeFolder", choice: "typed", folder: tmp });
  expect(s.welcome.info()).toMatchObject({ chosen: null, problem: expect.any(String) });
  expect(readConfig(s.configFile)).toEqual({ campaignsFolder: "D:\\Old", migrated: "x" });
  expect(s.announceSnapshot).not.toHaveBeenCalled();
});

test("pick null → nothing changes", async () => {
  const pick = vi.fn(async () => null);
  const s = setup({ pick });
  const before = s.welcome.info();
  await s.welcome.handle({ type: "welcomeFolder", choice: "pick" });
  expect(pick).toHaveBeenCalledWith(path.join(tmp, "Lemuria Table"));
  expect(s.welcome.info()).toEqual(before);
  expect(s.setRoot).not.toHaveBeenCalled();
  expect(fs.existsSync(s.configFile)).toBe(false);
  expect(fs.existsSync(path.join(tmp, "Lemuria Table"))).toBe(false);
});

test("second pick while busy ignored", async () => {
  let answer: (dir: string | null) => void = () => {};
  const pick = vi.fn(() => new Promise<string | null>((resolve) => (answer = resolve)));
  const s = setup({ pick });
  const first = s.welcome.handle({ type: "welcomeFolder", choice: "pick" });
  expect(s.welcome.info()?.busy).toBe(true);
  expect(s.welcomes().at(-1)?.busy).toBe(true);
  await s.welcome.handle({ type: "welcomeFolder", choice: "pick" });
  await s.welcome.handle({ type: "welcomeFolder", choice: "suggested" });
  expect(pick).toHaveBeenCalledTimes(1);
  expect(s.setRoot).not.toHaveBeenCalled();
  answer(tmp);
  await first;
  expect(s.setRoot).toHaveBeenCalledTimes(1);
  expect(s.welcome.info()).toMatchObject({ chosen: win.resolve(tmp), busy: false });
});

test("pick without a dialog is ignored", async () => {
  const s = setup();
  await s.welcome.handle({ type: "welcomeFolder", choice: "pick" });
  expect(s.setRoot).not.toHaveBeenCalled();
  expect(s.welcome.info()?.busy).toBe(false);
});

test("a dialog that fails leaves the welcome usable", async () => {
  const s = setup({ pick: async () => Promise.reject(new Error("no window")) });
  await expect(s.welcome.handle({ type: "welcomeFolder", choice: "pick" })).resolves.toBeUndefined();
  expect(s.welcome.info()?.busy).toBe(false);
});

test("step claude refused before a folder", async () => {
  const s = setup();
  await s.welcome.handle({ type: "welcomeStep", step: "claude" });
  await s.welcome.handle({ type: "welcomeStep", step: "addons" });
  await s.welcome.handle({ type: "welcomeStep", step: "done" });
  expect(s.welcome.info()?.step).toBe("folder");
  expect(s.welcome.active).toBe(true);
  expect(fs.existsSync(s.configFile)).toBe(false);
});

test("done removes marker, info null", async () => {
  const s = setup();
  await s.welcome.handle({ type: "welcomeFolder", choice: "suggested" });
  await s.welcome.handle({ type: "welcomeStep", step: "claude" });
  expect(s.welcome.info()?.step).toBe("claude");
  await s.welcome.handle({ type: "welcomeStep", step: "addons" });
  expect(readConfig(s.configFile).welcome).toBe("addons");
  await s.welcome.handle({ type: "welcomeStep", step: "folder" });
  expect(s.welcome.info()).toMatchObject({ step: "folder", chosen: win.resolve(path.join(tmp, "Lemuria Table")) });
  await s.welcome.handle({ type: "welcomeStep", step: "addons" });
  await s.welcome.handle({ type: "welcomeStep", step: "done" });
  expect(readConfig(s.configFile)).toEqual({ campaignsFolder: win.resolve(path.join(tmp, "Lemuria Table")) });
  expect(s.welcome.info()).toBeNull();
  expect(s.welcome.active).toBe(false);
  expect(s.welcomes().at(-1)).toBeNull();
  // A window left open cannot change the folder once the welcome is over.
  await s.welcome.handle({ type: "welcomeFolder", choice: "typed", folder: tmp });
  expect(s.setRoot).toHaveBeenCalledTimes(1);
});

test("resuming at claude shows the folder chosen before", () => {
  saga(tmp, "Ice and Iron");
  const s = setup({ start: { step: "claude", repair: false }, campaigns: tmp });
  expect(s.welcome.info()).toMatchObject({ step: "claude", repair: false, chosen: tmp, sagas: ["Ice and Iron"] });
});

test("repair retry with folder back → null, no marker", async () => {
  const gone = path.join(tmp, "Sagas");
  const s = setup({ start: { step: "folder", repair: true }, campaigns: gone });
  writeConfig(s.configFile, { campaignsFolder: gone, migrated: "x" });
  expect(s.welcome.info()).toMatchObject({ step: "folder", repair: true, chosen: gone, problem: null });
  // Still missing: it is not made again silently.
  await s.welcome.handle({ type: "welcomeFolder", choice: "retry" });
  expect(fs.existsSync(gone)).toBe(false);
  expect(s.welcome.info()).toMatchObject({ repair: true, problem: expect.any(String) });
  expect(s.setRoot).not.toHaveBeenCalled();
  // Steps make no sense while the folder is missing.
  await s.welcome.handle({ type: "welcomeStep", step: "done" });
  expect(s.welcome.active).toBe(true);
  // The drive is plugged back in.
  saga(gone, "Ice and Iron");
  await s.welcome.handle({ type: "welcomeFolder", choice: "retry" });
  expect(s.setRoot).toHaveBeenCalledWith(win.resolve(gone));
  expect(s.welcome.info()).toBeNull();
  expect(s.order.slice(-2)).toEqual(["snapshot", "welcome null"]);
  expect(readConfig(s.configFile)).toEqual({ campaignsFolder: win.resolve(gone), migrated: "x" });
});

test("repair: choosing another folder ends the welcome without a marker", async () => {
  const s = setup({ start: { step: "folder", repair: true }, campaigns: path.join(tmp, "Gone") });
  await s.welcome.handle({ type: "welcomeFolder", choice: "suggested" });
  expect(s.welcome.info()).toBeNull();
  expect(readConfig(s.configFile)).toEqual({ campaignsFolder: win.resolve(path.join(tmp, "Lemuria Table")) });
});
