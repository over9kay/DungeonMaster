import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { EveningStore } from "../server/saga/eveningStore.ts";
import { buildTableNote, soundRule } from "../server/table/round.ts";
import { makeTableToolServer } from "../server/tools/tableTools.ts";
import { DEFAULT_SOUNDS, gameSounds, SCENES, sceneLabel, type SceneId } from "../shared/ambience.ts";
import { gms, last, makeTable, resetTable, root, SAGA, sent, start, bolGame } from "./helpers/tableHelpers.ts";

// The background sound on the server: kept with the evening, set by the GM's set_sound or the players' Sound panel.

beforeEach(resetTable);

const readState = () => JSON.parse(fs.readFileSync(path.join(root, SAGA, "table-state.json"), "utf8"));
/** The set_sound hook the Table handed the GM (spread into its options). */
const gmScene = (i = 0) => (gms[i].opts as unknown as { scene: (scene: SceneId | null) => void }).scene;
const lanes = [{ id: 1, label: "Bear", heroName: "Bear", playerName: null }];

// ---------- the saved evening ----------

test("a saved sound is read back, and anything that is not a known sound becomes silence", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "table-sound-"));
  const store = new EveningStore(dir);
  store.begin(lanes, null);
  expect(store.state!.scene).toBeNull();
  store.setScene("forest");
  expect(new EveningStore(dir).load()!.scene).toBe("forest");

  const file = path.join(dir, "table-state.json");
  for (const bad of ["jungle", 7, { id: "tavern" }, "TAVERN", undefined]) {
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    if (bad === undefined) delete raw.scene;
    else raw.scene = bad;
    fs.writeFileSync(file, JSON.stringify(raw));
    expect(new EveningStore(dir).load()!.scene).toBeNull();
  }
});

test("a resumed evening keeps its sound; a new evening starts silent", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "table-sound-"));
  const store = new EveningStore(dir);
  store.begin(lanes, null);
  store.setScene("tavern");
  const saved = new EveningStore(dir).load();
  expect(new EveningStore(dir).begin(lanes, saved).scene).toBe("tavern");
  expect(new EveningStore(dir).begin(lanes, null).scene).toBeNull();
});

// ---------- the Table ----------

test("the evening's first message carries the sound, silent at first", async () => {
  const table = makeTable();
  await table.handle(start());
  expect(last("evening")!.scene).toBeNull();
  expect(readState().scene).toBeNull();
});

test("the players' choice is shown to every window and saved, also while the GM is answering, and the GM is not told", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].busy = true;
  const toGm = gms[0].sent.length;
  sent.length = 0;
  await table.handle({ type: "setScene", scene: "rain" });
  expect(sent).toEqual([{ type: "scene", scene: "rain" }]);
  expect(readState().scene).toBe("rain");
  expect((table.snapshot() as any).scene).toBe("rain");
  await table.handle({ type: "setScene", scene: null });
  expect(last("scene")!.scene).toBeNull();
  expect(readState().scene).toBeNull();
  expect(gms[0].sent.length).toBe(toGm);
  expect(readState().untold).toEqual([]);
  expect(readState().chat.some((c: any) => c.kind === "notice")).toBe(false);
});

test("an unknown sound from the browser, or one without an evening, is ignored", async () => {
  const table = makeTable();
  await table.handle({ type: "setScene", scene: "rain" });
  expect(last("scene")).toBeUndefined();
  await table.handle(start());
  await table.handle({ type: "setScene", scene: "storm" });
  sent.length = 0;
  // "street" is a sound of the Table, but not one Barbarians of Lemuria offers.
  for (const scene of ["jungle", "", 3, { id: "rain" }, undefined, "street"] as unknown[]) await table.handle({ type: "setScene", scene } as any);
  expect(sent).toEqual([]);
  expect(readState().scene).toBe("storm");
});

test("the GM's set_sound sets the sound for every window and it comes back on Resume", async () => {
  const table = makeTable();
  await table.handle(start());
  gmScene()("cave");
  expect(last("scene")!.scene).toBe("cave");
  expect(readState().scene).toBe("cave");
  const again = makeTable();
  sent.length = 0;
  await again.handle(start({ resume: true }));
  expect(last("evening")!.scene).toBe("cave");
  // A new evening starts silent.
  sent.length = 0;
  await again.handle(start());
  expect(last("evening")!.scene).toBeNull();
});

test("a GM of an evening that has ended no longer changes the sound", async () => {
  const table = makeTable();
  await table.handle(start());
  const old = gmScene(0);
  await table.handle(start());
  sent.length = 0;
  old("battle");
  expect(last("scene")).toBeUndefined();
  expect(readState().scene).toBeNull();
  await table.handle({ type: "endEvening" });
  gmScene(1)("battle");
  expect(last("scene")).toBeUndefined();
});

// ---------- the GM's tool ----------

test("set_sound is always offered, takes the old world's scenes or none, and answers in a few words", async () => {
  const heard: (SceneId | null)[] = [];
  const server: any = makeTableToolServer({ scene: (s) => heard.push(s) });
  const tools = server.instance._registeredTools;
  expect(Object.keys(tools)).toContain("set_sound");
  const run = (args: unknown) => (tools.set_sound.handler ?? tools.set_sound.callback)(args, {});
  expect(await run({ scene: "tavern" })).toEqual({ content: [{ type: "text", text: "Background sound: Tavern." }] });
  expect(await run({ scene: "none" })).toEqual({ content: [{ type: "text", text: "Background sound off." }] });
  expect(heard).toEqual(["tavern", null]);
  const options = tools.set_sound.inputSchema.shape.scene.options;
  expect(options).toEqual([...DEFAULT_SOUNDS, "none"]);
  // Without a hook it is still there (like roll_dice).
  expect(Object.keys((makeTableToolServer({}) as any).instance._registeredTools)).toContain("set_sound");
});

// ---------- the table note ----------

test("the sound rule is the note's last rule (14, or 16 with pictures) and names every sound of the game", () => {
  for (const pictures of [false, true]) {
    const note = buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [], pictures });
    const n = pictures ? 16 : 14;
    expect(note.endsWith(`\n${n}. ${soundRule()}`)).toBe(true);
    expect(note.indexOf(`\n${n - 1}. Your replies are read aloud`)).toBeGreaterThan(0);
    expect(note).not.toContain(`\n${n + 1}. `);
    for (const id of DEFAULT_SOUNDS) expect(soundRule()).toContain(`\`${id}\` (${sceneLabel(id).toLowerCase()})`);
    expect(soundRule()).not.toContain("`street`");
    expect(soundRule()).toContain("`none` for silence");
    expect(soundRule()).toContain("Start each evening's first scene with one. Never mention the sound in your reply.");
  }
});

test("with the skill's backup copy, the sound rule still comes before the Game Master instructions", () => {
  const note = buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [], pictures: false, skillText: "SKILL TEXT" });
  expect(note.indexOf("14. Set the background sound")).toBeGreaterThan(0);
  expect(note.indexOf("14. Set the background sound")).toBeLessThan(note.indexOf("# Game Master instructions"));
  expect(note.endsWith("SKILL TEXT")).toBe(true);
});

// ---------- a game's own sounds ----------

test("a game that names its sounds offers only those: set_sound, the sound rule and the players' choice", async () => {
  const server: any = makeTableToolServer({ sounds: ["street", "rain", "gunfight"] });
  expect(server.instance._registeredTools.set_sound.inputSchema.shape.scene.options).toEqual(["street", "rain", "gunfight", "none"]);
  const rule = soundRule(["street", "rain", "gunfight"]);
  expect(rule).toContain("The sounds are: `street` (city street), `rain` (rain), `gunfight` (gunfight), and `none` for silence.");
  expect(rule).not.toContain("`tavern`");
  const note = buildTableNote({ game: { ...bolGame, sounds: ["street", "rain"] }, campaignFolder: "Saga", lanes: [], pictures: false });
  expect(note.endsWith(`\n14. ${soundRule(["street", "rain"])}`)).toBe(true);
});

test("every sound of the Table has its loop and its maker named in the credits, and the old world keeps its fourteen", () => {
  const dir = path.join(import.meta.dirname, "..", "web", "public", "ambience");
  const credits = fs.readFileSync(path.join(dir, "CREDITS.txt"), "utf8");
  for (const s of SCENES) {
    expect(fs.existsSync(path.join(dir, `${s.id}.ogg`)), s.id).toBe(true);
    expect(credits).toMatch(new RegExp(`^${s.id}\\.ogg +"`, "m"));
  }
  expect(DEFAULT_SOUNDS).toEqual(["tavern", "village", "forest", "swamp", "desert", "night", "campfire", "rain", "storm", "cave", "crypt", "castle", "ship", "battle"]);
  expect(gameSounds(undefined)).toEqual(DEFAULT_SOUNDS);
  expect(gameSounds(["rain", "street"])).toEqual(["rain", "street"]);
});
