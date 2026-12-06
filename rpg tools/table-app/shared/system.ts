import { z } from "zod";
import { addGroups, diceSchema, limitGroups, maxTrackers, payTags, payTrackers, penaltyNames, rollPayTrackers } from "./dice.ts";
import { SCENE_IDS } from "./ambience.ts";
import { LOOK_IDS } from "./looks.ts";
import { sceneSchema } from "./scene.ts";
import { sheetSchema } from "./sheet.ts";

// One game's pack: a folder in "rpg tools\GMSkill\systems" that holds everything about that game. system.json is its
// data half, for the Table; the .md files beside it are its prose half, for the Game Master.
//
// Only what the Table reads today is described here. A file that says more than this is refused, so a pack written
// for a later Table is reported in plain words instead of being half understood.

/** A pack's folder name, and what a campaign's campaign.json names: "bol". */
export const SYSTEM_ID = /^[a-z][a-z0-9-]{0,30}$/;

/** The format of system.json this Table reads. */
export const SYSTEM_FORMAT = 8;

const word = z.string().regex(/^[\p{L}][\p{L} '-]{0,30}$/u, "must be a plain word");
/** One line of plain text that can stand in the middle of a sentence of the Game Master's notes. */
const line = z.string().trim().min(1).max(80).regex(/^[^\r\n\t`]+$/, "must be one line of plain text");
const proseFile = z.string().regex(/^[a-z][a-z0-9-]{0,40}\.md$/, "must be the name of an .md file of the pack, in small letters");

export const systemSchema = z
  .strictObject({
  format: z.literal(SYSTEM_FORMAT),
  /** The same as the pack's folder name. */
  id: z.string().regex(SYSTEM_ID),
  /** The game's name as people say it: "Barbarians of Lemuria". */
  name: line,
  /** Which edition or printing the pack follows: "Mythic+ Edition". */
  edition: line.optional(),
  /** Counted up whenever the pack changes, so two PCs can tell whether they play by the same pack. */
  version: z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/, "must look like 1.0.0"),
  /** What this game calls things, in small letters, as they stand in the middle of a sentence. */
  words: z.strictObject({
    /** One whole story: "saga". */
    campaign: word,
    /** A player's character: "hero". */
    character: word,
    /** More than one of them: "heroes". */
    characters: word,
    /** The numbers on the sheet that change during play and are shown live: "Lifeblood and Hero Point" (… changes). */
    liveNumbers: line,
  }),
  /** The pack's prose. */
  prose: z.strictObject({
    /** The files handed to the Game Master when an evening starts, in this order; rules.md is always the first. */
    start: z.array(proseFile).min(1).max(12).refine((files) => new Set(files).size === files.length, "names a file twice"),
  }),
  /** The game's character sheets: which lines of a sheet in party.md are live numbers, groups of named numbers and lists (sheet.ts). */
  sheet: sheetSchema,
  /** The game's dice: the rolls the players' dice buttons offer, and what the Game Master's dice tool is told (dice.ts). */
  dice: diceSchema,
  /** The game's fights and scenes: kinds of opponents, the order of action, tags and counters (scene.ts). Without it the game has no fight on screen. */
  scene: sceneSchema.optional(),
  /**
   * The background sounds this game offers (shared/ambience.ts), for the Game Master and the players' Scene list.
   * Without it: the fourteen sounds of the old world (tavern to battle).
   */
  sounds: z
    .array(z.enum(SCENE_IDS))
    .min(1)
    .max(40)
    .refine((ids) => new Set(ids).size === ids.length, "names a sound twice")
    .optional(),
  /** How the game shows itself on the Table's pages. Without it: the torchlit look, and a card that only names the game. */
  look: z
    .strictObject({
      /** The look that is this game's own (shared\looks.ts); a campaign may choose another. */
      theme: z.enum(LOOK_IDS),
      /** A short name for the badge on a campaign's card: "Lemuria". */
      badge: z.string().trim().min(1).max(16).regex(/^[^\r\n\t`]+$/, "must be one or two plain words"),
      /** The game in a sentence or two, for someone choosing a game for a new campaign. */
      about: z.string().trim().min(1).max(200).regex(/^[^\r\n\t`]+$/, "must be one line of plain text"),
      /** Its dice in a few words: "2d6 + attribute + career". */
      dice: line,
      /**
       * The style line put in front of every painted picture of this game, so that they look like one book. A
       * campaign's own looks.json may name another. Without it: the Table's old sword-and-sorcery line.
       */
      pictures: z.string().trim().min(1).max(300).regex(/^[^\r\n\t`]+$/, "must be one line of plain text").optional(),
    })
    .optional(),
})
  .superRefine((system, ctx) => {
    // A roll may only add numbers of a group the sheet has.
    const groups = new Map(system.sheet.ratings.map((r) => [r.id, r]));
    for (const g of addGroups(system.dice)) {
      const group = groups.get(g);
      if (!group) ctx.addIssue({ code: "custom", message: `a roll adds numbers from "${g}", but the sheet has no ratings with that id`, path: ["dice", "rolls"] });
      // Dice only take whole numbers.
      else if ((group as { decimals?: boolean }).decimals) ctx.addIssue({ code: "custom", message: `a roll adds numbers from "${g}", but those may have decimals and dice only take whole numbers`, path: ["dice", "rolls"] });
    }
    // A follow-up is paid from a number of the sheet the Table can count down.
    for (const id of payTrackers(system.dice)) {
      const tracker = system.sheet.trackers.find((t) => t.id === id);
      if (!tracker) ctx.addIssue({ code: "custom", message: `a follow-up is paid from "${id}", but the sheet has no tracker with that id`, path: ["dice", "after"] });
      else if ((tracker as { gmKept?: true }).gmKept) ctx.addIssue({ code: "custom", message: `a follow-up is paid from "${id}", but the Game Master keeps that number`, path: ["dice", "after"] });
      else if (tracker.kind !== "counter" && tracker.kind !== "pool") ctx.addIssue({ code: "custom", message: `a follow-up is paid from "${id}", but only a counter or a pool can pay`, path: ["dice", "after"] });
    }
    // So is a roll paid for when it is made (Push the Limit before the roll).
    for (const id of rollPayTrackers(system.dice)) {
      const tracker = system.sheet.trackers.find((t) => t.id === id);
      if (!tracker) ctx.addIssue({ code: "custom", message: `a roll is paid from "${id}", but the sheet has no tracker with that id`, path: ["dice", "rolls"] });
      else if ((tracker as { gmKept?: true }).gmKept) ctx.addIssue({ code: "custom", message: `a roll is paid from "${id}", but the Game Master keeps that number`, path: ["dice", "rolls"] });
      else if (tracker.kind !== "counter" && tracker.kind !== "pool") ctx.addIssue({ code: "custom", message: `a roll is paid from "${id}", but only a counter or a pool can pay`, path: ["dice", "rolls"] });
    }
    // A maximum rolled in dice (Push the Limit's Edge rating) is the second number of a pool.
    for (const id of maxTrackers(system.dice)) {
      const tracker = system.sheet.trackers.find((t) => t.id === id);
      if (tracker && tracker.kind !== "pool") ctx.addIssue({ code: "custom", message: `a roll adds the maximum of "${id}" in dice, but only a pool has a maximum`, path: ["dice"] });
    }
    // A limit read off the sheet comes from a group of whole numbers the sheet has.
    for (const g of limitGroups(system.dice)) {
      const group = groups.get(g);
      if (!group) ctx.addIssue({ code: "custom", message: `a limit is read from "${g}", but the sheet has no ratings with that id`, path: ["dice", "rolls"] });
      else if ((group as { decimals?: boolean }).decimals) ctx.addIssue({ code: "custom", message: `a limit is read from "${g}", but those may have decimals and a limit is a whole number`, path: ["dice", "rolls"] });
    }
    // A penalty a roll takes is worked out from the sheet's count boxes.
    const penalties = new Set(system.sheet.trackers.flatMap((t) => (t.kind === "boxes" && t.mode === "count" && t.penalty ? [t.penalty.name] : [])));
    for (const name of penaltyNames(system.dice)) {
      if (!penalties.has(name)) ctx.addIssue({ code: "custom", message: `a roll takes the penalty "${name}", but no count boxes of the sheet give a penalty of that name`, path: ["dice", "rolls"] });
    }
    // Or from the count of a tag on the scene.
    for (const id of payTags(system.dice)) {
      const kind = system.scene?.tags?.find((t) => t.id === id);
      if (!kind) ctx.addIssue({ code: "custom", message: `a follow-up is paid from tags of the kind "${id}", but the scene has no such kind`, path: ["dice", "after"] });
      else if (!kind.counts) ctx.addIssue({ code: "custom", message: `a follow-up is paid from tags of the kind "${id}", but those carry no count`, path: ["dice", "after"] });
    }
  });

export type System = z.infer<typeof systemSchema>;

/** The words of a pack, as the Table's notes for the Game Master use them. */
export type SystemWords = System["words"];
