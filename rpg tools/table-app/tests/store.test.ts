import { LEMURIA_DICE } from "./helpers/lemuriaSheets.ts";
import type { Board } from "../shared/scene.ts";
import { expect, test } from "vitest";
import { GROUP_LANE, type ServerMsg, type Tracker } from "../shared/protocol.ts";
import {
  appendSpoken,
  applyServer,
  setTalk,
  setTalkNote,
  canSend,
  clearSent,
  closeSheet,
  initialState,
  openSheet,
  roundEntries,
  setRoundText,
  sagasFoundText,
  straysText,
  type UiState,
} from "../web/store.ts";

const lanes = [
  { id: 1, label: "Bear", heroName: "Bear", playerName: null },
  { id: 2, label: "Wolf", heroName: "Wolf", playerName: null },
  { id: 3, label: "Anna", heroName: null, playerName: "Anna" },
];
const party = { tableRules: "", heroes: [], companions: [] };
const evening: ServerMsg = { type: "evening", folder: "Saga", saga: "Saga", lanes, chat: [], party, blankTrackers: [], dice: LEMURIA_DICE, busy: false, speech: { status: "ready", reason: "" }, pictures: { source: "auto", cloudflare: true, local: true }, voices: null, model: null };
const tableState: UiState = applyServer(initialState, evening);

test("starts on the connecting screen", () => {
  expect(initialState.screen).toBe("connecting");
});

test("campaigns message shows the setup screen with settings", () => {
  const s = applyServer(tableState, {
    type: "campaigns",
    campaigns: [{ folder: "Saga", saga: "Saga", heroes: ["Bear"], hasSavedEvening: true, system: "bol", systemName: "Barbarians of Lemuria" }],
    systems: [{ id: "bol", name: "Barbarians of Lemuria", campaign: "saga", character: "hero", characters: "heroes", look: "torchlit", badge: "Lemuria", box: ["LB", "HP"] }, { id: "fate", problem: 'The rules pack "fate" cannot be used: it has no system.json.' }],
    settings: { sendImmediately: true },
    speech: { status: "loading", reason: "Speech is warming up…" },
    pictures: null,
    voices: null, model: null,
  });
  expect(s.speech.status).toBe("loading");
  expect(s.screen).toBe("setup");
  expect(s.campaigns).toHaveLength(1);
  // The games' packs, a broken one with its reason: the start page says it.
  expect(s.systems.map((p) => [p.id, p.problem])).toEqual([["bol", undefined], ["fate", 'The rules pack "fate" cannot be used: it has no system.json.']]);
  expect(initialState.systems).toEqual([]);
  expect(s.sendImmediately).toBe(true);
  expect(s.chat).toEqual([]);
  expect(s.round).toEqual({});
});

test("evening message shows the table", () => {
  expect(tableState.screen).toBe("table");
  expect(tableState.saga).toBe("Saga");
  expect(tableState.lanes).toEqual(lanes);
});

test("the evening message's blankTrackers land in the state", () => {
  // The game's live numbers as dashes: what a player without a character sees on the box.
  const blankTrackers: Tracker[] = [
    { id: "lifeblood", name: "Lifeblood", short: "LB", onBox: true, kind: "none", of: "pool" },
    { id: "heroPoints", name: "Hero Points", short: "HP", onBox: true, kind: "none", of: "pool" },
  ];
  expect(initialState.blankTrackers).toEqual([]);
  expect(tableState.blankTrackers).toEqual([]);
  const s = applyServer(initialState, { ...evening, blankTrackers } as ServerMsg);
  expect(s.blankTrackers).toEqual(blankTrackers);
  // The next evening's snapshot replaces them: another game has other numbers.
  const other: Tracker[] = [{ id: "luck", name: "Luck", short: "LK", onBox: true, kind: "none", of: "counter" }];
  expect(applyServer(s, { ...evening, blankTrackers: other } as ServerMsg).blankTrackers).toEqual(other);
  expect(applyServer(s, evening).blankTrackers).toEqual([]);
});

test("deltas build one GM message and gmDone finishes it", () => {
  let s = applyServer(tableState, { type: "gmDelta", id: "g1", text: "The cellar " });
  s = applyServer(s, { type: "gmDelta", id: "g1", text: "smells." });
  expect(s.chat.at(-1)).toEqual({ kind: "gm", id: "g1", text: "The cellar smells.", done: false });
  s = applyServer(s, { type: "gmDone", id: "g1", text: "The cellar smells." });
  expect(s.chat.filter((c) => c.kind === "gm")).toHaveLength(1);
  expect(s.chat.at(-1)).toEqual({ kind: "gm", id: "g1", text: "The cellar smells.", done: true });
});

test("gmDone without earlier deltas still adds the message", () => {
  const s = applyServer(tableState, { type: "gmDone", id: "g9", text: "Hello." });
  expect(s.chat).toEqual([{ kind: "gm", id: "g9", text: "Hello.", done: true }]);
});

test("reducers do not change the state they were given", () => {
  const before = JSON.stringify(tableState);
  applyServer(tableState, { type: "gmDelta", id: "g1", text: "x" });
  setRoundText(tableState, 1, "x");
  expect(JSON.stringify(tableState)).toBe(before);
});

test("evening replaces the chat but keeps what players were typing", () => {
  let s = setRoundText(tableState, 1, "half typed");
  s = applyServer(s, { ...evening, chat: [{ kind: "gm", id: "g1", text: "Hi", done: true }], busy: true } as ServerMsg);
  expect(s.round).toEqual({ 1: "half typed" });
  expect(s.chat).toHaveLength(1);
  expect(s.busy).toBe(true);
});

test("roundEntries skips blank lanes, keeps lane order and uses lane labels", () => {
  let s = setRoundText(tableState, 3, "c");
  s = setRoundText(s, 1, "   ");
  s = setRoundText(s, 2, " b ");
  expect(roundEntries(s)).toEqual([
    { laneId: 2, label: "Wolf", text: "b" },
    { laneId: 3, label: "Anna", text: "c" },
  ]);
});

test("canSend is false while busy or with an empty round", () => {
  expect(canSend(tableState)).toBe(false);
  const typed = setRoundText(tableState, 1, "go");
  expect(canSend(typed)).toBe(true);
  expect(canSend(applyServer(typed, { type: "busy", busy: true }))).toBe(false);
  expect(canSend(setRoundText(tableState, 1, "  "))).toBe(false);
});

test("clearSent removes only the text that was actually sent", () => {
  let s = setRoundText(tableState, 1, "I swing.");
  s = setRoundText(s, 2, "I duck");
  const sent = [{ laneId: 1, label: "Bear", text: "I swing." }];
  expect(clearSent(s, sent).round).toEqual({ 1: "", 2: "I duck" });
});

test("clearSent keeps text a player went on typing after the round was sent", () => {
  const s = setRoundText(tableState, 2, "I duck and then roll away");
  expect(clearSent(s, [{ laneId: 2, label: "Wolf", text: "I duck" }]).round[2]).toBe("I duck and then roll away");
});

test("spoken text is added to what the lane already holds", () => {
  let s = setRoundText(tableState, 1, "I duck");
  s = appendSpoken(s, 1, " and roll away. ");
  expect(s.round[1]).toBe("I duck and roll away.");
  expect(appendSpoken(tableState, 2, "Ich lausche.").round[2]).toBe("Ich lausche.");
  expect(appendSpoken(tableState, 2, "   ").round[2] ?? "").toBe("");
});

test("talk state and lane notes can be set and cleared", () => {
  let s = setTalk(tableState, { laneId: 2, phase: "listening" });
  expect(s.talk).toEqual({ laneId: 2, phase: "listening" });
  s = setTalkNote(setTalk(s, null), { laneId: 2, text: "Nothing understood. Try again." });
  expect(s.talk).toBeNull();
  expect(s.talkNote?.text).toBe("Nothing understood. Try again.");
  expect(setTalkNote(s, null).talkNote).toBeNull();
});

test("a speech message updates the speech status", () => {
  const s = applyServer(tableState, { type: "speech", speech: { status: "failed", reason: "Speech stopped working." } });
  expect(s.speech).toEqual({ status: "failed", reason: "Speech stopped working." });
});

test("a say message changes nothing on screen", () => {
  expect(applyServer(tableState, { type: "say", gmId: "g1", seq: 1, text: "Hi there.", lang: "en" })).toBe(tableState);
});

test("an updated item replaces the one with the same id, in place", () => {
  const map = { kind: "picture" as const, id: "m1", url: "/pictures/d/map.svg?v=1", caption: "Map" };
  let s = applyServer(tableState, { type: "notice", item: map });
  s = applyServer(s, { type: "notice", item: { kind: "notice", id: "n1", level: "info", text: "later" } });
  s = applyServer(s, { type: "itemUpdate", item: { ...map, url: "/pictures/d/map.svg?v=2" } });
  expect(s.chat.map((c) => c.id)).toEqual(["m1", "n1"]);
  expect((s.chat[0] as typeof map).url).toBe("/pictures/d/map.svg?v=2");
  expect(s.focusPicture).toBe("m1");
});

test("the side panel follows the newest picture or the map that just changed", () => {
  const pic = (id: string) => ({ kind: "picture" as const, id, url: `/pictures/d/${id}.jpg`, caption: id });
  let s = applyServer(tableState, { type: "notice", item: pic("a") });
  expect(s.focusPicture).toBe("a");
  s = applyServer(s, { type: "notice", item: pic("b") });
  expect(s.focusPicture).toBe("b");
  s = applyServer(s, { type: "itemUpdate", item: { ...pic("a"), url: "/pictures/d/a.jpg?v=2" } });
  expect(s.focusPicture).toBe("a");
  // An update for something that is not in the chat is simply added.
  s = applyServer(s, { type: "itemUpdate", item: pic("c") });
  expect(s.chat.map((c) => c.id)).toEqual(["a", "b", "c"]);
});

test("after a reload the side panel shows the current map, not just the newest picture", () => {
  const chat = [
    { kind: "picture" as const, id: "map", url: "/pictures/d/1-map-x.svg?v=3", caption: "Map" },
    { kind: "picture" as const, id: "pic", url: "/pictures/d/2-scene.jpg", caption: "Scene" },
  ];
  expect(applyServer(initialState, { ...evening, chat } as ServerMsg).focusPicture).toBe("map");
  expect(applyServer(initialState, { ...evening, chat: [chat[1]] } as ServerMsg).focusPicture).toBe("pic");
});

test("what the whole table said goes first in the round, under 'Everyone'", () => {
  let s = setRoundText(tableState, 2, "I duck.");
  s = setRoundText(s, GROUP_LANE.id, " We run for the gate. ");
  expect(roundEntries(s)).toEqual([
    { laneId: 0, label: "Everyone", text: "We run for the gate." },
    { laneId: 2, label: "Wolf", text: "I duck." },
  ]);
  expect(canSend(setRoundText(tableState, GROUP_LANE.id, "Go!"))).toBe(true);
  expect(clearSent(s, roundEntries(s)).round).toEqual({ 0: "", 2: "" });
  expect(appendSpoken(tableState, GROUP_LANE.id, "We wait.").round[0]).toBe("We wait.");
});

test("a notice message appends any kind of chat item", () => {
  let s = applyServer(tableState, {
    type: "notice",
    item: { kind: "players", id: "p1", entries: [{ laneId: 1, label: "Bear", text: "hi" }] },
  });
  s = applyServer(s, { type: "notice", item: { kind: "notice", id: "n1", level: "error", text: "Oops" } });
  expect(s.chat.map((c) => c.kind)).toEqual(["players", "notice"]);
});

test("a notice on the setup screen is kept as the setup error", () => {
  const setup = applyServer(initialState, { type: "campaigns", campaigns: [], systems: [], settings: { sendImmediately: false }, speech: { status: "off", reason: "" }, pictures: null, voices: null, model: null });
  const s = applyServer(setup, { type: "notice", item: { kind: "notice", id: "n1", level: "error", text: "Too many" } });
  expect(s.setupError).toBe("Too many");
  expect(s.setupErrorId).toBe("n1");
  expect(s.chat).toEqual([]);
  // The same refusal again is a new event, so the start button can be re-enabled.
  const again = applyServer(s, { type: "notice", item: { kind: "notice", id: "n2", level: "error", text: "Too many" } });
  expect(again.setupErrorId).toBe("n2");
});

test("looking again keeps what the start page and the Accounts panel were told, until the campaigns change", () => {
  const snapshot = (campaigns: string[]): ServerMsg => ({
    type: "campaigns",
    campaigns: campaigns.map((folder) => ({ folder, saga: folder, heroes: [], hasSavedEvening: false, system: "bol", systemName: "Barbarians of Lemuria" })),
    systems: [{ id: "bol", name: "Barbarians of Lemuria", campaign: "saga", character: "hero", characters: "heroes", look: "torchlit", badge: "Lemuria", box: ["LB", "HP"] }],
    settings: { sendImmediately: false },
    speech: { status: "off", reason: "" },
    pictures: null,
    voices: null,
    model: null,
  });
  let s = applyServer(initialState, snapshot(["Saga"]));
  s = applyServer(s, { type: "notice", item: { kind: "notice", id: "n1", level: "error", text: "Too many" } });
  s = applyServer(s, { type: "notice", item: { kind: "notice", id: "n2", level: "info", text: "Getting ready" } });
  s = applyServer(s, { type: "backupDone", text: "Backed up." });
  s = applyServer(s, { type: "logCopied", text: "Saved." });
  const told = { setupError: "Too many", setupErrorId: "n1", setupNote: "Getting ready", backupNote: { text: "Backed up.", seq: 1 }, logNote: { text: "Saved.", seq: 1 } };
  expect(s).toMatchObject(told);
  // The same campaigns and packs again (a return to the window, "Look again"): nothing is forgotten.
  expect(applyServer(s, snapshot(["Saga"]))).toMatchObject(told);
  // Other campaigns: the refusal may have been put right, so it goes. What the Accounts panel was told stays.
  expect(applyServer(s, snapshot(["Saga", "Other"]))).toMatchObject({ setupError: null, setupErrorId: null, setupNote: null, backupNote: told.backupNote, logNote: told.logNote });
  // After an evening the start page begins afresh.
  expect(applyServer({ ...tableState, campaigns: s.campaigns, systems: s.systems, setupError: "Old" }, snapshot(["Saga"])).setupError).toBeNull();
});

test("the same chat item is never added twice", () => {
  const msg: ServerMsg = { type: "notice", item: { kind: "notice", id: "n1", level: "info", text: "Once" } };
  expect(applyServer(applyServer(tableState, msg), msg).chat).toHaveLength(1);
});

test("party message replaces party and lanes", () => {
  const s = applyServer(tableState, {
    type: "party",
    party: { ...party, tableRules: "new" },
    lanes: [{ id: 1, label: "Krongar", heroName: "Krongar", playerName: "Anna" }],
  });
  expect(s.party?.tableRules).toBe("new");
  expect(s.lanes[0].label).toBe("Krongar");
});

test("openSheet and closeSheet toggle the lane id", () => {
  expect(openSheet(tableState, 2).openSheet).toBe(2);
  expect(closeSheet(openSheet(tableState, 2)).openSheet).toBeNull();
});

test("after Quit the window shows the goodbye page, and a restarted Table brings the start page back", () => {
  const closed = applyServer(tableState, { type: "bye" });
  expect(closed.screen).toBe("closed");
  expect(closed.chat).toEqual([]);
  const again = applyServer(closed, { type: "campaigns", campaigns: [], systems: [], settings: { sendImmediately: false }, speech: { status: "off", reason: "" }, pictures: null, voices: null, model: null });
  expect(again.screen).toBe("setup");
});

const welcomeInfo = { step: "folder" as const, repair: false, chosen: null, suggested: "C:\\Users\\Ann\\Documents\\Lemuria Table", canPick: true, sagas: [], problem: null, busy: false };
const campaignsMsg: ServerMsg = { type: "campaigns", campaigns: [], systems: [], settings: { sendImmediately: false }, speech: { status: "off", reason: "" }, pictures: null, voices: null, model: null };

test("welcome survives a later campaigns message; welcome null clears it; signIn kept", () => {
  expect(initialState.welcome).toBeNull();
  expect(initialState.signIn).toBeNull();
  let s = applyServer(initialState, { type: "welcome", welcome: welcomeInfo });
  s = applyServer(s, { type: "signIn", signIn: { state: "missing", detail: "Not signed in.", url: null } });
  expect(s.welcome).toEqual(welcomeInfo);
  // The snapshot comes after the welcome on connect, and after every folder choice.
  s = applyServer(s, campaignsMsg);
  expect(s.screen).toBe("setup");
  expect(s.welcome).toEqual(welcomeInfo);
  expect(s.signIn?.state).toBe("missing");
  s = applyServer(s, { type: "welcome", welcome: null });
  expect(s.welcome).toBeNull();
  expect(s.signIn?.state).toBe("missing");
  s = applyServer(s, campaignsMsg);
  expect(s.welcome).toBeNull();
  expect(s.signIn?.detail).toBe("Not signed in.");
});

test("sagasFoundText names the sagas in a chosen folder", () => {
  expect(sagasFoundText(["A", "B", "C"])).toBe("Found 3 campaigns here: A, B, C.");
  expect(sagasFoundText(["A"])).toBe("Found 1 campaign here: A.");
  expect(sagasFoundText([])).toBe("No campaigns here yet. Your first campaign will be made here.");
});

test("every Copy log answer is a new one, also when the words are the same", () => {
  let s = applyServer(initialState, { type: "logCopied", text: "There is no log yet." });
  const first = s.logNote;
  s = applyServer(s, { type: "logCopied", text: "There is no log yet." });
  expect(s.logNote?.text).toBe("There is no log yet.");
  expect(s.logNote?.seq).toBeGreaterThan(first!.seq);
});

test("every answer on the Rulebooks page has a number of its own, also after the Table was closed and started again", () => {
  const rulebooks = { folder: null, expected: "C:\\Rules", books: [], files: [] };
  let s = applyServer(initialState, { type: "rulebooks", rulebooks, said: { ok: false, text: "No." } });
  const first = s.rulebooksSaid!.seq;
  // An answer without words keeps the last one.
  s = applyServer(s, { type: "rulebooks", rulebooks });
  expect(s.rulebooksSaid).toEqual({ ok: false, text: "No.", seq: first });
  s = applyServer(s, { type: "rulebooks", rulebooks, said: { ok: false, text: "No." } });
  expect(s.rulebooksSaid!.seq).toBeGreaterThan(first);
  const second = s.rulebooksSaid!.seq;
  // The page remembers the last number it showed: after Quit the numbers must not begin again.
  s = applyServer(s, { type: "bye" });
  expect(s.rulebooksSaid).toBeNull();
  s = applyServer(s, { type: "rulebooks", rulebooks, said: { ok: true, text: "Yes." } });
  expect(s.rulebooksSaid!.seq).toBeGreaterThan(second);
});

test("the backup folder and last time are kept; every Back up now answer is a new one", () => {
  let s = applyServer(initialState, { type: "backups", backups: { folder: "D:\Lemuria Table Backups", last: null } });
  expect(s.backups).toEqual({ folder: "D:\Lemuria Table Backups", last: null });
  s = applyServer(s, { type: "backupDone", text: "Saved." });
  const first = s.backupNote;
  s = applyServer(s, { type: "backupDone", text: "Saved." });
  expect(s.backupNote?.text).toBe("Saved.");
  expect(s.backupNote?.seq).toBeGreaterThan(first!.seq);
});

// ---- shared dice and the fight board ----

const aRoll = (id: string, laneId: number) => ({
  id,
  laneId,
  who: laneId === 1 ? "Bear" : "Wolf",
  kind: "task" as const,
  label: "Task Roll",
  dice: [6, 6],
  kept: [6, 6],
  modifier: 2,
  total: 14,
  natural: 12 as const,
  text: "2d6 (6,6) = 12 +2 = 14",
  at: "2026-11-29T20:00:00.000Z",
});
const aBoard: Board = { format: 2, fight: { round: 2, turn: "Bear", order: ["Bear"], who: [] }, tags: [{ kind: "condition", text: "Prone", on: { hero: "Bear" } }], counters: {} };

test("a new table starts with no rolls waiting and no fight", () => {
  expect(initialState.pendingRolls).toEqual([]);
  expect(initialState.board).toBeNull();
  expect(tableState.pendingRolls).toEqual([]);
  expect(tableState.board).toBeNull();
});

test("the evening snapshot brings the waiting rolls and the board", () => {
  const s = applyServer(initialState, { ...evening, pendingRolls: [aRoll("r1", 1)], board: aBoard } as ServerMsg);
  expect(s.pendingRolls.map((r) => r.id)).toEqual(["r1"]);
  expect(s.board).toEqual(aBoard);
  // An older Table without them: nothing waits, no fight.
  const later = applyServer(s, evening);
  expect(later.pendingRolls).toEqual([]);
  expect(later.board).toBeNull();
});

test("pendingRolls and board messages replace what is shown", () => {
  let s = applyServer(tableState, { type: "pendingRolls", rolls: [aRoll("r1", 1), aRoll("r2", 2)] });
  expect(s.pendingRolls).toHaveLength(2);
  s = applyServer(s, { type: "pendingRolls", rolls: [] });
  expect(s.pendingRolls).toEqual([]);
  s = applyServer(s, { type: "board", board: aBoard });
  expect(s.board).toEqual(aBoard);
  // Back to the start page: the old evening's rolls and fight go.
  s = applyServer(applyServer(s, { type: "pendingRolls", rolls: [aRoll("r1", 1)] }), campaignsMsg);
  expect(s.pendingRolls).toEqual([]);
  expect(s.board).toBeNull();
});

test("a GM roll arrives as a chat item", () => {
  const gmRoll = { ...aRoll("g1", 1), laneId: null, who: "GM", kind: "gm" as const, label: "Chief attacks Bear" };
  const s = applyServer(tableState, { type: "notice", item: { kind: "roll", id: "g1", roll: gmRoll } });
  expect(s.chat.at(-1)).toEqual({ kind: "roll", id: "g1", roll: gmRoll });
});

test("a player with only rolls is in the round; Everyone never is on rolls alone", () => {
  const s = applyServer(tableState, { type: "pendingRolls", rolls: [aRoll("r1", 2), { ...aRoll("r0", 0), laneId: 0 }] });
  expect(roundEntries(s)).toEqual([{ laneId: 2, label: "Wolf", text: "" }]);
  const typed = setRoundText(s, 1, "I cleave.");
  expect(roundEntries(typed)).toEqual([
    { laneId: 1, label: "Bear", text: "I cleave." },
    { laneId: 2, label: "Wolf", text: "" },
  ]);
});

test("rolls alone can be sent, but not while the GM is busy", () => {
  const s = applyServer(tableState, { type: "pendingRolls", rolls: [aRoll("r1", 1)] });
  expect(canSend(s)).toBe(true);
  expect(canSend(applyServer(s, { type: "busy", busy: true }))).toBe(false);
});

test("clearSent copes with a rolls-only entry and keeps text typed since", () => {
  let s = setRoundText(tableState, 2, "I duck");
  expect(clearSent(s, [{ laneId: 1, label: "Bear", text: "" }]).round).toEqual({ 1: "", 2: "I duck" });
  s = setRoundText(s, 1, "new words");
  expect(clearSent(s, [{ laneId: 1, label: "Bear", text: "" }]).round[1]).toBe("new words");
});

test("sagas outside the campaigns folder are kept for the start page as long as the server names them", () => {
  const strays = { sagas: ["Left Behind"], moveTo: "C:\\Project\\Campaigns" };
  let s = applyServer(initialState, { ...campaignsMsg, strays });
  expect(s.strays).toEqual(strays);
  // The next list without them (the folder was moved): the line goes.
  s = applyServer(s, campaignsMsg);
  expect(s.strays).toBeNull();
});

test("the line about stray sagas says which, where to move them, and that backups still hold them", () => {
  const one = straysText({ sagas: ["Left Behind"], moveTo: "C:\\Project\\Campaigns" });
  expect(one).toContain("A campaign lies outside the campaigns folder and is not shown here: Left Behind.");
  expect(one).toContain("move that folder into C:\\Project\\Campaigns");
  expect(one).toContain("it is still part of every backup");
  const two = straysText({ sagas: ["Left Behind", "Ice and Iron"], moveTo: "C:\\Project\\Campaigns" });
  expect(two).toContain("Campaigns lie outside the campaigns folder and are not shown here: Left Behind, Ice and Iron.");
  expect(two).toContain("move those folders into");
});

test("a stray folder with the name of a saga in the campaigns folder is never advised to be moved in on top", () => {
  const moveTo = "C:\\Project\\Campaigns";
  const copy = straysText({ sagas: ["Ice and Iron"], moveTo, taken: ["ice and iron"] });
  expect(copy).toContain("A second folder named Ice and Iron lies outside the campaigns folder");
  expect(copy).toContain("Do not move the other folder in on top");
  expect(copy).not.toContain("To play it");
  // One of each: the saga that can simply be moved, and the second folder that must not be.
  const both = straysText({ sagas: ["Ice and Iron", "Left Behind"], moveTo, taken: ["Ice and Iron"] });
  expect(both).toContain("A campaign lies outside the campaigns folder and is not shown here: Left Behind.");
  expect(both).toContain("A second folder named Ice and Iron lies");
  expect(both.indexOf("Left Behind")).toBeLessThan(both.indexOf("A second folder"));
});
