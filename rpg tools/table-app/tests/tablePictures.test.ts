import fs from "node:fs";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { GmSession } from "../server/gm/gm.ts";
import { Table } from "../server/table.ts";
import type { ChatItem } from "../shared/protocol.ts";
import { resolvePicture } from "../server/pictures/files.ts";
import { FakeGm, gms, JPEG, kennels, last, makeTable as makeTableWith, noFakes, painted, resetTable, root, SAGA, sent, start, tableWithSwitch, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";

// The GM's pictures: painting, portraits, its own drawings, maps and the inventory sheet.

let paintError: string | null;
let paintCrash: boolean;
const makeTable = (settings?: Parameters<typeof makeTableWith>[0], dataDir?: string) =>
  makeTableWith(settings, dataDir, { ...noFakes, paintError: () => paintError, paintCrash: () => paintCrash });

beforeEach(() => {
  resetTable();
  paintError = null;
  paintCrash = false;
});

test("picture addresses resolve only to pictures inside the campaign", () => {
  const dir = "C:\\Root\\Saga";
  expect(resolvePicture(dir, "/2026-11-26/210509-vault.jpg")).toBe("C:\\Root\\Saga\\pictures\\2026-11-26\\210509-vault.jpg");
  expect(resolvePicture(dir, "/heroes/Bear.jpg")).toBe("C:\\Root\\Saga\\pictures\\heroes\\Bear.jpg");
  expect(resolvePicture(dir, "/2026-11-26/210509-map-the-kennels.svg")).toBe("C:\\Root\\Saga\\pictures\\2026-11-26\\210509-map-the-kennels.svg");
  for (const bad of ["/2026-11-26/210509-map-the-kennels.json", "/../party.md", "/..%2Fgm-notes-SPOILERS.md", "/heroes/../../gm-notes-SPOILERS.md", "/x.md", "/a/b/c/d/e.jpg/..", "", "/", "/C:/Windows/x.jpg", "//server/share/x.jpg", "/heroes\\..\\..\\party.jpg"]) {
    expect(resolvePicture(dir, bad)).toBeNull();
  }
});

// ---------- where pictures are painted ----------

test("the window is told where pictures come from, and can change it", async () => {
  const state = { source: "auto", note: null, metered: true };
  const table = tableWithSwitch(state);
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.pictures).toEqual({ source: "auto", cloudflare: true, local: true });
  await table.handle({ type: "setPictureSource", source: "local" });
  expect(state.source).toBe("local");
  expect(last("pictures")).toEqual({ type: "pictures", pictures: { source: "local", cloudflare: true, local: true } });
  await table.handle(start());
  expect(last("evening")!.pictures!.source).toBe("local");
  // Nonsense from the browser is ignored.
  await table.handle({ type: "setPictureSource", source: "moon" as any });
  expect(state.source).toBe("local");
});

const SCENE = { title: "Das Tor", shapes: [{ shape: "rect", x: 0, y: 60, w: 160, h: 40, fill: "sand" }, { shape: "circle", x: 70, y: 5, w: 12, fill: "moon" }, { shape: "blob", points: [[10, 90], [40, 60], [80, 90]], fill: "jungle" }] };

test("the GM can draw a picture itself; it is saved as a drawing and shown", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.drawPicture!(SCENE);
  expect(out).toEqual({ ok: true, caption: "Das Tor" });
  const item = sent.filter((m) => m.type === "notice").map((m) => (m as any).item).filter((i: any) => i.kind === "picture").at(-1);
  expect(item.caption).toBe("Das Tor");
  expect(item.url).toMatch(/^\/pictures\/\d{4}-\d\d-\d\d\/\d{6}-drawing-das-tor\.svg$/);
  const file = path.join(root, SAGA, ...decodeURIComponent(item.url).split("/").filter(Boolean));
  expect(fs.readFileSync(file, "utf8")).toContain("<title>Das Tor</title>");
  expect(painted).toEqual([]);
  // Almost nothing on it: refused in a plain sentence. And not endlessly in one turn.
  expect(await gms[0].opts.drawPicture!({ title: "x", shapes: [{ shape: "rect" }] })).toMatchObject({ ok: false });
  expect((await gms[0].opts.drawPicture!(SCENE)).ok).toBe(true);
  expect((await gms[0].opts.drawPicture!(SCENE)).ok).toBe(false);
});

test("with the GM's own drawings chosen, the painter is not used and the GM is told once", async () => {
  const state = { source: "auto", note: null, metered: true };
  const table = tableWithSwitch(state);
  await table.handle(start());
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I look around." }] });
  expect(gms[0].sent.at(-1)).toBe("Bear: I look around.");

  await table.handle({ type: "setPictureSource", source: "claude" });
  expect(state.source).toBe("claude");
  // Reaching for the painter now only points the GM to its own drawing tool; the players see nothing of it.
  const before = sent.length;
  const out = await gms[0].opts.paint!({ description: "A gate.", caption: "Das Tor", heroes: [] });
  expect(out).toMatchObject({ ok: false, instead: true });
  expect((out as any).message).toContain("draw_picture");
  expect(painted).toEqual([]);
  expect(sent.length).toBe(before);

  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Draw the gate." }] });
  expect(gms[0].sent.at(-1)).toMatch(/^\(Table: the players have switched pictures to your own drawings[^\n]*\)\nBear: Draw the gate\.$/);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Again." }] });
  expect(gms[0].sent.at(-1)).toBe("Bear: Again.");
  // The players never see the note to the GM.
  expect(JSON.stringify(last("evening"))).not.toContain("Table:");
  expect(sent.some((m) => JSON.stringify(m).includes("(Table:"))).toBe(false);

  await table.handle({ type: "setPictureSource", source: "cloudflare" });
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Paint it." }] });
  expect(gms[0].sent.at(-1)).toMatch(/^\(Table: pictures are made by the painter now[^\n]*\)\nBear: Paint it\.$/);
  expect((await gms[0].opts.paint!({ description: "A gate.", caption: "Das Tor", heroes: [] })).ok).toBe(true);

  // After resuming, what the GM last heard is not relied on: the first round says how things stand, once.
  await table.handle({ type: "setPictureSource", source: "claude" });
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "Draw." }] });
  await table.handle({ type: "endEvening" });
  await table.handle({ type: "setPictureSource", source: "auto" });
  await table.handle(start({ resume: true }));
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "On we go." }] });
  expect(gms[1].sent.at(-1)).toMatch(/^\(Table: pictures are made by the painter now[^\n]*\)\nBear: On we go\.$/);
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "And on." }] });
  expect(gms[1].sent.at(-1)).toBe("Bear: And on.");
});

test("the evening's snapshot carries the pictures of earlier evenings for the history", async () => {
  const dir = path.join(root, SAGA, "pictures", "2026-01-02");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "200000-the-vault.jpg"), "jpg");
  fs.writeFileSync(path.join(dir, "200000-the-vault.prompt.txt"), "Caption: Die Schatzkammer\n");
  const table = makeTable();
  await table.handle(start());
  expect(last("evening")!.gallery).toEqual([{ url: expect.stringMatching(/^\/pictures\/2026-01-02\/200000-the-vault\.jpg\?v=\d+$/), caption: "Die Schatzkammer" }]);
});

test("a table without a painter reports no picture choice", async () => {
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => new FakeGm(opts) as unknown as GmSession,
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle({ type: "hello" });
  expect(last("campaigns")!.pictures).toBeNull();
  await table.handle({ type: "setPictureSource", source: "local" });
  expect(last("pictures")).toBeUndefined();
});

test("when a picture was painted on this PC instead, the players are told", async () => {
  const state = { source: "auto", note: "Today's free pictures are used up. They come back tomorrow. This one was painted on this PC instead.", metered: true };
  const table = tableWithSwitch(state);
  await table.handle(start());
  expect((await gms[0].opts.paint!({ description: "A drowned vault.", caption: "Vault", heroes: [] })).ok).toBe(true);
  const items = sent.filter((m) => m.type === "notice").map((m) => (m as any).item);
  expect(items.map((i: any) => i.kind)).toEqual(["notice", "picture"]);
  expect(items[0].text).toContain("painted on this PC instead");
  // Said once, not with every picture after it.
  await gms[0].opts.paint!({ description: "Another vault.", caption: "Vault 2", heroes: [] });
  expect(sent.filter((m) => m.type === "notice" && (m as any).item.kind === "notice")).toHaveLength(1);
});

test("pictures painted on this PC do not count against the evening's allowance", async () => {
  const table = tableWithSwitch({ source: "local", note: null, metered: false });
  await table.handle(start());
  for (let i = 0; i < 45; i++) {
    gms[0].emit("busy", true);
    expect((await gms[0].opts.paint!({ description: `Scene number ${i}.`, caption: `S${i}`, heroes: [] })).ok).toBe(true);
  }
});

// ---------- pictures ----------

const pictureItems = () =>
  sent.filter((m) => m.type === "notice" && m.item.kind === "picture").map((m) => (m as any).item as Extract<ChatItem, { kind: "picture" }>);

test("the GM's paint tool saves the picture in the campaign and shows it to the players", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.paint!({ description: "A drowned vault under the city.", caption: "The drowned vault", heroes: [], shape: "wide" });
  expect(out).toMatchObject({ ok: true, caption: "The drowned vault" });
  expect(painted).toHaveLength(1);
  expect(painted[0]).toMatchObject({ width: 1280, height: 768, references: [] });
  expect(painted[0].prompt).toContain("A drowned vault under the city.");
  const item = pictureItems()[0];
  expect(item.caption).toBe("The drowned vault");
  expect(item.url).toMatch(/^\/pictures\/\d{4}-\d{2}-\d{2}\/\d{6}-the-drowned-vault\.jpg$/);
  const file = path.join(root, SAGA, "pictures", ...item.url.split("/").slice(2));
  expect(Buffer.compare(fs.readFileSync(file), JPEG)).toBe(0);
  const snap = table.snapshot();
  expect(snap.type === "evening" && snap.chat.at(-1)).toEqual(item);
});

test("hero names are replaced by their looks and their portraits are sent along", async () => {
  fs.mkdirSync(path.join(root, SAGA, "pictures", "heroes"), { recursive: true });
  fs.writeFileSync(path.join(root, SAGA, "pictures", "heroes", "Bear.jpg"), "PORTRAIT");
  fs.writeFileSync(
    path.join(root, SAGA, "looks.json"),
    JSON.stringify({ style: "STYLE.", heroes: { Bear: { label: "the bearded giant", looks: "huge, brown beard", portrait: "pictures/heroes/Bear.jpg" } } }),
  );
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.paint!({ description: "Bear kicks the door in.", caption: "The door", heroes: [] });
  expect(painted[0].prompt).toBe(
    "STYLE. the bearded giant kicks the door in. the bearded giant is the person in image 1, keep that face exactly: huge, brown beard.",
  );
  expect(painted[0].references.map(String)).toEqual(["PORTRAIT"]);
});

test("a missing portrait file does not stop the picture", async () => {
  fs.writeFileSync(
    path.join(root, SAGA, "looks.json"),
    JSON.stringify({ heroes: { Bear: { label: "the bearded giant", looks: "huge", portrait: "pictures/heroes/Gone.jpg" } } }),
  );
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.paint!({ description: "Bear waits.", caption: "Waiting", heroes: [] });
  expect(out.ok).toBe(true);
  expect(painted[0].references).toEqual([]);
});

test("a picture that cannot be painted is reported plainly and the game goes on", async () => {
  const table = makeTable();
  await table.handle(start());
  paintError = "Today's free pictures are used up. They come back tomorrow.";
  const out = await gms[0].opts.paint!({ description: "A vault.", caption: "Vault", heroes: [] });
  expect(out).toEqual({ ok: false, message: "Today's free pictures are used up. They come back tomorrow." });
  expect(pictureItems()).toEqual([]);
  expect(last("notice")!.item).toMatchObject({ kind: "notice", text: "Today's free pictures are used up. They come back tomorrow." });
  expect(fs.existsSync(path.join(root, SAGA, "pictures"))).toBe(false);
});

test("an unexpected failure while painting is also reported, without details", async () => {
  const table = makeTable();
  await table.handle(start());
  paintCrash = true;
  const out = await gms[0].opts.paint!({ description: "A vault.", caption: "Vault", heroes: [] });
  expect(out).toEqual({ ok: false, message: "The picture could not be painted." });
});

test("two pictures in the same second get different files", async () => {
  const table = makeTable();
  await table.handle(start());
  await Promise.all([
    gms[0].opts.paint!({ description: "One.", caption: "Same", heroes: [] }),
    gms[0].opts.paint!({ description: "Two.", caption: "Same", heroes: [] }),
  ]);
  const urls = pictureItems().map((i) => i.url);
  expect(urls).toHaveLength(2);
  expect(new Set(urls).size).toBe(2);
});

test("describing a hero stores the look and paints a reference portrait", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.describeHero!({ hero: "bear", label: "the bearded giant", looks: "a huge human barbarian with a brown beard" });
  expect(out).toMatchObject({ ok: true, caption: "Bear" });
  const looks = JSON.parse(fs.readFileSync(path.join(root, SAGA, "looks.json"), "utf8"));
  expect(looks.heroes.Bear).toEqual({ label: "the bearded giant", looks: "a huge human barbarian with a brown beard", portrait: "pictures/heroes/Bear.jpg" });
  expect(Buffer.compare(fs.readFileSync(path.join(root, SAGA, "pictures", "heroes", "Bear.jpg")), JPEG)).toBe(0);
  expect(painted[0]).toMatchObject({ width: 1024, height: 1024, references: [] });
  expect(painted[0].prompt).toContain("a huge human barbarian with a brown beard");
  expect(painted[0].prompt).not.toMatch(/\bBear\b/);
  expect(pictureItems()[0]).toMatchObject({ caption: "Bear", url: expect.stringMatching(/^\/pictures\/heroes\/Bear\.jpg\?v=\d+$/) });
});

test("a hero that is not in the party cannot be described", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.describeHero!({ hero: "Krongar", label: "the tall one", looks: "tall" });
  expect(out.ok).toBe(false);
  expect(painted).toHaveLength(0);
  expect(fs.existsSync(path.join(root, SAGA, "looks.json"))).toBe(false);
});

test("if the portrait fails, the written look is kept and no portrait is recorded", async () => {
  const table = makeTable();
  await table.handle(start());
  paintError = "The picture service refused this picture.";
  const out = await gms[0].opts.describeHero!({ hero: "Wolf", label: "the swordsman", looks: "lean, black hair" });
  expect(out.ok).toBe(false);
  const looks = JSON.parse(fs.readFileSync(path.join(root, SAGA, "looks.json"), "utf8"));
  expect(looks.heroes.Wolf).toEqual({ label: "the swordsman", looks: "lean, black hair", portrait: null });
});

test("a hero in the party without stored looks never has their name sent to the painter", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.paint!({ description: "Bear and Wolf dance.", caption: "Dance", heroes: [] });
  expect(painted[0].prompt).not.toMatch(/Bear|Wolf/);
  expect(painted[0].prompt).toContain("the first adventurer and the second adventurer dance.");
});

test("describing a hero strips every party name from the stored look and the portrait prompt", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.describeHero!({ hero: "Wolf", label: "Bear's lean friend", looks: "a lean human barbarian, a head shorter than Bear, with long black hair" });
  expect(painted[0].prompt).not.toMatch(/Bear|Wolf/);
  const looks = JSON.parse(fs.readFileSync(path.join(root, SAGA, "looks.json"), "utf8"));
  expect(JSON.stringify(looks.heroes.Wolf)).not.toMatch(/Bear/);
});

test("when a hero is described again and the new portrait fails, the old portrait is kept", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.describeHero!({ hero: "Bear", label: "the bearded giant", looks: "a huge human barbarian with a brown beard" });
  paintError = "The picture service refused this picture.";
  const out = await gms[0].opts.describeHero!({ hero: "Bear", label: "the bearded giant", looks: "a huge human barbarian with a red beard" });
  expect(out.ok).toBe(false);
  const looks = JSON.parse(fs.readFileSync(path.join(root, SAGA, "looks.json"), "utf8"));
  expect(looks.heroes.Bear).toMatchObject({ looks: "a huge human barbarian with a red beard", portrait: "pictures/heroes/Bear.jpg" });
});

test("at most three pictures per GM turn, and the count starts again with the next turn", async () => {
  const table = makeTable();
  await table.handle(start());
  const paint = gms[0].opts.paint!;
  gms[0].emit("busy", true);
  for (let i = 0; i < 3; i++) expect((await paint({ description: `Scene number ${i}.`, caption: `S${i}`, heroes: [] })).ok).toBe(true);
  expect(await paint({ description: "One too many.", caption: "X", heroes: [] })).toEqual({
    ok: false,
    message: "That is enough pictures for one turn. Paint more when the players ask again.",
  });
  expect(painted).toHaveLength(3);
  gms[0].emit("busy", false);
  gms[0].emit("busy", true);
  expect((await paint({ description: "A new turn.", caption: "N", heroes: [] })).ok).toBe(true);
});

test("an evening has a picture budget so a runaway GM cannot use up the whole day", async () => {
  const table = makeTable();
  await table.handle(start());
  const paint = gms[0].opts.paint!;
  for (let i = 0; i < 40; i++) {
    gms[0].emit("busy", true);
    expect((await paint({ description: `Scene number ${i}.`, caption: `S${i}`, heroes: [] })).ok).toBe(true);
  }
  gms[0].emit("busy", true);
  expect(await paint({ description: "Too many.", caption: "X", heroes: [] })).toEqual({
    ok: false,
    message: "This evening's pictures are used up (40). Leave the table and start again to paint more.",
  });
});

test("a picture waiting its turn is not painted once the evening has ended", async () => {
  const table = makeTable();
  await table.handle(start());
  const paint = gms[0].opts.paint!;
  const first = paint({ description: "First one.", caption: "A", heroes: [] });
  const second = paint({ description: "Second one.", caption: "B", heroes: [] });
  await table.handle({ type: "endEvening" });
  await Promise.all([first, second]);
  expect(painted.length).toBeLessThanOrEqual(1);
  expect((await second).ok).toBe(false);
});

test("without a picture key the GM is not offered the picture tools", async () => {
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    painter: { available: false, generate: async () => JPEG },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle(start());
  expect(gms[0].opts.paint).toBeUndefined();
  expect(gms[0].opts.tableNote).not.toContain("`paint`");
});

test("painting after the evening ended does nothing", async () => {
  const table = makeTable();
  await table.handle(start());
  const paint = gms[0].opts.paint!;
  await table.handle({ type: "endEvening" });
  expect(await paint({ description: "x", caption: "x", heroes: [] })).toEqual({ ok: false, message: "The picture could not be painted." });
  expect(painted).toHaveLength(0);
});

// ---------- maps ----------

const itemUpdates = () => sent.filter((m) => m.type === "itemUpdate").map((m) => (m as any).item as Extract<ChatItem, { kind: "picture" }>);

test("the GM's map tool draws the map, saves it in the campaign and shows it", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.drawMap!(kennels);
  expect(out.ok).toBe(true);
  const item = pictureItems()[0];
  expect(item.caption).toBe("The Kennels");
  expect(item.url).toMatch(/^\/pictures\/\d{4}-\d{2}-\d{2}\/\d{6}-map-the-kennels\.svg\?v=\d+$/);
  const file = path.join(root, SAGA, "pictures", ...item.url.split("?")[0].split("/").slice(2));
  const svg = fs.readFileSync(file, "utf8");
  expect(svg).toContain("The cell");
  expect(svg.split('class="wall"').length - 1).toBe(8);
  expect(JSON.parse(fs.readFileSync(file.replace(/\.svg$/, ".json"), "utf8")).tokens[0]).toMatchObject({ id: "bear", x: 1, y: 1 });
  expect(painted).toHaveLength(0);
});

test("what had to be left out of a map is reported back to the GM", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.drawMap!({ ...kennels, features: [{ x: 99, y: 99, kind: "chest" }] });
  expect(out).toMatchObject({ ok: true });
  expect((out as any).caption).toContain("1 feature left out");
});

test("updating the map redraws the same picture in place instead of adding a new one", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.drawMap!(kennels);
  const first = pictureItems()[0];
  const out = await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 2 }, { id: "guard", name: "Guard", kind: "foe", x: 1, y: 2 }] });
  expect(out.ok).toBe(true);
  expect(pictureItems()).toHaveLength(1);
  const updated = itemUpdates().at(-1)!;
  expect(updated.id).toBe(first.id);
  expect(updated.url.split("?")[0]).toBe(first.url.split("?")[0]);
  expect(updated.url).not.toBe(first.url);
  const file = path.join(root, SAGA, "pictures", ...updated.url.split("?")[0].split("/").slice(2));
  expect(JSON.parse(fs.readFileSync(file.replace(/\.svg$/, ".json"), "utf8")).tokens.map((t: any) => [t.id, t.x, t.y])).toEqual([["bear", 2, 2], ["guard", 1, 2]]);
  expect(fs.readFileSync(file, "utf8")).toContain("Guard");
  const snap = table.snapshot();
  expect(snap.type === "evening" && snap.chat.filter((c) => c.kind === "picture")).toEqual([updated]);
});

test("updating without a map says so", async () => {
  const table = makeTable();
  await table.handle(start());
  expect(await gms[0].opts.updateMap!({ tokens: [] })).toEqual({ ok: false, message: "There is no map yet. Draw one first with draw_map." });
});

test("a new map replaces the current one as the map that updates change", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.drawMap!(kennels);
  await gms[0].opts.drawMap!({ ...kennels, title: "The Guardroom" });
  await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 1 }] });
  expect(pictureItems().map((i) => i.caption)).toEqual(["The Kennels", "The Guardroom"]);
  expect(itemUpdates().at(-1)!.id).toBe(pictureItems()[1].id);
});

test("after resuming an evening the map can still be updated", async () => {
  const first = makeTable();
  await first.handle(start());
  gms[0].emit("session", "s1");
  await gms[0].opts.drawMap!(kennels);
  await first.handle({ type: "endEvening" });
  const second = makeTable();
  await second.handle(start({ resume: true, heroes: [] }));
  const drawn = pictureItems()[0];
  const out = await gms[1].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 2 }] });
  expect(out.ok).toBe(true);
  const updated = itemUpdates().at(-1)!;
  expect(updated.caption).toBe("The Kennels");
  expect(updated.id).toBe(drawn.id);
  expect(updated.url.split("?")[0]).toBe(drawn.url.split("?")[0]);
  const data = JSON.parse(fs.readFileSync(path.join(root, SAGA, "pictures", ...updated.url.split("?")[0].split("/").slice(2)).replace(/\.svg$/, ".json"), "utf8"));
  expect(data.areas).toHaveLength(1);
  expect(data.tokens).toEqual([{ id: "bear", name: "Bear", kind: "hero", figure: "person", x: 2, y: 2 }]);
});

test("the GM is told the token ids, so it can move the right one later", async () => {
  const table = makeTable();
  await table.handle(start());
  const out = await gms[0].opts.drawMap!({ ...kennels, tokens: [{ name: "Guard", x: 1, y: 1 }, { name: "Guard", x: 2, y: 1 }] });
  expect((out as any).caption).toContain("guard, guard-2");
});

test("a saved evening with a damaged map entry still resumes", async () => {
  const first = makeTable();
  await first.handle(start());
  gms[0].emit("session", "s1");
  await gms[0].opts.drawMap!(kennels);
  await first.handle({ type: "endEvening" });
  const stateFile = path.join(root, SAGA, "table-state.json");
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  state.chat.push({ kind: "picture", id: "bad1", caption: "x" }, { kind: "picture", id: "bad2", url: "/pictures/../../gm-notes-SPOILERS.svg", caption: "y" });
  fs.writeFileSync(stateFile, JSON.stringify(state));
  const second = makeTable();
  await second.handle(start({ resume: true, heroes: [] }));
  expect(second.snapshot().type).toBe("evening");
  expect(await gms[1].opts.updateMap!({ tokens: [] })).toMatchObject({ ok: false });
});

test("a GM that redraws maps in a loop is stopped after three in one turn", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].emit("busy", true);
  for (let i = 0; i < 3; i++) expect((await gms[0].opts.drawMap!({ ...kennels, title: `Map ${i}` })).ok).toBe(true);
  expect(await gms[0].opts.drawMap!(kennels)).toMatchObject({ ok: false });
  // Moving people on the map is not limited.
  for (let i = 0; i < 6; i++) expect((await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 1 + (i % 2), y: 1 }] })).ok).toBe(true);
});

test("maps are available even without a painter", async () => {
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle(start());
  expect(gms[0].opts.paint).toBeUndefined();
  expect((await gms[0].opts.drawMap!(kennels)).ok).toBe(true);
  expect(gms[0].opts.tableNote).toContain("`draw_map`");
});

// ---------- pictures: prompt kept, fine pictures, close-ups ----------

test("the prompt of every picture is saved next to it", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.paint!({ description: "A drowned vault. Cold moonlight.", caption: "The vault", heroes: [], ownLight: true });
  const day = fs.readdirSync(path.join(root, SAGA, "pictures")).find((d) => /^\d{4}-/.test(d))!;
  const files = fs.readdirSync(path.join(root, SAGA, "pictures", day));
  const jpg = files.find((f) => f.endsWith(".jpg"))!;
  const txt = fs.readFileSync(path.join(root, SAGA, "pictures", day, jpg.replace(/\.jpg$/, ".prompt.txt")), "utf8");
  expect(txt).toContain("Caption: The vault");
  expect(txt).toContain("Quality asked for: normal");
  expect(txt).toContain(painted[0].prompt);
  expect(painted[0].prompt).toContain("A drowned vault. Cold moonlight.");
});

test("fine pictures go to the better painter, four an evening; after that a normal one is painted and the players are told", async () => {
  const table = makeTable();
  await table.handle(start());
  for (let i = 0; i < 5; i++) {
    gms[0].emit("busy", true);
    expect((await gms[0].opts.paint!({ description: `Great moment number ${i}.`, caption: `M${i}`, heroes: [], quality: "fine" })).ok).toBe(true);
  }
  expect(painted.map((p) => p.quality ?? "normal")).toEqual(["fine", "fine", "fine", "fine", "normal"]);
  const notices = sent.filter((m) => m.type === "notice").map((m) => (m as any).item).filter((i: any) => i.kind === "notice");
  expect(notices).toHaveLength(1);
  expect(notices[0].text).toContain("fine pictures are used up");
  // An ordinary picture never asks for the better painter.
  gms[0].emit("busy", true);
  await gms[0].opts.paint!({ description: "An ordinary corridor.", caption: "Corridor", heroes: [] });
  expect(painted.at(-1)!.quality).toBeUndefined();
});

test("a hero's portrait is sent along only for a close-up", async () => {
  const table = makeTable();
  await table.handle(start());
  const dir = path.join(root, SAGA);
  fs.mkdirSync(path.join(dir, "pictures", "heroes"), { recursive: true });
  fs.writeFileSync(path.join(dir, "pictures", "heroes", "Bear.jpg"), JPEG);
  fs.writeFileSync(path.join(dir, "looks.json"), JSON.stringify({ style: "STYLE.", heroes: { Bear: { label: "the bearded giant", looks: "a huge human barbarian", portrait: "pictures/heroes/Bear.jpg" } } }));
  await gms[0].opts.paint!({ description: "Bear on a far ridge.", caption: "Ridge", heroes: ["Bear"], closeUp: false });
  await gms[0].opts.paint!({ description: "Bear scowls.", caption: "Scowl", heroes: ["Bear"], closeUp: true });
  expect(painted.at(-2)!.references).toHaveLength(0);
  expect(painted.at(-1)!.references).toHaveLength(1);
  expect(painted.at(-2)!.prompt).toContain("a huge human barbarian");
});

// ---------- the inventory sheet ----------

test("the GM can show what the heroes carry as a drawn sheet; it is saved and is not mistaken for the map", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.drawMap!(kennels);
  const out = await gms[0].opts.drawInventory!({ title: "Inventar", groups: [{ name: "Bear", items: [{ name: "Axt", note: "d6+2", shapes: [{ shape: "rect", x: 40, y: 10, w: 8, h: 80, fill: "wood" }] }] }] });
  expect(out.ok).toBe(true);
  const item = sent.filter((m) => m.type === "notice").map((m) => (m as any).item).filter((i: any) => i.kind === "picture").at(-1);
  expect(item.caption).toBe("Inventar");
  expect(item.url).toMatch(/inventory-inventar\.svg$/);
  const file = path.join(root, SAGA, ...decodeURIComponent(item.url).split("/").filter(Boolean));
  expect(fs.readFileSync(file, "utf8")).toContain(">Axt<");
  // The map can still be changed afterwards, also after resuming the evening.
  expect((await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 2 }] })).ok).toBe(true);
  await table.handle({ type: "endEvening" });
  await table.handle(start({ resume: true }));
  expect((await gms[1].opts.updateMap!({ tokens: [{ id: "bear", x: 1, y: 2 }] })).ok).toBe(true);
  // An empty sheet is refused with a plain sentence.
  expect((await gms[1].opts.drawInventory!({ groups: [] })).ok).toBe(false);
});

test("a picture that comes back as a PNG is saved as one, and a slow painter is announced first", async () => {
  const PNG_BYTES = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
  const table = new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    painter: { available: true, generate: async () => PNG_BYTES, waitNote: () => "ChatGPT is painting this one. It takes a minute or two.", metered: () => false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
  await table.handle(start());
  expect((await gms[0].opts.paint!({ description: "A drowned vault.", caption: "Vault", heroes: [] })).ok).toBe(true);
  const items = sent.filter((m) => m.type === "notice").map((m) => (m as any).item);
  expect(items.map((i: any) => i.kind)).toEqual(["notice", "picture"]);
  expect(items[0].text).toContain("ChatGPT is painting");
  expect(items[1].url).toMatch(/vault\.png$/);
  const day = fs.readdirSync(path.join(root, SAGA, "pictures")).find((d) => /^\d{4}-/.test(d))!;
  expect(fs.readdirSync(path.join(root, SAGA, "pictures", day)).sort().map((f) => f.replace(/^\d+-/, ""))).toEqual(["vault.png", "vault.prompt.txt"]);
});

test("the Cloudflare fine choice is accepted from the window", async () => {
  const state = { source: "auto", note: null, metered: true };
  const table = tableWithSwitch(state);
  await table.handle({ type: "setPictureSource", source: "cloudflareFine" });
  expect(state.source).toBe("cloudflareFine");
});
