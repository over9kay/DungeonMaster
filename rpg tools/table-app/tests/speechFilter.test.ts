import { expect, test } from "vitest";
import { parseDialogueLine, parseVoiceHint, speakableLine, splitSentences, statusPattern } from "../server/voice/speechFilter.ts";
import { NO_SHEET, statusWords } from "../shared/sheet.ts";
import { LEMURIA_SHEET } from "./helpers/lemuriaSheets.ts";

/** Lemuria's status words, as the Table hands them to the filter. */
const LEMURIA = statusPattern(statusWords(LEMURIA_SHEET));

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

test("a character's line gives the quoted words to the character and the rest to the narrator", () => {
  expect(parseDialogueLine('**Tarsk:** "Turn back, fools!" he snarls, then softer: "Please."')).toEqual([
    { speaker: "Tarsk", text: "Turn back, fools!" },
    { speaker: null, text: "he snarls, then softer:" },
    { speaker: "Tarsk", text: "Please." },
  ]);
});

test("both label forms work, also after a quote mark or a bullet", () => {
  const want = [{ speaker: "Tarsk", text: "Back!" }];
  for (const line of ['**Tarsk:** "Back!"', '**Tarsk**: "Back!"', '> **Tarsk:** "Back!"', '- **Tarsk:** "Back!"', '  > - **Tarsk**:"Back!"']) {
    expect(parseDialogueLine(line)).toEqual(want);
  }
});

test("all the quote styles pair up", () => {
  expect(parseDialogueLine("**Vorga die Schmiedin:** „Noch einen Schritt, und ich schmiede dich ins Tor.“ Sie hebt den Hammer.")).toEqual([
    { speaker: "Vorga die Schmiedin", text: "Noch einen Schritt, und ich schmiede dich ins Tor." },
    { speaker: null, text: "Sie hebt den Hammer." },
  ]);
  expect(parseDialogueLine("**Tarsk:** “Go.” He waits.")).toEqual([{ speaker: "Tarsk", text: "Go." }, { speaker: null, text: "He waits." }]);
  expect(parseDialogueLine("**Tarsk:** »Geh.« Er wartet.")).toEqual([{ speaker: "Tarsk", text: "Geh." }, { speaker: null, text: "Er wartet." }]);
  expect(parseDialogueLine("**Tarsk:** «Geh.» Er wartet.")).toEqual([{ speaker: "Tarsk", text: "Geh." }, { speaker: null, text: "Er wartet." }]);
});

test("apostrophes stay inside the character's words", () => {
  expect(parseDialogueLine(`**Tarsk:** "Don't, it's Wolf's."`)).toEqual([{ speaker: "Tarsk", text: "Don't, it's Wolf's." }]);
});

test("a quote that never closes runs to the end of the line", () => {
  expect(parseDialogueLine('**Tarsk:** "Turn back, or')).toEqual([{ speaker: "Tarsk", text: "Turn back, or" }]);
});

test("a quote set in italics still belongs to the character", () => {
  const parts = parseDialogueLine('**Tarsk:** *"Back!"* he hisses.');
  expect(parts?.map((p) => [p.speaker, speakableLine(p.text)])).toEqual([
    ["Tarsk", "Back!"],
    [null, "he hisses."],
  ]);
});

test("a bold label without a quote after it is not a character's line", () => {
  expect(parseDialogueLine("**Round 2:** the guards close in.")).toBeNull();
  expect(parseDialogueLine("**Note:** Bear has 3 Hero Points left.")).toBeNull();
  expect(parseDialogueLine('He says: "Back!"')).toBeNull();
  expect(parseDialogueLine('*Tarsk:* "Back!"')).toBeNull();
});

test("the narrator's own labels are read by the narrator", () => {
  expect(parseDialogueLine('**GM:** "Roll for it."')).toEqual([{ speaker: null, text: "Roll for it." }]);
  expect(parseDialogueLine('**Erzähler:** „Es wird dunkel.“')).toEqual([{ speaker: null, text: "Es wird dunkel." }]);
});

test("a comment line is never spoken", () => {
  expect(speakableLine("<!-- voice: Tarsk, man, young -->")).toBeNull();
  expect(speakableLine("> <!-- voice: Tarsk -->")).toBeNull();
  expect(speakableLine("<!-- voice: Tar")).toBeNull();
  expect(speakableLine("He waits. <!-- a note --> Then he goes.")).toBe("He waits. Then he goes.");
});

test("voice hints are read in English and German", () => {
  expect(parseVoiceHint("<!-- voice: Tarsk, man, young -->")).toEqual({ name: "Tarsk", gender: "man", age: "young" });
  expect(parseVoiceHint("<!-- voice: Vorga die Schmiedin, Frau, alt -->")).toEqual({ name: "Vorga die Schmiedin", gender: "woman", age: "old" });
  expect(parseVoiceHint("<!--voice:Little Ash, child-->")).toEqual({ name: "Little Ash", gender: "child" });
  expect(parseVoiceHint("<!-- voice: Kesh -->")).toEqual({ name: "Kesh" });
});

test("other comments and broken hints are not hints", () => {
  expect(parseVoiceHint("<!-- just a note -->")).toBeNull();
  expect(parseVoiceHint("<!-- voice: , man -->")).toBeNull();
  expect(parseVoiceHint("<!-- voice: Tarsk")).toBeNull();
  expect(parseVoiceHint("voice: Tarsk, man")).toBeNull();
});

test("two characters on one line each speak their own words, and the second label is not read", () => {
  expect(parseDialogueLine('**Tarsk:** "Back!" **Vorga:** "No, you go back!"')).toEqual([
    { speaker: "Tarsk", text: "Back!" },
    { speaker: "Vorga", text: "No, you go back!" },
  ]);
  expect(parseDialogueLine('**Tarsk:** "Back!" he says. **Vorga**: *"Never."* **GM:** "Silence falls."')).toEqual([
    { speaker: "Tarsk", text: "Back!" },
    { speaker: null, text: "he says." },
    { speaker: "Vorga", text: "Never." },
    { speaker: null, text: "Silence falls." },
  ]);
});

test("a label after a star bullet, or with a curly apostrophe in the name, is not read", () => {
  expect(parseDialogueLine('* **Tarsk:** "Turn back, fools!" he snarls.')).toEqual([
    { speaker: "Tarsk", text: "Turn back, fools!" },
    { speaker: null, text: "he snarls." },
  ]);
  expect(parseDialogueLine("**Ka’thar:** \"Turn back!\"")).toEqual([{ speaker: "Ka’thar", text: "Turn back!" }]);
});

// ---- the game's status words ----
// A status line next to ONE number pair ("Lifeblood 13/15") is only known by the game's own words, which come from
// its pack. Lemuria's are the five the filter once had built in.

test("a status line next to one number pair is not spoken when the game's status words are given", () => {
  for (const line of ["Bear – Lifeblood 13/15", "Lifeblood 13/15", "**Bear** · LB 13/15", "Wolf: HP 2/5.", "- Hero Points: 3/5", "> Wolf has one hero point of 1/5 left.", "bear – lifeblood 13 / 15"]) {
    expect(speakableLine(line, LEMURIA)).toBeNull();
  }
});

test("without a pattern a line with one pair is spoken while a line with two pairs is not", () => {
  expect(speakableLine("Bear – Lifeblood 13/15")).toBe("Bear – Lifeblood 13/15");
  expect(speakableLine("Bear – Lifeblood 13/15", null)).toBe("Bear – Lifeblood 13/15");
  expect(speakableLine("**Bear** · LB 13/15")).toBe("Bear · LB 13/15");
  expect(speakableLine("Bear – Lifeblood 13/15 · Wolf – Lifeblood 11/11")).toBeNull();
  expect(speakableLine("Bear – Lifeblood 13/15 · Wolf – Lifeblood 11/11", null)).toBeNull();
  expect(speakableLine("Bear 13/15, Wolf 11/11")).toBeNull();
  // Two pairs make a status line with the game's words as well, whether one of the words is there or not.
  expect(speakableLine("Bear 13/15, Wolf 11/11", LEMURIA)).toBeNull();
});

test("with Lemuria's status words, what was spoken is still spoken and what was not is still not", () => {
  const spoken: [string, string][] = [
    ["The cellar smells of sour lees.", "The cellar smells of sour lees."],
    ["Bear, roll 2d6 `+3 melee` for the attack.", "Bear, roll 2d6 for the attack."],
    ["Bear: roll 2d6 for the attack.", "Bear: roll 2d6 for the attack."],
    ["He owes you 300 gold pieces and 2 horses.", "He owes you 300 gold pieces and 2 horses."],
    ["He waits. <!-- a note --> Then he goes.", "He waits. Then he goes."],
    // A status word without a number pair is narration.
    ["**Note:** Bear has 3 Hero Points left.", "Note: Bear has 3 Hero Points left."],
    ["Your lifeblood runs cold.", "Your lifeblood runs cold."],
    // A number pair without a status word is narration too.
    ["He takes 2/3 of the gold.", "He takes 2/3 of the gold."],
  ];
  for (const [line, text] of spoken) expect(speakableLine(line, LEMURIA)).toBe(text);
  const silent = [
    "`Wolf – Sneak: 2d6 = 9 +2 agility +1 thief = 12 → success.`",
    "- `Bear – Attack: 10 +1 +3 = 14 → hit.`",
    "`Bear – Lifeblood 13/15` · `Wolf – Lifeblood 11/11`",
    "Bear – Lifeblood 13/15, Hero Points 3 · Wolf – Lifeblood 11/11, Hero Points 2",
    "Wolf – Sneak: 2d6 = 9 +2 agility +1 thief = 12 → success.",
    "**Round 2** · Bear 13/15 · Wolf 11/11 · Foes: 1 house man",
    "Damage: d6H (2,5) = 5 +3 = 8",
    "`Bear – Attack: 2d6 = 10 +3 = 13` → hit, 5 damage.",
    "`Wolf 11/11` and holding.",
    "| Bear | 13/15 |",
    "Bear | 13/15 | 3",
  ];
  for (const line of silent) expect(speakableLine(line, LEMURIA)).toBeNull();
});

test("Lemuria's five words match exactly what the built-in pattern matched", () => {
  /** The pattern the filter had before the words came from the pack. */
  const BUILT_IN = /\b(lifeblood|hero points?|LB|HP)\b/i;
  expect(statusWords(LEMURIA_SHEET)).toEqual(["lifeblood", "hero point", "hero points", "LB", "HP"]);
  // Twenty lines, each with one number pair: is one of the words on it?
  const lines: [string, boolean][] = [
    ["Bear – Lifeblood 13/15", true],
    ["lifeblood 3/15, and falling", true],
    ["LIFEBLOOD: 0/12", true],
    ["Wolf has 2/5 Hero Points left.", true],
    ["One hero point of 5/5 is gone.", true],
    ["HERO POINTS 4/5", true],
    ["Bear · LB 13/15", true],
    ["lb 9/11 after the blow", true],
    ["Wolf (HP 2/5)", true],
    ["hp: 5/5", true],
    ["Bear's LB: 13/15, HP full", true],
    ["The Lifeblood-drinker takes 2/3 of the gold.", true],
    ["Bear 13/15", false],
    ["HPs are 3/5 now.", false],
    ["The album is 3/5 full.", false],
    ["A bulb burns in 1/2 of the lamps.", false],
    ["The heroes point at 2/3 of the map.", false],
    ["He drinks 1/2 of the lifebloods of Zalut.", false],
    ["Superhero points: 3/5", false],
    ["Chp 2/9 of the saga.", false],
  ];
  expect(lines).toHaveLength(20);
  for (const [line, expected] of lines) {
    expect([line, BUILT_IN.test(line)]).toEqual([line, expected]);
    expect([line, LEMURIA!.test(line)]).toEqual([line, expected]);
    // And so the line is spoken or not as it was.
    expect([line, speakableLine(line, LEMURIA) === null]).toEqual([line, expected]);
  }
});

test("a status word inside another word does not count", () => {
  for (const line of ["HPs 3/5", "The album: 3/5", "A bulb, 1/2 lit", "Lifebloods 3/5", "Superhero points 3/5", "Hero pointers 3/5", "HP2 3/5", "Gewölb 3/5"]) {
    expect([line, LEMURIA!.test(line)]).toEqual([line, false]);
    expect(speakableLine(line, LEMURIA)).not.toBeNull();
  }
  // The same words standing alone, whatever is written around them.
  for (const line of ["HP 3/5", "(HP) 3/5", "HP: 3/5", "the LB, 3/5", "Lifeblood. 3/5", "Hero-Points? No: hero points 3/5", "«HP» 3/5"]) {
    expect([line, LEMURIA!.test(line)]).toEqual([line, true]);
  }
  const vigor = statusPattern(["vigor", "VG"])!;
  expect(vigor.test("Vigor 3/5")).toBe(true);
  expect(vigor.test("vg 3/5")).toBe(true);
  expect(vigor.test("Invigorated 3/5")).toBe(false);
  expect(vigor.test("VGA 3/5")).toBe(false);
});

test("a status word is matched whatever its capitals, and two words whatever the space between them", () => {
  const p = statusPattern(["silver coins"])!;
  expect(p.test("Silver Coins 3/5")).toBe(true);
  expect(p.test("SILVER  COINS 3/5")).toBe(true);
  expect(p.test("silvercoins 3/5")).toBe(false);
  expect(p.test("silver 3/5 coins")).toBe(false);
});

test("a status word with a regex character is taken literally", () => {
  const dot = statusPattern(["a.b"])!;
  expect(dot.test("a.b 3/5")).toBe(true);
  expect(dot.test("axb 3/5")).toBe(false);
  const plus = statusPattern(["HP+"])!;
  expect(plus.test("HP+ 3/5")).toBe(true);
  expect(plus.test("HP 3/5")).toBe(false);
  expect(plus.test("HPP 3/5")).toBe(false);
  const brackets = statusPattern(["(LB)", "[x]"])!;
  expect(brackets.test("(LB) 3/5")).toBe(true);
  expect(brackets.test("[x] 3/5")).toBe(true);
  expect(brackets.test("LB 3/5")).toBe(false);
  expect(brackets.test("x 3/5")).toBe(false);
  const bar = statusPattern(["a|b"])!;
  expect(bar.test("a|b 3/5")).toBe(true);
  expect(bar.test("a 3/5")).toBe(false);
  expect(bar.test("b 3/5")).toBe(false);
  const backslash = statusPattern(["w\\d"])!;
  expect(backslash.test("w\\d 3/5")).toBe(true);
  expect(backslash.test("w5 3/5")).toBe(false);
  // Characters that would break a pattern on their own do not.
  const marks = statusPattern(["(", "[", "*", "?", "^", "$", "{", "}", ")", "]", "\\", "+", "."])!;
  expect(marks.test("* 3/5")).toBe(true);
  expect(marks.test("Bear 3/5")).toBe(false);
  expect(speakableLine("Wolf a.b 3/5", dot)).toBeNull();
  expect(speakableLine("Wolf axb 3/5", dot)).toBe("Wolf axb 3/5");
});

test("an empty list of status words gives no pattern", () => {
  expect(statusPattern([])).toBeNull();
  expect(statusPattern(["", "   "])).toBeNull();
  expect(statusPattern(statusWords(NO_SHEET))).toBeNull();
  expect(speakableLine("Bear – Lifeblood 13/15", statusPattern([]))).toBe("Bear – Lifeblood 13/15");
});
