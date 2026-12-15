import fs from "node:fs";
import { readEnv } from "../envFile.ts";
import type { VoiceLang } from "../../shared/protocol.ts";

export interface AzureKey {
  key: string;
  region: string;
}

/** Reads azure.env. Null when the file is missing or not filled in. */
export function readAzureKey(file: string): AzureKey | null {
  const values = readEnv(file);
  if (!values) return null;
  const key = values.AZURE_SPEECH_KEY ?? "";
  // "West Europe" and "westeurope" are the same place; anything else in there is refused,
  // because the region becomes part of the address the key is sent to.
  const region = (values.AZURE_SPEECH_REGION ?? "").toLowerCase().replace(/\s+/g, "");
  return /^[\x21-\x7e]{3,300}$/.test(key) && /^[a-z0-9]{3,40}$/.test(region) ? { key, region } : null;
}

/**
 * Microsoft's free tier gives 500,000 characters a month. The Table stops a little before
 * that by its own count, so even an account set to a paid plan by mistake is never charged.
 */
export const MONTHLY_LIMIT = 450_000;

export type OnlineVoiceReason = "notSetUp" | "badKey" | "usedUp" | "busy" | "unreachable" | "failed";

/** The online voice could not speak. `reason` says why; the message never holds the key. */
export class OnlineVoiceError extends Error {
  readonly reason: OnlineVoiceReason;
  /** For "busy": how many seconds until it is worth trying again, when known. */
  readonly retryAfter?: number;
  constructor(reason: OnlineVoiceReason, retryAfter?: number) {
    super(`online voice: ${reason}`);
    this.reason = reason;
    if (retryAfter !== undefined) this.retryAfter = retryAfter;
  }
}

/**
 * The free tier allows about 20 requests a minute. The Table keeps to 15, Listen included,
 * so a burst of short lines waits a moment instead of being turned away by Microsoft.
 */
export const REQUESTS_PER_MINUTE = 15;
const WINDOW_MS = 60_000;
/** How long a sentence may wait for a free slot; the client fetches a few sentences ahead, which hides most of it. */
const MAX_WAIT_MS = 6_000;

/**
 * Voices that do not follow the plain "…Neural" naming but are allowed anyway, with the speaking
 * style they are asked for. Only names listed here are ever sent: other colon-named voices
 * (the "HD" ones) may not be in the free tier.
 */
export const SPECIAL_VOICES: Record<string, { style?: string; label: string }> = {
  "de-DE-Grant:MAI-Voice-2.1-Flash": { style: "narrator", label: "Grant (male, storyteller)" },
};

export interface OnlineVoiceInfo {
  name: string;
  label: string;
  lang: VoiceLang;
}

/** Offered locales, in the order they are shown. */
const LOCALES: Record<string, { lang: VoiceLang; note: string }> = {
  "de-DE": { lang: "de", note: "" },
  "en-GB": { lang: "en", note: "British" },
  "en-IE": { lang: "en", note: "Irish" },
  "en-US": { lang: "en", note: "American" },
};
/** The standard neural voices only: the "HD" ones (with a colon in the name) are not in the free tier. */
const VOICE_NAME = /^[a-z]{2}-[A-Z]{2}-[A-Za-z0-9]{1,60}Neural$/;
const TIMEOUT_MS = 20_000;

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const allowedName = (name: string) => VOICE_NAME.test(name) || Object.hasOwn(SPECIAL_VOICES, name);
const styleOf = (name: string) => (Object.hasOwn(SPECIAL_VOICES, name) ? SPECIAL_VOICES[name].style : undefined);
const styleOpen = (style: string) => `<mstts:express-as style='${escapeXml(style)}'>`;
const STYLE_CLOSE = "</mstts:express-as>";

/** The request body for one sentence. A voice with a speaking style gets it, previews included. */
export function buildSsml(text: string, voiceName: string): string {
  const style = styleOf(voiceName);
  const body = style ? `${styleOpen(style)}${escapeXml(text)}${STYLE_CLOSE}` : escapeXml(text);
  return (
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts' xml:lang='${escapeXml(voiceName.slice(0, 5))}'>` +
    `<voice name='${escapeXml(voiceName)}'>${body}</voice></speak>`
  );
}

/**
 * The characters a sentence counts for. A style wrapper is counted too, in case Microsoft
 * bills the markup, so the Table's own count errs on the safe side.
 */
export function billedChars(text: string, voiceName: string): number {
  const style = styleOf(voiceName);
  return text.length + (style ? styleOpen(style).length + STYLE_CLOSE.length : 0);
}

/** Retry-After in seconds, when Microsoft sends a usable one. */
function retryAfter(res: Response): number | undefined {
  const n = Number(res.headers.get("Retry-After"));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Natural-sounding narrator voices from Microsoft Azure's free speech tier, over the internet. */
export class AzureVoice {
  private readonly key: () => AzureKey | null;
  private readonly fetch: typeof fetch;
  private readonly usageFile: string;
  private readonly now: () => Date;
  private readonly sleep: (ms: number) => Promise<void>;
  /** When the requests of the last minute were sent, oldest first. */
  private sent: number[] = [];

  constructor(deps: {
    key: () => AzureKey | null;
    usageFile: string;
    fetch?: typeof fetch;
    now?: () => Date;
    sleep?: (ms: number) => Promise<void>;
  }) {
    this.key = deps.key;
    this.usageFile = deps.usageFile;
    this.fetch = deps.fetch ?? ((...args) => fetch(...args));
    this.now = deps.now ?? (() => new Date());
    this.sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  /** Waits for a free request slot, at most MAX_WAIT_MS, and takes it. Throws "busy" if none frees. */
  private async takeSlot(): Promise<void> {
    const deadline = this.now().getTime() + MAX_WAIT_MS;
    for (;;) {
      const t = this.now().getTime();
      this.sent = this.sent.filter((s) => s > t - WINDOW_MS);
      if (this.sent.length < REQUESTS_PER_MINUTE) {
        this.sent.push(t);
        return;
      }
      const free = this.sent[0] + WINDOW_MS;
      if (free > deadline) throw new OnlineVoiceError("busy", Math.ceil((free - t) / 1000));
      // Sentences waiting together re-check after waking, so only as many go as there are slots.
      await this.sleep(Math.max(1, free - t));
    }
  }

  get available(): boolean {
    return this.key() !== null;
  }

  private month(): string {
    const d = this.now();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  /** Characters spoken this month, by the Table's own count. */
  usage(): { used: number; limit: number } {
    let used = 0;
    try {
      const raw = JSON.parse(fs.readFileSync(this.usageFile, "utf8"));
      if (raw?.month === this.month() && Number.isFinite(raw.chars) && raw.chars > 0) used = Math.floor(raw.chars);
    } catch {
      // no count yet, or an unreadable one: start again
    }
    return { used, limit: MONTHLY_LIMIT };
  }

  private count(chars: number): void {
    try {
      fs.writeFileSync(this.usageFile, JSON.stringify({ month: this.month(), chars: this.usage().used + chars }) + "\n");
    } catch (e) {
      console.error("Could not save the online voice's character count:", e);
    }
  }

  /** The voices on offer. Empty when there is no key or the service does not answer. */
  async listVoices(): Promise<OnlineVoiceInfo[]> {
    const key = this.key();
    if (!key) return [];
    let list: unknown;
    try {
      const res = await this.fetch(`https://${key.region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
        headers: { "Ocp-Apim-Subscription-Key": key.key },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return [];
      list = await res.json();
    } catch {
      return [];
    }
    if (!Array.isArray(list)) return [];
    const out: OnlineVoiceInfo[] = [];
    for (const locale of Object.keys(LOCALES)) {
      const { lang, note } = LOCALES[locale];
      const voices = list
        .filter(
          (v) =>
            v &&
            v.Locale === locale &&
            typeof v.ShortName === "string" &&
            v.ShortName.startsWith(`${locale}-`) &&
            ((VOICE_NAME.test(v.ShortName) && (v.Status === undefined || v.Status === "GA")) ||
              // A special voice while Microsoft offers it, finished or still a preview (Grant is a preview,
              // tried on the free tier). If Microsoft withdraws it, the narrator falls back to this PC's voice.
              (Object.hasOwn(SPECIAL_VOICES, v.ShortName) && (v.Status === "GA" || v.Status === "Preview"))),
        )
        .sort((a, b) => String(a.ShortName).localeCompare(String(b.ShortName)));
      for (const v of voices) {
        const special = Object.hasOwn(SPECIAL_VOICES, v.ShortName) ? SPECIAL_VOICES[v.ShortName] : null;
        if (special) {
          out.push({ name: v.ShortName, label: special.label, lang });
          continue;
        }
        const who = typeof v.DisplayName === "string" && v.DisplayName.trim() ? v.DisplayName.trim().slice(0, 60) : v.ShortName;
        const notes = [v.Gender === "Female" ? "female" : v.Gender === "Male" ? "male" : "", note].filter(Boolean);
        out.push({ name: v.ShortName, label: notes.length ? `${who} (${notes.join(", ")})` : who, lang });
      }
    }
    return out;
  }

  /** Speaks one sentence with the named voice. Returns WAV sound. */
  async speak(text: string, voiceName: string): Promise<Uint8Array> {
    const key = this.key();
    if (!key) throw new OnlineVoiceError("notSetUp");
    if (!allowedName(voiceName)) throw new OnlineVoiceError("failed");
    const chars = billedChars(text, voiceName);
    if (this.usage().used + chars > MONTHLY_LIMIT) throw new OnlineVoiceError("usedUp");
    await this.takeSlot();
    const ssml = buildSsml(text, voiceName);
    let res: Response;
    try {
      res = await this.fetch(`https://${key.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": key.key,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm",
          "User-Agent": "lemuria-table",
        },
        body: ssml,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new OnlineVoiceError("unreachable");
    }
    if (res.status === 401 || res.status === 403) throw new OnlineVoiceError("badKey");
    // The Table's own count is below the monthly cap (checked above), so a 429 means "too many
    // requests just now", not "allowance gone": a short rest, not an hour.
    if (res.status === 429) throw new OnlineVoiceError("busy", retryAfter(res));
    if (!res.ok) throw new OnlineVoiceError("failed");
    const audio = new Uint8Array(await res.arrayBuffer());
    this.count(chars);
    return audio;
  }
}
