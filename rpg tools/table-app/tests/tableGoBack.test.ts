import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { ChatItem, ClientMsg } from "../shared/protocol.ts";
import { gms, kennels, last, makeTable, resetTable, root, SAGA, sent, start } from "./helpers/tableHelpers.ts";
import { asOld, newClick } from "./helpers/lemuriaFight.ts";

// Going back to an earlier point of the evening.

beforeEach(resetTable);

// ---------- going back ----------

const partyFile = () => path.join(root, SAGA, "party.md");
const historyRoot = () => path.join(root, "rpg tools", "undo-history", SAGA);
const round = (text: string): ClientMsg => ({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text }] });
const readState = () => JSON.parse(fs.readFileSync(path.join(root, SAGA, "table-state.json"), "utf8"));
const lastNotice = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" ? m.item : null)).filter(Boolean).at(-1);

test("with the data folder outside the campaigns folder, going back keeps its copies there and nowhere else", async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "table-data-"));
  const table = makeTable(undefined, data);
  await table.handle(start());
  const g1 = gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  const before = fs.readFileSync(partyFile(), "utf8");
  await table.handle(round("I kick the gate in."));
  fs.writeFileSync(partyFile(), before + "\nBear lost 5 Lifeblood.");
  gms[0].turn("The gate falls on you.", "aaaaaaaa-0002");

  await table.handle({ type: "goBack", itemId: g1 });
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(before);
  const history = path.join(data, "undo-history", SAGA);
  const aside = fs.readdirSync(history).filter((n) => n.startsWith("undone-"));
  expect(aside.length).toBe(1);
  expect(fs.readFileSync(path.join(history, aside[0], "party.md"), "utf8")).toContain("Bear lost 5 Lifeblood.");
  expect(fs.readFileSync(path.join(root, SAGA, "undone.md"), "utf8")).toContain(path.join(history, aside[0]));
  expect(fs.existsSync(path.join(root, "rpg tools"))).toBe(false);
});

test("the table can go back to an earlier message: chat, GM memory, campaign files and a note of what was undone", async () => {
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  expect(last("points")).toEqual({ type: "points", points: [1] });
  const before = fs.readFileSync(partyFile(), "utf8");

  await table.handle(round("I kick the gate in."));
  fs.writeFileSync(partyFile(), before + "\nBear lost 5 Lifeblood.");
  fs.writeFileSync(path.join(root, SAGA, "npc-guard.md"), "A guard met behind the gate.");
  gms[0].turn("The gate falls on you. 5 damage.", "aaaaaaaa-0002");
  await table.handle(round("I curse."));
  gms[0].turn("Nobody hears it.", "aaaaaaaa-0003");
  expect(last("points")!.points).toEqual([1, 3, 5]);

  // Back to the first GM message: everything after it is undone.
  sent.length = 0;
  await table.handle({ type: "goBack", itemId: g1 });
  const evening = last("evening")!;
  expect(evening.chat.map((c) => c.kind)).toEqual(["gm"]);
  expect(evening.points).toEqual([1]);
  expect(gms[0].rewound).toEqual(["aaaaaaaa-0001"]);
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(before);
  expect(fs.existsSync(path.join(root, SAGA, "npc-guard.md"))).toBe(false);
  expect(sent.some((m) => m.type === "roundText")).toBe(false);

  // What was undone is written down in the campaign folder, and the files of that moment are kept.
  const log = fs.readFileSync(path.join(root, SAGA, "undone.md"), "utf8");
  expect(log).toContain('Went back to the GM\'s message "You stand before the gate.".');
  expect(log).toContain("4 messages undone, 1 kept.");
  expect(log).toContain("**Bear:** I kick the gate in.");
  expect(log).toContain("Nobody hears it.");
  const aside = fs.readdirSync(historyRoot()).filter((n) => n.startsWith("undone-"));
  expect(aside.length).toBe(1);
  expect(fs.readFileSync(path.join(historyRoot(), aside[0], "party.md"), "utf8")).toContain("Bear lost 5 Lifeblood.");
  expect(fs.readFileSync(path.join(historyRoot(), aside[0], "npc-guard.md"), "utf8")).toContain("A guard");
  // The copies of the points that no longer exist are cleared away.
  expect(fs.readdirSync(historyRoot()).filter((n) => n.startsWith("point-")).length).toBe(1);

  // The GM is told once, with the next round, and the story goes on from there with new points.
  await table.handle(round("I knock politely."));
  expect(gms[0].sent.at(-1)).toMatch(/^\(Table: the players have gone back in time[^\n]*\)\nBear: I knock politely\.$/);
  gms[0].turn("A hatch opens.", "aaaaaaaa-0004");
  await table.handle(round("Hello."));
  expect(gms[0].sent.at(-1)).toBe("Bear: Hello.");
  expect(last("points")!.points).toEqual([1, 3]);
});

test("going back to a players' message returns to just before it and hands their words back", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  await table.handle({ type: "sendRound", entries: [{ laneId: 0, label: "x", text: "We all shout." }, { laneId: 1, label: "x", text: "I kick the gate in." }] });
  gms[0].turn("It falls.", "aaaaaaaa-0002");
  const playersItem = (last("evening") ?? { chat: [] as ChatItem[] }).chat.find((c) => c.kind === "players");
  const id = playersItem?.id ?? sent.map((m) => (m.type === "notice" ? m.item : null)).find((i) => i?.kind === "players")!.id;
  await table.handle({ type: "goBack", itemId: id });
  expect(last("evening")!.chat.map((c) => c.kind)).toEqual(["gm"]);
  expect(last("roundText")).toEqual({ type: "roundText", entries: [{ laneId: 0, label: "Everyone", text: "We all shout." }, { laneId: 1, label: "Bear", text: "I kick the gate in." }] });
  expect(gms[0].rewound).toEqual(["aaaaaaaa-0001"]);
});

test("going back is refused while the GM answers, for messages without a point, and when nothing would be undone", async () => {
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("One.", "aaaaaaaa-0001");
  await table.handle(round("Go."));
  // A turn that was stopped leaves no point.
  const g2 = gms[0].turn("Tw", "aaaaaaaa-0002", false);
  expect(last("points")!.points).toEqual([1]);
  const chatBefore = JSON.stringify(readState().chat);

  gms[0].busy = true;
  await table.handle({ type: "goBack", itemId: g1 });
  expect(lastNotice()).toMatchObject({ level: "error", text: expect.stringContaining("Press Stop first") });
  gms[0].busy = false;
  await table.handle({ type: "goBack", itemId: g2 });
  expect(lastNotice()).toMatchObject({ level: "error", text: "The table cannot go back to that message." });
  await table.handle({ type: "goBack", itemId: "no-such-message" });
  await table.handle({ type: "goBack", itemId: 7 as any });
  expect(JSON.stringify(readState().chat)).toBe(chatBefore);
  expect(gms[0].rewound).toEqual([]);
  expect(fs.existsSync(path.join(root, SAGA, "undone.md"))).toBe(false);

  // The stopped turn's leftovers go too when the table returns to the last good point.
  await table.handle({ type: "goBack", itemId: g1 });
  expect(readState().chat.map((c: ChatItem) => c.kind)).toEqual(["gm"]);
  // Now g1 is the newest: nothing after it, no way "back" to it.
  await table.handle({ type: "goBack", itemId: g1 });
  expect(gms[0].rewound).toEqual(["aaaaaaaa-0001"]);
});

test("a table left right after going back resumes with the GM's memory cut at that point, and tells it so", async () => {
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("One.", "aaaaaaaa-0001");
  gms[0].sessionId = "sess-1";
  gms[0].emit("session", "sess-1");
  await table.handle(round("Go."));
  gms[0].turn("Two.", "aaaaaaaa-0002");
  await table.handle({ type: "goBack", itemId: g1 });
  await table.handle({ type: "endEvening" });
  await table.handle(start({ resume: true }));
  expect(gms[1].opts).toMatchObject({ sessionId: "sess-1", resumeAt: "aaaaaaaa-0001" });
  expect(gms[1].sent[0]).toMatch(/^\(Table: the players have gone back in time[^\n]*\)\nWe are back at the table\./);
  expect(last("evening")!.points).toEqual([1]);
  // Once the GM has answered from there, the cut is no longer pending.
  gms[1].turn("Welcome back.", "aaaaaaaa-0009");
  expect(readState().resumeAt).toBeNull();
  await table.handle(round("Hello."));
  expect(gms[1].sent.at(-1)).toMatch(/Bear: Hello\.$/);
  expect(gms[1].sent.at(-1)).not.toContain("gone back");
});

test("a new evening and a deleted campaign leave no old copies behind; the map of the point comes back", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.drawMap!(kennels);
  const g1 = gms[0].turn("A map.", "aaaaaaaa-0001");
  await table.handle(round("We move."));
  await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 2, y: 2 }] });
  gms[0].turn("You moved.", "aaaaaaaa-0002");
  const mapItem = () => readState().chat.find((c: ChatItem) => c.kind === "picture");
  const file = () => path.join(root, SAGA, ...decodeURIComponent(mapItem().url.split("?")[0]).split("/").filter(Boolean));
  const moved = fs.readFileSync(file().replace(/\.svg$/, ".json"), "utf8");
  const urlBefore = mapItem().url;
  await table.handle({ type: "goBack", itemId: g1 });
  const restored = fs.readFileSync(file().replace(/\.svg$/, ".json"), "utf8");
  expect(restored).not.toBe(moved);
  expect(mapItem().url).not.toBe(urlBefore);
  // The restored map is the current one again and can be changed.
  expect((await gms[0].opts.updateMap!({ tokens: [{ id: "bear", x: 1, y: 1 }] })).ok).toBe(true);

  expect(fs.existsSync(historyRoot())).toBe(true);
  await table.handle({ type: "endEvening" });
  await table.handle(start());
  expect(fs.existsSync(historyRoot())).toBe(false);
  expect(last("evening")!.points).toEqual([]);
  gms[1].turn("New evening.", "bbbbbbbb-0001");
  expect(fs.existsSync(historyRoot())).toBe(true);
  await table.handle({ type: "endEvening" });
  await table.handle({ type: "deleteCampaign", folder: SAGA });
  expect(fs.existsSync(historyRoot())).toBe(false);
});

// ---------- going back with dice, the fight and the +/- buttons ----------

const goblins = { foes: [{ name: "Goblins", kind: "rabble" as const, count: 6 }, { name: "Chief", kind: "tough" as const, lifeblood: 10 }], order: ["Bear", "Chief"] };
const fightFile = () => path.join(root, SAGA, "fight.json");
const playersId = () => sent.map((m) => (m.type === "notice" ? m.item : null)).filter((i) => i?.kind === "players").at(-1)!.id;

test("a fight started after the point is gone after going back, and the tell says so", async () => {
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  await table.handle(round("I kick the gate in."));
  await gms[0].opts.fight!({ op: "start", args: goblins });
  gms[0].turn("Goblins pour out.", "aaaaaaaa-0002");
  sent.length = 0;
  await table.handle({ type: "goBack", itemId: g1 });
  expect(asOld(last("evening")!.board!)).toEqual({ fight: null, heroConditions: {} });
  expect(fs.existsSync(fightFile())).toBe(false);
  expect(lastNotice()!.text).toBe("The table went back to this point. What came after is undone (and noted in undone.md); the numbers on the sheets and the fight are as they were then.");
});

test("wounds dealt after the point are undone, and the next click works on the restored fight", async () => {
  const table = makeTable();
  await table.handle(start());
  await gms[0].opts.fight!({ op: "start", args: goblins });
  const g1 = gms[0].turn("The goblins attack.", "aaaaaaaa-0001");
  await table.handle(round("I cleave one."));
  await gms[0].opts.fight!({ op: "update", args: { damage: [{ foe: "Chief", amount: 4 }], fall: [{ foe: "Goblins", count: 2 }] } });
  gms[0].turn("Two fall.", "aaaaaaaa-0002");
  await table.handle({ type: "goBack", itemId: g1 });
  expect(asOld(last("evening")!.board!).fight!.foes.map((f) => f.count ?? f.lifeblood!.current)).toEqual([6, 10]);
  await table.handle({ type: "fightClick", click: newClick({ op: "foeLifeblood", foeId: "chief", delta: -1 }) });
  expect(asOld(last("board")!.board).fight!.foes[1].lifeblood).toEqual({ current: 9, max: 10 });
  expect(asOld(JSON.parse(fs.readFileSync(fightFile(), "utf8"))).fight!.foes[0].count).toBe(6);
});

test("a +/- after the point is undone with party.md, and nothing is left to tell the GM", async () => {
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  const before = fs.readFileSync(partyFile(), "utf8");
  await table.handle(round("I kick the gate in."));
  gms[0].turn("It holds.", "aaaaaaaa-0002");
  await table.handle({ type: "tracker", laneId: 1, tracker: "lifeblood", change: { step: -1 } });
  expect(readState().untold).toHaveLength(1);
  await table.handle({ type: "goBack", itemId: g1 });
  expect(fs.readFileSync(partyFile(), "utf8")).toBe(before);
  expect(readState().untold).toEqual([]);
  expect(last("evening")!.party.heroes[0].trackers[0]).toEqual({ id: "lifeblood", name: "Lifeblood", short: "LB", onBox: true, kind: "pool", current: 13, max: 15 });
});

test("going back to a players' message puts their dice back, but not into a box with new rolls", async () => {
  const table = makeTable();
  await table.handle(start());
  gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  await table.handle({ type: "roll", laneId: 1, request: { roll: "task", extra: 0, modifier: 0 } });
  await table.handle({ type: "roll", laneId: 2, request: { roll: "d6", modifier: 0 } });
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Bear", text: "I attack." }, { laneId: 2, label: "Wolf", text: "" }] });
  const sentRolls = readState().chat.at(-1).entries.map((e: any) => e.rolls[0].id);
  const id = playersId();
  gms[0].turn("Steel rings.", "aaaaaaaa-0002");
  // Wolf has rolled anew since.
  await table.handle({ type: "roll", laneId: 2, request: { roll: "task", extra: 1, modifier: 0 } });
  const wolfNew = last("pendingRolls")!.rolls[0].id;
  sent.length = 0;
  await table.handle({ type: "goBack", itemId: id });
  const pending = last("evening")!.pendingRolls!;
  expect(pending.map((r) => [r.laneId, r.id])).toEqual([[2, wolfNew], [1, sentRolls[0]]]);
  expect(readState().pendingRolls).toEqual(pending);
});

test("going back neither puts back nor deletes the characters' voices", async () => {
  const cast = path.join(root, SAGA, "cast.json");
  const table = makeTable();
  await table.handle(start());
  const g1 = gms[0].turn("You stand before the gate.", "aaaaaaaa-0001");
  await table.handle(round("I knock."));
  // The cast is made after the point: going back leaves it, so the players' picks are kept.
  fs.writeFileSync(cast, '{"version":1,"characters":{}}');
  gms[0].turn("A guard answers.", "aaaaaaaa-0002");
  await table.handle({ type: "goBack", itemId: g1 });
  expect(fs.readFileSync(cast, "utf8")).toBe('{"version":1,"characters":{}}');
  // Nor is an older cast put back over a newer one.
  await table.handle(round("I knock again."));
  fs.writeFileSync(cast, "NEWER");
  gms[0].turn("Nobody answers.", "aaaaaaaa-0003");
  fs.writeFileSync(cast, "NEWEST");
  await table.handle({ type: "goBack", itemId: g1 });
  expect(fs.readFileSync(cast, "utf8")).toBe("NEWEST");
});
