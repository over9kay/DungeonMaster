// The players' dice buttons: settings, requests and how a roll is shown. Pure logic.
// The dice themselves are rolled by the Table (server), never in the window.
import { COMBAT_ROLLS, type DamageDie, type Hero, type RollRequest, type SheetValue, type TableRoll } from "../shared/protocol.ts";
import { ratingValues } from "../shared/sheet.ts";

/** What a lane's dice tray is set to: extra dice (+bonus / -penalty), a modifier and the sheet value it came from. */
export interface DiceSettings {
  extra: number;
  modifier: number;
  /** The sheet values chosen for the modifier (Strength + Melee), or null. The player may still step the modifier. */
  use: SheetPick | null;
}

export const DEFAULT_DICE: DiceSettings = { extra: 0, modifier: 0, use: null };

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

/** Which sheet values a roll uses: an attribute plus a combat ability or a career (as RollRequest's sheet). */
export interface SheetPick {
  attribute: string;
  with: string;
}

/** One quick choice from the hero's sheet: Strength + Melee and its sum. */
export interface SheetChoice extends SheetPick {
  value: number;
  /** When the pair is only for some moments ("brawling, grappling or an all-power blow"). */
  note?: string;
}

/** "Strength + Melee" */
export function choiceName(p: SheetPick): string {
  return `${p.attribute} + ${p.with}`;
}

const valueOf = (list: SheetValue[] | undefined, name: string) => list?.find((v) => v.name === name)?.value;

/** The combat rolls the hero's sheet allows, paired as the GM skill pairs them (COMBAT_ROLLS; Defence is not rolled). */
export function combatChoices(hero: Hero | null): SheetChoice[] {
  const out: SheetChoice[] = [];
  for (const pair of COMBAT_ROLLS) {
    const a = valueOf(ratingValues(hero?.ratings, "attributes"), pair.attribute);
    const c = valueOf(ratingValues(hero?.ratings, "combat"), pair.ability);
    if (a === undefined || c === undefined) continue;
    out.push({ attribute: pair.attribute, with: pair.ability, value: a + c, ...(pair.note ? { note: pair.note } : {}) });
  }
  return out;
}

/** Any attribute with any career, for a roll outside a fight ("Mind + Hunter"); null when the sheet lacks either. */
export function careerChoice(hero: Hero | null, attribute: string, career: string): SheetChoice | null {
  const a = valueOf(ratingValues(hero?.ratings, "attributes"), attribute);
  const c = valueOf(ratingValues(hero?.ratings, "careers"), career);
  if (a === undefined || c === undefined) return null;
  return { attribute, with: career, value: a + c };
}

/** A sheet value sets the modifier (kept inside -10..15) and names it; the extra dice stay. */
export function chooseSheetValue(s: DiceSettings, choice: SheetChoice): DiceSettings {
  return { ...s, modifier: clamp(choice.value, -10, 15), use: { attribute: choice.attribute, with: choice.with } };
}

/** "Strength + Melee, 1 bonus die, +6"; without a sheet value: "Normal, +0". */
export function rollSummary(s: DiceSettings): string {
  const parts: string[] = [];
  if (s.use) parts.push(choiceName(s.use));
  if (s.extra !== 0 || !s.use) parts.push(extraLabel(s.extra));
  parts.push(signed(s.modifier));
  return parts.join(", ");
}

/** All a window ever shows of a roll the GM made in secret. */
export const secretRollText = "The GM rolled in secret";

export function extraLabel(extra: number): string {
  if (extra === 0) return "Normal";
  const n = Math.abs(extra);
  const kind = extra > 0 ? "bonus" : "penalty";
  return `${n} ${kind} ${n === 1 ? "die" : "dice"}`;
}

export function taskRequest(s: DiceSettings): RollRequest {
  if (s.use) return { kind: "task", extra: s.extra, modifier: s.modifier, sheet: { attribute: s.use.attribute, with: s.use.with } };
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

/**
 * Whether a lane's waiting rolls left because the round was sent (true), not because this window took
 * them back with ✕ (dropped). Only then does the tray go back to a plain roll.
 */
export function roundTookRolls(before: string[], now: string[], dropped: Set<string>): boolean {
  const still = new Set(now);
  return before.some((id) => !still.has(id) && !dropped.has(id));
}
