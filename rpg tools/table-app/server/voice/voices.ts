import type { VoiceLang, VoiceOption, VoicesInfo } from "../../shared/protocol.ts";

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
const ONLINE_PREFIX = "azure:";
const REST_MS = 5 * 60 * 1000;
const REST_USED_UP_MS = 60 * 60 * 1000;
/** "Too many requests just now": rest as long as Microsoft asks, but never more than a minute. */
const REST_BUSY_MAX_MS = 60 * 1000;
const PROBLEM: Record<string, string> = {
  usedUp: "This month's free allowance for the online voice is used up, so the standard voice is speaking.",
  badKey: "The online voice did not accept the key in azure.env, so the standard voice is speaking.",
  unreachable: "The online voice could not be reached (is the internet working?), so the standard voice is speaking. It will be tried again in a few minutes.",
  failed: "The online voice is not working just now, so the standard voice is speaking. It will be tried again in a few minutes.",
};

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
  /** Voices made over the internet. Without it, or without its key, only this PC's voices are offered. */
  online?: {
    readonly available: boolean;
    listVoices(): Promise<{ name: string; label: string; lang: VoiceLang }[]>;
    speak(text: string, voiceName: string): Promise<Uint8Array>;
    usage(): { used: number; limit: number };
  };
  /** Something the players should be told, in plain words. */
  onProblem?: (text: string) => void;
  /** The clock; replaceable in tests. */
  now?: () => number;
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
      return;
    }
    // The online voices come after this PC's own; without them everything works as before.
    try {
      const online = (await this.deps.online?.listVoices()) ?? [];
      for (const v of online) this.options.push({ id: `${ONLINE_PREFIX}${v.name}`, label: v.label, lang: v.lang, online: true });
    } catch {
      // no online voices this time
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
    return this.standard(lang);
  }

  /** The voice on this PC to fall back on: the default, or the first one there is. */
  private standard(lang: VoiceLang): string {
    if (this.offered(lang, DEFAULT_VOICES[lang])) return DEFAULT_VOICES[lang];
    return this.options.find((o) => o.lang === lang && !o.online)?.id ?? DEFAULT_VOICES[lang];
  }

  info(): VoicesInfo {
    const online = this.deps.online?.available && this.options.some((o) => o.online) ? this.deps.online.usage() : null;
    return { options: this.options, chosen: { de: this.effective("de"), en: this.effective("en") }, online };
  }

  /** After a failure the online voice is left alone until this time. */
  private onlineRestUntil = 0;
  private onlineTold = false;
  private now(): number {
    return (this.deps.now ?? Date.now)();
  }

  choose(lang: VoiceLang, id: string): boolean {
    if ((lang !== "de" && lang !== "en") || !this.offered(lang, id)) return false;
    this.chosen = { ...this.chosen, [lang]: id };
    this.deps.onChange?.({ ...this.chosen });
    return true;
  }

  /**
   * Speaks one sentence. voiceId is a voice other than the narrator's: one to listen to before
   * choosing it, or a character's own. One that is not on offer is ignored and the narrator speaks.
   */
  async speak(text: string, lang: VoiceLang, voiceId?: string): Promise<Uint8Array> {
    const id = voiceId && this.offered(lang, voiceId) ? voiceId : this.effective(lang);
    const online = this.deps.online;
    if (online && this.options.length > 0 && id.startsWith(ONLINE_PREFIX) && this.offered(lang, id)) {
      // Better a plainer voice than a silent Game Master.
      if (this.now() < this.onlineRestUntil) return this.speakStandard(text, lang, this.standard(lang));
      try {
        const audio = await online.speak(text, id.slice(ONLINE_PREFIX.length));
        this.onlineTold = false;
        return audio;
      } catch (err) {
        const reason = String((err as { reason?: unknown })?.reason ?? "failed");
        console.error("online voice failed, using the standard voice:", reason);
        if (reason === "busy") {
          // Busy passes by itself within a minute, so the players are not told; a longer rest already set stays.
          const after = Number((err as { retryAfter?: unknown }).retryAfter);
          const rest = Number.isFinite(after) && after > 0 ? Math.min(after * 1000, REST_BUSY_MAX_MS) : REST_BUSY_MAX_MS;
          this.onlineRestUntil = Math.max(this.onlineRestUntil, this.now() + rest);
          return this.speakStandard(text, lang, this.standard(lang));
        }
        // Sentences already on their way fail too: rest and tell the players once.
        this.onlineRestUntil = this.now() + (reason === "usedUp" || reason === "badKey" ? REST_USED_UP_MS : REST_MS);
        if (!this.onlineTold) {
          this.onlineTold = true;
          this.deps.onProblem?.(PROBLEM[reason] ?? PROBLEM.failed);
        }
        return this.speakStandard(text, lang, this.standard(lang));
      }
    }
    return this.speakStandard(text, lang, id);
  }

  private speakStandard(text: string, lang: VoiceLang, id: string): Promise<Uint8Array> {
    // Until the list is known, the speech service's own default voice speaks.
    const voice = this.options.length > 0 ? parseVoiceId(id) : null;
    return this.deps.piper.speak(text, lang, voice ?? undefined);
  }
}
