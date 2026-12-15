// Who speaks with which voice: the narrator for the GM and the players' characters, a voice of their own for the
// people of the story (kept per saga in cast.json).
import type { ClientMsg, VoiceLang, VoicesInfo } from "../../shared/protocol.ts";
import { castOptions, normalizeName } from "../voice/cast.ts";
import type { Evening } from "./evening.ts";
import type { TableDeps } from "../table.ts";

/** Labels that are the narrator speaking, never a character of the story. */
const NARRATOR_LABELS = new Set(["gm", "game master", "narrator", "erzahler", "erzahlerin"]);

/** The online voices on offer, the only ones a character can be given. */
export function onlineIds(info: VoicesInfo): string[] {
  return info.options.filter((o) => o.online).map((o) => o.id);
}

/** The voices as the windows are told them: the narrators on offer, this saga's cast, and the switch. */
export function voicesInfo(deps: TableDeps, e: Evening | null, on: boolean): VoicesInfo | null {
  const info = deps.voices?.info();
  if (!info) return null;
  return { ...info, cast: e?.cast.entries() ?? null, castOptions: castOptions(onlineIds(info)), characterVoices: on };
}

/**
 * The voice a character's sentence is spoken with, or null for the narrator: heroes and the
 * GM are always the narrator, and so is everyone while the switch is off or nothing is on offer.
 */
export function characterVoice(deps: TableDeps, e: Evening, speaker: string, lang: VoiceLang, on: boolean): { voice: string | null; changed: boolean } {
  const info = deps.voices?.info();
  if (!info || !on || isNarratorOrHero(e, speaker)) return { voice: null, changed: false };
  return e.cast.voiceFor(speaker, lang, onlineIds(info), info.chosen[lang]);
}

export function isNarratorOrHero(e: Evening, name: string): boolean {
  const key = normalizeName(name);
  if (NARRATOR_LABELS.has(key)) return true;
  // A hero is often named shorter or longer than in the party: "Grimdar" for "Grimdar Ironfist",
  // "Bear of Valgard" for "Bear". Better the narrator reads a stranger than a hero gets a voice.
  const first = (name: string) => name.split(" ")[0];
  return [...e.lanes.map((l) => l.heroName ?? ""), ...e.party.heroes.map((h) => h.name)].some((h) => {
    const hero = normalizeName(h);
    return hero !== "" && (hero === key || first(hero) === key || first(key) === hero);
  });
}

/** The narrator changed: a character holding that voice gets another one at once, so the panel is right. */
export function recastAfterNarrator(deps: TableDeps, e: Evening | null, lang: VoiceLang): void {
  const info = deps.voices?.info();
  if (!e || !info) return;
  for (const c of e.cast.entries()) if (c.voices[lang]) e.cast.voiceFor(c.name, lang, onlineIds(info), info.chosen[lang]);
}

/**
 * The players chose a character's voice, or Automatic (null). Anything else from the browser is ignored.
 * True when the windows are to be told the voices again.
 */
export function setCharacterVoice(deps: TableDeps, e: Evening | null, msg: Extract<ClientMsg, { type: "setCharacterVoice" }>): boolean {
  const info = deps.voices?.info();
  if (!e || !info) return false;
  const { key, lang, voice } = msg;
  const entry = typeof key === "string" ? e.cast.get(key) : undefined;
  if (entry && (lang === "de" || lang === "en")) {
    const offered = onlineIds(info);
    if (voice === null) {
      // Automatic: the Table chooses again at once, so the menu shows the new voice.
      if (e.cast.set(key, lang, null)) e.cast.voiceFor(entry.name, lang, offered, info.chosen[lang]);
    } else if (typeof voice === "string" && voice !== info.chosen[lang] && castOptions(offered).some((o) => o.id === voice && o.lang === lang)) {
      e.cast.set(key, lang, voice);
    }
  }
  // Answered either way, so a refused choice puts the window's menu back.
  return true;
}
