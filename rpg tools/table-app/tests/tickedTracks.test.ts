// Boxes that are ticked one by one on an opponent, each with its number (a track of the kind "ticked"; Fate's stress
// and consequences). Tried with the made-up game, with two such tracks added: Stress (1, 2, 3, 4) and Harm (2, 4, 6).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { applyClick, applyGmFight, describeBoard, emptyBoard, loadBoard, saveBoard, type GmFightCall } from "../server/table/fightBoard.ts";
import { boxLabel, isTicked, scenePage, sceneSchema, tickedText, type Board, type FightClick, type SceneDef } from "../shared/scene.ts";
import { foeLine, stripText } from "../web/fight.ts";

const TALES_PACK = path.join(import.meta.dirname, "fixtures", "packs", "tales");
const talesScene = () => JSON.parse(fs.readFileSync(path.join(TALES_PACK, "system.json"), "utf8")).scene;

function tickedScene(change: (scene: any) => void = () => {}): unknown {
  const scene = talesScene();
  scene.tracks.push(
    { id: "stress", name: "Stress", short: "S", kind: "ticked", max: 4, says: "Rivals: how many stress boxes", changes: [{ arg: "stress_on", by: 1, says: "A stress box ticked" }, { arg: "stress_off", by: -1 }] },
    { id: "harm", name: "Harm", kind: "ticked", max: 3, values: [2, 4, 6], says: "Rivals: how many harm boxes", changes: [{ arg: "harm_on", by: 1 }, { arg: "harm_off", by: -1 }] },
  );
  scene.kinds.push({ id: "rival", tracks: ["stress", "harm"] });
  change(scene);
  return scene;
}
const parsed = sceneSchema.safeParse(tickedScene());
if (!parsed.success) throw new Error(parsed.error.issues.map((i) => i.message).join("; "));
const S: SceneDef = parsed.data;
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
const begin = () => gm(emptyBoard(S), "start", { others: [{ name: "Duchess", kind: "rival", stress: 3, harm: 2 }], scores: [{ who: "Mirela", score: 5 }, { who: "Tobin", score: 4 }, { who: "Duchess", score: 9 }] });
const duchess = (b: Board) => b.fight!.who.find((f) => f.name === "Duchess")!;

test("the pack's boxes are checked when it is read", () => {
  const problem = (change: (scene: any) => void) => {
    const r = sceneSchema.safeParse(tickedScene(change));
    return r.success ? "(it was read)" : r.error.issues.map((i) => i.message).join("; ");
  };
  const track = (scene: any, id: string) => scene.tracks.find((t: any) => t.id === id);
  expect(problem((s) => (track(s, "stress").max = 13))).toContain('"stress" has boxes that are ticked one by one: at most 12 of them');
  expect(problem((s) => (track(s, "grit").values = [1, 2]))).toContain('"grit" has numbers for its boxes, but only boxes ticked one by one carry numbers');
  expect(problem((s) => (track(s, "harm").values = [2, 4]))).toContain('"harm" needs one number for each of its 3 boxes');
  expect(problem((s) => (s.words.one = "box"))).not.toBe("(it was read)");
});

test("an opponent starts with empty boxes; the Game Master ticks and clears them by their place", () => {
  let b = begin();
  expect(duchess(b).tracks).toEqual({ stress: { current: 0, max: 3 }, harm: { current: 0, max: 2 } });
  expect(describeBoard(S, b)).toContain("Duchess Stress [ ][ ][ ], Harm 2[ ] 4[ ]");

  b = gm(b, "update", { stress_on: [{ other: "Duchess", box: 2 }], harm_on: [{ other: "Duchess", box: 1 }] });
  expect(describeBoard(S, b)).toContain("Duchess Stress [ ][x][ ], Harm 2[x] 4[ ]");
  // Ticking a ticked box changes nothing; all boxes ticked does not take anyone out.
  b = gm(b, "update", { stress_on: [{ other: "Duchess", box: 2 }] });
  b = gm(b, "update", { stress_on: [{ other: "Duchess", box: 1 }] });
  b = gm(b, "update", { stress_on: [{ other: "Duchess", box: 3 }] });
  expect(describeBoard(S, b)).toContain("Duchess Stress [x][x][x], Harm 2[x] 4[ ]");
  expect(describeBoard(S, b)).not.toContain("Duchess down");
  b = gm(b, "update", { stress_off: [{ other: "Duchess", box: 1 }, { other: "Duchess", box: 3 }] });
  expect(describeBoard(S, b)).toContain("Duchess Stress [ ][x][ ], Harm 2[x] 4[ ]");

  // She has three stress boxes, though the game allows four.
  expect(refused(b, "update", { stress_on: [{ other: "Duchess", box: 4 }] })).toContain("Duchess has 3 boxes of Stress: stress_on box is 1 to 3.");
  expect(refused(b, "update", { stress_on: [{ other: "Duchess", box: 5 }] })).toContain("stress_on box is a whole number from 1 to 4.");
  expect(refused(b, "update", { stress_on: [{ other: "Duchess", amount: 1 }] })).not.toBe("(it was done)");
});

test("a player ticks and clears one box with a click", () => {
  let b = begin();
  const id = duchess(b).id;
  const click = (c: FightClick) => applyClick(S, b, c, names);
  const r = click({ op: "track", id, track: "harm", delta: 1, box: 1 });
  if (!r.ok) throw new Error(r.error);
  b = r.board;
  expect(isTicked(duchess(b).tracks.harm, 1)).toBe(true);
  expect(isTicked(duchess(b).tracks.harm, 0)).toBe(false);
  // The Game Master is told with the next round.
  expect(r.untold).toEqual([{ key: `foe:${id}:harm`, label: "Duchess Harm", from: "2[ ] 4[ ]", to: "2[ ] 4[x]", kind: "change" }]);
  const back = click({ op: "track", id, track: "harm", delta: -1, box: 1 });
  if (!back.ok) throw new Error(back.error);
  expect(duchess(back.board).tracks.harm.current).toBe(0);

  // Which box must be said for these boxes, must be one she has, and must not be said for anything else.
  expect(click({ op: "track", id, track: "harm", delta: 1 })).toEqual({ ok: false, error: "Not a click." });
  expect(click({ op: "track", id, track: "harm", delta: 1, box: 2 })).toEqual({ ok: false, error: "Not a click." });
  expect(click({ op: "track", id, track: "harm", delta: 1, box: -1 })).toEqual({ ok: false, error: "Not a click." });
  let w = gm(emptyBoard(S), "start", { others: [{ name: "Warden", kind: "named", grit: 12, strain: 3 }], scores: [{ who: "Mirela", score: 5 }, { who: "Tobin", score: 4 }, { who: "Warden", score: 9 }] });
  expect(applyClick(S, w, { op: "track", id: w.fight!.who[0].id, track: "strain", delta: 1, box: 0 }, names)).toEqual({ ok: false, error: "Not a click." });
});

test("the boxes are kept with the evening and read again; a file with more ticks than boxes is not believed", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ticked-"));
  let b = gm(begin(), "update", { stress_on: [{ other: "Duchess", box: 3 }] });
  saveBoard(dir, b);
  expect(duchess(loadBoard(dir, S)).tracks.stress).toEqual({ current: 4, max: 3 });
  const file = fs.readdirSync(dir).map((f) => path.join(dir, f))[0];
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace('"current":4', '"current":8').replace('"current": 4', '"current": 8'));
  expect(loadBoard(dir, S).fight).toBeNull();
});

test("what the window shows: the numbers on the boxes, the boxes beside the name and in the strip", () => {
  const b = gm(begin(), "update", { harm_on: [{ other: "Duchess", box: 2 }] });
  const d = duchess(b);
  expect(boxLabel(S.tracks.find((t) => t.id === "harm"), 1)).toBe(4);
  expect(boxLabel(S.tracks.find((t) => t.id === "stress"), 1)).toBe(2);
  expect(tickedText(S.tracks.find((t) => t.id === "harm"), d.tracks.harm)).toBe("2[ ] 4[x]");
  expect(foeLine(scenePage(S), d)).toBe("Duchess");
  expect(stripText(scenePage(S), b)).toContain("S [ ][ ][ ] Harm 2[ ] 4[x]");
});
