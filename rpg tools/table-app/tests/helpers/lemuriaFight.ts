// Lemuria's fight as it was before fights became scenes of the pack: the board with `foes` and `heroConditions`, the
// GM's calls and the players' clicks in their old shape. The tests written for that fight still speak this way; here
// each call is carried out by today's code with the scene of Lemuria's pack, and the answer is put back into the old
// shape. So those tests hold today's code to what Lemuria's fight did.
import * as real from "../../server/table/fightBoard.ts";
import type { GmFightCall } from "../../server/table/fightBoard.ts";
import type { Board, FightClick, SceneDef } from "../../shared/scene.ts";
import type { Untold } from "../../server/table/untold.ts";
import { BOL } from "./tableHelpers.ts";

export const LEMURIA_SCENE: SceneDef = BOL.system.scene!;
export const FIGHT_FILE = real.FIGHT_FILE;
export type { GmFightCall };

export interface OldFoe {
  id: string;
  name: string;
  kind: string;
  count?: number;
  start?: number;
  lifeblood?: { current: number; max: number };
  conditions: string[];
}
export interface OldBoard {
  fight: { round: number; turn: string | null; order: string[]; foes: OldFoe[] } | null;
  heroConditions: Record<string, string[]>;
}
export type OldClick =
  | { op: "foeLifeblood"; foeId: string; delta: 1 | -1 }
  | { op: "rabble"; foeId: string; delta: 1 | -1 }
  | { op: "condition"; target: { foeId: string } | { hero: string }; condition: string; on: boolean }
  | { op: "nextTurn" };

export function asOld(b: Board): OldBoard {
  const heroConditions: Record<string, string[]> = {};
  for (const t of b.tags) if (t.on && "hero" in t.on) (heroConditions[t.on.hero] ??= []).push(t.text);
  if (!b.fight) return { fight: null, heroConditions };
  const foes = b.fight.who.map((f): OldFoe => {
    const conditions = b.tags.filter((t) => t.on && "fighter" in t.on && t.on.fighter === f.id).map((t) => t.text);
    if (f.tracks.count) return { id: f.id, name: f.name, kind: f.kind, count: f.tracks.count.current, start: f.tracks.count.max, conditions };
    return { id: f.id, name: f.name, kind: f.kind, lifeblood: { ...f.tracks.lifeblood }, conditions };
  });
  return { fight: { round: b.fight.round, turn: b.fight.turn, order: b.fight.order, foes }, heroConditions };
}

export function fromOld(o: OldBoard): Board {
  const b = real.emptyBoard(LEMURIA_SCENE);
  if (o.fight) {
    b.fight = {
      round: o.fight.round,
      turn: o.fight.turn,
      order: [...o.fight.order],
      who: o.fight.foes.map((f) => ({ id: f.id, name: f.name, kind: f.kind, tracks: (f.lifeblood ? { lifeblood: { ...f.lifeblood } } : { count: { current: f.count ?? 0, max: f.start ?? f.count ?? 0 } }) as Record<string, { current: number; max: number }> })),
    };
    for (const f of o.fight.foes) for (const text of f.conditions) b.tags.push({ kind: "condition", text, on: { fighter: f.id } });
  }
  for (const [hero, list] of Object.entries(o.heroConditions ?? {})) for (const text of list) b.tags.push({ kind: "condition", text, on: { hero } });
  return b;
}

export function newClick(c: unknown): FightClick {
  const o = c as any;
  if (o?.op === "foeLifeblood") return { op: "track", id: o.foeId, track: "lifeblood", delta: o.delta };
  if (o?.op === "rabble") return { op: "track", id: o.foeId, track: "count", delta: o.delta };
  if (o?.op === "condition") {
    const t = o.target;
    const target = t && typeof t === "object" ? (typeof t.foeId === "string" ? { fighter: t.foeId } : typeof t.hero === "string" ? { hero: t.hero } : t) : t;
    return { op: "tag", kind: "condition", target, text: o.condition, on: o.on };
  }
  return o;
}

export const emptyBoard = (): OldBoard => ({ fight: null, heroConditions: {} });

export function applyGmFight(board: OldBoard, call: GmFightCall, names: string[]): { ok: true; board: OldBoard } | { ok: false; error: string } {
  const r = real.applyGmFight(LEMURIA_SCENE, fromOld(board), call, names);
  return r.ok ? { ok: true, board: asOld(r.board) } : r;
}

export function applyClick(board: OldBoard, click: OldClick, names: string[]): { ok: true; board: OldBoard; untold: Untold[] } | { ok: false; error: string } {
  const r = real.applyClick(LEMURIA_SCENE, fromOld(board), newClick(click), names);
  // The key of a Lifeblood click was "foe:<id>:lb"; it now ends in the track's id.
  return r.ok ? { ok: true, board: asOld(r.board), untold: r.untold.map((u) => ({ ...u, key: u.key.replace(/^(foe:.*):lifeblood$/, "$1:lb") })) } : r;
}

export const describeBoard = (board: OldBoard): string => real.describeBoard(LEMURIA_SCENE, fromOld(board));
export const describeHeroConditions = (board: OldBoard): string | null => real.describeStaying(LEMURIA_SCENE, fromOld(board));
export const loadBoard = (dir: string): OldBoard => asOld(real.loadBoard(dir, LEMURIA_SCENE));
export const saveBoard = (dir: string, board: OldBoard): void => real.saveBoard(dir, fromOld(board));
