import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { AzureVoice, MONTHLY_LIMIT, OnlineVoiceError, readAzureKey } from "../server/azureVoice.ts";

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "azure-"));
});

test("the key file needs a key and a plain region name", () => {
  const file = path.join(dir, "azure.env");
  expect(readAzureKey(file)).toBeNull();
  fs.writeFileSync(file, "AZURE_SPEECH_KEY=\nAZURE_SPEECH_REGION=westeurope\n");
  expect(readAzureKey(file)).toBeNull();
  fs.writeFileSync(file, '# my key\nAZURE_SPEECH_KEY = "abc123"\r\nAZURE_SPEECH_REGION= West Europe \n');
  expect(readAzureKey(file)).toEqual({ key: "abc123", region: "westeurope" });
  fs.writeFileSync(file, "AZURE_SPEECH_KEY=abc123\nAZURE_SPEECH_REGION=evil.example.com/x\n");
  expect(readAzureKey(file)).toBeNull();
});

const LIST = [
  { ShortName: "en-US-AvaNeural", DisplayName: "Ava", Gender: "Female", Locale: "en-US", VoiceType: "Neural", Status: "GA" },
  { ShortName: "de-DE-ConradNeural", DisplayName: "Conrad", Gender: "Male", Locale: "de-DE", VoiceType: "Neural", Status: "GA" },
  { ShortName: "de-DE-KatjaNeural", DisplayName: "Katja", Gender: "Female", Locale: "de-DE", VoiceType: "Neural", Status: "GA" },
  { ShortName: "de-DE-Seraphina:DragonHDLatestNeural", DisplayName: "Seraphina HD", Gender: "Female", Locale: "de-DE", VoiceType: "Neural", Status: "GA" },
  { ShortName: "de-DE-NewNeural", DisplayName: "New", Gender: "Male", Locale: "de-DE", VoiceType: "Neural", Status: "Preview" },
  { ShortName: "en-GB-RyanNeural", DisplayName: "Ryan", Gender: "Male", Locale: "en-GB", VoiceType: "Neural", Status: "GA" },
  { ShortName: "fr-FR-HenriNeural", DisplayName: "Henri", Gender: "Male", Locale: "fr-FR", VoiceType: "Neural", Status: "GA" },
  { ShortName: "en-AU-WilliamNeural", DisplayName: "William", Gender: "Male", Locale: "en-AU", VoiceType: "Neural", Status: "GA" },
  null,
  { ShortName: 7 },
];

function setup(over: { key?: { key: string; region: string } | null; status?: number; throws?: boolean; now?: () => Date } = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const voice = new AzureVoice({
    key: () => (over.key === undefined ? { key: "SECRET", region: "westeurope" } : over.key),
    usageFile: path.join(dir, "azure-usage.json"),
    now: over.now,
    fetch: (async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      if (over.throws) throw new Error("ENOTFOUND");
      if (url.endsWith("/voices/list")) return new Response(JSON.stringify(LIST), { status: over.status ?? 200 });
      return new Response(new Uint8Array([82, 73, 70, 70]), { status: over.status ?? 200 });
    }) as unknown as typeof fetch,
  });
  return { voice, calls };
}

test("without a key it is not available and nothing is sent", async () => {
  const t = setup({ key: null });
  expect(t.voice.available).toBe(false);
  expect(await t.voice.listVoices()).toEqual([]);
  await expect(t.voice.speak("Hallo.", "de-DE-ConradNeural")).rejects.toThrow(OnlineVoiceError);
  expect(t.calls).toHaveLength(0);
});

test("it offers the German, British and American standard voices under readable names", async () => {
  const t = setup();
  expect(await t.voice.listVoices()).toEqual([
    { name: "de-DE-ConradNeural", label: "Conrad (male)", lang: "de" },
    { name: "de-DE-KatjaNeural", label: "Katja (female)", lang: "de" },
    { name: "en-GB-RyanNeural", label: "Ryan (male, British)", lang: "en" },
    { name: "en-US-AvaNeural", label: "Ava (female, American)", lang: "en" },
  ]);
  expect(t.calls[0].url).toBe("https://westeurope.tts.speech.microsoft.com/cognitiveservices/voices/list");
  expect((t.calls[0].init.headers as Record<string, string>)["Ocp-Apim-Subscription-Key"]).toBe("SECRET");
});

test("a sentence is sent as SSML with the voice, and comes back as sound", async () => {
  const t = setup();
  const audio = await t.voice.speak('Er sagt: "Halt!" & <flieht>.', "de-DE-ConradNeural");
  expect([...audio]).toEqual([82, 73, 70, 70]);
  const { url, init } = t.calls[0];
  expect(url).toBe("https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1");
  const headers = init.headers as Record<string, string>;
  expect(headers["Content-Type"]).toBe("application/ssml+xml");
  expect(headers["X-Microsoft-OutputFormat"]).toBe("riff-24khz-16bit-mono-pcm");
  expect(headers["Ocp-Apim-Subscription-Key"]).toBe("SECRET");
  expect(init.body).toBe(
    "<speak version='1.0' xml:lang='de-DE'><voice name='de-DE-ConradNeural'>Er sagt: &quot;Halt!&quot; &amp; &lt;flieht&gt;.</voice></speak>",
  );
  expect(init.signal).toBeInstanceOf(AbortSignal);
});

test("a voice name that is not a plain Azure voice name is never sent", async () => {
  const t = setup();
  for (const bad of ["de-DE-Conrad'/><x", "", "de-DE-Seraphina:DragonHDLatestNeural", "../x"]) {
    await expect(t.voice.speak("Hallo.", bad)).rejects.toThrow(OnlineVoiceError);
  }
  expect(t.calls).toHaveLength(0);
});

test("the characters spoken are counted per month and remembered", async () => {
  let now = new Date(2026, 10, 26);
  const t = setup({ now: () => now });
  expect(t.voice.usage()).toEqual({ used: 0, limit: MONTHLY_LIMIT });
  await t.voice.speak("Zwölf Zeichen", "de-DE-ConradNeural");
  await t.voice.speak("Hello.", "en-GB-RyanNeural");
  expect(t.voice.usage().used).toBe(19);
  // Another start of the Table reads the same count.
  expect(setup({ now: () => now }).voice.usage().used).toBe(19);
  // A new month starts at nothing.
  now = new Date(2026, 11, 1);
  expect(t.voice.usage().used).toBe(0);
});

test("it stops by itself before the month's free allowance is passed, so nothing can ever be charged", async () => {
  expect(MONTHLY_LIMIT).toBeLessThan(500_000);
  const now = new Date(2026, 10, 26);
  fs.writeFileSync(path.join(dir, "azure-usage.json"), JSON.stringify({ month: "2026-11", chars: MONTHLY_LIMIT - 5 }));
  const t = setup({ now: () => now });
  const err = await t.voice.speak("More than five.", "de-DE-ConradNeural").catch((e) => e);
  expect(err).toBeInstanceOf(OnlineVoiceError);
  expect(err.reason).toBe("usedUp");
  expect(t.calls).toHaveLength(0);
});

test("failures are told apart, and a failed sentence is not counted", async () => {
  const reason = async (over: Parameters<typeof setup>[0]) => {
    const t = setup(over);
    const err = await t.voice.speak("Hallo.", "de-DE-ConradNeural").catch((e) => e);
    expect(err).toBeInstanceOf(OnlineVoiceError);
    expect(t.voice.usage().used).toBe(0);
    // The key never appears in what is reported.
    expect(String(err.message)).not.toContain("SECRET");
    return err.reason;
  };
  expect(await reason({ status: 401 })).toBe("badKey");
  expect(await reason({ status: 403 })).toBe("badKey");
  expect(await reason({ status: 429 })).toBe("usedUp");
  expect(await reason({ status: 500 })).toBe("failed");
  expect(await reason({ throws: true })).toBe("unreachable");
});

test("a broken usage file or voice list does no harm", async () => {
  fs.writeFileSync(path.join(dir, "azure-usage.json"), "{ nonsense");
  const t = setup();
  expect(t.voice.usage().used).toBe(0);
  expect(await setup({ status: 500 }).voice.listVoices()).toEqual([]);
  expect(await setup({ throws: true }).voice.listVoices()).toEqual([]);
});
