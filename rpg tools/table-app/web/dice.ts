// The players' dice buttons: settings, requests and how a roll is shown. Pure logic.
// The dice themselves are rolled by the Table (server), never in the window.
import type { DamageDie, RollRequest, TableRoll } from "../shared/protocol.ts";

/** What a lane's dice tray is set to: extra dice (+bonus / -penalty) and a modifier. */
export interface DiceSettings {
  extra: number;
  modifier: number;
}

export const DEFAULT_DICE: DiceSettings = { extra: 0, modifier: 0 };

export const DAMAGE_DICE: DamageDie[] = ["d3", "d6", "d6H", "d6L"];

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** One more bonus die (+1) or penalty die (-1); a bonus and a penalty cancel. From -3 to 3. */
export function stepExtra(s: DiceSettings, by: 1 | -1): DiceSettings {
  return { ...s, extra: clamp(s.extra + by, -3, 3) };
}

/** The modifier up or down by one, from -10 to 15. */
export function stepModifier(s: DiceSettings, by: 1 | -1): DiceSettings {
  return { ...s, modifier: clamp(s.modifier + by, -10, 15) };
}

export function extraLabel(extra: number): string {
  if (extra === 0) return "Normal";
  const n = Math.abs(extra);
  const kind = extra > 0 ? "bonus" : "penalty";
  return `${n} ${kind} ${n === 1 ? "die" : "dice"}`;
}

export function taskRequest(s: DiceSettings): RollRequest {
  return { kind: "task", extra: s.extra, modifier: s.modifier };
}

export function damageRequest(die: DamageDie, modifier: number): RollRequest {
  return { kind: "damage", die, modifier };
}

/** The rolls of one lane, in the order they were made. */
export function rollsFor(rolls: TableRoll[], laneId: number): TableRoll[] {
  return rolls.filter((r) => r.laneId === laneId);
}

/** Every die rolled, with the dropped ones marked. Duplicates are counted, so (5,5,2) keeping 5,5 drops the 2. */
export function diceFaces(r: TableRoll): { value: number; kept: boolean }[] {
  // Nothing dropped (a plain roll, or a d3 whose kept value is the halved d6): every die counts.
  if (r.kept.length >= r.dice.length) return r.dice.map((value) => ({ value, kept: true }));
  const left = [...r.kept];
  return r.dice.map((value) => {
    const at = left.indexOf(value);
    if (at === -1) return { value, kept: false };
    left.splice(at, 1);
    return { value, kept: true };
  });
}

export function naturalText(n: 12 | 2 | undefined): string | null {
  if (n === 12) return "Natural 12 – always succeeds";
  if (n === 2) return "Natural 2 – always fails";
  return null;
}

/** "+2", "−1" (a true minus sign), "+0". */
export function signed(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`;
}
