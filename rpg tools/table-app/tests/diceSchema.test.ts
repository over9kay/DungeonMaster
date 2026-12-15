// What a pack may say about its dice, and what it is told when it says something else: diceSchema in
// shared\dice.ts, and the one check systemSchema adds (a roll may only add numbers the sheet has). The pack loader
// shows a pack author the first mistake only, as the place and the message, so that is what these tests look at.
import { describe, expect, test } from "vitest";
import { addGroups, diceSchema, extraWords, hitWords, kindOf, ladderName, mainRoll, rollById } from "../shared/dice.ts";
import { systemSchema } from "../shared/system.ts";
import { LEMURIA_DICE, LEMURIA_SHEET } from "./helpers/lemuriaSheets.ts";

type Entry = Record<string, unknown>;
const gm = { examples: "Example: 2d6 -> {count:2,sides:6}." };
const sum = (more: Entry = {}) => ({ id: "check", name: "Check", engine: "sum", dice: { count: 2, sides: 6 }, ...more });
const fate = (more: Entry = {}) => ({ id: "luck", name: "Luck Roll", engine: "fate", dice: { count: 4 }, ...more });
const pool = (more: Entry = {}) => ({ id: "test", name: "Test", engine: "pool", dice: { sides: 6, hit: 5, max: 40 }, ...more });
const dice = (rolls: Entry[], more: Entry = {}) => ({ rolls, gm, ...more });

/** Words of the checker itself, which mean nothing to somebody writing a pack. */
const CHECKER_WORDS = /regex|pattern|discriminat|union|undefined|NaN|invalid_/i;

/** What the pack author is told: "accepted", or the first mistake as "where: what". */
function told(input: unknown): string {
  const parsed = diceSchema.safeParse(input);
  if (parsed.success) return "accepted";
  const issue = parsed.error.issues[0];
  const what = issue.code === "unrecognized_keys" ? `unknown entry ${(issue as { keys: string[] }).keys.join(", ")}` : issue.message;
  return `${issue.path.join(".")}: ${what}`;
}

describe("what a pack may say", () => {
  test("one roll of each engine, with everything it can have", () => {
    expect(told(dice([sum({ extra: { max: 2, bonus: "boon", penalty: "bane" }, modifier: { min: -5, max: 5 }, marks: [{ when: "highest", text: "A triumph", tone: "good" }] })]))).toBe("accepted");
    expect(told(dice([sum({ dice: { count: 3, sides: 8, keep: "highest", keepCount: 2 } })]))).toBe("accepted");
    expect(told(dice([sum({ dice: { count: 1, sides: 6, halved: true } })]))).toBe("accepted");
    expect(told(dice([fate({ modifier: { min: -2, max: 8 } })], { ladder: [{ value: 0, name: "Mediocre" }, { value: 1, name: "Average" }] }))).toBe("accepted");
    expect(told(dice([pool({ dice: { sides: 6, hit: 5, max: 40, glitch: "ones", hits: ["success", "successes"] }, limit: { name: "Limit", max: 20 }, explode: { name: "Rule of Six" } })]))).toBe("accepted");
    expect(told(dice([sum(), sum({ id: "d6", name: "Harm d6", kind: "harm", group: "Harm", button: "d6" })]))).toBe("accepted");
  });

  test("Lemuria's dice, as the tests have them, are a good description", () => {
    expect(diceSchema.safeParse(LEMURIA_DICE).success).toBe(true);
    expect(mainRoll(LEMURIA_DICE).id).toBe("task");
    expect(LEMURIA_DICE.rolls.map(kindOf)).toEqual(["task", "damage", "damage", "damage", "damage"]);
    expect(addGroups(LEMURIA_DICE)).toEqual(["attributes", "combat", "careers"]);
  });

  test("the sheet values a roll may add: one group, two groups any with any, or named pairs", () => {
    expect(told(dice([sum({ adds: [{ from: ["skills"], names: ["Skill"] }], modifier: { min: -5, max: 5 } })]))).toBe("accepted");
    expect(told(dice([sum({ adds: [{ from: ["traits", "skills"], names: ["Trait", "Skill"] }], modifier: { min: -5, max: 5 } })]))).toBe("accepted");
    expect(told(dice([sum({ adds: [{ from: ["traits", "skills"], names: ["Fight"], pairs: [{ first: "Brawn", second: "Brawling", note: "bare hands only" }] }], modifier: { min: -5, max: 5 } })]))).toBe("accepted");
    // A pool needs no modifier for them: the numbers picked are its size.
    expect(told(dice([pool({ adds: [{ from: ["traits", "skills"], names: ["Trait", "Skill"] }] })]))).toBe("accepted");
  });
});

describe("what a pack is told about a mistake", () => {
  const cases: [string, unknown, string | RegExp][] = [
    ["no rolls", dice([]), /^rolls: /],
    ["two rolls with one id", dice([sum(), sum()]), 'rolls.1.id: names the roll "check" twice'],
    ["every roll in a group", dice([sum({ group: "Harm", button: "d6" })]), "rolls: has no main roll (every roll is in a group)"],
    ["a group without a button", dice([sum(), sum({ id: "d6", group: "Harm" })]), "rolls.1.button: needs group and button together"],
    ["a button without a group", dice([sum({ button: "d6" })]), "rolls.0.button: needs group and button together"],
    ["an id that starts with a capital", dice([sum({ id: "Check" })]), /^rolls\.0\.id: must be a name of at most 24 letters and digits/],
    ["a name with a colon", dice([sum({ name: "Check: hard" })]), "rolls.0.name: must be a short name without : ; , [ ] or line breaks"],
    ["a name with a comma", dice([sum({ name: "Check, hard" })]), "rolls.0.name: must be a short name without : ; , [ ] or line breaks"],
    ["an unknown engine", dice([sum({ engine: "cards" })]), 'rolls.0.engine: must have an engine: "sum", "fate" or "pool"'],
    ["no engine", dice([{ id: "check", name: "Check", dice: { count: 2, sides: 6 } }]), 'rolls.0.engine: must have an engine: "sum", "fate" or "pool"'],
    ["an unknown entry in a roll", dice([sum({ target: 9 })]), "rolls.0: unknown entry target"],
    ["a pool's entry on a sum", dice([sum({ limit: { name: "Limit", max: 5 } })]), "rolls.0: unknown entry limit"],
    ["extra dice on fate dice", dice([fate({ extra: { max: 1, bonus: "boon", penalty: "bane" } })]), "rolls.0: unknown entry extra"],
    ["keepCount without keep", dice([sum({ dice: { count: 3, sides: 6, keepCount: 2 } })]), "rolls.0.dice.keepCount: has keepCount without keep"],
    ["keeping every die", dice([sum({ dice: { count: 2, sides: 6, keep: "highest", keepCount: 2 } })]), "rolls.0.dice.keep: keeps as many dice as it rolls"],
    ["keeping the one die there is", dice([sum({ dice: { count: 1, sides: 6, keep: "lowest" } })]), "rolls.0.dice.keep: keeps as many dice as it rolls"],
    ["extra dice on a roll that keeps", dice([sum({ dice: { count: 3, sides: 6, keep: "highest", keepCount: 2 }, extra: { max: 2, bonus: "boon", penalty: "bane" } })]), "rolls.0.extra: has extra dice on a roll that already keeps its highest or lowest dice"],
    ["extra dice on a halved die", dice([sum({ dice: { count: 1, sides: 6, halved: true }, extra: { max: 2, bonus: "boon", penalty: "bane" } })]), "rolls.0.extra: has extra dice on a halved die"],
    ["special results on a halved die", dice([sum({ dice: { count: 1, sides: 6, halved: true }, marks: [{ when: "highest", text: "A triumph", tone: "good" }] })]), "rolls.0.marks: has special results on a halved die"],
    ["a halved die with odd sides", dice([sum({ dice: { count: 1, sides: 5, halved: true } })]), "rolls.0.dice.sides: halves a die with an odd number of sides"],
    ["more than ten dice with the extra ones", dice([sum({ dice: { count: 8, sides: 6 }, extra: { max: 3, bonus: "boon", penalty: "bane" } })]), "rolls.0.extra.max: makes more than 10 dice with its extra dice"],
    // (A pool may have a modifier since stage 5: dice added or taken off. shadowrunDice.test.ts tries it.)
    ["penalties that are no names", dice([pool({ modifier: { min: -3, max: 3, penalties: ["Wounds 2"] } })]), /^rolls\.0\.modifier\.penalties\.0: must be a plain word/],
    ["an explode that rolls a maximum it does not pay from", dice([pool({ explode: { name: "Push", dice: "trackerMax" } })]), "rolls.0.explode.dice: adds the paying tracker's maximum in dice, but is not paid from a tracker"],
    ["noLimit: false", dice([pool({ explode: { name: "Push", noLimit: false } })]), "rolls.0.explode.noLimit: can only be true: leave the entry out otherwise"],
    ["sheet numbers with nothing to add them to", dice([fate({ adds: [{ from: ["skills"], names: ["Skill"] }] })]), "rolls.0.adds: adds numbers of the sheet but has no modifier to add them to"],
    ["sheet numbers on a roll that is not the main one", dice([sum(), sum({ id: "other", name: "Other", modifier: { min: 0, max: 5 }, adds: [{ from: ["skills"], names: ["Skill"] }] })]), 'rolls.1.adds: gives the roll "other" numbers of the sheet to add, but only the main roll (the first one without a group) can have them'],
    ["a roll called gm", dice([sum({ id: "gm" })]), 'rolls.0.id: cannot be called "gm": that name is for the rolls of the Game Master'],
    ["a roll of the kind gm", dice([sum({ kind: "gm" })]), 'rolls.0.kind: cannot be of the kind "gm": that kind is for the rolls of the Game Master'],
    ["two dice halved", dice([sum({ dice: { count: 2, sides: 6, halved: true } })]), "rolls.0.dice.halved: can only be halved when it is one die"],
    ["halved: false", dice([sum({ dice: { count: 1, sides: 6, halved: false } })]), "rolls.0.dice.halved: can only be true: leave the entry out otherwise"],
    ["too many dice", dice([sum({ dice: { count: 11, sides: 6 } })]), /^rolls\.0\.dice\.count: /],
    ["a modifier whose lowest is above 0", dice([sum({ modifier: { min: 1, max: 5 } })]), /^rolls\.0\.modifier\.min: /],
    ["the same special result twice", dice([sum({ marks: [{ when: "highest", text: "A", tone: "good" }, { when: "highest", text: "B", tone: "bad" }] })]), "rolls.0.marks: names the same result twice"],
    ["a special result on something else", dice([sum({ marks: [{ when: "doubles", text: "A", tone: "good" }] })]), /^rolls\.0\.marks\.0\.when: /],
    ["a hit number above the sides", dice([pool({ dice: { sides: 6, hit: 7, max: 10 } })]), "rolls.0.dice.hit: has a hit number above its dice's sides"],
    ["a pool larger than the Table rolls", dice([pool({ dice: { sides: 6, hit: 5, max: 61 } })]), /^rolls\.0\.dice\.max: /],
    ["another glitch rule", dice([pool({ dice: { sides: 6, hit: 5, max: 10, glitch: "doubles" } })]), /^rolls\.0\.dice\.glitch: /],
    ["pairs with one group", dice([sum({ adds: [{ from: ["skills"], names: ["Skill"], pairs: [{ first: "A", second: "B" }] }] })]), "rolls.0.adds.0.pairs: has pairs but not two groups in from"],
    ["two groups, one row name", dice([sum({ adds: [{ from: ["traits", "skills"], names: ["Trait"] }] })]), "rolls.0.adds.0.names: must name two rows"],
    ["pairs, two row names", dice([sum({ adds: [{ from: ["traits", "skills"], names: ["A", "B"], pairs: [{ first: "A", second: "B" }] }] })]), "rolls.0.adds.0.names: must name one row"],
    ["three groups", dice([sum({ adds: [{ from: ["a", "b", "c"], names: ["A"] }] })]), /^rolls\.0\.adds\.0\.from: /],
    ["a ladder that names a value twice", dice([fate()], { ladder: [{ value: 1, name: "Fair" }, { value: 1, name: "Good" }] }), "ladder: names a value twice"],
    ["no words for the Game Master's tool", { rolls: [sum()] }, "gm: is missing: the examples for the Game Master's dice tool"],
    ["examples over two lines", dice([sum()], { gm: { examples: "One.\nTwo." } }), "gm.examples: must be one line of plain text"],
    ["a task switch with nothing to show", dice([sum()], { gm: { ...gm, task: "true when this is a Check" } }), "gm.task: describes a task switch, but the main roll has no special results to show"],
    ["an unknown entry", dice([sum()], { cards: true }), ": unknown entry cards"],
  ];
  for (const [what, input, expected] of cases) {
    test(what, () => {
      const said = told(input);
      if (typeof expected === "string") expect(said).toBe(expected);
      else expect(said).toMatch(expected);
      expect(said).not.toMatch(CHECKER_WORDS);
    });
  }
});

test("a roll may only add numbers of a group the pack's sheet has", () => {
  const system = (rolls: Entry[], sheet: unknown = LEMURIA_SHEET) => ({
    format: 8,
    id: "bol",
    name: "Barbarians of Lemuria",
    version: "1.0.0",
    words: { campaign: "saga", character: "hero", characters: "heroes", liveNumbers: "Lifeblood" },
    prose: { start: ["rules.md"] },
    sheet,
    dice: dice(rolls),
  });
  expect(systemSchema.safeParse(system([sum({ adds: [{ from: ["attributes", "careers"], names: ["Attribute", "Career"] }], modifier: { min: -5, max: 5 } })])).success).toBe(true);
  const wrong = systemSchema.safeParse(system([sum({ adds: [{ from: ["attributes", "spells"], names: ["Attribute", "Spell"] }], modifier: { min: -5, max: 5 } })]));
  expect(wrong.success).toBe(false);
  expect(wrong.error!.issues[0]).toMatchObject({ path: ["dice", "rolls"], message: 'a roll adds numbers from "spells", but the sheet has no ratings with that id' });
  // Dice take whole numbers only: a group whose numbers may have decimals cannot be added.
  const halves = { ...LEMURIA_SHEET, ratings: LEMURIA_SHEET.ratings.map((r) => (r.id === "careers" ? { ...r, decimals: true } : r)) };
  const fractions = systemSchema.safeParse(system([sum({ adds: [{ from: ["attributes", "careers"], names: ["Attribute", "Career"] }], modifier: { min: -5, max: 5 } })], halves));
  expect(fractions.success).toBe(false);
  expect(fractions.error!.issues[0]).toMatchObject({ path: ["dice", "rolls"], message: 'a roll adds numbers from "careers", but those may have decimals and dice only take whole numbers' });
});

test("the small readers of a pack's dice", () => {
  const d = diceSchema.parse(dice([pool({ group: "Tests", button: "T" }), fate(), sum()], { ladder: [{ value: 2, name: "Fair" }, { value: -1, name: "Poor" }] }));
  // The main roll is the first one that is in no group.
  expect(mainRoll(d).id).toBe("luck");
  expect(rollById(d, "check")?.engine).toBe("sum");
  expect(rollById(d, "none")).toBeUndefined();
  expect(rollById(d, 7)).toBeUndefined();
  expect(ladderName(d, 2)).toBe("Fair");
  expect(ladderName(d, -1)).toBe("Poor");
  expect(ladderName(d, 3)).toBeUndefined();
  expect(ladderName(undefined, 2)).toBeUndefined();
  expect(extraWords(1, { bonus: "boon", penalty: "bane" })).toBe("1 boon die");
  expect(extraWords(-2, { bonus: "boon", penalty: "bane" })).toBe("2 bane dice");
  const p = d.rolls[0];
  expect(p.engine === "pool" && hitWords(p)).toEqual(["hit", "hits"]);
});
