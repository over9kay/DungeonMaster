import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import {
  createCampaign,
  listCampaigns,
  migrateLegacy,
  safeFolderName,
  setAsideCampaign,
  uniqueFolderName,
} from "../server/campaigns.ts";

let root: string;
const BIN = () => path.join(root, "rpg tools", "deleted campaigns");
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "table-campaigns-"));
});

test("safeFolderName strips forbidden characters and trailing dots", () => {
  expect(safeFolderName('Blood: The "Red" Jewel?')).toBe("Blood The Red Jewel");
  expect(safeFolderName("Ends with dots... ")).toBe("Ends with dots");
  expect(safeFolderName("???")).toBe("Untitled Saga");
});

test("uniqueFolderName adds a counter on a case-insensitive clash", () => {
  fs.mkdirSync(path.join(root, "The Dreamwine of Urceb"));
  expect(uniqueFolderName(root, "the dreamwine of urceb")).toBe("the dreamwine of urceb (2)");
});

test("names Windows reserves for devices are made safe", () => {
  expect(safeFolderName("CON")).toBe("CON Saga");
  expect(safeFolderName("nul")).toBe("nul Saga");
  expect(safeFolderName("COM1")).toBe("COM1 Saga");
  expect(safeFolderName("Conan")).toBe("Conan");
});

test("very long names are shortened", () => {
  expect(safeFolderName("x".repeat(300)).length).toBeLessThanOrEqual(80);
});

test("a saga is never named campaign or rpg tools", () => {
  expect(uniqueFolderName(root, "campaign")).toBe("campaign (2)");
  expect(uniqueFolderName(root, "Rpg Tools")).toBe("Rpg Tools (2)");
});

test("uniqueFolderName keeps counting past (2)", () => {
  fs.mkdirSync(path.join(root, "Saga"));
  fs.mkdirSync(path.join(root, "Saga (2)"));
  expect(uniqueFolderName(root, "Saga")).toBe("Saga (3)");
});

test("listCampaigns finds only folders with party.md and skips rpg tools", () => {
  fs.mkdirSync(path.join(root, "Real Saga"));
  fs.writeFileSync(path.join(root, "Real Saga", "party.md"), "# Party\n\n## Bear of Valgard\n");
  fs.mkdirSync(path.join(root, "Just A Folder"));
  fs.mkdirSync(path.join(root, "rpg tools"));
  fs.writeFileSync(path.join(root, "rpg tools", "party.md"), "# Party\n");
  const list = listCampaigns(root);
  expect(list).toHaveLength(1);
  expect(list[0]).toEqual({ folder: "Real Saga", saga: "Real Saga", heroes: ["Bear"], hasSavedEvening: false });
});

test("the campaign played most recently is listed first", () => {
  for (const [name, when] of [["Alpha", 1000], ["Zeta", 3000], ["Middle", 2000]] as const) {
    fs.mkdirSync(path.join(root, name));
    const file = path.join(root, name, "party.md");
    fs.writeFileSync(file, "# Party\n");
    fs.utimesSync(file, when, when);
  }
  // A saved evening counts as play too.
  const state = path.join(root, "Alpha", "table-state.json");
  fs.writeFileSync(state, "{}");
  fs.utimesSync(state, 4000, 4000);
  expect(listCampaigns(root).map((c) => c.folder)).toEqual(["Alpha", "Zeta", "Middle"]);
});

test("listCampaigns reports a saved evening", () => {
  fs.mkdirSync(path.join(root, "Saga"));
  fs.writeFileSync(path.join(root, "Saga", "party.md"), "# Party\n");
  fs.writeFileSync(path.join(root, "Saga", "table-state.json"), "{}");
  expect(listCampaigns(root)[0].hasSavedEvening).toBe(true);
});

test("createCampaign creates party.md, pictures and transcripts", () => {
  const folder = createCampaign(root, "New Saga", null);
  expect(folder).toBe("New Saga");
  expect(fs.readFileSync(path.join(root, folder, "party.md"), "utf8")).toBe("# Party\n");
  expect(fs.existsSync(path.join(root, folder, "pictures"))).toBe(true);
  expect(fs.existsSync(path.join(root, folder, "transcripts"))).toBe(true);
});

test("createCampaign copies heroes when asked", () => {
  const old = createCampaign(root, "Old", null);
  fs.writeFileSync(path.join(root, old, "party.md"), "# Party\n\n## Wolf of Valgard\n");
  const fresh = createCampaign(root, "Fresh", old);
  expect(fs.readFileSync(path.join(root, fresh, "party.md"), "utf8")).toBe("# Party\n\n## Wolf of Valgard\n");
});

test("heroes brought along keep their looks and portraits", () => {
  const old = createCampaign(root, "Old", null);
  fs.writeFileSync(path.join(root, old, "looks.json"), '{"heroes":{"Bear":{"label":"x","looks":"y","portrait":"pictures/heroes/Bear.jpg"}}}');
  fs.mkdirSync(path.join(root, old, "pictures", "heroes"), { recursive: true });
  fs.writeFileSync(path.join(root, old, "pictures", "heroes", "Bear.jpg"), "PORTRAIT");
  fs.mkdirSync(path.join(root, old, "pictures", "2026-11-26"));
  fs.writeFileSync(path.join(root, old, "pictures", "2026-11-26", "scene.jpg"), "SCENE");
  const fresh = createCampaign(root, "Fresh", old);
  expect(fs.readFileSync(path.join(root, fresh, "looks.json"), "utf8")).toContain('"Bear"');
  expect(fs.readFileSync(path.join(root, fresh, "pictures", "heroes", "Bear.jpg"), "utf8")).toBe("PORTRAIT");
  // Only the heroes come along, not the old saga's scenes.
  expect(fs.existsSync(path.join(root, fresh, "pictures", "2026-11-26"))).toBe(false);
  // A saga without looks copies fine too.
  expect(() => createCampaign(root, "Third", fresh)).not.toThrow();
});

test("a deleted campaign is moved, whole, into the deleted campaigns folder", () => {
  const folder = createCampaign(root, "Old Saga", null);
  fs.writeFileSync(path.join(root, folder, "chronicle.md"), "CHRONICLE");
  fs.mkdirSync(path.join(root, folder, "pictures", "heroes"), { recursive: true });
  fs.writeFileSync(path.join(root, folder, "pictures", "heroes", "Bear.jpg"), "PORTRAIT");
  const at = new Date(2026, 10, 26, 3, 5);
  const dest = setAsideCampaign(root, folder, BIN(), at);
  expect(dest).toBe(path.join(root, "rpg tools", "deleted campaigns", "Old Saga (deleted 2026-11-26 0305)"));
  expect(fs.existsSync(path.join(root, folder))).toBe(false);
  expect(fs.readFileSync(path.join(dest, "chronicle.md"), "utf8")).toBe("CHRONICLE");
  expect(fs.readFileSync(path.join(dest, "pictures", "heroes", "Bear.jpg"), "utf8")).toBe("PORTRAIT");
  expect(listCampaigns(root)).toEqual([]);
  // The same name deleted twice in one minute does not overwrite the first.
  createCampaign(root, "Old Saga", null);
  expect(setAsideCampaign(root, "Old Saga", BIN(), at)).toBe(path.join(root, "rpg tools", "deleted campaigns", "Old Saga (deleted 2026-11-26 0305) (2)"));
});

test("only a real campaign folder, named plainly, can be set aside", () => {
  createCampaign(root, "Real", null);
  fs.mkdirSync(path.join(root, "Just A Folder"));
  fs.mkdirSync(path.join(root, "rpg tools"), { recursive: true });
  fs.writeFileSync(path.join(root, "rpg tools", "party.md"), "# Party\n");
  for (const bad of ["rpg tools", "RPG TOOLS", "Just A Folder", "..", ".", "", "Real\\pictures", "Real/..", "..\\Real", "No Such", "Real.", "Real "]) {
    expect(() => setAsideCampaign(root, bad, BIN(), new Date())).toThrow();
  }
  expect(fs.existsSync(path.join(root, "Real", "party.md"))).toBe(true);
  expect(fs.existsSync(path.join(root, "rpg tools", "party.md"))).toBe(true);
});

test("createCampaign never reuses an existing folder", () => {
  createCampaign(root, "Twice", null);
  expect(createCampaign(root, "Twice", null)).toBe("Twice (2)");
});

test("migrateLegacy moves campaign/ and the session transcript, deletes nothing", () => {
  fs.mkdirSync(path.join(root, "campaign"));
  fs.writeFileSync(path.join(root, "campaign", "party.md"), "PARTY");
  fs.writeFileSync(path.join(root, "campaign", "chronicle.md"), "CHRONICLE");
  fs.writeFileSync(path.join(root, "campaign", "gm-notes-SPOILERS.md"), "SECRETS");
  fs.writeFileSync(path.join(root, "session-01-transcript.md"), "TRANSCRIPT");

  const folder = migrateLegacy(root, "The Dreamwine of Urceb");

  expect(folder).toBe("The Dreamwine of Urceb");
  const dir = path.join(root, "The Dreamwine of Urceb");
  expect(fs.readFileSync(path.join(dir, "party.md"), "utf8")).toBe("PARTY");
  expect(fs.readFileSync(path.join(dir, "chronicle.md"), "utf8")).toBe("CHRONICLE");
  expect(fs.readFileSync(path.join(dir, "gm-notes-SPOILERS.md"), "utf8")).toBe("SECRETS");
  expect(fs.readFileSync(path.join(dir, "transcripts", "session-01-transcript.md"), "utf8")).toBe("TRANSCRIPT");
  expect(fs.existsSync(path.join(dir, "pictures"))).toBe(true);
  expect(fs.existsSync(path.join(root, "campaign"))).toBe(false);
  expect(fs.existsSync(path.join(root, "session-01-transcript.md"))).toBe(false);
});

test("migrateLegacy returns null when there is no campaign/party.md", () => {
  expect(migrateLegacy(root, "X")).toBeNull();
  expect(fs.readdirSync(root)).toEqual([]);
});

test("a campaign on another drive than the deleted campaigns folder is copied, then removed", () => {
  const folder = createCampaign(root, "Far Saga", null);
  fs.writeFileSync(path.join(root, folder, "chronicle.md"), "CHRONICLE");
  const otherDrive = (from: string, to: string) => {
    throw Object.assign(new Error(`EXDEV: cross-device link not permitted, rename '${from}' -> '${to}'`), { code: "EXDEV" });
  };
  const dest = setAsideCampaign(root, folder, BIN(), new Date(2026, 10, 28, 9, 0), otherDrive);
  expect(fs.readFileSync(path.join(dest, "chronicle.md"), "utf8")).toBe("CHRONICLE");
  expect(fs.existsSync(path.join(root, folder))).toBe(false);
});

test("any other failure to move leaves the campaign where it is", () => {
  const folder = createCampaign(root, "Busy Saga", null);
  const busy = () => {
    throw Object.assign(new Error("EBUSY"), { code: "EBUSY" });
  };
  expect(() => setAsideCampaign(root, folder, BIN(), new Date(), busy)).toThrow("EBUSY");
  expect(fs.existsSync(path.join(root, folder, "party.md"))).toBe(true);
});

test("saga folder names never look like Windows short names, never start with a dot, and never cut an emoji in half", () => {
  expect(safeFolderName("LEMURI~1")).toBe("LEMURI-1");
  expect(safeFolderName(".claude")).toBe("claude");
  const long = "a".repeat(79) + "\u{1F600}" + "tail";
  const name = safeFolderName(long);
  expect(name).toBe("a".repeat(79) + "\u{1F600}");
  expect(/[\uD800-\uDFFF]/.test(name.replace(/\u{1F600}/u, ""))).toBe(false);
  expect(safeFolderName("Bad \uD83D half")).toBe("Bad half");
});
