import type { VoiceLang, VoiceOption, VoicesInfo } from "../shared/protocol.ts";

/** A Piper voice as the speech service lists it. */
export interface PiperVoiceInfo {
  name: string;
  lang: VoiceLang;
  speakers: string[];
}

export const DEFAULT_VOICES: { de: string; en: string } = {
  de: "piper:de_DE-karlsson-low",
  en: "piper:en_GB-alan-medium",
};

const SAFE_NAME = /^[A-Za-z0-9_-]+$/;

export type ParsedVoice = { name: string; speaker: string | null };

/** Reads a voice id such as "piper:de_DE-karlsson-low" or "piper:<name>:<mood>". */
export function parseVoiceId(id: unknown): ParsedVoice | null {
  if (typeof id !== "string") return null;
  const parts = id.split(":");
  if (parts[0] === "piper" && (parts.length === 2 || parts.length === 3) && parts.slice(1).every((p) => SAFE_NAME.test(p))) {
    return { name: parts[1], speaker: parts[2] ?? null };
  }
  return null;
}

/** "de_DE-thorsten_emotional-medium" -> "Thorsten Emotional"; quality and region go in brackets. */
function piperLabel(name: string, speaker: string | null): string {
  const [region, who = name, quality = ""] = name.split("-");
  const pretty = who
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  const notes = [region === "en_GB" ? "British" : region === "en_US" ? "American" : "", quality === "high" ? "high quality" : ""].filter(Boolean);
  const bracket = notes.length ? ` (${notes[0]}${notes[1] ? `, ${notes[1]}` : ""})` : "";
  return speaker ? `${pretty} – ${speaker}${bracket}` : `${pretty}${bracket}`;
}

/** Everything the players can choose from, in the order it is shown. */
export function voiceOptions(piper: PiperVoiceInfo[]): VoiceOption[] {
  const out: VoiceOption[] = [];
  for (const lang of ["de", "en"] as const) {
    for (const voice of piper.filter((v) => v.lang === lang && SAFE_NAME.test(v.name))) {
      const moods = voice.speakers.filter((s) => SAFE_NAME.test(s));
      if (moods.length === 0) out.push({ id: `piper:${voice.name}`, label: piperLabel(voice.name, null), lang });
      for (const mood of moods) out.push({ id: `piper:${voice.name}:${mood}`, label: piperLabel(voice.name, mood), lang });
    }
  }
  return out;
}

export interface VoiceRouterDeps {
  chosen: { de: string; en: string };
  onChange?: (chosen: { de: string; en: string }) => void;
  piper: {
    listVoices(): Promise<PiperVoiceInfo[]>;
    speak(text: string, lang: VoiceLang, voice?: { name: string; speaker: string | null }): Promise<Uint8Array>;
  };
}

/** Remembers which voice each language speaks with, and has every sentence spoken by it. */
export class VoiceRouter {
  private options: VoiceOption[] = [];
  private chosen: { de: string; en: string };
  private readonly deps: VoiceRouterDeps;

  constructor(deps: VoiceRouterDeps) {
    this.deps = deps;
    this.chosen = { de: deps.chosen.de, en: deps.chosen.en };
  }

  /** Asks the speech service which voices exist. Call when speech becomes ready. */
  async refresh(): Promise<void> {
    try {
      this.options = voiceOptions(await this.deps.piper.listVoices());
    } catch {
      this.options = [];
    }
  }

  private offered(lang: VoiceLang, id: string): boolean {
    return this.options.some((o) => o.lang === lang && o.id === id);
  }

  /**
   * The voice that will really speak for a language: the choice if it exists, else the
   * default, and if that file is gone too, the first voice there is.
   */
  private effective(lang: VoiceLang): string {
    if (this.options.length === 0 || this.offered(lang, this.chosen[lang])) return this.chosen[lang];
    if (this.offered(lang, DEFAULT_VOICES[lang])) return DEFAULT_VOICES[lang];
    return this.options.find((o) => o.lang === lang)?.id ?? DEFAULT_VOICES[lang];
  }

  info(): VoicesInfo {
    return { options: this.options, chosen: { de: this.effective("de"), en: this.effective("en") } };
  }

  choose(lang: VoiceLang, id: string): boolean {
    if ((lang !== "de" && lang !== "en") || !this.offered(lang, id)) return false;
    this.chosen = { ...this.chosen, [lang]: id };
    this.deps.onChange?.({ ...this.chosen });
    return true;
  }

  /** Speaks one sentence. previewId lets the players hear a voice before choosing it. */
  speak(text: string, lang: VoiceLang, previewId?: string): Promise<Uint8Array> {
    const id = previewId && this.offered(lang, previewId) ? previewId : this.effective(lang);
    // Until the list is known, the speech service's own default voice speaks.
    const voice = this.options.length > 0 ? parseVoiceId(id) : null;
    return this.deps.piper.speak(text, lang, voice ?? undefined);
  }
}
