// Tags only the Game Master gives, that start with a count and are gone when it is used up (Fate's boosts).
// Tried with the made-up game, with such a kind added: an "opening".
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { applyClick, applyGmFight, describeBoard, emptyBoard, type GmFightCall } from "../server/table/fightBoard.ts";
import { sceneSchema, type Board, type FightClick, type SceneDef } from "../shared/scene.ts";
import { tagsWithoutLane } from "../web/fight.ts";

const TALES_PACK = path.join(import.meta.dirname, "fixtures", "packs", "tales");
function scene(change: (scene: any) => void = () => {}): unknown {
  const s = JSON.parse(fs.readFileSync(path.join(TALES_PACK, "system.json"), "utf8")).scene;
  s.tags.push({ id: "opening", name: "Opening", plural: "openings", length: 40, per: 3, owners: ["scene", "fighter"], on: "openings_on", off: "openings_off", text: "opening", counts: { name: "uses", arg: "opening_uses", max: 2, start: 1, gone: true }, gmGives: true });
  change(s);
  return s;
}
const parsed = sceneSchema.safeParse(scene());
if (!parsed.success) throw new Error(parsed.error.issues.map((i) => i.message).join("; "));
const S: SceneDef = parsed.data;
const names = ["Mirela", "Tobin"];
const opening = S.tags.find((k) => k.id === "opening")!;

function gm(board: Board, args: unknown): Board {
  const r = applyGmFight(S, board, { op: "update", args } as GmFightCall, names);
  if (!r.ok) throw new Error(r.error);
  return r.board;
}
const click = (board: Board, c: unknown) => applyClick(S, board, c as FightClick, names);
const openings = (b: Board) => b.tags.filter((t) => t.kind === "opening").map((t) => `${t.text} ${t.count ?? 0}`);

test("a pack cannot start a tag above its highest count", () => {
  const r = sceneSchema.safeParse(scene((s) => (s.tags.at(-1).counts.start = 3)));
  expect(r.success ? "" : r.error.issues.map((i) => i.message).join("; ")).toContain("starts above its highest count");
});

test("a new one has its starting count unless the Game Master names another", () => {
  let b = gm(emptyBoard(S), { openings_on: [{ who: "Mirela", opening: "Off Balance" }, { scene: true, opening: "Smoke", count: 2 }] });
  expect(openings(b)).toEqual(["Off Balance 1", "Smoke 2"]);
  // Put on again, it keeps what is left.
  b = gm(b, { opening_uses: [{ scene: true, opening: "Smoke", by: -1 }] });
  b = gm(b, { openings_on: [{ scene: true, opening: "Smoke" }] });
  expect(openings(b)).toEqual(["Off Balance 1", "Smoke 1"]);
  const r = applyGmFight(S, b, { op: "update", args: { openings_on: [{ scene: true, opening: "Dust", count: 0 }] } } as GmFightCall, names);
  expect(r.ok ? "" : r.error).toContain("take it off instead");
});

test("used up, it is taken off: by the Game Master's count and by a player's click", () => {
  let b = gm(emptyBoard(S), { openings_on: [{ who: "Mirela", opening: "Off Balance" }, { scene: true, opening: "Smoke", count: 2 }] });
  b = gm(b, { opening_uses: [{ who: "Mirela", opening: "Off Balance", by: -1 }] });
  expect(openings(b)).toEqual(["Smoke 2"]);
  let r = click(b, { op: "tagCount", kind: "opening", target: { scene: true }, text: "Smoke", delta: -1 });
  expect(r.ok && openings(r.board)).toEqual(["Smoke 1"]);
  r = click(r.ok ? r.board : b, { op: "tagCount", kind: "opening", target: { scene: true }, text: "Smoke", delta: -1 });
  expect(r.ok && openings(r.board)).toEqual([]);
  expect(r.ok && r.untold.map((u) => `${u.label}: ${u.from} to ${u.to}`)).toEqual(["Smoke (scene) uses: 1 to 0"]);
});

test("a player cannot add one, and can take one off", () => {
  const b = gm(emptyBoard(S), { openings_on: [{ scene: true, opening: "Smoke" }] });
  const add = click(b, { op: "tag", kind: "opening", target: { scene: true }, text: "Mine", on: true });
  expect(add.ok ? "" : add.error).toBe("Only the Game Master gives an opening.");
  const off = click(b, { op: "tag", kind: "opening", target: { scene: true }, text: "Smoke", on: false });
  expect(off.ok && openings(off.board)).toEqual([]);
});

test("the Game Master reads the kind beside one that is not of the game's first kind", () => {
  const b = gm(emptyBoard(S), { openings_on: [{ who: "Mirela", opening: "Off Balance" }], marks_on: [{ who: "Mirela", mark: "Dazed" }] });
  expect(describeBoard(S, b)).toContain("Mirela Dazed, Off Balance [opening] ×1");
});

test("no row is offered for a character who has none", () => {
  const b = gm(emptyBoard(S), { openings_on: [{ who: "Mirela", opening: "Off Balance" }] });
  const fight = applyGmFight(S, b, { op: "start", args: { others: [{ name: "Rats", kind: S.kinds[0].id, heads: 3 }], scores: [{ who: "Mirela", score: 5 }, { who: "Tobin", score: 4 }, { who: "Rats", score: 2 }] } } as GmFightCall, names);
  if (!fight.ok) throw new Error(fight.error);
  expect(tagsWithoutLane(fight.board, opening, ["Mirela", "Tobin"], names).map((r) => r.name)).toEqual(["Mirela"]);
});

test("the review's cases: a player cannot add a use; a new opponent's own get the starting count; gone needs a start", () => {
  const b = gm(emptyBoard(S), { openings_on: [{ scene: true, opening: "Smoke" }] });
  const more = click(b, { op: "tagCount", kind: "opening", target: { scene: true }, text: "Smoke", delta: 1 });
  expect(more.ok ? "" : more.error).toBe("Only the Game Master gives an opening.");
  const withStart = sceneSchema.parse(scene((s) => (s.tags.at(-1).start = "openings")));
  const r = applyGmFight(withStart, emptyBoard(withStart), { op: "start", args: { others: [{ name: "Rats", kind: withStart.kinds[0].id, heads: 3, openings: ["Cornered"] }], scores: [{ who: "Mirela", score: 5 }, { who: "Tobin", score: 4 }, { who: "Rats", score: 2 }] } } as GmFightCall, names);
  if (!r.ok) throw new Error(r.error);
  expect(r.board.tags.filter((t) => t.kind === "opening").map((t) => [t.text, t.count])).toEqual([["Cornered", 1]]);
  const noStart = sceneSchema.safeParse(scene((s) => delete s.tags.at(-1).counts.start));
  expect(noStart.success ? "" : noStart.error.issues.map((i) => i.message).join("; ")).toContain("needs a count to start with");
});
