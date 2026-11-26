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
const NATURAL_CHOSEN_IDLE_MS = 10 * 60 * 1000;
const NATURAL_REST_MS = 5 * 60 * 1000;
const NATURAL_REST_MAX_MS = 60 * 60 * 1000;
const NATURAL_PROBLEM = "The natural voice is not working just now, so the standard voice is speaking. It will be tried again in a few minutes.";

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
  /** The clock; replaceable in tests. */
  now?: () => number;
  /** Something the players should be told, in plain words. */
  onProblem?: (text: string) => void;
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

  /** The voice that will really speak for a language: the choice if it exists, else a standard one. */
  private effective(lang: VoiceLang): string {
    if (this.options.length === 0 || this.offered(lang, this.chosen[lang])) return this.chosen[lang];
    return this.standard(lang);
  }

  /** The standard voice to fall back on: the default, or if its file is gone, the first one there is. */
  private standard(lang: VoiceLang): string {
    if (this.offered(lang, DEFAULT_VOICES[lang])) return DEFAULT_VOICES[lang];
    return this.options.find((o) => o.lang === lang && o.kind === "standard")?.id ?? DEFAULT_VOICES[lang];
  }

  private speakStandard(text: string, lang: VoiceLang, id: string): Promise<Uint8Array> {
    const voice = this.options.length > 0 ? parseVoiceId(id) : null;
    return this.deps.piper.speak(text, lang, voice?.kind === "piper" ? { name: voice.name, speaker: voice.speaker } : undefined);
  }

  info(): VoicesInfo {
    return { options: this.options, chosen: { de: this.effective("de"), en: this.effective("en") } };
  }

  choose(lang: VoiceLang, id: string): boolean {
    if ((lang !== "de" && lang !== "en") || !this.offered(lang, id)) return false;
    this.chosen = { ...this.chosen, [lang]: id };
    // The natural voice holds video memory while it runs: let go of it when nobody uses it.
    if (!this.naturalChosen()) this.deps.natural.stop();
    else this.stopNaturalWhenIdle();
    this.deps.onChange?.({ ...this.chosen });
    return true;
  }

  private naturalChosen(): boolean {
    return (["de", "en"] as const).some((l) => parseVoiceId(this.effective(l))?.kind === "natural");
  }

  /** Counts up with every use, so only the newest idle timer acts. */
  private naturalUse = 0;

  /** Sentences the natural voice is making right now. */
  private naturalBusy = 0;
  /** After a failure the natural voice is left alone until this time. */
  private naturalRestUntil = 0;
  private naturalFailures = 0;

  private now(): number {
    return (this.deps.now ?? Date.now)();
  }

  /**
   * The natural voice holds much of the graphics card while its program runs. Stop it when
   * nobody has used it for a while: soon if someone only listened to it, later if it is the
   * chosen voice (it loads again with the next sentence).
   */
  private stopNaturalWhenIdle(): void {
    const use = ++this.naturalUse;
    const later = this.deps.later ?? ((cb: () => void, ms: number) => void setTimeout(cb, ms).unref());
    later(() => {
      if (use === this.naturalUse && this.naturalBusy === 0) this.deps.natural.stop();
    }, this.naturalChosen() ? NATURAL_CHOSEN_IDLE_MS : NATURAL_IDLE_MS);
  }

  /** Speaks one sentence. previewId lets the players hear a voice before choosing it. */
  async speak(text: string, lang: VoiceLang, previewId?: string): Promise<Uint8Array> {
    const id = previewId && this.offered(lang, previewId) ? previewId : this.effective(lang);
    const natural = this.options.length > 0 && parseVoiceId(id)?.kind === "natural";
    if (!natural) return this.speakStandard(text, lang, id);
    // Better a plainer voice than a silent Game Master.
    if (this.now() < this.naturalRestUntil) return this.speakStandard(text, lang, this.standard(lang));
    this.naturalBusy++;
    try {
      const audio = await this.deps.natural.speak(text, lang);
      this.naturalFailures = 0;
      return audio;
    } catch (err) {
      console.error("natural voice failed, using the standard voice:", err instanceof Error ? err.message : err);
      // Sentences that were already waiting behind the failed one fail too: count and tell once.
      if (this.now() >= this.naturalRestUntil) {
        this.naturalFailures++;
        this.naturalRestUntil = this.now() + Math.min(NATURAL_REST_MS * 2 ** (this.naturalFailures - 1), NATURAL_REST_MAX_MS);
        this.deps.natural.stop();
        if (this.naturalFailures === 1) this.deps.onProblem?.(NATURAL_PROBLEM);
      }
      return this.speakStandard(text, lang, this.standard(lang));
    } finally {
      this.naturalBusy--;
      this.stopNaturalWhenIdle();
    }
  }
}
