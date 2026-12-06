// The players' dice buttons: settings, requests and how a roll is shown. Pure logic, driven by the game's pack.
// The dice themselves are rolled by the Table (server), never in the window.
import { afterFor, extraWords, mainRoll, rollById, MAX_AFTER, type AddDef, type AfterDef, type DiceDef, type RollDef } from "../shared/dice.ts";
import type { Board, Hero, RollRequest, SheetValue, TableRoll, Tag } from "../shared/protocol.ts";
import { ratingValues } from "../shared/sheet.ts";

/**
 * What a lane's dice tray is set to for the game's main roll.
 * extra: more dice (+bonus / -penalty), for a sum that has them. modifier: the number added (a sum, fate dice), or
 * the size of a pool. use: the sheet values it came from. limit and explode: a pool's own settings.
 */
export interface DiceSettings {
  extra: number;
  modifier: number;
  /** The sheet values chosen (Strength + Melee), or null. The player may still step the number. */
  use: SheetPick | null;
  /** A pool: at most this many hits count; null for no limit. */
  limit: number | null;
  /** A pool: every die showing its highest face is rolled again. */
  explode: boolean;
}

/** A plain roll of a sum or of fate dice. (A pool starts from defaultDice.) */
export const DEFAULT_DICE: DiceSettings = { extra: 0, modifier: 0, use: null, limit: null, explode: false };

/** The tray's settings before anything is chosen: a plain roll; a pool of one die. */
export function defaultDice(def: RollDef): DiceSettings {
  return def.engine === "pool" ? { ...DEFAULT_DICE, modifier: 1 } : DEFAULT_DICE;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The range of the tray's number: the pack's modifier, or a pool's size. Null when the roll has no number to set. */
export function numberRange(def: RollDef): { min: number; max: number } | null {
  if (def.engine === "pool") return { min: 1, max: def.dice.max };
  return def.modifier ?? null;
}

/** How many extra dice either way; 0 when the roll has none. */
export const extraMax = (def: RollDef) => (def.engine === "sum" && def.extra ? def.extra.max : 0);

/** One more bonus die (+1) or penalty die (-1); a bonus and a penalty cancel. */
export function stepExtra(s: DiceSettings, by: 1 | -1, def: RollDef): DiceSettings {
  const max = extraMax(def);
  return { ...s, extra: clamp(s.extra + by, -max, max) };
}

/** The modifier (or a pool's size) up or down by one, inside the pack's range. */
export function stepModifier(s: DiceSettings, by: 1 | -1, def: RollDef): DiceSettings {
  const range = numberRange(def);
  return range ? { ...s, modifier: clamp(s.modifier + by, range.min, range.max) } : s;
}

/** A pool's limit up or down by one; below 0 there is no limit, and from no limit the first step up is 1. */
export function stepLimit(s: DiceSettings, by: 1 | -1, def: RollDef): DiceSettings {
  if (def.engine !== "pool" || !def.limit) return s;
  if (s.limit === null) return by > 0 ? { ...s, limit: 1 } : s;
  const next = s.limit + by;
  return { ...s, limit: next < 1 ? null : Math.min(next, def.limit.max) };
}

/** Which sheet values a roll uses: one name, or two that go together (as RollRequest's use). */
export interface SheetPick {
  names: string[];
}

/** One quick choice from the character's sheet: Strength + Melee and its sum. */
export interface SheetChoice extends SheetPick {
  value: number;
  /** When the pair is only for some moments ("brawling, grappling or an all-power blow"). */
  note?: string;
}

/** "Strength + Melee" */
export function choiceName(p: SheetPick): string {
  return p.names.join(" + ");
}

export const samePick = (a: SheetPick | null, b: SheetPick | null) => !!a && !!b && a.names.length === b.names.length && a.names.every((n, i) => n === b.names[i]);

const valueOf = (list: SheetValue[] | undefined, name: string) => list?.find((v) => v.name === name)?.value;

/** The pairs a roll names that this character's sheet has both values of (Lemuria: the combat rolls; Defence is not rolled). */
export function pairChoices(hero: Hero | null, add: AddDef): SheetChoice[] {
  const out: SheetChoice[] = [];
  for (const pair of add.pairs ?? []) {
    const a = valueOf(ratingValues(hero?.ratings, add.from[0]), pair.first);
    const b = valueOf(ratingValues(hero?.ratings, add.from[1]), pair.second);
    if (a === undefined || b === undefined) continue;
    out.push({ names: [pair.first, pair.second], value: a + b, ...(pair.note ? { note: pair.note } : {}) });
  }
  return out;
}

/** Any value of the first group with any of the second ("Mind + Hunter"); null when the sheet lacks either. */
export function crossChoice(hero: Hero | null, add: AddDef, first: string, second: string): SheetChoice | null {
  const a = valueOf(ratingValues(hero?.ratings, add.from[0]), first);
  const b = valueOf(ratingValues(hero?.ratings, add.from[1]), second);
  if (a === undefined || b === undefined) return null;
  return { names: [first, second], value: a + b };
}

/** One value of one group ("Fight"). */
export function singleChoices(hero: Hero | null, add: AddDef): SheetChoice[] {
  return (ratingValues(hero?.ratings, add.from[0]) ?? []).map((v) => ({ names: [v.name], value: v.value }));
}

/** A sheet value sets the number (kept inside the roll's range) and names it; the other settings stay. */
export function chooseSheetValue(s: DiceSettings, choice: SheetChoice, def: RollDef): DiceSettings {
  const range = numberRange(def);
  return { ...s, modifier: range ? clamp(choice.value, range.min, range.max) : s.modifier, use: { names: choice.names } };
}

/** "3 dice" */
const diceCount = (n: number) => `${n} ${n === 1 ? "die" : "dice"}`;

/** The tray's number as it is shown: "+6", or a pool's "9 dice". */
export function numberText(s: DiceSettings, def: RollDef): string {
  return def.engine === "pool" ? diceCount(s.modifier) : signed(s.modifier);
}

/** "Strength + Melee, 1 bonus die, +6"; without a sheet value: "Normal, +0". A pool: "Agility + Pistols, 9 dice, limit 5". */
export function rollSummary(s: DiceSettings, def: RollDef): string {
  const parts: string[] = [];
  if (s.use) parts.push(choiceName(s.use));
  if (extraMax(def) > 0 && (s.extra !== 0 || !s.use)) parts.push(extraLabel(s.extra, def));
  if (numberRange(def)) parts.push(numberText(s, def));
  if (def.engine === "pool") {
    if (s.limit !== null) parts.push(`${def.limit?.name.toLowerCase() ?? "limit"} ${s.limit}`);
    if (s.explode && def.explode) parts.push(def.explode.name);
  }
  return parts.join(", ");
}

/** Whether the tray is set to anything but a plain roll. */
export function isSet(s: DiceSettings, def: RollDef): boolean {
  const plain = defaultDice(def);
  return s.extra !== 0 || s.modifier !== plain.modifier || s.use !== null || s.limit !== null || s.explode;
}

/** What the Roll button shows of its settings: " Strength + Melee +1d +6". */
export function setText(s: DiceSettings, def: RollDef): string {
  let out = s.use ? ` ${choiceName(s.use)}` : "";
  if (s.extra !== 0) out += s.extra > 0 ? ` +${s.extra}d` : ` −${-s.extra}d`;
  if (def.engine === "pool") return `${out} ${s.modifier}d${s.limit !== null ? ` [${s.limit}]` : ""}${s.explode ? " ✱" : ""}`;
  if (s.modifier !== 0) out += ` ${signed(s.modifier)}`;
  return out;
}

/** All a window ever shows of a roll the GM made in secret. */
export const secretRollText = "The GM rolled in secret";

/** "Normal", "1 bonus die", "2 penalty dice" */
export function extraLabel(extra: number, def: RollDef): string {
  if (extra === 0 || def.engine !== "sum" || !def.extra) return "Normal";
  return extraWords(extra, def.extra);
}

/** The tray's roll: the game's main roll with the tray's settings. */
export function mainRequest(s: DiceSettings, def: RollDef): RollRequest {
  const use = s.use ? { use: s.use.names } : {};
  if (def.engine === "pool") {
    return { roll: def.id, dice: s.modifier, ...(s.limit !== null && def.limit ? { limit: s.limit } : {}), ...(s.explode && def.explode ? { explode: true } : {}), ...use };
  }
  return { roll: def.id, ...(extraMax(def) > 0 ? { extra: s.extra } : {}), ...(def.modifier ? { modifier: s.modifier } : {}), ...use };
}

/** The steps a roll has had after it was made (an invoke, a reroll), oldest first. */
export function rollSteps(r: Pick<TableRoll, "after">): { id: string; name: string; paid?: string }[] {
  const out: { id: string; name: string; paid?: string }[] = [];
  for (let s = r.after; s && out.length < MAX_AFTER; s = s.before?.after) out.unshift({ id: s.id, name: s.name, ...(s.paid !== undefined ? { paid: s.paid } : {}) });
  return out;
}

/** What a roll showed before anything was done to it, when something was: its first total, as the card writes it. */
export function firstTotal(r: TableRoll): string | null {
  if (!r.after) return null;
  let face = r.after.before;
  for (let i = 0; face?.after?.before && i < MAX_AFTER; i++) face = face.after.before;
  if (!face) return null;
  return totalText({ ...r, total: face.total });
}

/** What a player can still do to a waiting roll, by the game's pack: each follow-up as often as the pack lets it. */
export function afterChoices(r: TableRoll, dice: DiceDef | null | undefined): AfterDef[] {
  const had = rollSteps(r);
  if (had.length >= MAX_AFTER) return [];
  // A roll the GM has read takes only what the pack lets come late.
  return afterFor(dice, r.roll).filter((a) => (r.sent === undefined || a.late) && had.filter((s) => s.id === a.id).length < (a.times ?? 1));
}

/** A roll the GM has not read as it now stands: never sent, or changed since it was. Such a roll goes with the next round. */
export function isNews(r: Pick<TableRoll, "after" | "sent">): boolean {
  return r.sent === undefined || rollSteps(r).length > r.sent;
}

/** The tags on the scene that can pay for a follow-up paid from a tag's count: the ones of that kind the players see, with something left. */
export function payingTags(a: AfterDef, board: Board | null | undefined): Tag[] {
  const kind = a.pays?.tag;
  return kind === undefined ? [] : (board?.tags ?? []).filter((t) => t.kind === kind && (t.count ?? 0) > 0);
}

/** "Invoke +2: costs 1 Luck" */
export function afterTitle(a: AfterDef, trackerName: (id: string) => string | undefined): string {
  const what = a.does === "add" ? `${a.name} ${signed(a.amount ?? 0)}` : a.does === "reroll" ? `${a.name}: roll these dice again` : `${a.name}: roll the dice again that are no hits`;
  if (a.pays?.tag !== undefined) return `${what} (uses up one from something on the scene)`;
  return a.pays?.tracker !== undefined ? `${what} (costs ${a.pays.amount ?? 1} ${trackerName(a.pays.tracker) ?? "from the sheet"})` : what;
}

/** A waiting roll can be taken back unless the game's pack says rolls stand, or something was paid for it. */
export function canTakeBack(r: Pick<TableRoll, "after" | "sent">, dice: DiceDef | null | undefined): boolean {
  return dice?.takeBack !== false && r.sent === undefined && !rollSteps(r).some((s) => s.paid !== undefined);
}

/** What a pool's number is counted from: "of 9", and "of 9, limit 2" when the limit took hits away. */
export function poolUnit(r: Pick<TableRoll, "dice" | "kept" | "limit">): string {
  return `of ${r.dice.length}${r.limit !== undefined && r.kept.length > r.limit ? `, limit ${r.limit}` : ""}`;
}

/** The number the tray gives the game's other rolls: its modifier, but not a pool's size (that is no modifier). */
export function sideModifier(s: DiceSettings, main: RollDef): number {
  return main.engine === "pool" ? 0 : s.modifier;
}

/** One of the game's other rolls (a damage die), with the tray's modifier where that roll takes one. */
export function sideRequest(def: RollDef, modifier: number): RollRequest {
  if (def.engine === "pool") return { roll: def.id, dice: clamp(modifier, 1, def.dice.max) };
  const withExtra = extraMax(def) > 0 ? { extra: 0 } : {};
  return def.modifier ? { roll: def.id, ...withExtra, modifier: clamp(modifier, def.modifier.min, def.modifier.max) } : { roll: def.id, ...withExtra };
}

/** The game's other rolls, row by row: the rolls of one group together, under its name ("Damage"); the ones without a group first, unnamed. */
export function sideRolls(dice: DiceDef): { name: string | null; rolls: RollDef[] }[] {
  const main = mainRoll(dice);
  const rows: { name: string | null; rolls: RollDef[] }[] = [];
  for (const r of dice.rolls) {
    if (r === main) continue;
    const name = r.group ?? null;
    const row = rows.find((x) => x.name === name);
    if (row) row.rolls.push(r);
    else rows.push({ name, rolls: [r] });
  }
  return rows.sort((a, b) => (a.name === null ? -1 : 0) - (b.name === null ? -1 : 0));
}

/** "Bonus and penalty dice, a modifier, damage": what the tray's arrow opens, in the pack's words. */
export function trayTitle(dice: DiceDef): string {
  const main = mainRoll(dice);
  const parts: string[] = [];
  if (main.engine === "sum" && main.extra) parts.push(`${main.extra.bonus} and ${main.extra.penalty} dice`);
  if (main.engine === "pool") parts.push("the dice pool");
  else if (main.modifier) parts.push("a modifier");
  for (const row of sideRolls(dice)) parts.push(row.name ? row.name.toLowerCase() : row.rolls.map((r) => r.name).join(", "));
  const all = parts.length ? parts.join(", ") : main.name;
  return all.charAt(0).toUpperCase() + all.slice(1);
}

/** "a career", "an attribute" */
export function withArticle(word: string): string {
  const w = word.toLowerCase();
  return `${/^[aeiou]/.test(w) ? "an" : "a"} ${w}`;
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

/** What stands on a die: its number; a fate die's plus, minus or blank. */
export function faceText(r: TableRoll, value: number): string {
  if (r.engine !== "fate") return String(value);
  return value > 0 ? "+" : value < 0 ? "−" : "";
}

/** A roll's special news, in the pack's words: a sum's marked result ("Natural 12 – always succeeds"), a pool's glitch. */
export function rollNews(r: TableRoll, dice: DiceDef | undefined): { text: string; tone: "good" | "bad" | null; short: string } | null {
  if (r.glitch) return { text: r.glitch === "critical" ? "Critical glitch" : "Glitch", tone: "bad", short: r.glitch === "critical" ? "critical glitch!" : "glitch!" };
  if (r.natural === undefined) return null;
  const short = `${r.natural}!`;
  // A player's roll names its roll; the GM's is the game's main roll.
  const def = dice ? ((r.roll ? rollById(dice, r.roll) : undefined) ?? mainRoll(dice)) : undefined;
  const marks = def?.engine === "sum" ? def.marks : undefined;
  const when = r.kept.length > 0 && r.kept.every((d) => d === 1) ? "lowest" : "highest";
  const mark = marks?.find((m) => m.when === when);
  return mark ? { text: mark.text, tone: mark.tone, short } : { text: `Natural ${r.natural}`, tone: null, short };
}

/** The total as it is shown: a number; fate dice with their sign. */
export function totalText(r: TableRoll): string {
  return r.engine === "fate" ? signed(r.total) : String(r.total);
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
