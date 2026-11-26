import fs from "node:fs";
import type { VoiceLang } from "../shared/protocol.ts";

export interface AzureKey {
  key: string;
  region: string;
}

/** Reads azure.env. Null when the file is missing or not filled in. */
export function readAzureKey(file: string): AzureKey | null {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/);
    if (m) values[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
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

export type OnlineVoiceReason = "notSetUp" | "badKey" | "usedUp" | "unreachable" | "failed";

/** The online voice could not speak. `reason` says why; the message never holds the key. */
export class OnlineVoiceError extends Error {
  readonly reason: OnlineVoiceReason;
  constructor(reason: OnlineVoiceReason) {
    super(`online voice: ${reason}`);
    this.reason = reason;
  }
}

export interface OnlineVoiceInfo {
  name: string;
  label: string;
  lang: VoiceLang;
}

/** Offered locales, in the order they are shown. */
const LOCALES: Record<string, { lang: VoiceLang; note: string }> = {
  "de-DE": { lang: "de", note: "" },
  "en-GB": { lang: "en", note: "British" },
  "en-US": { lang: "en", note: "American" },
};
/** The standard neural voices only: the "HD" ones (with a colon in the name) are not in the free tier. */
const VOICE_NAME = /^[a-z]{2}-[A-Z]{2}-[A-Za-z0-9]{1,60}Neural$/;
const TIMEOUT_MS = 20_000;

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** Natural-sounding narrator voices from Microsoft Azure's free speech tier, over the internet. */
export class AzureVoice {
  private readonly key: () => AzureKey | null;
  private readonly fetch: typeof fetch;
  private readonly usageFile: string;
  private readonly now: () => Date;

  constructor(deps: { key: () => AzureKey | null; usageFile: string; fetch?: typeof fetch; now?: () => Date }) {
    this.key = deps.key;
    this.usageFile = deps.usageFile;
    this.fetch = deps.fetch ?? ((...args) => fetch(...args));
    this.now = deps.now ?? (() => new Date());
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
            VOICE_NAME.test(v.ShortName) &&
            v.ShortName.startsWith(`${locale}-`) &&
            (v.Status === undefined || v.Status === "GA"),
        )
        .sort((a, b) => String(a.ShortName).localeCompare(String(b.ShortName)));
      for (const v of voices) {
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
    if (!VOICE_NAME.test(voiceName)) throw new OnlineVoiceError("failed");
    if (this.usage().used + text.length > MONTHLY_LIMIT) throw new OnlineVoiceError("usedUp");
    const ssml = `<speak version='1.0' xml:lang='${voiceName.slice(0, 5)}'><voice name='${voiceName}'>${escapeXml(text)}</voice></speak>`;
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
    if (res.status === 429) throw new OnlineVoiceError("usedUp");
    if (!res.ok) throw new OnlineVoiceError("failed");
    const audio = new Uint8Array(await res.arrayBuffer());
    this.count(text.length);
    return audio;
  }
}
