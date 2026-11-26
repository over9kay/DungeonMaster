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

const NATURAL_LABEL = "Natural voice (slow, uses the graphics card)";
const SAFE_NAME = /^[A-Za-z0-9_-]+$/;
const NATURAL_IDLE_MS = 3 * 60 * 1000;

export type ParsedVoice = { kind: "piper"; name: string; speaker: string | null } | { kind: "natural"; lang: VoiceLang };

/** Reads a voice id such as "piper:de_DE-karlsson-low", "piper:<name>:<mood>" or "natural:de". */
export function parseVoiceId(id: unknown): ParsedVoice | null {
  if (typeof id !== "string") return null;
  const parts = id.split(":");
  if (parts[0] === "natural" && parts.length === 2 && (parts[1] === "de" || parts[1] === "en")) {
    return { kind: "natural", lang: parts[1] };
  }
  if (parts[0] === "piper" && (parts.length === 2 || parts.length === 3) && parts.slice(1).every((p) => SAFE_NAME.test(p))) {
    return { kind: "piper", name: parts[1], speaker: parts[2] ?? null };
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
export function voiceOptions(piper: PiperVoiceInfo[], naturalInstalled: boolean): VoiceOption[] {
  const out: VoiceOption[] = [];
  for (const lang of ["de", "en"] as const) {
    for (const voice of piper.filter((v) => v.lang === lang && SAFE_NAME.test(v.name))) {
      const moods = voice.speakers.filter((s) => SAFE_NAME.test(s));
      if (moods.length === 0) out.push({ id: `piper:${voice.name}`, label: piperLabel(voice.name, null), lang, kind: "standard" });
      for (const mood of moods) out.push({ id: `piper:${voice.name}:${mood}`, label: piperLabel(voice.name, mood), lang, kind: "standard" });
    }
    if (naturalInstalled) out.push({ id: `natural:${lang}`, label: NATURAL_LABEL, lang, kind: "natural" });
  }
  return out;
}

export interface VoiceRouterDeps {
  chosen: { de: string; en: string };
  onChange?: (chosen: { de: string; en: string }) => void;
  /** Runs something later (a timer); replaceable in tests. */
  later?: (cb: () => void, ms: number) => void;
  piper: {
    listVoices(): Promise<PiperVoiceInfo[]>;
    speak(text: string, lang: VoiceLang, voice?: { name: string; speaker: string | null }): Promise<Uint8Array>;
  };
  natural: { readonly installed: boolean; speak(text: string, lang: VoiceLang): Promise<Uint8Array>; stop(): void };
}

/** Remembers which voice each language speaks with, and sends every sentence to the right one. */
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
      this.options = voiceOptions(await this.deps.piper.listVoices(), this.deps.natural.installed);
    } catch {
      this.options = [];
    }
  }

  private offered(lang: VoiceLang, id: string): boolean {
    return this.options.some((o) => o.lang === lang && o.id === id);
  }

  /** The voice that will really speak for a language: the choice if it exists, else the default. */
  private effective(lang: VoiceLang): string {
    if (this.options.length === 0 || this.offered(lang, this.chosen[lang])) return this.chosen[lang];
    return DEFAULT_VOICES[lang];
  }

  info(): VoicesInfo {
    return { options: this.options, chosen: { de: this.effective("de"), en: this.effective("en") } };
  }

  choose(lang: VoiceLang, id: string): boolean {
    if ((lang !== "de" && lang !== "en") || !this.offered(lang, id)) return false;
    this.chosen = { ...this.chosen, [lang]: id };
    // The natural voice holds video memory while it runs: let go of it when nobody uses it.
    if (!this.naturalChosen()) this.deps.natural.stop();
    this.deps.onChange?.({ ...this.chosen });
    return true;
  }

  private naturalChosen(): boolean {
    return (["de", "en"] as const).some((l) => parseVoiceId(this.effective(l))?.kind === "natural");
  }

  /** Counts up with every use, so only the newest idle timer acts. */
  private naturalUse = 0;

  /**
   * After someone only listened to the natural voice without choosing it: stop its program a
   * few minutes later, so it does not sit on the graphics card for the rest of the evening.
   */
  private stopNaturalWhenIdle(): void {
    if (this.naturalChosen()) return;
    const use = ++this.naturalUse;
    const later = this.deps.later ?? ((cb: () => void, ms: number) => void setTimeout(cb, ms).unref());
    later(() => {
      if (use === this.naturalUse && !this.naturalChosen()) this.deps.natural.stop();
    }, NATURAL_IDLE_MS);
  }

  /** Speaks one sentence. previewId lets the players hear a voice before choosing it. */
  async speak(text: string, lang: VoiceLang, previewId?: string): Promise<Uint8Array> {
    const listKnown = this.options.length > 0;
    const id = previewId && this.offered(lang, previewId) ? previewId : this.effective(lang);
    const voice = listKnown ? parseVoiceId(id) : null;
    if (voice?.kind === "natural") {
      try {
        const audio = await this.deps.natural.speak(text, lang);
        this.stopNaturalWhenIdle();
        return audio;
      } catch (err) {
        // Better a plainer voice than a silent Game Master.
        console.error("natural voice failed, using the standard voice:", err instanceof Error ? err.message : err);
        return this.deps.piper.speak(text, lang);
      }
    }
    return this.deps.piper.speak(text, lang, voice?.kind === "piper" ? { name: voice.name, speaker: voice.speaker } : undefined);
  }
}
