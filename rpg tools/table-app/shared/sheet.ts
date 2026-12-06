import { z } from "zod";

// What a pack says about its character sheets (the "sheet" part of system.json), and what the Table reads from a
// sheet with it. party.md stays the sheet: plain "Key: value" lines that the Game Master edits. The pack names
// which lines are live numbers ("trackers"), which are groups of named numbers ("ratings") and which are lists.
// The Table shows them and changes one number or one box when a player clicks. It never judges a rule.
//
// The written forms, one per kind (docs\DEVELOPING.md, "Sheets from the pack", has them with examples):
//   pool            Lifeblood: 13/15                    current/max
//   counter         Fate Points: 3 (refresh 3)          one whole number, then free text
//   boxes, count    Physical: 2/11                      filled/size
//   boxes, ticked   Mental Stress: [x][ ][ ]            one box each
//   slots           Consequences: Mild (2): Twisted Ankle; Moderate (4): -
//   tags            Aspects: Disgraced Harbour Inspector; Owes the Wrong People [1]

/**
 * The key of a "Key: value" line: words of letters, "/" and "-" with one space between them, the first with a
 * capital letter ("Hero Points", "Arcane Power / Fate"). No digits, brackets or apostrophes, and never two spaces
 * in a row: those part two pairs on one line.
 */
export const SHEET_KEY_SOURCE = "\\p{Lu}[\\p{L}\\p{M}/-]*(?: [\\p{L}\\p{M}/-]+)*";
const SHEET_KEY = new RegExp(`^${SHEET_KEY_SOURCE}$`, "u");

/** The highest number a counter can be clicked up to when its pack names no limit. */
export const COUNTER_HIGHEST = 999_999_999;
/** How many boxes a ticked track may have. */
export const MAX_TICKED = 24;

const id = z.string().regex(/^[a-z][A-Za-z0-9]{0,23}$/, "must be a name of at most 24 letters and digits that starts with a small letter");
/** A line's key as it stands in party.md. The reader matches it exactly, capitals included. */
const lineKey = z
  .string()
  .max(40)
  .regex(SHEET_KEY, "must be a line's name as the sheet has it: words of letters, / or - with one space between them, the first with a capital letter");
const short = z.string().regex(/^[\p{L}\p{N}]{1,4}$/u, "must be one to four letters or digits");
const word = z.string().regex(/^[\p{L}](?:[\p{L} '-]{0,29}[\p{L}])?$/u, "must be a plain word (letters, with spaces, ' or - only inside it)");
const whole = z.int().min(-COUNTER_HIGHEST).max(COUNTER_HIGHEST);

/** A switch that is either written as true or left out. */
const yes = z.literal(true, { error: "can only be true: leave the entry out otherwise" });

const common = {
  /** The tracker's lasting name inside the Table: in clicks, and in what the Game Master is told. */
  id,
  /** The key of its line in party.md: "Lifeblood". Also its name on screen. */
  line: lineKey,
  /** Its label on the closed player box: "LB". */
  short: short.optional(),
  /** True: it stands on the closed player box. */
  onBox: yes.optional(),
  /** True: only some characters have it (a cyberdeck's track). Without it, a sheet that lacks the line shows a dash. */
  optional: yes.optional(),
};
/** True: shown without buttons; the Game Master keeps the number. */
const gmKept = yes.optional();

const pool = z.strictObject({
  ...common,
  kind: z.literal("pool"),
  gmKept,
  /** How far down a click goes: a number, or "-max" for as far below zero as the maximum is above. Without it: 0. */
  lowest: z.union([whole, z.literal("-max")], { error: 'must be a whole number or "-max"' }).optional(),
  /** How far up a click goes even above the written maximum (Hero Points: 99). Without it: the maximum. */
  highest: whole.optional(),
  /** At or under this share of the maximum the number is shown as low: 0.34. */
  lowAt: z.number().gt(0).max(1).optional(),
});

const counter = z.strictObject({
  ...common,
  kind: z.literal("counter"),
  gmKept,
  /** How far down a click goes. Without it: 0. */
  lowest: whole.optional(),
  /** How far up a click goes. Without it: no limit worth the name. */
  highest: whole.optional(),
  /** A word that may stand in a bracket after the number, with a second number that is shown beside it: "refresh" in "3 (refresh 3)". */
  bracket: word.optional(),
});

const countBoxes = z.strictObject({
  ...common,
  kind: z.literal("boxes"),
  mode: z.literal("count"),
  gmKept,
  /** Drawn in groups of this many. */
  group: z.int().min(2).max(10).optional(),
  /** Minus 1 for every `every` filled boxes of this track; penalties of one name are added up and shown once. */
  penalty: z.strictObject({ name: word, every: z.int().min(1).max(100) }).optional(),
});

const tickedBoxes = z.strictObject({
  ...common,
  kind: z.literal("boxes"),
  mode: z.literal("ticked"),
  gmKept,
  /** "position": box n is worth n, and says so. */
  values: z.literal("position").optional(),
});

const slots = z.strictObject({
  ...common,
  kind: z.literal("slots"),
  /** A word that may stand in a bracket at the end of a slot's text and marks it: "recovering". */
  mark: word.optional(),
});

// Tags are never on the closed box: they are sentences.
const { onBox: _onBox, short: _short, ...tagCommon } = common;
const tags = z.strictObject({ ...tagCommon, kind: z.literal("tags") });

const tracker = z.discriminatedUnion("kind", [pool, counter, z.discriminatedUnion("mode", [countBoxes, tickedBoxes], { error: 'must be "count" (written 2/11) or "ticked" (written [x][ ][ ])' }), slots, tags], {
  error: 'must be one of "pool", "counter", "boxes", "slots" or "tags"',
});

const ratingGroup = z.strictObject({
  /** The group's lasting name inside the Table: rolls name it. */
  id,
  /** The key of its line in party.md: "Attributes". */
  line: lineKey,
  /** "signed": shown as +2, 0, -1. Without it ("plain"): 2, 0, -1. */
  show: z.enum(["signed", "plain"]).optional(),
  /** "words": names and numbers follow each other ("Strength 3 Agility 1"). "list": one per comma or semicolon ("Barbarian 2, Hunter 1"). Without it: "words". */
  split: z.enum(["words", "list"]).optional(),
  /** True: numbers such as 1.2 are meant. */
  decimals: yes.optional(),
});

export const sheetSchema = z
  .strictObject({
    /** The live numbers, in the order they are shown. */
    trackers: z.array(tracker).max(12),
    /** The groups of named numbers. */
    ratings: z.array(ratingGroup).max(12),
    /** Lines shown as lists on the sheet: "Boons". */
    lists: z.array(lineKey).max(12),
    /**
     * Words that mark a status line the Game Master wrote as plain text next to a number pair, so it is not read
     * aloud: "lifeblood", "LB". Without it: the names and labels of the trackers written as a pair.
     */
    statusWords: z.array(z.string().regex(/^[\p{L}\p{N}][\p{L}\p{N} '-]{0,30}$/u, "must be plain words")).max(24).optional(),
  })
  .superRefine((sheet, ctx) => {
    const ids = new Set<string>();
    const lines = new Set<string>();
    const idOnce = (value: string, path: (string | number)[]) => {
      if (ids.has(value)) ctx.addIssue({ code: "custom", path, message: `the id "${value}" is used twice` });
      ids.add(value);
    };
    const lineOnce = (value: string, path: (string | number)[]) => {
      if (lines.has(value)) ctx.addIssue({ code: "custom", path, message: `the line "${value}" is named twice` });
      lines.add(value);
    };
    sheet.trackers.forEach((t, i) => {
      idOnce(t.id, ["trackers", i, "id"]);
      lineOnce(t.line, ["trackers", i, "line"]);
      if ("onBox" in t && t.onBox && !t.short) ctx.addIssue({ code: "custom", path: ["trackers", i, "short"], message: `"${t.id}" stands on the player box and needs a short label` });
      if ((t.kind === "pool" || t.kind === "counter") && t.highest !== undefined && t.lowest !== "-max") {
        // Without a lowest number a click stops at 0.
        const lowest = t.lowest ?? 0;
        if (lowest > t.highest) {
          ctx.addIssue({
            code: "custom",
            path: ["trackers", i, t.lowest === undefined ? "highest" : "lowest"],
            message: t.lowest === undefined ? `the highest number of "${t.id}" is under 0, where a click stops without a lowest number` : `the lowest number of "${t.id}" is above its highest`,
          });
        }
      }
    });
    sheet.ratings.forEach((r, i) => {
      idOnce(r.id, ["ratings", i, "id"]);
      lineOnce(r.line, ["ratings", i, "line"]);
    });
    sheet.lists.forEach((line, i) => lineOnce(line, ["lists", i]));
  });

/** What a pack says about its sheets. */
export type SheetDef = z.infer<typeof sheetSchema>;
export type TrackerDef = SheetDef["trackers"][number];
export type RatingDef = SheetDef["ratings"][number];

/** A sheet without any pack: who the characters are comes from the headings, and no line is taken for a number (every "Key: value" line is one of the other lines). */
export const NO_SHEET: SheetDef = { trackers: [], ratings: [], lists: [] };

// ---- what the Table reads from a sheet ----

export type TrackerKind = "pool" | "counter" | "boxes" | "slots" | "tags";

/** One named number on a sheet: "Strength" 3, "Melee" 3, "Hunter" 1. */
export interface SheetValue {
  name: string;
  value: number;
}

/** A group of named numbers that has at least one: "Attributes". */
export interface RatingGroup {
  id: string;
  /** Its line's name, as shown: "Attributes". */
  name: string;
  show: "signed" | "plain";
  values: SheetValue[];
}

/** One named place that holds a short text: a consequence. */
export interface Slot {
  name: string;
  /** The number in the bracket after the name: 2 in "Mild (2)". */
  value?: number;
  /** What else stands in that bracket: "physical" in "Mild (2, physical)". */
  restriction?: string;
  /** Empty when the slot is free. */
  text: string;
  /** From a trailing "[1]": free uses left. */
  count?: number;
  /** The pack's mark stands at the end of the text: "(recovering)". */
  marked?: true;
}

/** One short sentence, with a count from a trailing "[2]". */
export interface Tag {
  text: string;
  count?: number;
}

interface TrackerBase {
  id: string;
  /** Its line's name, as shown and as the Game Master is told: "Lifeblood". */
  name: string;
  /** Its label on the closed box: "LB". */
  short?: string;
  onBox?: true;
  /** Shown without buttons. */
  gmKept?: true;
}

/** A live number as read from one character's sheet. Limits bind clicks only: a number is shown as it is written. */
export type Tracker = TrackerBase &
  (
    | {
        /** The pack names it, and this sheet has no line for it, or one the Table cannot read. */
        kind: "none";
        /** What it would be. */
        of: TrackerKind;
        /** The line's value as it stands, when there is a line and it could not be read. */
        written?: string;
      }
    | { kind: "pool"; current: number; max: number; low?: true }
    | { kind: "counter"; value: number; /** The second number, from the pack's bracket word: refresh 3. */ aside?: { word: string; value: number } }
    | { kind: "boxes"; mode: "count"; /** May be above `size` when written so. */ filled: number; size: number; group?: number }
    | { kind: "boxes"; mode: "ticked"; ticked: boolean[]; /** What each box is worth, when the pack prints it. */ values?: number[] }
    | { kind: "slots"; slots: Slot[]; /** The pack's word for a marked slot: "recovering". */ mark?: string }
    | { kind: "tags"; tags: Tag[] }
  );

/** A penalty worked out from the boxes filled, as the pack says: "Wound", -2. Zero or below. */
export interface SheetPenalty {
  name: string;
  value: number;
}

/** A click on a tracker: one step up or down, or one box of a ticked track (counted from 0, left to right) set or cleared. */
export type TrackerChange = { step: 1 | -1 } | { tick: number; on: boolean };

/** The numbers of one group on a sheet ("attributes"), when the sheet has that group. */
export function ratingValues(groups: readonly RatingGroup[] | undefined, id: string): SheetValue[] | undefined {
  return groups?.find((g) => g.id === id)?.values;
}

/**
 * The words that mark a status line next to a number pair ("Lifeblood 13/15"): the pack's own list, or else the
 * names and the labels (of two letters or more) of its trackers that are written as a pair.
 */
export function statusWords(sheet: SheetDef): string[] {
  if (sheet.statusWords) return sheet.statusWords;
  const paired = sheet.trackers.filter((t) => t.kind === "pool" || (t.kind === "boxes" && t.mode === "count"));
  return paired.flatMap((t) => [t.line, ...("short" in t && t.short && t.short.length >= 2 ? [t.short] : [])]);
}
