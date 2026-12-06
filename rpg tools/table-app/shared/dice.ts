import { z } from "zod";

// What a pack says about its dice (the "dice" part of system.json): the rolls the players' dice buttons offer, each
// built from one of three engines, and which numbers of the sheet may be added. The Table rolls and shows them. It
// never compares a roll with a target or an opposing roll: the Game Master reads the result.
//
//   sum    add dice, keep the highest or lowest if the roll says so, add a number, mark the pack's special results
//   fate   dice of plus, minus and blank, added to a number and named on the pack's ladder
//   pool   many dice, each one at or above a number is a hit; a limit may cap the hits, a glitch is flagged
//
// docs\DEVELOPING.md, "Dice from the pack", has an example of each.

/** How many dice one roll may ever have on the table, everything counted (a pool with its rerolled sixes). */
export const MAX_DICE = 100;

const rollId = z.string().regex(/^[a-z][A-Za-z0-9]{0,23}$/, "must be a name of at most 24 letters and digits that starts with a small letter");
/** A name as it is shown and as the Game Master reads it: "Task Roll", "Damage d6H". */
const name = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[^\r\n\t`:;,\[\]]+$/, "must be a short name without : ; , [ ] or line breaks");
const text = z.string().trim().min(1).max(80).regex(/^[^\r\n\t`]+$/, "must be one line of plain text");
const word = z.string().regex(/^[\p{L}](?:[\p{L} '-]{0,29}[\p{L}])?$/u, "must be a plain word");
const groupId = z.string().regex(/^[a-z][A-Za-z0-9]{0,23}$/, "must be the id of a group of the sheet's ratings");
const yes = z.literal(true, { error: "can only be true: leave the entry out otherwise" });

/**
 * The range of the number a player may add (sum, fate), or of the dice added to a pool or taken off it. `penalties`:
 * penalty names of the sheet's count boxes ("Wounds"); the tray starts the number at their sum, and the player may
 * step it or clear it.
 */
const modifier = z
  .strictObject({
    min: z.int().min(-99).max(0),
    max: z.int().min(0).max(99),
    penalties: z.array(word).min(1).max(4).optional(),
  })
  .describe("the lowest and highest number a player may add");

/**
 * What a payment from the sheet is: points of one of its trackers (a counter or a pool), 1 when no amount is given.
 * `once`: a roll that was paid from that tracker once (before or after it was rolled) takes no other payment from it.
 */
const trackerPay = {
  tracker: groupId.describe("the id of a tracker of the sheet"),
  amount: z.int().min(1).max(3).optional(),
  once: z.literal(true).optional(),
};

/**
 * Numbers of the sheet a roll may add, as one or two rows of buttons in the dice tray.
 *   { from: ["skills"], names: ["Skill"] }                         one number of one group
 *   { from: ["attributes", "careers"], names: ["Attribute", "Career"] }   any of the first with any of the second
 *   { from: ["attributes", "combat"], names: ["Fight"], pairs: [...] }    only the pairs named, as one row
 */
const add = z
  .strictObject({
    /** The groups of the sheet's ratings the numbers come from: one or two. */
    from: z.array(groupId).min(1).max(2),
    /** What the rows are called in the tray. */
    names: z.array(name).min(1).max(2),
    /** Two groups only: the pairs that go together, by the names on the sheet. Without it, any with any. */
    pairs: z
      .array(z.strictObject({ first: name, second: name, /** When this pair is only for some moments. */ note: text.optional() }))
      .min(1)
      .max(12)
      .optional(),
  })
  .superRefine((a, ctx) => {
    const rows = a.from.length === 2 && !a.pairs ? 2 : 1;
    if (a.pairs && a.from.length !== 2) ctx.addIssue({ code: "custom", message: "has pairs but not two groups in from", path: ["pairs"] });
    if (a.names.length !== rows) ctx.addIssue({ code: "custom", message: `must name ${rows === 1 ? "one row" : "two rows"}`, path: ["names"] });
  });

const common = {
  /** The roll's lasting name inside the Table: what a dice button asks for. */
  id: rollId,
  /** Its name on screen and in what the Game Master is told: "Task Roll". */
  name,
  /** What kind of roll it is, for rolls that belong together ("damage"); the id when left out. */
  kind: rollId.optional(),
  /** Rolls with the same group stand in one row of the tray under this name ("Damage"), each as a small button. */
  group: name.optional(),
  /** Its text on that small button ("d6H"). */
  button: z.string().regex(/^[\p{L}\p{N}+-]{1,6}$/u, "must be one to six letters or digits").optional(),
  /** The number a player may add. Without it, none. */
  modifier: modifier.optional(),
  /** Numbers of the sheet that may be added. */
  adds: z.array(add).min(1).max(4).optional(),
};

const sumRoll = z.strictObject({
  ...common,
  engine: z.literal("sum"),
  dice: z
    .strictObject({
      count: z.int().min(1).max(10),
      sides: z.int().min(2).max(100),
      /** Keep only the highest or lowest dice... */
      keep: z.enum(["highest", "lowest"]).optional(),
      /** ...this many (1 when left out). */
      keepCount: z.int().min(1).max(10).optional(),
      /** True: one die, and its half (rounded up) counts: a d3 from a d6. */
      halved: yes.optional(),
    })
    .superRefine((d, ctx) => {
      if (d.keepCount !== undefined && !d.keep) ctx.addIssue({ code: "custom", message: "has keepCount without keep", path: ["keepCount"] });
      if (d.keep && (d.keepCount ?? 1) >= d.count) ctx.addIssue({ code: "custom", message: "keeps as many dice as it rolls", path: ["keep"] });
      if (d.halved && (d.count !== 1 || d.keep)) ctx.addIssue({ code: "custom", message: "can only be halved when it is one die", path: ["halved"] });
    }),
  /**
   * More dice for a better or worse chance: each one adds a die, and the highest (or lowest) dice still count,
   * as many as the roll has without them. `bonus` and `penalty` are what the game calls them ("bonus" die).
   */
  extra: z.strictObject({ max: z.int().min(1).max(5), bonus: word, penalty: word }).optional(),
  /**
   * The special results: when every die that counts shows its highest face ("highest") or a 1 ("lowest"). The roll
   * is then marked with the sum of those dice ("natural 12").
   */
  marks: z
    .array(z.strictObject({ when: z.enum(["highest", "lowest"]), /** What the players read on the roll. */ text, /** Good or bad news for the one who rolled. */ tone: z.enum(["good", "bad"]) }))
    .min(1)
    .max(2)
    .refine((m) => new Set(m.map((x) => x.when)).size === m.length, "names the same result twice")
    .optional(),
});

const fateRoll = z.strictObject({
  ...common,
  engine: z.literal("fate"),
  /** How many dice of plus, minus and blank. */
  dice: z.strictObject({ count: z.int().min(1).max(10) }),
});

const poolRoll = z.strictObject({
  ...common,
  engine: z.literal("pool"),
  dice: z.strictObject({
    sides: z.int().min(2).max(20),
    /** A die showing this or more is a hit. */
    hit: z.int().min(2).max(20),
    /** The most dice a player can roll at once. */
    max: z.int().min(1).max(60),
    /** What the Game Master and the players read instead of "hits" ("successes"). */
    hits: z.tuple([word, word]).optional(),
    /** "ones": more than half of the dice showing 1 is flagged as a glitch, and with no hit as a critical glitch. */
    glitch: z.literal("ones").optional(),
  }),
  /**
   * The hits may be capped by a number the player sets; its name in the tray ("Limit"). `from`: a group of the sheet's
   * ratings whose values the tray offers as buttons ("Physical 7"); the Table reads the value off the sheet.
   */
  limit: z.strictObject({ name, max: z.int().min(1).max(99), from: groupId.optional() }).optional(),
  /**
   * The player may roll so that every die showing the highest face is rolled again; its name ("Rule of Six").
   * `pays`: it costs points of a tracker, taken when the roll is made. `dice: "trackerMax"`: that tracker's maximum
   * is added in dice. `noLimit`: a limit set with it is ignored.
   */
  explode: z
    .strictObject({
      name,
      pays: z.strictObject(trackerPay).optional(),
      dice: z.literal("trackerMax").optional(),
      noLimit: yes.optional(),
    })
    .superRefine((x, ctx) => {
      if (x.dice && !x.pays) ctx.addIssue({ code: "custom", message: "adds the paying tracker's maximum in dice, but is not paid from a tracker", path: ["dice"] });
    })
    .optional(),
});

export const rollSchema = z
  .discriminatedUnion("engine", [sumRoll, fateRoll, poolRoll], { error: 'must have an engine: "sum", "fate" or "pool"' })
  .superRefine((r, ctx) => {
  if (r.engine === "pool" && r.dice.hit > r.dice.sides) ctx.addIssue({ code: "custom", message: "has a hit number above its dice's sides", path: ["dice", "hit"] });
  if ((r.group === undefined) !== (r.button === undefined)) ctx.addIssue({ code: "custom", message: "needs group and button together", path: ["button"] });
  // "gm" is the kind of the Game Master's own rolls.
  if (r.id === "gm") ctx.addIssue({ code: "custom", message: 'cannot be called "gm": that name is for the rolls of the Game Master', path: ["id"] });
  if (r.kind === "gm") ctx.addIssue({ code: "custom", message: 'cannot be of the kind "gm": that kind is for the rolls of the Game Master', path: ["kind"] });
  if (r.engine !== "pool" && r.adds && !r.modifier) ctx.addIssue({ code: "custom", message: "adds numbers of the sheet but has no modifier to add them to", path: ["adds"] });
  if (r.engine === "sum") {
    // Extra dice are for a roll that counts all its dice: they bring their own "keep the highest" or "lowest".
    if (r.extra && r.dice.keep) ctx.addIssue({ code: "custom", message: "has extra dice on a roll that already keeps its highest or lowest dice", path: ["extra"] });
    if (r.extra && r.dice.halved) ctx.addIssue({ code: "custom", message: "has extra dice on a halved die", path: ["extra"] });
    if (r.extra && r.dice.count + r.extra.max > 10) ctx.addIssue({ code: "custom", message: "makes more than 10 dice with its extra dice", path: ["extra", "max"] });
    if (r.marks && r.dice.halved) ctx.addIssue({ code: "custom", message: "has special results on a halved die", path: ["marks"] });
    if (r.dice.halved && r.dice.sides % 2 !== 0) ctx.addIssue({ code: "custom", message: "halves a die with an odd number of sides", path: ["dice", "sides"] });
  }
});

/** The longest text a roll can have: enough for the largest pool written out, and for its follow-ups. */
export const ROLL_TEXT_MAX = 700;

/** How many follow-ups one roll can have, all kinds together. */
export const MAX_AFTER = 6;

/**
 * Something a player may do to a roll after seeing it, while it still waits in their box: add a number (an invoke),
 * roll it again, or roll again the dice of a pool that are no hits. It may cost a point of one of the sheet's live
 * numbers; the Table takes that from the sheet when the button is pressed.
 */
const afterRoll = z
  .strictObject({
    id: rollId,
    /** On the button and in what the Game Master reads: "Invoke", "Second Chance". */
    name,
    /** The rolls it may follow, by id. */
    on: z.array(rollId).min(1).max(12),
    /**
     * "add": the amount is added to the total. "reroll": fate dice are all rolled again. "rerollMisses": a pool's dice
     * that are no hits are rolled again, once. "pushAfter": the paying tracker's maximum is rolled in more dice, only
     * those roll their highest face again, and the limit is lifted. "closeCall": a glitch is taken away (a critical one
     * becomes a plain one); offered only on a roll that glitched.
     */
    does: z.enum(["add", "reroll", "rerollMisses", "pushAfter", "closeCall"]),
    /** For "add": the number added (2). */
    amount: z.int().min(1).max(20).optional(),
    /** How often one roll can have it (1 when left out). */
    times: z.int().min(1).max(MAX_AFTER).optional(),
    /**
     * What it costs. Either points of one of the sheet's trackers (a counter or a pool), 1 when no amount is given;
     * or one of the count of a tag that lies on the scene (`tag`: a kind of tag of the pack's scene that carries a
     * count): the player says which tag, and anyone's tag will do (Fate's free invokes).
     */
    pays: z
      .strictObject({
        tracker: trackerPay.tracker.optional(),
        amount: trackerPay.amount,
        once: trackerPay.once,
        tag: groupId.describe("the id of a kind of tag of the scene that carries a count").optional(),
      })
      .optional(),
    /**
     * true: it can still be done once the Game Master has read the roll, until the next round is sent (Fate: the
     * Game Master names the opposition, then the players invoke). The changed roll goes to the Game Master again.
     */
    late: z.literal(true).optional(),
  })
  .superRefine((a, ctx) => {
    if (a.pays && (a.pays.tracker === undefined) === (a.pays.tag === undefined)) ctx.addIssue({ code: "custom", message: "is paid from one thing: a tracker of the sheet, or a kind of tag", path: ["pays"] });
    if (a.pays?.tag !== undefined && a.pays.amount !== undefined) ctx.addIssue({ code: "custom", message: "is paid from a tag's count, which is always one", path: ["pays", "amount"] });
    if (a.pays?.tag !== undefined && a.pays.once) ctx.addIssue({ code: "custom", message: "is paid from a tag's count: once is only for a tracker of the sheet", path: ["pays", "once"] });
    if ((a.does === "pushAfter" || a.does === "closeCall") && a.pays?.tracker === undefined) ctx.addIssue({ code: "custom", message: `"${a.does}" must be paid from a tracker of the sheet`, path: ["pays"] });
    if ((a.does === "add") !== (a.amount !== undefined)) ctx.addIssue({ code: "custom", message: a.does === "add" ? "adds a number but has no amount" : "has an amount but does not add a number", path: ["amount"] });
  });

export const diceSchema = z
  .strictObject({
    /**
     * The rolls on offer. The first one without a group is the main roll: the Roll button on a player's box makes it.
     */
    rolls: z.array(rollSchema).min(1).max(12),
    /** The words for totals of a fate roll, any order: { value: 4, name: "Great" }. */
    ladder: z
      .array(z.strictObject({ value: z.int().min(-20).max(40), name }))
      .min(2)
      .max(40)
      .refine((l) => new Set(l.map((s) => s.value)).size === l.length, "names a value twice")
      .optional(),
    /** What a player may do to a roll after seeing it (an invoke, a reroll). */
    after: z.array(afterRoll).min(1).max(MAX_AFTER).optional(),
    /** False: a roll that waits in a player's box cannot be taken back with its ✕. Without it, any waiting roll can (one that was paid for never can). */
    takeBack: z.literal(false, { error: "can only be false: leave the entry out otherwise" }).optional(),
    /** For the Game Master's own dice tool. */
    gm: z.strictObject(
      {
      /** Examples of this game's rolls as the tool takes them, put into the tool's description as written. */
      examples: z.string().trim().min(1).max(700).regex(/^[^\r\n\t`]+$/, "must be one line of plain text"),
      /**
       * Lets the Game Master mark a roll as the main roll (`task: true`), so that its special results are shown;
       * this is how the tool describes that switch ("true when this is a Task Roll").
       */
      task: text.optional(),
      },
      { error: (issue) => (issue.input === undefined ? "is missing: the examples for the Game Master's dice tool" : undefined) },
    ),
  })
  .superRefine((d, ctx) => {
    const ids = d.rolls.map((r) => r.id);
    ids.forEach((id, i) => {
      if (ids.indexOf(id) !== i) ctx.addIssue({ code: "custom", message: `names the roll "${id}" twice`, path: ["rolls", i, "id"] });
    });
    if (!d.rolls.some((r) => r.group === undefined)) ctx.addIssue({ code: "custom", message: "has no main roll (every roll is in a group)", path: ["rolls"] });
    // The tray has rows for the numbers of the sheet only for the main roll.
    const main = d.rolls.findIndex((r) => r.group === undefined);
    d.rolls.forEach((r, i) => {
      if (i !== main && r.adds) ctx.addIssue({ code: "custom", message: `gives the roll "${r.id}" numbers of the sheet to add, but only the main roll (the first one without a group) can have them`, path: ["rolls", i, "adds"] });
    });
    const FITS = { add: ["sum", "fate"], reroll: ["fate"], rerollMisses: ["pool"], pushAfter: ["pool"], closeCall: ["pool"] } as const;
    (d.after ?? []).forEach((a, i) => {
      if ((d.after ?? []).findIndex((x) => x.id === a.id) !== i) ctx.addIssue({ code: "custom", message: `names the follow-up "${a.id}" twice`, path: ["after", i, "id"] });
      for (const id of a.on) {
        const roll = d.rolls.find((r) => r.id === id);
        if (!roll) ctx.addIssue({ code: "custom", message: `follows the roll "${id}", but there is no roll with that id`, path: ["after", i, "on"] });
        else if (!(FITS[a.does] as readonly string[]).includes(roll.engine)) ctx.addIssue({ code: "custom", message: `cannot follow the roll "${id}": "${a.does}" is for ${a.does === "add" ? "sum and fate dice" : a.does === "reroll" ? "fate dice" : "a pool"}`, path: ["after", i, "on"] });
        else if (a.does === "closeCall" && roll.engine === "pool" && !roll.dice.glitch) ctx.addIssue({ code: "custom", message: `cannot follow the roll "${id}": "closeCall" takes away a glitch, and that roll has none`, path: ["after", i, "on"] });
      }
    });
    if (d.gm.task && !mainOf(d.rolls)?.marksOrNothing) ctx.addIssue({ code: "custom", message: "describes a task switch, but the main roll has no special results to show", path: ["gm", "task"] });
  });

/** (For the check above only.) */
function mainOf(rolls: readonly RollDef[]): { marksOrNothing: boolean } | undefined {
  const main = rolls.find((r) => r.group === undefined);
  return main ? { marksOrNothing: main.engine === "sum" && !!main.marks } : undefined;
}

export type DiceDef = z.infer<typeof diceSchema>;
export type RollDef = z.infer<typeof rollSchema>;
export type SumRollDef = Extract<RollDef, { engine: "sum" }>;
export type FateRollDef = Extract<RollDef, { engine: "fate" }>;
export type PoolRollDef = Extract<RollDef, { engine: "pool" }>;
export type AfterDef = NonNullable<DiceDef["after"]>[number];
export type AddDef = NonNullable<RollDef["adds"]>[number];

/** The roll the Roll button makes: the first one that is in no group. */
export function mainRoll(dice: DiceDef): RollDef {
  return dice.rolls.find((r) => r.group === undefined) ?? dice.rolls[0];
}

export function rollById(dice: DiceDef, id: unknown): RollDef | undefined {
  return typeof id === "string" ? dice.rolls.find((r) => r.id === id) : undefined;
}

/** The kind a roll of this definition has ("task", "damage"). */
export function kindOf(def: RollDef): string {
  return def.kind ?? def.id;
}

/** The groups of ratings a pack's dice name; the pack's sheet must have each of them. */
export function addGroups(dice: DiceDef): string[] {
  return [...new Set(dice.rolls.flatMap((r) => (r.adds ?? []).flatMap((a) => a.from)))];
}

/** "1 bonus die", "2 penalty dice" */
export function extraWords(extra: number, def: { bonus: string; penalty: string }): string {
  const n = Math.abs(extra);
  return `${n} ${extra > 0 ? def.bonus : def.penalty} ${n === 1 ? "die" : "dice"}`;
}

/** The follow-ups a roll of this id can have. */
export function afterFor(dice: DiceDef | null | undefined, rollId: string | undefined): AfterDef[] {
  return rollId === undefined ? [] : (dice?.after ?? []).filter((a) => a.on.includes(rollId));
}

/** The trackers of the sheet a pack's follow-ups are paid from; the pack's sheet must have each of them. */
export function payTrackers(dice: DiceDef): string[] {
  return [...new Set((dice.after ?? []).flatMap((a) => (a.pays?.tracker !== undefined ? [a.pays.tracker] : [])))];
}

/** The trackers of the sheet a pack's rolls are paid from when they are made (a paid explode); the sheet must have each. */
export function rollPayTrackers(dice: DiceDef): string[] {
  return [...new Set(dice.rolls.flatMap((r) => (r.engine === "pool" && r.explode?.pays ? [r.explode.pays.tracker] : [])))];
}

/** The trackers whose maximum is rolled in dice (a paid explode with `dice: "trackerMax"`, a "pushAfter"): each must be a pool. */
export function maxTrackers(dice: DiceDef): string[] {
  const before = dice.rolls.flatMap((r) => (r.engine === "pool" && r.explode?.dice === "trackerMax" && r.explode.pays ? [r.explode.pays.tracker] : []));
  return [...new Set([...before, ...(dice.after ?? []).flatMap((a) => (a.does === "pushAfter" && a.pays?.tracker !== undefined ? [a.pays.tracker] : []))])];
}

/** The groups of ratings a pack's limits are read from (`limit.from`); the pack's sheet must have each, of whole numbers. */
export function limitGroups(dice: DiceDef): string[] {
  return [...new Set(dice.rolls.flatMap((r) => (r.engine === "pool" && r.limit?.from ? [r.limit.from] : [])))];
}

/** The penalty names a pack's rolls take into their number (`modifier.penalties`); each must be a penalty of the sheet's count boxes. */
export function penaltyNames(dice: DiceDef): string[] {
  return [...new Set(dice.rolls.flatMap((r) => r.modifier?.penalties ?? []))];
}

/**
 * The payments a roll has had from the sheet's trackers: the roll's own when it was made (a paid explode), and its
 * paid follow-ups, by the pack's follow-up each step is. `once`: that payment was marked once.
 */
export function paidTrackers(dice: DiceDef | null | undefined, roll: PaidRoll): { tracker: string; once: boolean }[] {
  const out: { tracker: string; once: boolean }[] = [];
  const def = dice ? rollById(dice, roll.roll) : undefined;
  if (roll.paid !== undefined && def?.engine === "pool" && def.explode?.pays) out.push({ tracker: def.explode.pays.tracker, once: def.explode.pays.once === true });
  let s = roll.after;
  for (let i = 0; s && typeof s === "object" && i < MAX_AFTER; i++, s = s.before?.after) {
    if (s.paid === undefined) continue;
    const pays = dice?.after?.find((a) => a.id === s!.id)?.pays;
    if (pays?.tracker !== undefined) out.push({ tracker: pays.tracker, once: pays.once === true });
  }
  return out;
}

/** What paidTrackers reads of a roll. */
export interface PaidRoll {
  roll?: string;
  paid?: string;
  after?: PaidStep;
}
interface PaidStep {
  id: string;
  paid?: string;
  before?: { after?: PaidStep };
}

/**
 * Whether a follow-up's payment is barred on this roll: the roll was paid from the same tracker already, and either
 * payment is marked `once` (one point of Edge per test).
 */
export function onceBarred(dice: DiceDef | null | undefined, roll: PaidRoll, after: AfterDef): boolean {
  const t = after.pays?.tracker;
  if (t === undefined) return false;
  return paidTrackers(dice, roll).some((p) => p.tracker === t && (p.once || after.pays?.once === true));
}

/** The kinds of scene tags a pack's follow-ups are paid from; the pack's scene must have each, with a count. */
export function payTags(dice: DiceDef): string[] {
  return [...new Set((dice.after ?? []).flatMap((a) => (a.pays?.tag !== undefined ? [a.pays.tag] : [])))];
}

/** The word of the ladder for a total; a total past either end has none. */
export function ladderName(dice: DiceDef | undefined, total: number): string | undefined {
  return dice?.ladder?.find((s) => s.value === total)?.name;
}

/** The words a pool's hits are counted in: ["hit", "hits"]. */
export function hitWords(def: PoolRollDef): readonly [string, string] {
  return def.dice.hits ?? ["hit", "hits"];
}
