// The scene of a made-up game that uses every part a pack can describe (tests\fixtures\packs\tales): kinds of
// opponents with a head count, a pool, boxes, several tracks or none; allies and fighters that belong to a player;
// zones; an order by score with passes; two kinds of tags, one with counts that the Game Master may hide; counters,
// one kept by the Game Master. First the board alone, then the whole Table with a fake Game Master.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { z } from "zod";
import { applyClick, applyGmFight, describeBoard, describeStaying, emptyBoard, forPlayers, loadBoard, saveBoard, type GmFightCall } from "../server/table/fightBoard.ts";
import type { GmSession } from "../server/gm/gm.ts";
import { loadPack } from "../server/systems/registry.ts";
import { Table } from "../server/table.ts";
import { makeTableToolServer } from "../server/tools/tableTools.ts";
import { sceneSchema, scenePage, type Board, type FightClick, type SceneDef } from "../shared/scene.ts";
import { nextStep, stripText, foeLine, zonesOf, tagsWithoutLane } from "../web/fight.ts";
import { FakeGm, gms, last, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";
import { TALES_PARTY } from "./helpers/talesSheet.ts";

const TALES_PACK = path.join(import.meta.dirname, "fixtures", "packs", "tales");
const pack = loadPack(TALES_PACK);
if (!pack.ok) throw new Error(pack.problem);
const S: SceneDef = pack.pack.system.scene!;
const PAGE = scenePage(S);
const names = ["Mirela", "Tobin"];

function gm(board: Board, op: GmFightCall["op"], args: unknown): Board {
  const r = applyGmFight(S, board, { op, args } as GmFightCall, names);
  if (!r.ok) throw new Error(r.error);
  return r.board;
}
const refused = (board: Board, op: GmFightCall["op"], args: unknown): string => {
  const r = applyGmFight(S, board, { op, args } as GmFightCall, names);
  return r.ok ? "(it was done)" : r.error;
};
function click(board: Board, c: FightClick) {
  const r = applyClick(S, board, c, names);
  if (!r.ok) throw new Error(r.error);
  return r;
}

const OTHERS = [
  { name: "Gate Crowd", kind: "crowd", heads: 6, zone: "Gate" },
  { name: "Warden", kind: "named", grit: 12, strain: 3, marks: ["Shaken"] },
  { name: "Sweeper", kind: "drone", grit: 5, side: "owned", owner: "tobin", zone: "Yard" },
  { name: "Old Ferryman", kind: "named", grit: 8, strain: 2, side: "ally" },
  { name: "Signal Box", kind: "thing" },
];
const SCORES = [
  { who: "Mirela", score: 14 },
  { who: "Warden", score: 22 },
  { who: "Tobin", score: 9 },
  { who: "Gate Crowd", score: 5 },
];
const clash = () => gm(emptyBoard(S), "start", { others: OTHERS, scores: SCORES });

// ---------- the board alone ----------

test("a clash starts with every kind of other: counted, with a pool and boxes, a player's own, an ally, and one with nothing", () => {
  const b = clash();
  expect(b.fight!.who).toEqual([
    { id: "gate-crowd", name: "Gate Crowd", kind: "crowd", zone: "Gate", tracks: { heads: { current: 6, max: 6 } } },
    { id: "warden", name: "Warden", kind: "named", tracks: { grit: { current: 12, max: 12 }, strain: { current: 0, max: 3 } } },
    { id: "sweeper", name: "Sweeper", kind: "drone", side: "owned", owner: "Tobin", zone: "Yard", tracks: { grit: { current: 5, max: 5 } } },
    { id: "old-ferryman", name: "Old Ferryman", kind: "named", side: "ally", tracks: { grit: { current: 8, max: 8 }, strain: { current: 0, max: 2 } } },
    { id: "signal-box", name: "Signal Box", kind: "thing", tracks: {} },
  ]);
  expect(b.tags).toEqual([{ kind: "mark", text: "Shaken", on: { fighter: "warden" } }]);
  // The highest score acts first.
  expect(b.fight).toMatchObject({ round: 1, pass: 1, turn: "Warden", order: [], acted: [], first: null });
  expect(describeBoard(S, b)).toBe(
    "Clash, round 1, pass 1, turn: Warden. Tempo: Warden 22, Mirela 14, Tobin 9, Gate Crowd 5. " +
      "Gate Crowd [in Gate] 6 of 6 standing; Warden Grit 12/12, Strain 0/3 (Shaken); Sweeper [Tobin's, in Yard] Grit 5/5; Old Ferryman [ally] Grit 8/8, Strain 0/2; Signal Box. The Watch 0 (kept from the players).",
  );
});

test("what a new other needs is said in the pack's words", () => {
  const b = emptyBoard(S);
  expect(refused(b, "start", { others: [{ name: "Mob", kind: "crowd" }] })).toBe("Mob are crowd: give heads, how many of them there are (1 to 20).");
  expect(refused(b, "start", { others: [{ name: "Warden", kind: "named", grit: 5 }] })).toBe("Warden is a named: give strain (1 to 6).");
  expect(refused(b, "start", { others: [{ name: "Warden", kind: "boss", grit: 5 }] })).toBe("Warden: kind must be crowd, named, drone or thing.");
  expect(refused(b, "start", { others: [{ name: "Sweeper", kind: "drone", grit: 5, side: "owned", owner: "Nobody" }] })).toBe("Sweeper: an owned other needs owner, the name of a hero or companion (Mirela, Tobin).");
  expect(refused(b, "start", { others: [{ name: "Sweeper", kind: "drone", grit: 5, side: "neutral" }] })).toBe("Sweeper: side must be opponent, ally or owned.");
  expect(refused(b, "start", { others: [] })).toBe("A clash needs at least one other.");
  expect(refused(b, "update", { hurt: [{ other: "Warden", amount: 1 }] })).toBe(
    "No clash is on screen, so only marks on heroes and companions, features and the scene's counters can change now. Start a clash with start_fight before you change: hurt.",
  );
});

test("each track changes with its own words: heads fall, a pool goes down, boxes fill up", () => {
  let b = clash();
  b = gm(b, "update", { drop: [{ other: "Gate Crowd", count: 2 }], hurt: [{ other: "Warden", amount: 5 }], strain: [{ other: "warden", amount: 2 }] });
  expect(b.fight!.who[0].tracks.heads).toEqual({ current: 4, max: 6 });
  expect(b.fight!.who[1].tracks).toEqual({ grit: { current: 7, max: 12 }, strain: { current: 2, max: 3 } });
  b = gm(b, "update", { rally: [{ other: "Gate Crowd", count: 9 }], mend: [{ other: "Warden", amount: 1 }], ease: [{ other: "Warden", amount: 1 }] });
  // More can join a group than it started with (up to the track's most, 20).
  expect(b.fight!.who[0].tracks.heads).toEqual({ current: 13, max: 13 });
  expect(gm(b, "update", { rally: [{ other: "Gate Crowd", count: 20 }] }).fight!.who[0].tracks.heads).toEqual({ current: 20, max: 20 });
  expect(b.fight!.who[1].tracks).toEqual({ grit: { current: 8, max: 12 }, strain: { current: 1, max: 3 } });
  // Full boxes take a fighter out, as an empty pool does.
  b = gm(b, "update", { strain: [{ other: "Warden", amount: 5 }] });
  expect(describeBoard(S, b)).toContain("Warden down (Shaken)");
  expect(foeLine(PAGE, b.fight!.who[1])).toBe("Warden · down");
  expect(foeLine(PAGE, b.fight!.who[3])).toBe("Old Ferryman · GR 8/8 · ST 0/2");
  expect(foeLine(PAGE, b.fight!.who[4])).toBe("Signal Box");
  // A word for a track the fighter does not have is refused with the word that fits.
  expect(refused(b, "update", { hurt: [{ other: "Gate Crowd", amount: 1 }] })).toBe("Nothing was changed. Gate Crowd are crowd, counted as a group: use drop for those taken out.");
  expect(refused(b, "update", { drop: [{ other: "Sweeper", count: 1 }] })).toBe("Nothing was changed. Sweeper is a drone: use hurt for their Grit.");
  expect(refused(b, "update", { hurt: [{ other: "Signal Box", amount: 1 }] })).toBe("Nothing was changed. Signal Box is a thing and has no Grit.");
  // The players' clicks, one step each.
  const r = click(b, { op: "track", id: "old-ferryman", track: "strain", delta: 1 });
  expect(r.board.fight!.who[3].tracks.strain.current).toBe(1);
  expect(r.untold).toEqual([{ key: "foe:old-ferryman:strain", label: "Old Ferryman Strain", from: "0/2", to: "1/2", kind: "change" }]);
  expect(applyClick(S, b, { op: "track", id: "sweeper", track: "strain", delta: 1 }, names)).toEqual({ ok: false, error: "Not a click." });
});

test("the order by score: the highest acts, then the next; a pass ends, scores drop, and those at zero stay listed", () => {
  let b = clash();
  const turns: (string | null)[] = [b.fight!.turn];
  for (let i = 0; i < 4; i++) {
    b = gm(b, "update", { next_turn: true });
    turns.push(b.fight!.turn);
  }
  expect(turns).toEqual(["Warden", "Mirela", "Tobin", "Gate Crowd", null]);
  expect(describeBoard(S, b)).toContain("Tempo: Warden 22 (acted), Mirela 14 (acted), Tobin 9 (acted), Gate Crowd 5 (acted). The pass is over: next_pass.");
  expect(nextStep(PAGE, b.fight!, false)).toMatchObject({ op: "nextPass", label: "Next pass ▸", disabled: false });
  b = gm(b, "update", { next_pass: true });
  expect(b.fight).toMatchObject({ pass: 2, turn: "Warden", acted: [] });
  expect(b.fight!.scores).toEqual([
    { name: "Mirela", score: 4 },
    { name: "Warden", score: 12 },
    { name: "Tobin", score: 0 },
    { name: "Gate Crowd", score: 0 },
  ]);
  b = gm(b, "update", { next_turn: true });
  b = gm(b, "update", { next_turn: true });
  // Nobody is left above the pack's drop: the round is over.
  expect(b.fight!.turn).toBeNull();
  b = gm(b, "update", { next_pass: true });
  b = gm(b, "update", { next_turn: true });
  b = gm(b, "update", { next_turn: true });
  expect(describeBoard(S, b)).toContain("The round is over: new_round, then scores.");
  expect(nextStep(PAGE, b.fight!, false)).toMatchObject({ op: "newRound", label: "New round ▸" });
  // A new round: everyone at zero and still listed; the new scores come with it, and the highest acts.
  b = gm(b, "update", { new_round: true, scores: [{ who: "Tobin", score: 30 }, { who: "Warden", score: 11 }] });
  expect(b.fight).toMatchObject({ round: 2, pass: 1, turn: "Tobin" });
  expect(b.fight!.scores!.map((x) => `${x.name} ${x.score}`)).toEqual(["Mirela 0", "Gate Crowd 0", "Tobin 30", "Warden 11"]);
});

test("a score can change at any moment, someone can go first whatever the scores, and one who leaves is out of the order", () => {
  let b = clash();
  b = gm(b, "update", { score_changes: [{ who: "tobin", by: 20 }, { who: "Warden", by: -5 }], first: "Gate Crowd" });
  expect(describeBoard(S, b)).toContain("Tempo: Gate Crowd 5 (goes first), Tobin 29, Warden 17, Mirela 14.");
  // The turn stays where it was: only a new pass or next_turn moves it.
  expect(b.fight!.turn).toBe("Warden");
  b = gm(b, "update", { next_turn: true });
  expect(b.fight!.turn).toBe("Gate Crowd");
  b = gm(b, "update", { remove_others: ["Gate Crowd"] });
  expect(b.fight).toMatchObject({ turn: "Tobin", first: null });
  expect(b.fight!.scores!.map((x) => x.name)).toEqual(["Mirela", "Warden", "Tobin"]);
  expect(refused(b, "update", { score_changes: [{ who: "Sweeper", by: 1 }] })).toBe('Nothing was changed. "Sweeper" has no score yet; give it with scores.');
  expect(refused(b, "update", { scores: [{ who: "Sweeper", score: 41 }] })).toBe("Nothing was changed. score is a whole number from 0 to 40.");
  expect(refused(b, "update", { order: ["Mirela"] })).toBe("(it was done)");
  expect(b.fight!.order).toEqual([]);
  // The players' own steps.
  const up = click(b, { op: "score", name: "mirela", delta: 1 });
  expect(up.untold).toEqual([{ key: "score:mirela", label: "Mirela Tempo", from: "14", to: "15", kind: "change" }]);
  const next = click(b, { op: "nextTurn" });
  expect(next.untold).toEqual([{ key: "turn", label: "Turn", from: "Tobin", to: "Mirela", kind: "change" }]);
  expect(applyClick(S, emptyBoard(S), { op: "nextPass" }, names)).toEqual({ ok: false, error: "There is no clash on screen." });
});

test("zones: everyone can stand somewhere, heroes too, and a zone can be left", () => {
  let b = clash();
  b = gm(b, "update", { zones: [{ who: "mirela", zone: "Roof" }, { who: "Warden", zone: "Gate" }, { who: "Gate Crowd", zone: "" }] });
  expect(b.fight!.zones).toEqual({ Mirela: "Roof" });
  expect(b.fight!.who.map((f) => f.zone ?? null)).toEqual([null, "Gate", "Yard", null, null]);
  expect(zonesOf(b)).toEqual(["Gate", "Yard", "Roof"]);
  expect(describeBoard(S, b)).toContain("Heroes: Mirela [in Roof].");
  expect(refused(b, "update", { zones: [{ who: "Nobody", zone: "Roof" }] })).toBe("Nothing was changed. Nobody called \"Nobody\" is known. Known are: Gate Crowd, Warden, Sweeper, Old Ferryman, Signal Box, Mirela, Tobin.");
});

test("two kinds of tags: marks on fighters only, features on the scene, a zone or a fighter, with counts and hidden ones", () => {
  let b = clash();
  b = gm(b, "update", {
    marks_on: [{ who: "tobin", mark: "Pinned" }],
    features_on: [{ feature: "Fog off the river", count: 2 }, { zone: "Gate", feature: "Rusted shut" }, { who: "Warden", feature: "Knows the tunnels", hidden: true }, { feature: "The floor is wired", hidden: true }],
  });
  expect(b.tags).toEqual([
    { kind: "mark", text: "Shaken", on: { fighter: "warden" } },
    { kind: "mark", text: "Pinned", on: { hero: "Tobin" } },
    { kind: "feature", text: "Fog off the river", on: null, count: 2 },
    { kind: "feature", text: "Rusted shut", on: { zone: "Gate" } },
    { kind: "feature", text: "Knows the tunnels", on: { fighter: "warden" }, hidden: true },
    { kind: "feature", text: "The floor is wired", on: null, hidden: true },
  ]);
  expect(describeBoard(S, b)).toContain("Warden Grit 12/12, Strain 0/3 (Shaken, Knows the tunnels [feature] (hidden));");
  expect(describeBoard(S, b)).toContain("Heroes: Tobin Pinned. Scene: Fog off the river ×2, The floor is wired (hidden). Zone Gate: Rusted shut.");
  // A count changes by steps; at nothing it is simply gone.
  b = gm(b, "update", { feature_uses: [{ feature: "fog off the river", by: -1 }] });
  expect(b.tags[2].count).toBe(1);
  b = gm(b, "update", { feature_uses: [{ feature: "Fog off the river", by: -3 }], features_on: [{ who: "Warden", feature: "Knows the tunnels", hidden: false }] });
  expect(b.tags[2]).toEqual({ kind: "feature", text: "Fog off the river", on: null });
  expect(b.tags[4]).toEqual({ kind: "feature", text: "Knows the tunnels", on: { fighter: "warden" } });
  // What a kind does not have is refused.
  expect(refused(b, "update", { marks_on: [{ mark: "Dazed" }] })).toContain('Nobody called "" is known.');
  expect(refused(b, "update", { marks_on: [{ who: "Tobin", mark: "Dazed", count: 1 }] })).toBe("Nothing was changed. Mark: these have no count.");
  expect(refused(b, "update", { marks_on: [{ who: "Tobin", mark: "Dazed", hidden: true }] })).toBe("Nothing was changed. Mark: these cannot be hidden.");
  expect(refused(b, "update", { marks_on: [{ who: "Tobin", mark: "A mark far too long to be one" }] })).toBe("Nothing was changed. A mark is a short word or two (at most 20 letters).");
  expect(refused(b, "update", { marks_on: ["a", "b", "c"].map((mark) => ({ who: "Tobin", mark })) })).toBe("Nothing was changed. Tobin already has 3 marks; take one off first.");
  expect(refused(b, "update", { feature_uses: [{ feature: "Nothing like it", by: 1 }] })).toBe('Nothing was changed. The scene has no feature "Nothing like it".');
  expect(refused(b, "update", { features_on: [{ feature: "x".repeat(61) }] })).toBe("Nothing was changed. A feature is a short phrase (at most 60 letters).");
  // The players put on and take off what they can see, and count a feature's free uses.
  const on = click(b, { op: "tag", kind: "feature", target: { zone: "Yard" }, text: "Slick with oil", on: true });
  expect(on.untold).toEqual([{ key: 'tag:feature:{"zone":"Yard"}:slick with oil', label: 'Feature "Slick with oil" (zone Yard)', from: "off", to: "on", kind: "change" }]);
  const mark = click(b, { op: "tag", kind: "mark", target: { hero: "mirela" }, text: "Dazed", on: true });
  expect(mark.untold).toEqual([{ key: "cond:Mirela:dazed", label: "Mirela", from: "off", to: "on", kind: "condition" }]);
  const used = click(b, { op: "tagCount", kind: "feature", target: { scene: true }, text: "Fog off the river", delta: 1 });
  expect(used.untold).toEqual([{ key: "tagcount:feature:null:fog off the river", label: "Fog off the river (scene) free uses", from: "0", to: "1", kind: "change" }]);
  expect(applyClick(S, b, { op: "tag", kind: "mark", target: { scene: true }, text: "Dazed", on: true }, names)).toEqual({ ok: false, error: "Not a click." });
});

test("what the Game Master keeps from the players never leaves for a window, and their clicks cannot touch it", () => {
  let b = clash();
  b = gm(b, "update", { features_on: [{ feature: "The floor is wired", hidden: true }, { feature: "Fog off the river" }], counters: [{ counter: "watch", by: 7 }, { counter: "alarm", to: 2 }] });
  const shown = forPlayers(b, S);
  expect(JSON.stringify(shown)).not.toContain("wired");
  expect(shown.counters).toEqual({ alarm: 2 });
  expect(shown.tags.map((t) => t.text)).toEqual(["Shaken", "Fog off the river"]);
  // The file and the Game Master have everything.
  expect(b.counters).toEqual({ alarm: 2, watch: 7 });
  expect(describeBoard(S, b)).toContain("Alarm 2. The Watch 7 (kept from the players).");
  // For a player the hidden words are not there. Taking them off changes nothing; putting them on puts the player's
  // own beside the hidden one, as with any other words, so a guess is never answered.
  const off = click(b, { op: "tag", kind: "feature", target: { scene: true }, text: "the floor is wired", on: false });
  expect(off.board).toEqual(b);
  expect(off.untold).toEqual([]);
  const guess = click(b, { op: "tag", kind: "feature", target: { scene: true }, text: "the floor is wired", on: true });
  expect(forPlayers(guess.board, S).tags.map((t) => t.text)).toEqual(["Shaken", "Fog off the river", "the floor is wired"]);
  expect(guess.board.tags.filter((t) => t.hidden).map((t) => t.text)).toEqual(["The floor is wired"]);
  // The player takes their own off again: the hidden one is untouched. Both are kept in the file.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-hidden-"));
  saveBoard(dir, guess.board);
  expect(loadBoard(dir, S).tags).toEqual(guess.board.tags);
  fs.rmSync(dir, { recursive: true, force: true });
  expect(click(guess.board, { op: "tag", kind: "feature", target: { scene: true }, text: "The floor is wired", on: false }).board).toEqual(b);
  // Shown by the Game Master, the hidden one takes the place of the player's.
  const shownNow = gm(guess.board, "update", { features_on: [{ feature: "The floor is wired", hidden: false }] });
  expect(shownNow.tags.filter((t) => t.kind === "feature").map((t) => t.text)).toEqual(["The floor is wired", "Fog off the river"]);
  // Hidden ones do not count against what a player may put on, and no refusal tells how many there are.
  let full = gm(b, "update", { features_on: [1, 2, 3].map((n) => ({ feature: `Secret ${n}`, hidden: true })) });
  expect(full.tags.filter((t) => t.kind === "feature" && t.on === null)).toHaveLength(5);
  for (const text of ["Mud", "Smoke", "Ice", "Dust"]) full = click(full, { op: "tag", kind: "feature", target: { scene: true }, text, on: true }).board;
  expect(applyClick(S, full, { op: "tag", kind: "feature", target: { scene: true }, text: "Rain", on: true }, names)).toEqual({ ok: false, error: "The scene already has 5 features; take one off first." });
  expect(forPlayers(full, S).tags.filter((t) => t.kind === "feature")).toHaveLength(5);
  expect(applyClick(S, b, { op: "tagCount", kind: "feature", target: { scene: true }, text: "The floor is wired", delta: 1 }, names)).toEqual({ ok: false, error: "That is not on the screen any more." });
  expect(applyClick(S, b, { op: "counter", id: "watch", delta: 1 }, names)).toEqual({ ok: false, error: "Not a click." });
  // The players' own counter.
  expect(click(b, { op: "counter", id: "alarm", delta: 1 }).untold).toEqual([{ key: "counter:alarm", label: "Alarm", from: "2", to: "3", kind: "change" }]);
  // Revealed, the Game Master's counter is shown, still not clickable; hidden again, it is gone.
  b = gm(b, "update", { counters: [{ counter: "watch", reveal: true }] });
  expect(forPlayers(b, S).counters).toEqual({ alarm: 2, watch: 7 });
  expect(applyClick(S, b, { op: "counter", id: "watch", delta: 1 }, names)).toEqual({ ok: false, error: "Not a click." });
  b = gm(b, "update", { counters: [{ counter: "watch", reveal: false, by: 1 }] });
  expect(forPlayers(b, S).counters).toEqual({ alarm: 2 });
  expect(b.counters.watch).toBe(8);
  expect(refused(b, "update", { counters: [{ counter: "alarm", to: 7 }] })).toBe("Nothing was changed. Alarm: to is a whole number from 0 to 6.");
  expect(refused(b, "update", { counters: [{ counter: "alarm", reveal: true }] })).toBe("Nothing was changed. Alarm is always shown.");
  expect(refused(b, "update", { counters: [{ counter: "doom", by: 1 }] })).toBe("Nothing was changed. counter must be alarm or watch.");
});

test("tags belong to the scene: when the clash ends, those on the others go and the rest stays, until cleared", () => {
  let b = clash();
  b = gm(b, "update", { marks_on: [{ who: "Mirela", mark: "Dazed" }], features_on: [{ feature: "Fog off the river", count: 1 }, { zone: "Gate", feature: "Rusted shut" }, { who: "Warden", feature: "Knows the tunnels" }], counters: [{ counter: "alarm", by: 3 }] });
  b = gm(b, "end", {});
  expect(b.fight).toBeNull();
  expect(b.tags.map((t) => t.text)).toEqual(["Dazed", "Fog off the river", "Rusted shut"]);
  expect(describeBoard(S, b)).toBe("No clash on screen. Heroes: Mirela Dazed. Scene: Fog off the river ×1. Zone Gate: Rusted shut. Alarm 3.");
  expect(describeStaying(S, b)).toBe("Mirela Dazed; Scene: Fog off the river ×1; Zone Gate: Rusted shut; Alarm 3");
  // Without a clash the scene can still change.
  b = gm(b, "update", { features_off: [{ zone: "gate", feature: "rusted shut" }], counters: [{ counter: "alarm", by: -1 }], marks_on: [{ who: "Tobin", mark: "Pinned" }] });
  expect(b.tags.map((t) => t.text)).toEqual(["Dazed", "Fog off the river", "Pinned"]);
  expect(tagsWithoutLane(b, PAGE.tags[0], ["Mirela"], names).map((r) => r.name)).toEqual(["Tobin"]);
  // A new clash keeps what lies on the scene; the pack's clearing word takes it all off.
  b = gm(b, "start", { others: [{ name: "Signal Box", kind: "thing" }] });
  expect(b.tags).toHaveLength(3);
  b = gm(b, "end", { clear_scene: true });
  expect(b).toEqual({ format: 2, fight: null, tags: [], counters: { alarm: 2, watch: 0 } });
  expect(describeStaying(S, b)).toBe("Alarm 2");
  expect(describeStaying(S, emptyBoard(S))).toBeNull();
});

test("the board survives its file, and a file with something wrong in it is set aside", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-fight-"));
  let b = clash();
  b = gm(b, "update", { features_on: [{ feature: "The floor is wired", hidden: true, count: 3 }], zones: [{ who: "Mirela", zone: "Roof" }], counters: [{ counter: "watch", by: 4, reveal: true }], first: "Tobin", next_turn: true });
  saveBoard(dir, b);
  expect(loadBoard(dir, S)).toEqual(b);
  // A tag on a fighter who is not there is dropped; the rest is kept.
  const raw = JSON.parse(fs.readFileSync(path.join(dir, "fight.json"), "utf8"));
  raw.tags.push({ kind: "mark", text: "Dazed", on: { fighter: "nobody" } });
  fs.writeFileSync(path.join(dir, "fight.json"), JSON.stringify(raw));
  expect(loadBoard(dir, S)).toEqual(b);
  // A kind the pack does not have: not this game's board.
  raw.fight.who[0].kind = "rabble";
  fs.writeFileSync(path.join(dir, "fight.json"), JSON.stringify(raw));
  expect(loadBoard(dir, S)).toEqual(emptyBoard(S));
  expect(fs.readdirSync(dir).some((f) => f.startsWith("fight.broken-"))).toBe(true);
  // A game without scenes leaves the file alone.
  saveBoard(dir, b);
  expect(loadBoard(dir, null)).toEqual({ format: 2, fight: null, tags: [], counters: {} });
  expect(fs.existsSync(path.join(dir, "fight.json"))).toBe(true);
});

test("the strip of a narrow window sums the clash up in the pack's words", () => {
  const b = gm(clash(), "update", { drop: [{ other: "Gate Crowd", count: 6 }] });
  expect(stripText(PAGE, b)).toBe("Clash · Round 1 · Warden's turn · Gate Crowd down · Warden 12/12 0/3 · Sweeper 5/5 · Old Ferryman 8/8 0/2 · Signal Box");
});

// ---------- the Game Master's tools ----------

test("the fight tools are made from the pack: its words for the others, its tracks, tags, scores, zones and counters", () => {
  const tools = (makeTableToolServer({ sceneDef: S, fight: async () => ({ ok: true, text: "" }) }) as any).instance._registeredTools;
  const schema = (name: string) => z.toJSONSchema(typeof tools[name].inputSchema?.safeParse === "function" ? tools[name].inputSchema : z.object(tools[name].inputSchema)) as any;
  expect(tools.start_fight.description).toBe(S.gm.start);
  expect(tools.update_fight.description).toBe(S.gm.update);
  expect(tools.end_fight.description).toBe(S.gm.end);
  expect(Object.keys(schema("start_fight").properties)).toEqual(["others", "scores", "first", "turn"]);
  const one = schema("start_fight").properties.others.items;
  expect(Object.keys(one.properties)).toEqual(["name", "kind", "heads", "grit", "strain", "marks", "side", "owner", "zone"]);
  expect(one.properties.kind.enum).toEqual(["crowd", "named", "drone", "thing"]);
  expect(one.properties.strain).toMatchObject({ maximum: 6, description: "Named ones: how many Strain boxes" });
  expect(Object.keys(schema("update_fight").properties)).toEqual([
    "add_others", "drop", "rally", "hurt", "mend", "strain", "ease", "remove_others", "marks_on", "marks_off", "features_on", "features_off", "feature_uses",
    "scores", "first", "score_changes", "turn", "next_turn", "next_pass", "new_round", "round", "zones", "counters",
  ]);
  const update = schema("update_fight").properties;
  expect(update.drop.items.properties).toMatchObject({ other: { type: "string" }, count: { maximum: 20 } });
  expect(update.hurt.items.properties).toMatchObject({ other: { type: "string" }, amount: { maximum: 30 } });
  expect(update.marks_on.items.required).toEqual(["who", "mark"]);
  expect(Object.keys(update.features_on.items.properties)).toEqual(["who", "zone", "feature", "count", "hidden"]);
  expect(update.features_on.items.required).toEqual(["feature"]);
  expect(update.counters.description).toBe("The scene's counters. alarm: Alarm; watch: The Watch (only you see it)");
  expect(Object.keys(schema("end_fight").properties)).toEqual(["clear_scene"]);
  // A game without scenes has no fight tools.
  expect(Object.keys((makeTableToolServer({ fight: async () => ({ ok: true, text: "" }) }) as any).instance._registeredTools)).toEqual(["roll_dice", "set_sound"]);
});

// ---------- what a pack may say ----------

test("a scene that does not fit together is refused when the pack is read", () => {
  const raw = JSON.parse(fs.readFileSync(path.join(TALES_PACK, "system.json"), "utf8")).scene;
  const issue = (change: (s: any) => void): string => {
    const s = structuredClone(raw);
    change(s);
    const r = sceneSchema.safeParse(s);
    return r.success ? "(it was taken)" : r.error.issues[0].message;
  };
  expect(issue(() => {})).toBe("(it was taken)");
  expect(issue((s) => s.kinds[0].tracks.push("armour"))).toBe('names the track "armour", which the scene does not have');
  expect(issue((s) => s.kinds.splice(1, 1))).toBe('no kind has the track "strain"');
  expect(issue((s) => (s.tracks[1].id = "heads"))).toBe('"heads" is the id of two tracks');
  expect(issue((s) => (s.kinds[1].id = "crowd"))).toBe('"crowd" is the id of two kinds');
  expect(issue((s) => (s.tags[1].id = "mark"))).toBe('"mark" is the id of two kinds of tags');
  expect(issue((s) => (s.counters[1].id = "alarm"))).toBe('"alarm" is the id of two counters');
  expect(issue((s) => delete s.zones)).toBe("a tag can lie on a zone, but the scene has no zones");
  expect(issue((s) => (s.counters[0].start = 9))).toBe('"alarm" starts outside its lowest and highest number');
  // Two settings of the tools with one name would hide each other.
  expect(issue((s) => (s.tracks[1].changes[0].arg = "drop"))).toBe('the tool word "drop" is used twice');
  expect(issue((s) => (s.tags[0].on = "zones"))).toBe('the tool word "zones" is used twice');
  expect(issue((s) => (s.gm.clear = "next_turn"))).toBe('the tool word "next_turn" is used twice');
  expect(issue((s) => (s.tracks[0].arg = "kind"))).toBe('the tool word "kind" is used twice');
  expect(issue((s) => (s.tags[1].text = "zone"))).toBe('the tool word "zone" is used twice');
  expect(issue((s) => (s.words.many = "bad guys"))).toBe("must be one word in small letters");
});

// ---------- the whole Table ----------

beforeEach(() => {
  resetTable();
  fs.writeFileSync(path.join(root, SAGA, "party.md"), TALES_PARTY);
  fs.writeFileSync(path.join(root, SAGA, "campaign.json"), '{ "system": "tales" }');
});

function talesTable() {
  const systemsDir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-systems-"));
  fs.cpSync(SYSTEMS_DIR, systemsDir, { recursive: true });
  fs.cpSync(TALES_PACK, path.join(systemsDir, "tales"), { recursive: true });
  return new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => {
      const g = new FakeGm(opts);
      gms.push(g);
      return g as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    gmSkill: () => ({ from: "core", text: "# Game Master\n\nRun the game the pack describes." }),
  });
}
const kids = () => start({ heroes: ["Mirela", "Tobin"], newPlayers: [] });
const fightFile = () => path.join(root, SAGA, "fight.json");

test("on the Table: the page is told the scene without the tools' words, and nothing hidden is ever sent to it", async () => {
  const table = talesTable();
  await table.handle(kids());
  const evening = last("evening")!;
  expect(evening.sceneDef).toEqual(PAGE);
  expect(JSON.stringify(evening.sceneDef)).not.toContain("Takes the clash off");
  expect(evening.board).toEqual({ format: 2, fight: null, tags: [], counters: { alarm: 0 } });
  const fight = gms[0].opts.fight!;
  expect((await fight({ op: "start", args: { others: OTHERS, scores: SCORES } })).ok).toBe(true);
  const said = await fight({ op: "update", args: { features_on: [{ feature: "SENTINEL under the floor", hidden: true }, { zone: "Gate", feature: "Rusted shut", count: 1 }], counters: [{ counter: "watch", by: 9 }] } });
  expect(said.text).toContain("SENTINEL under the floor (hidden)");
  expect(said.text).toContain("The Watch 9 (kept from the players)");
  await table.handle({ type: "fightClick", click: { op: "tagCount", kind: "feature", target: { zone: "Gate" }, text: "Rusted shut", delta: -1 } });
  await table.handle({ type: "fightClick", click: { op: "tag", kind: "feature", target: { scene: true }, text: "SENTINEL under the floor", on: false } });
  await table.handle({ type: "fightClick", click: { op: "counter", id: "watch", delta: 1 } });
  await table.handle({ type: "fightClick", click: { op: "nextTurn" } });
  // The file has it all; no message to a window and no snapshot of a new window has the hidden words or the kept number.
  const file = JSON.parse(fs.readFileSync(fightFile(), "utf8"));
  expect(file.tags.map((t: { text: string }) => t.text)).toContain("SENTINEL under the floor");
  expect(file.counters.watch).toBe(9);
  const out = JSON.stringify(sent) + JSON.stringify(table.snapshot());
  expect(out).not.toContain("SENTINEL");
  expect(out).not.toContain('"watch":9');
  expect(last("board")!.board.fight!.turn).toBe("Mirela");
  expect(last("board")!.board.tags).toEqual([{ kind: "mark", text: "Shaken", on: { fighter: "warden" } }, { kind: "feature", text: "Rusted shut", on: { zone: "Gate" } }]);
  // The Game Master is told what the players clicked, with the next round.
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I run for the roof." }] });
  expect(gms[0].sent.at(-1)).toContain('Rusted shut (zone Gate) free uses 1 → 0; Turn Warden → Mirela');
  expect(gms[0].sent.at(-1)).not.toContain("SENTINEL");
});

test("on the Table: a new evening takes the clash off and keeps what lies on the scene; the Game Master is told what stayed", async () => {
  const table = talesTable();
  await table.handle(kids());
  const fight = gms[0].opts.fight!;
  await fight({ op: "start", args: { others: OTHERS, scores: SCORES } });
  await fight({ op: "update", args: { marks_on: [{ who: "Mirela", mark: "Dazed" }], features_on: [{ feature: "Fog off the river" }], counters: [{ counter: "alarm", by: 2 }] } });
  const later = talesTable();
  await later.handle(kids());
  expect(last("evening")!.board).toEqual({
    format: 2,
    fight: null,
    tags: [{ kind: "mark", text: "Dazed", on: { hero: "Mirela" } }, { kind: "feature", text: "Fog off the river", on: null }],
    counters: { alarm: 2 },
  });
  expect(gms.at(-1)!.sent[0]).toContain("Conditions still on screen from before: Mirela Dazed; Scene: Fog off the river; Alarm 2.");
});

test("a round that has just begun waits for its scores: it cannot be begun twice", () => {
  let b = gm(emptyBoard(S), "start", { others: [{ name: "Warden", kind: "named", grit: 12, strain: 3 }], scores: [{ who: "Mirela", score: 4 }, { who: "Warden", score: 6 }] });
  b = gm(b, "update", { next_turn: true });
  b = gm(b, "update", { next_turn: true });
  expect(b.fight!.turn).toBeNull();
  b = click(b, { op: "newRound" }).board;
  expect(b.fight).toMatchObject({ round: 2, pass: 1, turn: null });
  expect(describeBoard(S, b)).toContain("A new round: give scores.");
  expect(nextStep(PAGE, b.fight!, false)).toMatchObject({ op: "newRound", disabled: true, title: "A new round: the GM gives everyone's Tempo" });
  expect(applyClick(S, b, { op: "newRound" }, names)).toEqual({ ok: false, error: "The GM has not given this round's Tempo yet." });
  // The scores come, and the round runs.
  b = gm(b, "update", { scores: [{ who: "Mirela", score: 8 }, { who: "Warden", score: 3 }] });
  expect(b.fight).toMatchObject({ round: 2, turn: "Mirela" });
  expect(nextStep(PAGE, b.fight!, false)).toMatchObject({ op: "nextTurn", disabled: false });
});

test("by score, a step that already moves the turn is not followed by next_turn in the same call", () => {
  const two = () => gm(emptyBoard(S), "start", { others: [{ name: "Warden", kind: "named", grit: 12, strain: 3 }, { name: "Thug", kind: "drone", grit: 4 }], scores: [{ who: "Warden", score: 22 }, { who: "Mirela", score: 14 }, { who: "Thug", score: 12 }] });
  // New scores with next_turn: the highest acts, and has not acted yet.
  let b = gm(emptyBoard(S), "start", { others: [{ name: "Warden", kind: "named", grit: 12, strain: 3 }] });
  b = gm(b, "update", { scores: [{ who: "Tobin", score: 10 }, { who: "Warden", score: 8 }], next_turn: true });
  expect(b.fight).toMatchObject({ turn: "Tobin", acted: [] });
  // The turn-holder leaves: the turn is on the next one.
  b = gm(two(), "update", { remove_others: ["Warden"], next_turn: true });
  expect(b.fight).toMatchObject({ turn: "Mirela", acted: [] });
  // A new pass.
  b = two();
  for (let i = 0; i < 3; i++) b = gm(b, "update", { next_turn: true });
  expect(b.fight!.turn).toBeNull();
  b = gm(b, "update", { next_pass: true, next_turn: true });
  expect(b.fight).toMatchObject({ pass: 2, turn: "Warden", acted: [] });
});

test("a round the players began is not begun again by the Game Master, and removing the last one above zero does not look like a new round", () => {
  let b = gm(emptyBoard(S), "start", { others: [{ name: "Warden", kind: "named", grit: 12, strain: 3 }], scores: [{ who: "Warden", score: 6 }, { who: "Mirela", score: 4 }] });
  b = gm(b, "update", { next_turn: true });
  b = gm(b, "update", { next_turn: true });
  b = click(b, { op: "newRound" }).board;
  expect(b.fight).toMatchObject({ round: 2, fresh: true });
  // The file keeps that the round waits.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-fresh-"));
  saveBoard(dir, b);
  expect(loadBoard(dir, S).fight).toMatchObject({ round: 2, fresh: true });
  fs.rmSync(dir, { recursive: true, force: true });
  b = gm(b, "update", { new_round: true, scores: [{ who: "Mirela", score: 9 }, { who: "Warden", score: 9 }] });
  expect(b.fight).toMatchObject({ round: 2, pass: 1, turn: "Mirela" });
  expect(b.fight!.fresh).toBeUndefined();
  // Equal scores act as they were given this time, not as in the first round.
  expect(describeBoard(S, b)).toContain("Tempo: Mirela 9, Warden 9.");

  // The only one above zero leaves in the first pass: the round is over, not waiting for scores.
  let c = gm(emptyBoard(S), "start", { others: [{ name: "Warden", kind: "named", grit: 12, strain: 3 }], scores: [{ who: "Warden", score: 12 }, { who: "Mirela", score: 0 }] });
  c = gm(c, "update", { remove_others: ["Warden"] });
  expect(c.fight!.turn).toBeNull();
  expect(describeBoard(S, c)).toContain("The round is over: new_round, then scores.");
  expect(nextStep(PAGE, c.fight!, false)).toMatchObject({ op: "newRound", disabled: false });
});

test("a score is only for someone in the scene, under the name they are known by", () => {
  let b = clash();
  expect(refused(b, "update", { scores: [{ who: "Wardn", score: 7 }] })).toBe('Nothing was changed. Nobody called "Wardn" is known. Known are: Gate Crowd, Warden, Sweeper, Old Ferryman, Signal Box, Mirela, Tobin.');
  b = gm(b, "update", { scores: [{ who: "warden", score: 7 }, { who: "TOBIN", score: 3 }] });
  expect(b.fight!.scores!.map((x) => x.name)).toEqual(["Mirela", "Gate Crowd", "Warden", "Tobin"]);
  // Who has left the party is out of the order at the next scores.
  const r = applyGmFight(S, b, { op: "update", args: { scores: [{ who: "Warden", score: 8 }] } }, ["Mirela"]);
  expect(r.ok && r.board.fight!.scores!.map((x) => x.name)).toEqual(["Mirela", "Gate Crowd", "Warden"]);
});

test("a pack's words that would break the tools are refused, and each counter answers to its own id", () => {
  const raw = JSON.parse(fs.readFileSync(path.join(TALES_PACK, "system.json"), "utf8")).scene;
  const problem = (change: (s: any) => void): string => {
    const s = structuredClone(raw);
    change(s);
    const r = sceneSchema.safeParse(s);
    return r.success ? "(accepted)" : r.error.issues.map((i) => i.message).join(" | ");
  };
  expect(problem(() => {})).toBe("(accepted)");
  expect(problem((s) => (s.words = { title: "Clash", one: "count", many: "counts" }))).toContain("count");
  expect(problem((s) => (s.words = { title: "Clash", one: "amount", many: "amounts" }))).toContain("amount");
  expect(problem((s) => (s.tracks[1].changes[0].arg = "constructor"))).toContain("cannot use");
  expect(problem((s) => { s.tracks[0].id = "valueOf"; s.kinds[0].tracks = ["valueOf"]; })).toContain("cannot use");
  // A counter whose name is another's id.
  const twin: SceneDef = { ...S, counters: [{ id: "doom", name: "Alarm", max: 6 }, { id: "alarm", name: "Bell", max: 6 }] };
  const r = applyGmFight(twin, emptyBoard(twin), { op: "update", args: { counters: [{ counter: "alarm", by: 2 }] } }, names);
  expect(r.ok && r.board.counters).toEqual({ doom: 0, alarm: 2 });
});

test("a file anyone could have edited: tags where their kind cannot lie are dropped, an old file under this game gets an empty order, a tag on someone gone can be taken off", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-file-"));
  const file = path.join(dir, "fight.json");
  fs.writeFileSync(file, JSON.stringify({ format: 2, fight: null, tags: [{ kind: "mark", text: "Dazed", on: null }, { kind: "mark", text: "Dazed", on: { zone: "Gate" } }, { kind: "mark", text: "Pinned", on: { hero: "Gone" } }, { kind: "feature", text: "Fog", on: null }], counters: {} }));
  let b = loadBoard(dir, S);
  expect(b.tags).toEqual([{ kind: "mark", text: "Pinned", on: { hero: "Gone" } }, { kind: "feature", text: "Fog", on: null }]);
  // Gone is not in the party any more; the mark can still be taken off, by a click and by the Game Master.
  expect(click(b, { op: "tag", kind: "mark", target: { hero: "gone" }, text: "Pinned", on: false }).board.tags).toHaveLength(1);
  expect(applyClick(S, b, { op: "tag", kind: "mark", target: { hero: "gone" }, text: "Dazed", on: true }, names)).toEqual({ ok: false, error: "That fighter is not on the screen." });
  expect(gm(b, "update", { marks_off: [{ who: "Gone", mark: "Pinned" }] }).tags).toHaveLength(1);
  // A file without a format number, under a game whose order is by score.
  fs.writeFileSync(file, JSON.stringify({ fight: { round: 1, turn: null, order: [], foes: [{ id: "x", name: "X", kind: "thing", conditions: [] }] }, heroConditions: {} }));
  b = loadBoard(dir, S);
  expect(b.fight).toMatchObject({ scores: [], pass: 1, acted: [] });
  expect(gm(b, "update", { scores: [{ who: "X", score: 5 }] }).fight!.turn).toBe("X");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a round that waits for its scores stops waiting as soon as it runs, whoever gave the score", () => {
  let b = gm(emptyBoard(S), "start", { others: [{ name: "Warden", kind: "named", grit: 12, strain: 3 }], scores: [{ who: "Warden", score: 6 }, { who: "Mirela", score: 4 }] });
  b = gm(b, "update", { next_turn: true });
  b = gm(b, "update", { next_turn: true });
  b = click(b, { op: "newRound" }).board;
  expect(nextStep(PAGE, b.fight!, false)).toMatchObject({ op: "newRound", disabled: true });
  // A player gives a score by clicking, and the round is played to its end.
  b = click(b, { op: "score", name: "Mirela", delta: 1 }).board;
  expect(nextStep(PAGE, b.fight!, false)).toMatchObject({ op: "nextTurn", disabled: false });
  b = click(b, { op: "nextTurn" }).board;
  expect(b.fight!.turn).toBe("Mirela");
  b = click(b, { op: "nextTurn" }).board;
  expect(b.fight).toMatchObject({ round: 2, turn: null, acted: ["Mirela"] });
  // The round is over, not waiting: the button works, and so does the Game Master's new_round.
  expect(nextStep(PAGE, b.fight!, false)).toMatchObject({ op: "newRound", disabled: false });
  expect(describeBoard(S, b)).toContain("The round is over: new_round, then scores.");
  const byGm = gm(b, "update", { new_round: true, scores: [{ who: "Warden", score: 5 }] });
  expect(byGm.fight).toMatchObject({ round: 3, pass: 1, turn: "Warden", acted: [] });
  const byClick = click(b, { op: "newRound" }).board;
  expect(byClick.fight).toMatchObject({ round: 3, fresh: true, acted: [] });
});
