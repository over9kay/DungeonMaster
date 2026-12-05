import { expect, test } from "vitest";
import { parseDialogueLine, parseVoiceHint, speakableLine, splitSentences } from "../server/speechFilter.ts";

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
