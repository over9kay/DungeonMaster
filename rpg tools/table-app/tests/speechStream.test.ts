import { expect, test } from "vitest";
import { detectLanguage } from "../server/language.ts";
import { SpeechStream, type Utterance } from "../server/speechStream.ts";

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
