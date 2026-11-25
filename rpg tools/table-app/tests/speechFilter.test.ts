import { expect, test } from "vitest";
import { speakableLine, splitSentences } from "../server/speechFilter.ts";

test("narration is spoken as written", () => {
  expect(speakableLine("The cellar smells of sour lees.")).toBe("The cellar smells of sour lees.");
});

test("a roll line is never spoken", () => {
  expect(speakableLine("`Wolf – Sneak: 2d6 = 9 +2 agility +1 thief = 12 → success.`")).toBeNull();
  expect(speakableLine("- `Bear – Attack: 10 +1 +3 = 14 → hit.`")).toBeNull();
  expect(speakableLine("`Bear – Lifeblood 13/15` · `Wolf – Lifeblood 11/11`")).toBeNull();
});

test("inline code inside narration is dropped, the rest is spoken", () => {
  expect(speakableLine("Bear, roll 2d6 `+3 melee` for the attack.")).toBe("Bear, roll 2d6 for the attack.");
});

test("tables, rules and fences are not spoken", () => {
  for (const line of ["| Bear | 13/15 |", "|---|---|", "---", "***", "___", "```", "```text", "", "   "]) {
    expect(speakableLine(line)).toBeNull();
  }
});

test("mechanics written without code marks are not spoken either", () => {
  expect(speakableLine("Bear – Lifeblood 13/15, Hero Points 3 · Wolf – Lifeblood 11/11, Hero Points 2")).toBeNull();
  expect(speakableLine("Wolf – Sneak: 2d6 = 9 +2 agility +1 thief = 12 → success.")).toBeNull();
  expect(speakableLine("**Round 2** · Bear 13/15 · Wolf 11/11 · Foes: 1 house man")).toBeNull();
  expect(speakableLine("Damage: d6H (2,5) = 5 +3 = 8")).toBeNull();
});

test("narration that merely mentions dice or numbers is still spoken", () => {
  expect(speakableLine("Bear: roll 2d6 for the attack.")).toBe("Bear: roll 2d6 for the attack.");
  expect(speakableLine("He owes you 300 gold pieces and 2 horses.")).toBe("He owes you 300 gold pieces and 2 horses.");
});

test("the leftover of a roll line is not spoken", () => {
  expect(speakableLine("`Bear – Attack: 2d6 = 10 +3 = 13` → hit, 5 damage.")).toBeNull();
  expect(speakableLine("`Wolf 11/11` and holding.")).toBeNull();
});

test("a code span that was never closed silences the whole line", () => {
  expect(speakableLine("`Bear – Attack: 2d6 = 10")).toBeNull();
  expect(speakableLine("He swings. `Bear – Att")).toBeNull();
});

test("tables are not spoken, with or without a leading bar, quoted or not", () => {
  expect(speakableLine("> | Bear | 13/15 |")).toBeNull();
  expect(speakableLine("Bear | 13/15 | 3")).toBeNull();
  expect(speakableLine("- | a | b |")).toBeNull();
});

test("markdown marks are removed", () => {
  expect(speakableLine("## The wine cellars of the **House of Nine Bones**")).toBe("The wine cellars of the House of Nine Bones");
  expect(speakableLine("- *Izzara* hisses a _Malakutian_ word.")).toBe("Izzara hisses a Malakutian word.");
  expect(speakableLine('> "Stop him!"')).toBe('"Stop him!"');
  expect(speakableLine("See [the rulebook](https://example.com/x).")).toBe("See the rulebook.");
  expect(speakableLine("1. First, the door.")).toBe("First, the door.");
});

test("a line of only marks is not spoken", () => {
  expect(speakableLine("**·**")).toBeNull();
  expect(speakableLine("- —")).toBeNull();
});

test("words with hyphens and apostrophes survive", () => {
  expect(speakableLine("The bone-studded jerkin isn't Wolf's.")).toBe("The bone-studded jerkin isn't Wolf's.");
  expect(speakableLine("snake_case_word stays")).toBe("snake_case_word stays");
});

test("German text keeps its characters", () => {
  expect(speakableLine("„Tut es leise“, flüstert Izzara.")).toBe("„Tut es leise“, flüstert Izzara.");
});

test("sentences split after end marks and closing quotes", () => {
  expect(splitSentences('The lantern falls. "Murder!" he screams. Then silence…  Nothing moves.')).toEqual([
    "The lantern falls.",
    '"Murder!" he screams.',
    "Then silence…",
    "Nothing moves.",
  ]);
});

test("a closing quote stays with its sentence", () => {
  expect(splitSentences('Izzara hisses: "Do it quietly or do it fast." The lantern swings closer.')).toEqual([
    'Izzara hisses: "Do it quietly or do it fast."',
    "The lantern swings closer.",
  ]);
});

test("numbers and initials do not split", () => {
  expect(splitSentences("He owes 3.5 talents to J. R. Vhorza of Urceb.")).toEqual(["He owes 3.5 talents to J. R. Vhorza of Urceb."]);
});

test("German abbreviations and ordinals do not split a sentence", () => {
  expect(splitSentences("Der Händler verkauft z. B. Schwerter und Äxte.")).toEqual(["Der Händler verkauft z. B. Schwerter und Äxte."]);
  expect(splitSentences("Er öffnet Tür Nr. 3 und geht hinein.")).toEqual(["Er öffnet Tür Nr. 3 und geht hinein."]);
  expect(splitSentences("Ihr erreicht die Stadt am 3. Tag der Reise.")).toEqual(["Ihr erreicht die Stadt am 3. Tag der Reise."]);
  expect(splitSentences("Dr. Vhorza Kesh waits for you downstairs.")).toEqual(["Dr. Vhorza Kesh waits for you downstairs."]);
});

test("very short pieces join the next sentence", () => {
  expect(splitSentences("No. He will not open the door.")).toEqual(["No. He will not open the door."]);
});

test("a very long sentence is cut at a comma", () => {
  const long = "a".repeat(200) + ", " + "b".repeat(300) + ".";
  const parts = splitSentences(long);
  expect(parts).toHaveLength(2);
  expect(parts[0].endsWith(",")).toBe(true);
  expect(parts.every((p) => p.length <= 400)).toBe(true);
});

test("a very long run without any comma is still cut", () => {
  const parts = splitSentences("word ".repeat(200).trim() + ".");
  expect(parts.length).toBeGreaterThan(1);
  expect(parts.every((p) => p.length <= 400)).toBe(true);
  expect(parts.join(" ")).toBe("word ".repeat(200).trim() + ".");
});

test("text without an end mark is one sentence", () => {
  expect(splitSentences("Bear, Wolf: what do you do")).toEqual(["Bear, Wolf: what do you do"]);
});

test("empty text gives no sentences", () => {
  expect(splitSentences("   ")).toEqual([]);
});
