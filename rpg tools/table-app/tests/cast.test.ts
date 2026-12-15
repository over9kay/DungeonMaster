import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { assignVoice, Cast, CAST_FILE, castOptions, normalizeName, POOL, type Character } from "../server/voice/cast.ts";

const id = (name: string) => `azure:${name}`;
/** Every pool voice is on offer, as with a working Azure key. */
const ALL = POOL.map((v) => id(v.name));
const KLAUS = id("de-DE-KlausNeural");
const RYAN = id("en-GB-RyanNeural");
const char = (name: string, over: Partial<Character> = {}): Character => ({ name, voices: {}, byPlayers: {}, ...over });
const gender = (voiceId: string | null) => POOL.find((v) => id(v.name) === voiceId);

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "cast-"));
});
const saved = () => JSON.parse(fs.readFileSync(path.join(dir, CAST_FILE), "utf8"));

test("the pool holds only standard voices: no colon names, two child voices, Irish voices for English", () => {
  expect(POOL.filter((v) => v.lang === "de")).toHaveLength(15);
  expect(POOL.filter((v) => v.lang === "en")).toHaveLength(16);
  expect(POOL.some((v) => v.name.includes(":"))).toBe(false);
  expect(POOL.filter((v) => v.child).map((v) => v.name)).toEqual(["de-DE-GiselaNeural", "en-GB-MaisieNeural"]);
  expect(castOptions([KLAUS, id("en-IE-ConnorNeural"), id("en-GB-MaisieNeural"), "azure:de-DE-Grant:MAI-Voice-2.1-Flash"])).toEqual([
    { id: KLAUS, label: "Klaus (male)", lang: "de", online: true },
    { id: id("en-GB-MaisieNeural"), label: "Maisie (child)", lang: "en", online: true },
    { id: id("en-IE-ConnorNeural"), label: "Connor (male, Irish)", lang: "en", online: true },
  ]);
});

test("names are known without case, accents or a leading article", () => {
  expect(normalizeName("  Die Schmiedin ")).toBe("schmiedin");
  expect(normalizeName("Vörga")).toBe(normalizeName("vorga"));
  expect(normalizeName("The Hooded Man")).toBe("hooded man");
  expect(normalizeName("Theodric")).toBe("theodric");
});

test("assignment is the same every time, follows the hint, and never takes the narrator's voice", () => {
  const vorga = char("Vorga die Schmiedin", { gender: "woman" });
  const first = assignVoice(vorga, "de", [], ALL, KLAUS);
  expect(assignVoice(vorga, "de", [], ALL, KLAUS)).toBe(first);
  expect(gender(first)).toMatchObject({ gender: "woman", child: false, lang: "de" });
  for (let i = 0; i < 40; i++) {
    const man = assignVoice(char(`Man ${i}`, { gender: "man" }), "de", [], ALL, KLAUS);
    expect(man).not.toBe(KLAUS);
    expect(gender(man)).toMatchObject({ gender: "man", child: false });
  }
  expect(assignVoice(char("Pip", { gender: "child" }), "de", [], ALL, KLAUS)).toBe(id("de-DE-GiselaNeural"));
  expect(assignVoice(char("Pip", { gender: "child" }), "en", [], ALL, RYAN)).toBe(id("en-GB-MaisieNeural"));
  // Without a hint any grown-up voice will do, never a child's.
  for (let i = 0; i < 40; i++) expect(gender(assignVoice(char(`Someone ${i}`), "en", [], ALL, RYAN))?.child).toBe(false);
  // Nothing on offer: nobody is cast.
  expect(assignVoice(vorga, "de", [], [], KLAUS)).toBeNull();
  expect(assignVoice(vorga, "de", [], [KLAUS], KLAUS)).toBeNull();
});

test("no voice is used twice until the pool runs out, then the least used comes next", () => {
  const cast: Character[] = [];
  const men = POOL.filter((v) => v.lang === "de" && v.gender === "man" && id(v.name) !== KLAUS).length;
  for (let i = 0; i < men; i++) {
    const c = char(`Guard ${i}`, { gender: "man" });
    c.voices.de = assignVoice(c, "de", cast, ALL, KLAUS)!;
    cast.push(c);
  }
  expect(new Set(cast.map((c) => c.voices.de)).size).toBe(men);
  const extra = char("Guard extra", { gender: "man" });
  cast[0].voices.de = cast[1].voices.de; // one voice now used twice, another not at all
  const freed = POOL.map((v) => id(v.name)).find((v) => gender(v)?.gender === "man" && gender(v)?.lang === "de" && v !== KLAUS && !cast.some((c) => c.voices.de === v));
  expect(assignVoice(extra, "de", cast, ALL, KLAUS)).toBe(freed);
});

test("a character gets its voice the first time it speaks, and keeps it in cast.json", () => {
  const cast = Cast.load(dir);
  expect(fs.existsSync(path.join(dir, CAST_FILE))).toBe(false);
  const first = cast.voiceFor("Tarsk", "en", ALL, RYAN);
  expect(first.changed).toBe(true);
  expect(first.voice).toMatch(/^azure:en-/);
  expect(cast.voiceFor("tarsk", "en", ALL, RYAN)).toEqual({ voice: first.voice, changed: false });
  expect(saved().characters.tarsk).toMatchObject({ name: "Tarsk", voices: { en: first.voice } });
  expect(Cast.load(dir).entries()).toEqual([{ key: "tarsk", name: "Tarsk", voices: { en: first.voice }, byPlayers: { de: false, en: false } }]);
  expect(fs.existsSync(path.join(dir, `${CAST_FILE}.tmp`))).toBe(false);
});

test("without the online voices nothing is cast and nothing is written", () => {
  const cast = Cast.load(dir);
  expect(cast.voiceFor("Tarsk", "en", ["piper:en_GB-alan-medium"], "piper:en_GB-alan-medium")).toEqual({ voice: null, changed: false });
  expect(cast.entries()).toEqual([]);
  expect(fs.existsSync(path.join(dir, CAST_FILE))).toBe(false);
});

test("the players' pick survives, Automatic gives it back to the Table", () => {
  const cast = Cast.load(dir);
  cast.voiceFor("Tarsk", "en", ALL, RYAN);
  const thomas = id("en-GB-ThomasNeural");
  expect(cast.set("tarsk", "en", thomas)).toBe(true);
  expect(cast.voiceFor("Tarsk", "en", ALL, RYAN).voice).toBe(thomas);
  // A hint that changes the gender does not override the players.
  cast.hint({ name: "Tarsk", gender: "woman" });
  expect(Cast.load(dir).voiceFor("Tarsk", "en", ALL, RYAN).voice).toBe(thomas);
  // Junk is refused: another language's voice, a voice not in the pool, an unknown character.
  expect(cast.set("tarsk", "en", KLAUS)).toBe(false);
  expect(cast.set("tarsk", "en", "azure:en-GB-Ada:DragonHDLatestNeural")).toBe(false);
  expect(cast.set("nobody", "en", thomas)).toBe(false);
  expect(cast.set("tarsk", "en", null)).toBe(true);
  expect(cast.entries()).toEqual([]);
  const again = cast.voiceFor("Tarsk", "en", ALL, RYAN).voice;
  expect(gender(again)?.gender).toBe("woman");
  expect(cast.entries()[0].byPlayers.en).toBe(false);
});

test("a hint that changes the gender gets a fitting voice, unless the voice already fits", () => {
  const cast = Cast.load(dir);
  const before = cast.voiceFor("Ulla", "de", ALL, KLAUS).voice;
  const was = gender(before)!.gender;
  expect(cast.hint({ name: "Ulla", gender: was })).toBe(true);
  expect(cast.voiceFor("Ulla", "de", ALL, KLAUS).voice).toBe(before);
  cast.hint({ name: "Ulla", gender: was === "man" ? "woman" : "man" });
  expect(gender(cast.voiceFor("Ulla", "de", ALL, KLAUS).voice)?.gender).not.toBe(was);
  // The same hint again changes nothing.
  expect(cast.hint({ name: "ulla", gender: was === "man" ? "woman" : "man" })).toBe(false);
});

test("a hint before the first words decides the voice", () => {
  const cast = Cast.load(dir);
  cast.hint({ name: "Vorga die Schmiedin", gender: "woman", age: "old" });
  expect(saved().characters["vorga die schmiedin"]).toMatchObject({ gender: "woman", age: "old", voices: {} });
  expect(gender(cast.voiceFor("Vorga die Schmiedin", "de", ALL, KLAUS).voice)?.gender).toBe("woman");
});

test("a narrator who takes a character's voice sends the character to another, even one the players picked", () => {
  const cast = Cast.load(dir);
  cast.voiceFor("Tarsk", "de", ALL, KLAUS);
  cast.set("tarsk", "de", id("de-DE-ConradNeural"));
  const moved = cast.voiceFor("Tarsk", "de", ALL, id("de-DE-ConradNeural"));
  expect(moved.changed).toBe(true);
  expect(moved.voice).not.toBe(id("de-DE-ConradNeural"));
  expect(cast.entries()[0].byPlayers.de).toBe(false);
});

test("a voice no longer on offer: the Table's choice is replaced, the players' pick waits", () => {
  const cast = Cast.load(dir);
  cast.voiceFor("A", "en", ALL, RYAN);
  const held = cast.get("a")!.voices.en!;
  expect(cast.voiceFor("A", "en", ALL.filter((v) => v !== held), RYAN).voice).not.toBe(held);
  cast.set("a", "en", held);
  expect(cast.voiceFor("A", "en", ALL.filter((v) => v !== held), RYAN).voice).toBeNull();
  expect(cast.voiceFor("A", "en", ALL, RYAN).voice).toBe(held);
});

test("ids from the file that are not in the pool are dropped and given again", () => {
  fs.writeFileSync(
    path.join(dir, CAST_FILE),
    JSON.stringify({
      version: 1,
      characters: {
        x: { name: "Tarsk", gender: "man", voices: { en: "azure:en-GB-Ryan:DragonHDLatestNeural", de: "azure:en-GB-ThomasNeural" }, byPlayers: { en: true, de: true } },
        y: { name: 7 },
        z: null,
      },
    }),
  );
  const cast = Cast.load(dir);
  expect(cast.get("tarsk")).toEqual({ name: "Tarsk", gender: "man", voices: {}, byPlayers: {} });
  expect(gender(cast.voiceFor("Tarsk", "en", ALL, RYAN).voice)).toMatchObject({ gender: "man", lang: "en" });
});

test("a damaged cast file is set aside and the cast starts empty", () => {
  fs.writeFileSync(path.join(dir, CAST_FILE), "{ not json");
  const cast = Cast.load(dir);
  expect(cast.entries()).toEqual([]);
  expect(fs.existsSync(path.join(dir, CAST_FILE))).toBe(false);
  const aside = fs.readdirSync(dir).filter((n) => n.startsWith("cast.broken-"));
  expect(aside).toHaveLength(1);
  expect(fs.readFileSync(path.join(dir, aside[0]), "utf8")).toBe("{ not json");
  // Valid JSON that is not a cast counts as damaged too.
  fs.writeFileSync(path.join(dir, CAST_FILE), "[1,2]");
  expect(Cast.load(dir).entries()).toEqual([]);
});
