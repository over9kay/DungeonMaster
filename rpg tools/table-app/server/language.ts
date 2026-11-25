export type Lang = "de" | "en";

const words = (list: string) => new Set(list.split(" "));

const GERMAN = words(
  "der die das und ist nicht ein eine einen einem ich du er sie wir ihr euch mit auf für von zu den dem des im sich auch noch nur wie was aber oder dann über unter tut vom zum zur hat sind war wird kein keine schon hier dort nach bei aus durch gegen ohne um wenn weil dass",
);
const ENGLISH = words(
  "the and is not a an i you he she we they with on for of to in it that this but or then what from have has are was his her your do does did at by as be been were will there here no into out up down their its if when while",
);

/** "de" or "en" for one sentence. Names and exclamations with no common words keep the fallback. */
export function detectLanguage(text: string, fallback: Lang): Lang {
  let de = 0;
  let en = 0;
  for (const token of text.toLowerCase().split(/[^\p{L}]+/u)) {
    if (!token) continue;
    if (GERMAN.has(token)) de++;
    if (ENGLISH.has(token)) en++;
  }
  if (/[äöüß]/i.test(text)) de += 2;
  if (de > en) return "de";
  if (en > de) return "en";
  return fallback;
}
