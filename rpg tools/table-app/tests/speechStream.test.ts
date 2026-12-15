import { expect, test } from "vitest";
import { detectLanguage } from "../server/language.ts";
import { statusPattern } from "../server/voice/speechFilter.ts";
import { SpeechStream, type Utterance } from "../server/voice/speechStream.ts";
import { statusWords } from "../shared/sheet.ts";
import { LEMURIA_SHEET } from "./helpers/lemuriaSheets.ts";

const texts = (u: Utterance[]) => u.map((x) => x.text);

test("German and English sentences are told apart", () => {
  expect(detectLanguage("Der Keller ist lang und niedrig.", "en")).toBe("de");
  expect(detectLanguage("The cellar is long and low.", "de")).toBe("en");
});

test("umlauts tip a short sentence to German", () => {
  expect(detectLanguage("Fässer überall!", "en")).toBe("de");
});

test("names and exclamations keep the previous language", () => {
  expect(detectLanguage("Izzara!", "de")).toBe("de");
  expect(detectLanguage("Urceb.", "en")).toBe("en");
});

test("real GM sentences are recognised", () => {
  expect(detectLanguage("Bear, Wolf: what do you do?", "de")).toBe("en");
  expect(detectLanguage("Bear, Wolf: was tut ihr?", "en")).toBe("de");
  expect(detectLanguage("He folds against the tun and slides down it.", "de")).toBe("en");
  expect(detectLanguage("Staub rieselt noch vom Gewölbe.", "en")).toBe("de");
});

test("sentences come out as soon as they are complete, across deltas", () => {
  const s = new SpeechStream();
  expect(texts(s.push("The lantern fa"))).toEqual([]);
  expect(texts(s.push("lls. The second man "))).toEqual(["The lantern falls."]);
  expect(texts(s.push("turns.\n"))).toEqual(["The second man turns."]);
  expect(texts(s.end())).toEqual([]);
});

test("a roll line arriving in pieces is never spoken, not even partly", () => {
  const s = new SpeechStream();
  const out = [
    ...s.push("He swings.\n\n`Bear – Att"),
    ...s.push("ack: 2d6 = 10 → hit.`\n\nThe guard"),
    ...s.push(" falls.\n"),
    ...s.end(),
  ];
  expect(texts(out)).toEqual(["He swings.", "The guard falls."]);
});

test("a line that starts as narration and turns out to hold code is held until its end", () => {
  const s = new SpeechStream();
  expect(texts(s.push("Roll it now please. Add `+3"))).toEqual([]);
  // "Add to it." is too short to stand alone, so it joins the sentence before it.
  expect(texts(s.push(" melee` to it.\n"))).toEqual(["Roll it now please. Add to it."]);
});

test("fenced blocks and tables are skipped", () => {
  const s = new SpeechStream();
  const out = [...s.push("Before it all.\n```\nBear 13/15\nWolf 11/11\n```\n| a | b |\n|---|---|\n| 1 | 2 |\nAfter it all.\n"), ...s.end()];
  expect(texts(out)).toEqual(["Before it all.", "After it all."]);
});

test("a code block written on one line does not swallow the narration after it", () => {
  const s = new SpeechStream();
  const out = [...s.push("Before it all.\n```Bear 13/15```\nAfter it all.\n"), ...s.end()];
  expect(texts(out)).toEqual(["Before it all.", "After it all."]);
});

test("a reply stopped in the middle of a roll line speaks none of the roll", () => {
  const s = new SpeechStream();
  const out = [...s.push("He swings hard.\n`Bear – Attack: 2d6 = 10 "), ...s.end()];
  expect(texts(out)).toEqual(["He swings hard."]);
});

test("English words that look German do not switch the voice", () => {
  expect(detectLanguage("Bear's hat falls into the dust.", "en")).toBe("en");
  expect(detectLanguage("War drums sound again.", "en")).toBe("en");
  expect(detectLanguage("You will die in that den.", "en")).toBe("en");
  expect(detectLanguage("Die Trommeln schlagen wieder.", "en")).toBe("de");
});

test("a fence left open at the end speaks nothing more", () => {
  const s = new SpeechStream();
  expect(texts([...s.push("Before it all.\n```\nBear 13/15"), ...s.end()])).toEqual(["Before it all."]);
});

test("a reply of only mechanics yields nothing", () => {
  const s = new SpeechStream();
  expect([...s.push("`Wolf – priority: 9 → success.`\n`Round 2 · Bear 13/15`"), ...s.end()]).toEqual([]);
});

test("list items and headings wait for their line to end", () => {
  const s = new SpeechStream();
  expect(texts(s.push("- Bear: roll for the attack. I add"))).toEqual([]);
  expect(texts(s.push(" melee 3.\n"))).toEqual(["Bear: roll for the attack.", "I add melee 3."]);
});

test("the last sentence comes out at the end even without a newline", () => {
  const s = new SpeechStream();
  s.push("Bear, Wolf: what do you do?");
  expect(texts(s.end())).toEqual(["Bear, Wolf: what do you do?"]);
});

test("nothing is spoken twice when a line is released early and then ends", () => {
  const s = new SpeechStream();
  const out = [...s.push("One sentence here. Two sentences here. Three"), ...s.push(" sentences here.\n"), ...s.end()];
  expect(texts(out)).toEqual(["One sentence here.", "Two sentences here.", "Three sentences here."]);
});

test("language follows the text and sticks for names", () => {
  const s = new SpeechStream("en");
  const out = [...s.push("Der Wächter fällt mit einem dumpfen Schlag. Izzara ist schon weg! The drum stops above you.\n"), ...s.end()];
  expect(out.map((u) => u.lang)).toEqual(["de", "de", "en"]);
  expect(s.lang).toBe("en");
});

test("windows line endings behave the same", () => {
  const s = new SpeechStream();
  expect(texts([...s.push("One sentence here.\r\n`roll`\r\nTwo sentences here.\r\n"), ...s.end()])).toEqual([
    "One sentence here.",
    "Two sentences here.",
  ]);
});

/** Feeds the text in pieces of 1 to 3 characters, the way a slow stream might. */
function trickle(s: SpeechStream, text: string, phase = 0): Utterance[] {
  const out: Utterance[] = [];
  for (let i = 0, n = phase + 1; i < text.length; i += n, n = (n % 3) + 1) out.push(...s.push(text.slice(i, i + n)));
  return [...out, ...s.end()];
}

test.each([0, 1, 2])("a character's line arriving in tiny pieces (phase %i) gives the character's words, never the label or the hint", (phase) => {
  const s = new SpeechStream();
  const out = trickle(s, 'The door opens.\n<!-- voice: Tarsk, man, young -->\n**Tarsk:** "Turn back, fools!" he snarls, then softer: "Please go."\nHe steps aside.\n', phase);
  expect(out.map((u) => [u.speaker ?? null, u.text])).toEqual([
    [null, "The door opens."],
    ["Tarsk", "Turn back, fools!"],
    [null, "he snarls, then softer:"],
    ["Tarsk", "Please go."],
    [null, "He steps aside."],
  ]);
  expect(out.some((u) => /Tarsk|voice|<|\*/.test(u.text))).toBe(false);
  expect(s.takeHints()).toEqual([{ name: "Tarsk", gender: "man", age: "young" }]);
  expect(s.takeHints()).toEqual([]);
});

test("a German character's line is told in German", () => {
  const s = new SpeechStream("en");
  const out = trickle(s, "<!-- voice: Vorga die Schmiedin, Frau, alt -->\n**Vorga die Schmiedin**: „Noch einen Schritt, und ich schmiede dich ins Tor.“ Sie hebt den Hammer.\n");
  expect(out).toEqual([
    { text: "Noch einen Schritt, und ich schmiede dich ins Tor.", lang: "de", speaker: "Vorga die Schmiedin" },
    { text: "Sie hebt den Hammer.", lang: "de" },
  ]);
  expect(s.takeHints()).toEqual([{ name: "Vorga die Schmiedin", gender: "woman", age: "old" }]);
});

test("a short reply is not joined to the narration around it", () => {
  const s = new SpeechStream();
  const out = [...s.push('**Tarsk:** "No." He turns away.\n'), ...s.end()];
  expect(out.map((u) => [u.speaker ?? null, u.text])).toEqual([
    ["Tarsk", "No."],
    [null, "He turns away."],
  ]);
});

test("text without labels is released just as before", () => {
  const s = new SpeechStream();
  expect(texts(s.push("The lantern fa"))).toEqual([]);
  const early = s.push('lls. "Murder!" he screams. The second man ');
  expect(early).toEqual([{ text: "The lantern falls.", lang: "en" }, { text: '"Murder!" he screams.', lang: "en" }]);
  expect(s.push("turns.\n")).toEqual([{ text: "The second man turns.", lang: "en" }]);
  expect(s.takeHints()).toEqual([]);
});

test("a hint at the very end of a reply, without a newline, is still taken and not spoken", () => {
  const s = new SpeechStream();
  expect(texts([...s.push("He waits.\n<!-- voice: Kesh, woman -->"), ...s.end()])).toEqual(["He waits."]);
  expect(s.takeHints()).toEqual([{ name: "Kesh", gender: "woman" }]);
});

test("a comment over several lines is not spoken, and a hint in it still counts", () => {
  const s = new SpeechStream();
  const out = trickle(s, "He waits.\n<!--\nvoice: Kesh, woman\n-->\nShe comes in.\n");
  expect(texts(out)).toEqual(["He waits.", "She comes in."]);
  expect(s.takeHints()).toEqual([{ name: "Kesh", gender: "woman" }]);
});

test("a comment opened at the end of narration hides only what follows it", () => {
  const s = new SpeechStream();
  const out = trickle(s, "He waits for you. <!-- still\nhidden -->\nShe comes in.\n");
  expect(texts(out)).toEqual(["He waits for you.", "She comes in."]);
});

test("a bold label without a quote is read as narration, as before", () => {
  const s = new SpeechStream();
  const out = [...s.push("**Round 2:** the guards close in.\n"), ...s.end()];
  expect(out).toEqual([{ text: "Round 2: the guards close in.", lang: "en" }]);
});

test("a hint written on the label's own line is taken, and the label is still not read", () => {
  const s = new SpeechStream();
  const out = [...s.push('<!-- voice: Tarsk, man --> **Tarsk:** "Back!"\n'), ...s.end()];
  expect(out).toEqual([{ text: "Back!", lang: "en", speaker: "Tarsk" }]);
  expect(s.takeHints()).toEqual([{ name: "Tarsk", gender: "man" }]);
});

test("the narrator's words after a German quote do not start with its comma", () => {
  const s = new SpeechStream("de");
  const out = [...s.push("**Izzara:** „Tut es leise“, flüstert sie.\n"), ...s.end()];
  expect(out.map((u) => [u.speaker ?? null, u.text])).toEqual([
    ["Izzara", "Tut es leise"],
    [null, "flüstert sie."],
  ]);
});

test("words after the end of a hint written over two lines are spoken, and the hint counts", () => {
  const s = new SpeechStream();
  const out = trickle(s, 'ok then.\n<!-- voice: Tarsk,\nman -->**Tarsk:** "Turn back!"\n');
  expect(out.map((u) => [u.speaker ?? null, u.text])).toEqual([
    [null, "ok then."],
    ["Tarsk", "Turn back!"],
  ]);
  expect(s.takeHints()).toEqual([{ name: "Tarsk", gender: "man" }]);
});

test("a hint over several lines inside a quote gives the plain name", () => {
  const s = new SpeechStream();
  trickle(s, "> <!-- voice:\n> Tarsk, man -->\n> He waits.\n");
  expect(s.takeHints()).toEqual([{ name: "Tarsk", gender: "man" }]);
});

test("a stream built with the game's status words drops a status line next to one number pair; one built without them speaks it", () => {
  const text = "He staggers back.\nLifeblood 13/15\nThe guard laughs.\nBear – Hero Points 3/5\n";
  const lemuria = statusPattern(statusWords(LEMURIA_SHEET));
  const withWords = new SpeechStream("en", lemuria);
  expect(texts([...withWords.push(text), ...withWords.end()])).toEqual(["He staggers back.", "The guard laughs."]);
  const without = new SpeechStream("en");
  expect(texts([...without.push(text), ...without.end()])).toEqual(["He staggers back.", "Lifeblood 13/15", "The guard laughs.", "Bear – Hero Points 3/5"]);
  // Arriving in tiny pieces, the status lines are still never spoken, not even partly.
  for (const phase of [0, 1, 2]) expect(texts(trickle(new SpeechStream("en", lemuria), text, phase))).toEqual(["He staggers back.", "The guard laughs."]);
  // A status line that ends the reply without a newline.
  const last = new SpeechStream("en", lemuria);
  expect(texts([...last.push("He staggers back.\nLifeblood 13/15"), ...last.end()])).toEqual(["He staggers back."]);
});
