// The fight overview and the heroes' numbers on screen. Pure logic, no DOM.
import type { Board, Foe, Stat } from "../shared/protocol.ts";

/** The conditions offered by the "+ Condition" list. Anything else can be typed with "Other…". */
export const CONDITIONS = ["Stunned", "Prone", "Poisoned", "Bleeding", "Grappled", "Blinded", "Frightened", "Disarmed", "Unconscious"];

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A hero's conditions (they live outside the fight); the name is matched ignoring case. */
export function conditionsOf(board: Board | null, heroName: string | null): string[] {
  if (!board || !heroName) return [];
  const key = Object.keys(board.heroConditions ?? {}).find((k) => same(k, heroName));
  return key ? board.heroConditions[key] ?? [] : [];
}

/** True while a fight is on and it is this fighter's turn (ignoring case). */
export function isTurnOf(board: Board | null, name: string | null): boolean {
  const turn = board?.fight?.turn;
  return !!turn && !!name && same(turn, name);
}

/** "Bear's turn", "Goblins' turn", or "" when nobody's turn is set. */
export function turnText(turn: string | null): string {
  const name = turn?.trim() ?? "";
  if (!name) return "";
  return /s$/i.test(name) ? `${name}' turn` : `${name}'s turn`;
}

/** Rabble with nobody left standing, or a tough or villain at 0 Lifeblood or less. */
export function isDown(f: Foe): boolean {
  if (f.kind === "rabble") return typeof f.count === "number" && f.count <= 0;
  return !!f.lifeblood && f.lifeblood.current <= 0;
}

function standing(f: Foe): string {
  if (f.kind === "rabble") return `${f.count ?? 0}/${f.start ?? f.count ?? 0}`;
  return f.lifeblood ? `${f.lifeblood.current}/${f.lifeblood.max}` : "";
}

/** "Goblins · 4 of 5 left" / "Skull-Priest · LB 6/10" / "Goblins · down". */
export function foeLine(f: Foe): string {
  if (isDown(f)) return `${f.name} · down`;
  if (f.kind === "rabble") return `${f.name} · ${f.count ?? 0} of ${f.start ?? f.count ?? 0} left`;
  return f.lifeblood ? `${f.name} · LB ${f.lifeblood.current}/${f.lifeblood.max}` : f.name;
}

/** The fight on one line, for a narrow window: "Fight · Round 2 · Bear's turn · Goblins 4/5 · Skull-Priest 6/10". */
export function stripText(board: Board): string {
  const fight = board.fight;
  if (!fight) return "";
  const parts = ["Fight", `Round ${fight.round}`];
  const turn = turnText(fight.turn);
  if (turn) parts.push(turn);
  for (const f of fight.foes) {
    const n = standing(f);
    parts.push(isDown(f) ? `${f.name} down` : n ? `${f.name} ${n}` : f.name);
  }
  return parts.join(" · ");
}

/** Whether a hero's number gets [−]/[+] buttons, and whether they can be pressed now. */
export function statButtons(stat: Stat | null, busy: boolean): { show: boolean; disabled: boolean; title: string } {
  if (!stat) return { show: false, disabled: true, title: "The GM keeps this one" };
  if (busy) return { show: true, disabled: true, title: "Wait until the GM has finished" };
  return { show: true, disabled: false, title: "" };
}

/**
 * Hero and companion conditions that no player box shows: every heroConditions name with conditions
 * that is not one of the lane heroes (ignoring case). Shown in the fight panel so they can be seen and cleared.
 */
export function conditionsWithoutLane(board: Board | null, laneHeroes: (string | null)[]): { name: string; conditions: string[] }[] {
  const laned = laneHeroes.filter((n): n is string => !!n);
  return Object.entries(board?.heroConditions ?? {})
    .filter(([name, conditions]) => conditions.length > 0 && !laned.some((n) => same(n, name)))
    .map(([name, conditions]) => ({ name, conditions }));
}

/** "Next turn ▸" is off until the GM has set an order of action, and while the GM is answering. */
export function nextTurnState(order: string[], busy: boolean): { disabled: boolean; title: string } {
  if (order.length === 0) return { disabled: true, title: "The GM has not set an order of action yet." };
  if (busy) return { disabled: true, title: "Wait until the GM has finished" };
  return { disabled: false, title: "Pass the turn to the next in order" };
}
