// The players' dice buttons: settings, requests and how a roll is shown. Pure logic, driven by the game's pack.
// The dice themselves are rolled by the Table (server), never in the window.
import { afterFor, extraWords, mainRoll, onceBarred, rollById, MAX_AFTER, type AddDef, type AfterDef, type DiceDef, type RollDef } from "../shared/dice.ts";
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
  /**
   * A pool with a modifier: the dice the player adds or takes off (a smartlink, cover), never the sheet's penalties.
   * Left out: none.
   */
  adjust?: number;
  /**
   * The sheet's penalties the roll takes (the pack's `modifier.penalties`), as the sheet stands: worked out anew from
   * the sheet each time (withPenalties), for the tray to show. The Table reads them off the sheet itself; they are never sent.
   */
  penalty?: number;
  /** What the sheet's penalties are called in the summary: "wounds −1". */
  penaltyWhy?: string;
  /** True when the player leaves the sheet's penalties out of this roll (damage resistance). */
  waive?: true;
  /** A pool whose limit is read from the sheet: the name of the sheet's value in use ("Physical"); null or left out: set by hand. */
  limitUse?: string | null;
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

/** A pool's limit up or down by one; below 0 there is no limit, and from no limit the first step up is 1. A stepped limit is one set by hand. */
export function stepLimit(s: DiceSettings, by: 1 | -1, def: RollDef): DiceSettings {
  if (def.engine !== "pool" || !def.limit) return s;
  const hand = s.limitUse ? { limitUse: null } : {};
  if (s.limit === null) return by > 0 ? { ...s, limit: 1, ...hand } : s;
  const next = s.limit + by;
  return { ...s, limit: next < 1 ? null : Math.min(next, def.limit.max), ...hand };
}

/** The limits a pool reads from the sheet (`limit.from`): the character's values of that group ("Physical 7"). */
export function limitChoices(hero: Hero | null, def: RollDef): SheetValue[] {
  return def.engine === "pool" && def.limit?.from ? (ratingValues(hero?.ratings, def.limit.from) ?? []) : [];
}

/** A sheet value's name as the Table matches it: no case, no spaces around it. */
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The tray's settings with a limit chosen from the sheet brought in line with the sheet as it stands: its number
 * follows the sheet ("Physical 7" becomes "Physical 8"), and a limit no longer on the sheet is let go (no limit).
 */
export function withSheetLimit(s: DiceSettings, def: RollDef, hero: Hero | null): DiceSettings {
  if (!s.limitUse) return s;
  const v = limitChoices(hero, def).find((x) => sameName(x.name, s.limitUse!));
  if (!v) return { ...s, limit: null, limitUse: null };
  return v.value === s.limit && v.name === s.limitUse ? s : { ...s, limit: v.value, limitUse: v.name };
}

/** A limit of the sheet chosen; the one in use chosen again lets go of it (no limit). */
export function chooseLimit(s: DiceSettings, v: SheetValue): DiceSettings {
  return s.limitUse === v.name ? { ...s, limit: null, limitUse: null } : { ...s, limit: v.value, limitUse: v.name };
}

/** No limit. */
export function clearLimit(s: DiceSettings): DiceSettings {
  return { ...s, limit: null, ...(s.limitUse ? { limitUse: null } : {}) };
}

/** Whether a pool has a dice modifier the player steps (a smartlink, cover): its own row in the tray. */
export function hasAdjust(def: RollDef): boolean {
  return def.engine === "pool" && !!def.modifier;
}

/** Whether a roll takes the sheet's penalties (the pack's `modifier.penalties`), on any engine. */
export function hasPenalties(def: RollDef): boolean {
  return !!def.modifier?.penalties?.length;
}

/**
 * The tray's settings with the sheet's penalties as the sheet stands now (the pack's `modifier.penalties`), for the
 * tray to show: a wound taken while the tray waits is in the next roll. The player's own dice and a waiver stay.
 */
export function withPenalties(s: DiceSettings, def: RollDef, hero: Hero | null): DiceSettings {
  const { penalty: _p, penaltyWhy: _w, ...rest } = s;
  if (!hasPenalties(def)) return s.penalty === undefined && s.penaltyWhy === undefined ? s : rest;
  const named = def.modifier!.penalties!;
  const pens = (hero?.penalties ?? []).filter((p) => named.includes(p.name) && p.value !== 0);
  const sum = pens.reduce((a, p) => a + p.value, 0);
  if (sum === 0) return rest;
  const why = pens.map((p) => `${p.name.toLowerCase()} ${signed(p.value)}`).join(", ");
  return s.penalty === sum && s.penaltyWhy === why ? s : { ...rest, penalty: sum, penaltyWhy: why };
}

/** The tray's settings brought in line with the character's sheet: its penalties and a limit chosen from it. */
export function withSheet(s: DiceSettings, def: RollDef, hero: Hero | null): DiceSettings {
  return withSheetLimit(withPenalties(s, def, hero), def, hero);
}

/** The player's own dice up or down by one, inside the pack's range. The sheet's penalties are not touched. */
export function stepAdjust(s: DiceSettings, by: 1 | -1, def: RollDef): DiceSettings {
  if (!hasAdjust(def)) return s;
  return { ...s, adjust: clamp((s.adjust ?? 0) + by, def.modifier!.min, def.modifier!.max) };
}

/** The player's own dice cleared. The sheet's penalties are not touched (waiveText's toggle leaves them out). */
export function clearAdjust(s: DiceSettings): DiceSettings {
  return { ...s, adjust: 0 };
}

/** The sheet's penalties left out of the roll (damage resistance), or taken in again. */
export function toggleWaive(s: DiceSettings): DiceSettings {
  const { waive: _w, ...rest } = s;
  return s.waive ? rest : { ...rest, waive: true };
}

/** The sheet's penalties as the summary names them: "wounds −1", or "wounds waived" when left out. Null when the sheet has none now. */
export function penaltyText(s: DiceSettings): string | null {
  if (!s.penalty || !s.penaltyWhy) return null;
  return s.waive ? `${s.penaltyWhy.replace(/ [−+]\d+/g, "").split(", ").join(" and ")} waived` : s.penaltyWhy;
}

/** The player's own dice as the summary names them: "dice +2". Null when there are none. */
export function adjustText(s: DiceSettings, def: RollDef): string | null {
  const n = hasAdjust(def) ? (s.adjust ?? 0) : 0;
  return n === 0 ? null : `dice ${signed(n)}`;
}

/** The sheet's penalties that go into the roll: none when waived. */
const penaltyIn = (s: DiceSettings, def: RollDef) => (hasPenalties(def) && !s.waive ? (s.penalty ?? 0) : 0);

/** How many dice a pool rolls with its modifier (before a paid explode's own), or the number a sum or fate dice add. */
export function totalNumber(s: DiceSettings, def: RollDef): number {
  const n = s.modifier + (hasAdjust(def) ? (s.adjust ?? 0) : 0) + penaltyIn(s, def);
  // As the Table rolls it: at least one die, unless a paid explode brings dice of its own.
  if (def.engine === "pool") return Math.max(s.explode && def.explode?.pays ? 0 : 1, Math.min(n, def.dice.max));
  return def.modifier ? clamp(n, def.modifier.min, def.modifier.max) : n;
}

/** A paid explode (Push the Limit before the roll): what it costs, how many dice it adds, and whether the sheet can pay. Null for a free one or none. */
export function explodeCost(def: RollDef, hero: Hero | null, trackerName: (id: string) => string | undefined = () => undefined): { amount: number; what: string; dice: number; can: boolean } | null {
  if (def.engine !== "pool" || !def.explode?.pays) return null;
  const pays = def.explode.pays;
  const amount = pays.amount ?? 1;
  const t = hero?.trackers.find((x) => x.id === pays.tracker);
  const have = t?.kind === "pool" ? t.current : t?.kind === "counter" ? t.value : 0;
  const dice = def.explode.dice === "trackerMax" && t?.kind === "pool" ? t.max : 0;
  return { amount, what: t?.name ?? trackerName(pays.tracker) ?? "from the sheet", dice, can: !!hero && have >= amount };
}

/**
 * The settings as the tray shows and sends them: a paid explode the sheet cannot pay now (no Edge left) is off, so a
 * switch that cannot be used is never sent as on. The player's choice is kept, and comes back once the sheet can pay.
 */
export function payable(s: DiceSettings, def: RollDef, hero: Hero | null): DiceSettings {
  if (!s.explode) return s;
  const cost = explodeCost(def, hero);
  return cost && !cost.can ? { ...s, explode: false } : s;
}

/**
 * Whether a roll of this lane that the window has not seen before was paid for when it was made (Push the Limit):
 * only then is the tray's paid switch off again. A refused roll leaves it as it was.
 */
export function paidRollCame(before: readonly string[], rolls: readonly TableRoll[], laneId: number): boolean {
  const seen = new Set(before);
  return rolls.some((r) => r.laneId === laneId && !seen.has(r.id) && r.paid !== undefined);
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

/** The tray's number as it is shown: "+6", or a pool's "9 dice" (with its modifier). */
export function numberText(s: DiceSettings, def: RollDef): string {
  return def.engine === "pool" ? diceCount(totalNumber(s, def)) : signed(totalNumber(s, def));
}

/** "Strength + Melee, 1 bonus die, +6"; without a sheet value: "Normal, +0". A pool: "Agility + Pistols, 9 dice, limit 5". */
export function rollSummary(s: DiceSettings, def: RollDef): string {
  const parts: string[] = [];
  if (s.use) parts.push(choiceName(s.use));
  if (extraMax(def) > 0 && (s.extra !== 0 || !s.use)) parts.push(extraLabel(s.extra, def));
  const pen = hasPenalties(def) ? penaltyText(s) : null;
  if (pen) parts.push(pen);
  const adjust = adjustText(s, def);
  if (adjust) parts.push(adjust);
  if (numberRange(def)) parts.push(numberText(s, def));
  if (def.engine === "pool") {
    if (s.limit !== null) parts.push(`${def.limit?.name.toLowerCase() ?? "limit"} ${s.limitUse ? `${s.limitUse} ` : ""}${s.limit}`);
    if (s.explode && def.explode) parts.push(def.explode.name);
  }
  return parts.join(", ");
}

/** Whether the tray is set to anything but a plain roll. */
export function isSet(s: DiceSettings, def: RollDef): boolean {
  const plain = defaultDice(def);
  return s.extra !== 0 || s.modifier !== plain.modifier || s.use !== null || s.limit !== null || s.explode || (hasAdjust(def) && (s.adjust ?? 0) !== 0) || (hasPenalties(def) && (s.penalty ?? 0) !== 0);
}

/** What the Roll button shows of its settings: " Strength + Melee +1d +6". */
export function setText(s: DiceSettings, def: RollDef): string {
  let out = s.use ? ` ${choiceName(s.use)}` : "";
  if (s.extra !== 0) out += s.extra > 0 ? ` +${s.extra}d` : ` −${-s.extra}d`;
  if (def.engine === "pool") return `${out} ${totalNumber(s, def)}d${s.limit !== null ? ` [${s.limit}]` : ""}${s.explode ? " ✱" : ""}`;
  const n = totalNumber(s, def);
  if (n !== 0) out += ` ${signed(n)}`;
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
  // The sheet's penalties are never sent: the Table reads them off the sheet. Only that the player waives them.
  const waived = s.waive && hasPenalties(def) ? { waived: true } : {};
  if (def.engine === "pool") {
    const adjust = hasAdjust(def) ? (s.adjust ?? 0) : 0;
    const limit = s.limit === null || !def.limit ? {} : s.limitUse && def.limit.from ? { limitUse: s.limitUse } : { limit: s.limit };
    return { roll: def.id, dice: s.modifier, ...(adjust !== 0 ? { modifier: adjust } : {}), ...waived, ...limit, ...(s.explode && def.explode ? { explode: true } : {}), ...use };
  }
  return { roll: def.id, ...(extraMax(def) > 0 ? { extra: s.extra } : {}), ...(def.modifier ? { modifier: clamp(s.modifier, def.modifier.min, def.modifier.max) } : {}), ...waived, ...use };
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
  // One payment from a tracker per roll where the pack says so; Close Call only on a roll that glitched.
  return afterFor(dice, r.roll).filter((a) => (r.sent === undefined || a.late) && had.filter((s) => s.id === a.id).length < (a.times ?? 1) && !onceBarred(dice, r, a) && (a.does !== "closeCall" || !!r.glitch));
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
  const what =
    a.does === "add"
      ? `${a.name} ${signed(a.amount ?? 0)}`
      : a.does === "reroll"
        ? `${a.name}: roll these dice again`
        : a.does === "pushAfter"
          ? `${a.name}: roll more dice, the highest faces again and again, with no limit`
          : a.does === "closeCall"
            ? `${a.name}: take the glitch away (a critical one becomes a plain one)`
            : `${a.name}: roll the dice again that are no hits`;
  if (a.pays?.tag !== undefined) return `${what} (uses up one from something on the scene)`;
  return a.pays?.tracker !== undefined ? `${what} (costs ${a.pays.amount ?? 1} ${trackerName(a.pays.tracker) ?? "from the sheet"})` : what;
}

/** A waiting roll can be taken back unless the game's pack says rolls stand, or something was paid for it. */
export function canTakeBack(r: Pick<TableRoll, "after" | "sent" | "paid">, dice: DiceDef | null | undefined): boolean {
  return dice?.takeBack !== false && r.sent === undefined && r.paid === undefined && !rollSteps(r).some((s) => s.paid !== undefined);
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
