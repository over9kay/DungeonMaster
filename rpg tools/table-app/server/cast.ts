// Which online voice each character of the story speaks with. The GM only labels who speaks
// (see the table note in round.ts); the voices are chosen here and kept in the saga's cast.json.
import fs from "node:fs";
import path from "node:path";
import type { CastEntry, VoiceLang, VoiceOption } from "../shared/protocol.ts";
import type { VoiceHint } from "./speechFilter.ts";

/** The saga's cast. The GM may not write it (see permissions.ts), and going back leaves it alone (see history.ts). */
export const CAST_FILE = "cast.json";
/** cast.json, or a damaged one set aside (cast.broken-<time>.json): neither is part of the story's record. */
export const isCastFile = (name: string) => /^cast(\.broken-.*)?\.json$/i.test(name);
const ONLINE_PREFIX = "azure:";

export interface PoolVoice {
  /** Microsoft's voice name, e.g. "de-DE-KlausNeural". */
  name: string;
  lang: VoiceLang;
  gender: "man" | "woman";
  /** Child voices speak only for a character the GM marked as a child. */
  child: boolean;
}

const voice = (name: string, lang: VoiceLang, gender: "man" | "woman", child = false): PoolVoice => ({ name, lang, gender, child });

/**
 * The character voices: the standard Azure neural voices only, which are in the free tier.
 * Voices with a colon in the name (HD, MAI) never go in here.
 */
export const POOL: PoolVoice[] = [
  ...(
    [
      ["Katja", "woman"], ["Conrad", "man"], ["Amala", "woman"], ["Bernd", "man"], ["Christoph", "man"],
      ["Elke", "woman"], ["Kasper", "man"], ["Killian", "man"], ["Klarissa", "woman"], ["Klaus", "man"],
      ["Louisa", "woman"], ["Maja", "woman"], ["Ralf", "man"], ["Tanja", "woman"],
    ] as const
  ).map(([n, g]) => voice(`de-DE-${n}Neural`, "de", g)),
  voice("de-DE-GiselaNeural", "de", "woman", true),
  ...(
    [
      ["Sonia", "woman"], ["Ryan", "man"], ["Libby", "woman"], ["Abbi", "woman"], ["Alfie", "man"],
      ["Bella", "woman"], ["Elliot", "man"], ["Ethan", "man"], ["Hollie", "woman"], ["Noah", "man"],
      ["Oliver", "man"], ["Olivia", "woman"], ["Thomas", "man"],
    ] as const
  ).map(([n, g]) => voice(`en-GB-${n}Neural`, "en", g)),
  voice("en-GB-MaisieNeural", "en", "woman", true),
  voice("en-IE-ConnorNeural", "en", "man"),
  voice("en-IE-EmilyNeural", "en", "woman"),
];

const POOL_BY_ID = new Map(POOL.map((v) => [`${ONLINE_PREFIX}${v.name}`, v]));

/** The pool voice behind an id, when the id is one for that language. */
function poolVoice(id: unknown, lang: VoiceLang): PoolVoice | null {
  const v = typeof id === "string" ? POOL_BY_ID.get(id) : undefined;
  return v && v.lang === lang ? v : null;
}

/** "Klaus (male)", "Gisela (child)", "Connor (male, Irish)": what the players see in the menu. */
function poolLabel(v: PoolVoice): string {
  const who = v.name.split("-")[2].replace(/Neural$/, "");
  const notes = [v.child ? "child" : v.gender === "man" ? "male" : "female", v.name.startsWith("en-IE") ? "Irish" : ""].filter(Boolean);
  return `${who} (${notes.join(", ")})`;
}

/** The pool voices that are on offer right now, for the players' menus. */
export function castOptions(offered: Iterable<string>): VoiceOption[] {
  const ids = new Set(offered);
  return POOL.filter((v) => ids.has(`${ONLINE_PREFIX}${v.name}`)).map((v) => ({ id: `${ONLINE_PREFIX}${v.name}`, label: poolLabel(v), lang: v.lang, online: true }));
}

/** The key a character is known by: "Die Schmiedin" and "die schmiedin" are the same person, and so are "Vorga" and "Vörga". */
export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(der|die|das|the) /, "");
}

/** 32-bit FNV-1a: the same name always gets the same voice, on every PC. */
function fnv(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export interface Character {
  name: string;
  gender?: VoiceHint["gender"];
  age?: VoiceHint["age"];
  voices: Partial<Record<VoiceLang, string>>;
  byPlayers: Partial<Record<VoiceLang, true>>;
}

/**
 * The voice a character gets in a language, or null when no pool voice is on offer.
 * Voices nobody in the cast has yet come first, then the least used; the name breaks ties.
 */
export function assignVoice(entry: Character, lang: VoiceLang, castEntries: Character[], offeredIds: Iterable<string>, narratorId: string): string | null {
  const offered = new Set(offeredIds);
  const open = POOL.filter((v) => v.lang === lang && offered.has(`${ONLINE_PREFIX}${v.name}`) && `${ONLINE_PREFIX}${v.name}` !== narratorId);
  // A child gets a child's voice and nobody else does; a man or a woman a voice to match.
  // When the hint rules out every voice on offer, any voice is better than the narrator's.
  const childOk = open.filter((v) => (entry.gender === "child") === v.child);
  const byGender = childOk.filter((v) => entry.gender !== "man" && entry.gender !== "woman" ? true : v.gender === entry.gender);
  const candidates = byGender.length ? byGender : childOk.length ? childOk : open;
  if (candidates.length === 0) return null;
  const key = normalizeName(entry.name);
  const uses = (id: string) => castEntries.filter((c) => normalizeName(c.name) !== key && c.voices[lang] === id).length;
  const counted = candidates.map((v) => ({ id: `${ONLINE_PREFIX}${v.name}`, n: uses(`${ONLINE_PREFIX}${v.name}`) }));
  const fewest = Math.min(...counted.map((c) => c.n));
  const ties = counted.filter((c) => c.n === fewest);
  return ties[fnv(key) % ties.length].id;
}

/** The characters of one saga and their voices, kept in cast.json. */
export class Cast {
  private readonly characters = new Map<string, Character>();
  private constructor(private readonly dir: string) {}

  /**
   * Reads the saga's cast.json. A damaged file is set aside and the cast starts empty. Nothing
   * is written here: a saga only gets the file once something about its cast changes.
   */
  static load(dir: string): Cast {
    const cast = new Cast(dir);
    const file = path.join(dir, CAST_FILE);
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return cast;
      raw = null;
    }
    const characters = (raw as { characters?: unknown } | null)?.characters;
    if (!raw || typeof raw !== "object" || !characters || typeof characters !== "object") {
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      try {
        fs.renameSync(file, path.join(dir, `cast.broken-${stamp}.json`));
        console.error(`${CAST_FILE} could not be read and was set aside; the characters get their voices afresh.`);
      } catch (e) {
        console.error(`${CAST_FILE} could not be read or set aside:`, e);
      }
      return cast;
    }
    // A saga can come from another PC: every value is checked, and a voice that is not in the pool is dropped.
    for (const value of Object.values(characters as Record<string, unknown>)) {
      const c = value as Record<string, any> | null;
      if (!c || typeof c.name !== "string" || !normalizeName(c.name) || c.name.length > 60) continue;
      const entry: Character = { name: c.name.trim(), voices: {}, byPlayers: {} };
      if (c.gender === "man" || c.gender === "woman" || c.gender === "child") entry.gender = c.gender;
      if (c.age === "old" || c.age === "young") entry.age = c.age;
      for (const lang of ["de", "en"] as const) {
        if (!poolVoice(c.voices?.[lang], lang)) continue;
        entry.voices[lang] = c.voices[lang];
        if (c.byPlayers?.[lang] === true) entry.byPlayers[lang] = true;
      }
      cast.characters.set(normalizeName(entry.name), entry);
    }
    return cast;
  }

  /** The GM said who a character is. A changed gender gets a new voice, unless the players chose it. Returns true when something changed. */
  hint(h: VoiceHint): boolean {
    const key = normalizeName(h.name);
    if (!key) return false;
    const old = this.characters.get(key);
    const entry: Character = old ?? { name: h.name.trim(), voices: {}, byPlayers: {} };
    let changed = !old;
    if (h.gender && h.gender !== entry.gender) {
      // A voice that no longer fits is chosen again the next time the character speaks; one that fits stays.
      for (const lang of ["de", "en"] as const) {
        const v = poolVoice(entry.voices[lang], lang);
        if (v && !entry.byPlayers[lang] && (h.gender === "child" ? !v.child : v.child || v.gender !== h.gender)) delete entry.voices[lang];
      }
      entry.gender = h.gender;
      changed = true;
    }
    if (h.age && h.age !== entry.age) {
      entry.age = h.age;
      changed = true;
    }
    if (!changed) return false;
    this.characters.set(key, entry);
    this.save();
    return true;
  }

  /**
   * The voice a character speaks a language with, assigned the first time. Null when no pool
   * voice is on offer (the narrator speaks then). `changed` says whether the cast had to change.
   */
  voiceFor(name: string, lang: VoiceLang, offered: string[], narrator: string): { voice: string | null; changed: boolean } {
    const key = normalizeName(name);
    if (!key) return { voice: null, changed: false };
    const onOffer = new Set(offered);
    if (!POOL.some((v) => v.lang === lang && onOffer.has(`${ONLINE_PREFIX}${v.name}`))) {
      // Without the online voices nothing is cast, and nothing is written.
      return { voice: null, changed: false };
    }
    let entry = this.characters.get(key);
    let changed = false;
    if (!entry) {
      entry = { name: name.trim(), voices: {}, byPlayers: {} };
      this.characters.set(key, entry);
      changed = true;
    }
    const held = entry.voices[lang];
    if (!held && !changed && !assignVoice(entry, lang, [...this.characters.values()], offered, narrator)) {
      // Only the narrator's voice is on offer: nothing to give, and nothing to save.
      return { voice: null, changed: false };
    }
    if (held && held === narrator) {
      // Two people never share the narrator's voice, even one the players picked.
      delete entry.voices[lang];
      delete entry.byPlayers[lang];
    } else if (held && !onOffer.has(held)) {
      // The players' pick is kept for when it is on offer again; until then the narrator speaks.
      if (entry.byPlayers[lang]) {
        if (changed) this.save();
        return { voice: null, changed };
      }
      delete entry.voices[lang];
    } else if (held) {
      return { voice: held, changed };
    }
    const id = assignVoice(entry, lang, [...this.characters.values()], offered, narrator);
    if (id) entry.voices[lang] = id;
    this.save();
    return { voice: id, changed: true };
  }

  /** The players chose a voice (an id from the pool), or Automatic (null). False when that is not possible. */
  set(key: string, lang: VoiceLang, id: string | null): boolean {
    const entry = this.characters.get(key);
    if (!entry || (lang !== "de" && lang !== "en")) return false;
    if (id === null) {
      delete entry.voices[lang];
      delete entry.byPlayers[lang];
    } else {
      if (!poolVoice(id, lang)) return false;
      entry.voices[lang] = id;
      entry.byPlayers[lang] = true;
    }
    this.save();
    return true;
  }

  /** The character known by this name, if any. */
  get(key: string): Character | undefined {
    return this.characters.get(key);
  }

  /** The characters who have a voice, for the window. */
  entries(): CastEntry[] {
    return [...this.characters.entries()]
      .filter(([, c]) => c.voices.de || c.voices.en)
      .map(([key, c]) => ({ key, name: c.name, voices: { ...c.voices }, byPlayers: { de: c.byPlayers.de === true, en: c.byPlayers.en === true } }));
  }

  /** Written first to cast.json.tmp, then renamed over it, so a crash never leaves half a file. */
  private save(): void {
    const file = path.join(this.dir, CAST_FILE);
    const tmp = `${file}.tmp`;
    const characters = Object.fromEntries(this.characters);
    try {
      fs.writeFileSync(tmp, JSON.stringify({ version: 1, characters }, null, 2));
      fs.renameSync(tmp, file);
    } catch (e) {
      fs.rmSync(tmp, { force: true });
      // The voices still work this evening; they are only not remembered.
      console.error(`Could not save ${CAST_FILE}:`, e);
    }
  }
}
