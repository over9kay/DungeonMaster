import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { AzureVoice, MONTHLY_LIMIT, OnlineVoiceError, REQUESTS_PER_MINUTE, billedChars, buildSsml, readAzureKey } from "../server/voice/azureVoice.ts";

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
  { ShortName: "de-DE-Grant:MAI-Voice-2.1-Flash", DisplayName: "Grant", Gender: "Male", Locale: "de-DE", VoiceType: "Neural", Status: "GA" },
  { ShortName: "de-DE-Florian:DragonHDLatestNeural", DisplayName: "Florian HD", Gender: "Male", Locale: "de-DE", VoiceType: "Neural", Status: "GA" },
  { ShortName: "en-IE-ConnorNeural", DisplayName: "Connor", Gender: "Male", Locale: "en-IE", VoiceType: "Neural", Status: "GA" },
  { ShortName: "en-GB-RyanNeural", DisplayName: "Ryan", Gender: "Male", Locale: "en-GB", VoiceType: "Neural", Status: "GA" },
  { ShortName: "fr-FR-HenriNeural", DisplayName: "Henri", Gender: "Male", Locale: "fr-FR", VoiceType: "Neural", Status: "GA" },
  { ShortName: "en-AU-WilliamNeural", DisplayName: "William", Gender: "Male", Locale: "en-AU", VoiceType: "Neural", Status: "GA" },
  null,
  { ShortName: 7 },
];

function setup(
  over: {
    key?: { key: string; region: string } | null;
    status?: number;
    headers?: Record<string, string>;
    throws?: boolean;
    list?: unknown[];
    now?: () => Date;
    sleep?: (ms: number) => Promise<void>;
  } = {},
) {
  const calls: { url: string; init: RequestInit }[] = [];
  const voice = new AzureVoice({
    key: () => (over.key === undefined ? { key: "SECRET", region: "westeurope" } : over.key),
    usageFile: path.join(dir, "azure-usage.json"),
    now: over.now,
    sleep: over.sleep,
    fetch: (async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      if (over.throws) throw new Error("ENOTFOUND");
      if (url.endsWith("/voices/list")) return new Response(JSON.stringify(over.list ?? LIST), { status: over.status ?? 200 });
      return new Response(new Uint8Array([82, 73, 70, 70]), { status: over.status ?? 200, headers: over.headers });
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

test("it offers the German, British, Irish and American standard voices and Grant under readable names", async () => {
  const t = setup();
  expect(await t.voice.listVoices()).toEqual([
    { name: "de-DE-ConradNeural", label: "Conrad (male)", lang: "de" },
    { name: "de-DE-Grant:MAI-Voice-2.1-Flash", label: "Grant (male, storyteller)", lang: "de" },
    { name: "de-DE-KatjaNeural", label: "Katja (female)", lang: "de" },
    { name: "en-GB-RyanNeural", label: "Ryan (male, British)", lang: "en" },
    { name: "en-IE-ConnorNeural", label: "Connor (male, Irish)", lang: "en" },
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
    "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts' xml:lang='de-DE'>" +
      "<voice name='de-DE-ConradNeural'>Er sagt: &quot;Halt!&quot; &amp; &lt;flieht&gt;.</voice></speak>",
  );
  expect(init.signal).toBeInstanceOf(AbortSignal);
});

test("a voice name that is not a plain Azure voice name is never sent", async () => {
  const t = setup();
  for (const bad of ["de-DE-Conrad'/><x", "", "de-DE-Seraphina:DragonHDLatestNeural", "de-DE-Florian:DragonHDLatestNeural", "de-DE-Grant:MAI-Voice-2.1-Pro", "toString", "../x"]) {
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
  expect(await reason({ status: 429 })).toBe("busy");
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

// ---------- Grant, the storyteller ----------

test("Grant is offered while Microsoft lists him, finished or as a preview, and not otherwise", async () => {
  const withStatus = (Status: string | undefined) => LIST.map((v) => (v && v.ShortName === "de-DE-Grant:MAI-Voice-2.1-Flash" ? { ...v, Status } : v));
  const missing = LIST.filter((v) => !(v && v.ShortName === "de-DE-Grant:MAI-Voice-2.1-Flash"));
  for (const list of [withStatus("GA"), withStatus("Preview")]) {
    expect((await setup({ list }).voice.listVoices()).map((v) => v.name)).toContain("de-DE-Grant:MAI-Voice-2.1-Flash");
  }
  for (const list of [withStatus(undefined), withStatus("Deprecated"), missing]) {
    const names = (await setup({ list }).voice.listVoices()).map((v) => v.name);
    expect(names).not.toContain("de-DE-Grant:MAI-Voice-2.1-Flash");
    expect(names).toContain("de-DE-ConradNeural");
  }
});

test("Grant speaks in his storyteller style; a plain voice gets no style; the text is escaped either way", async () => {
  expect(buildSsml("A & <b>", "de-DE-Grant:MAI-Voice-2.1-Flash")).toBe(
    "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts' xml:lang='de-DE'>" +
      "<voice name='de-DE-Grant:MAI-Voice-2.1-Flash'><mstts:express-as style='narrator'>A &amp; &lt;b&gt;</mstts:express-as></voice></speak>",
  );
  const ryan = buildSsml("It's <late>.", "en-GB-RyanNeural");
  expect(ryan).toContain("xml:lang='en-GB'");
  expect(ryan).toContain("xmlns:mstts='https://www.w3.org/2001/mstts'");
  expect(ryan).not.toContain("express-as");
  expect(ryan).toContain("It&apos;s &lt;late&gt;.");

  const t = setup();
  await t.voice.speak("Es war einmal.", "de-DE-Grant:MAI-Voice-2.1-Flash");
  expect(t.calls[0].init.body).toBe(buildSsml("Es war einmal.", "de-DE-Grant:MAI-Voice-2.1-Flash"));
});

test("the style wrapper is counted with the sentence, in the count and in the monthly check", async () => {
  const now = new Date(2026, 10, 26);
  const grant = "de-DE-Grant:MAI-Voice-2.1-Flash";
  const extra = "<mstts:express-as style='narrator'></mstts:express-as>".length;
  expect(billedChars("Hallo.", grant)).toBe(6 + extra);
  expect(billedChars("Hallo.", "de-DE-ConradNeural")).toBe(6);
  const t = setup({ now: () => now });
  await t.voice.speak("Hallo.", grant);
  expect(t.voice.usage().used).toBe(6 + extra);

  // Room for the words alone, but not for the wrapper too: refused before anything is sent.
  fs.writeFileSync(path.join(dir, "azure-usage.json"), JSON.stringify({ month: "2026-11", chars: MONTHLY_LIMIT - 10 }));
  const full = setup({ now: () => now });
  const err = await full.voice.speak("Hallo.", grant).catch((e) => e);
  expect(err.reason).toBe("usedUp");
  expect(full.calls).toHaveLength(0);
  await full.voice.speak("Hallo.", "de-DE-ConradNeural");
  expect(full.calls).toHaveLength(1);
});

// ---------- not too many requests at once ----------

/** A clock that only moves when the voice waits. */
function fakeClock() {
  const clock = { ms: new Date(2026, 10, 26).getTime(), slept: [] as number[] };
  return {
    clock,
    now: () => new Date(clock.ms),
    sleep: async (ms: number) => {
      clock.slept.push(ms);
      clock.ms += ms;
    },
  };
}

test("past the per-minute limit a sentence waits for a free slot, a few seconds at most", async () => {
  const c = fakeClock();
  const t = setup({ now: c.now, sleep: c.sleep });
  for (let i = 0; i < REQUESTS_PER_MINUTE; i++) {
    await t.voice.speak("Hallo.", "de-DE-ConradNeural");
    c.clock.ms += 3_500; // the first slot frees 60 s after it was taken
  }
  expect(c.clock.slept).toEqual([]);
  // 15 sent over 52.5 s: the oldest frees in 7.5 s, too long to wait.
  const err = await t.voice.speak("Hallo.", "de-DE-ConradNeural").catch((e) => e);
  expect(err).toBeInstanceOf(OnlineVoiceError);
  expect(err.reason).toBe("busy");
  expect(err.retryAfter).toBe(8);
  expect(t.calls).toHaveLength(REQUESTS_PER_MINUTE);
  // A few seconds later the wait is short enough: it waits, then is sent.
  c.clock.ms += 4_000;
  await t.voice.speak("Hallo.", "de-DE-ConradNeural");
  expect(c.clock.slept).toEqual([3_500]);
  expect(t.calls).toHaveLength(REQUESTS_PER_MINUTE + 1);
});

test("Microsoft's \"too many requests\" is a short busy spell, with its Retry-After passed on", async () => {
  const t = setup({ status: 429, headers: { "Retry-After": "7" } });
  const err = await t.voice.speak("Hallo.", "de-DE-ConradNeural").catch((e) => e);
  expect(err.reason).toBe("busy");
  expect(err.retryAfter).toBe(7);
  expect(t.voice.usage().used).toBe(0);
});
