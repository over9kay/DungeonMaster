import { expect, test } from "vitest";
import { DEFAULT_VOICES, VoiceRouter, parseVoiceId, voiceOptions } from "../server/voices.ts";

const piperList = [
  { name: "de_DE-karlsson-low", lang: "de" as const, speakers: [] },
  { name: "de_DE-thorsten-high", lang: "de" as const, speakers: [] },
  { name: "de_DE-thorsten_emotional-medium", lang: "de" as const, speakers: ["amused", "neutral", "whisper"] },
  { name: "en_GB-alan-medium", lang: "en" as const, speakers: [] },
  { name: "en_GB-northern_english_male-medium", lang: "en" as const, speakers: [] },
  { name: "en_US-ryan-high", lang: "en" as const, speakers: [] },
];

// ---------- the list offered to the players ----------

test("every tested voice is offered under a readable name, per language", () => {
  const options = voiceOptions(piperList, true);
  const labels = (lang: string) => options.filter((o) => o.lang === lang).map((o) => o.label);
  expect(labels("de")).toEqual([
    "Karlsson",
    "Thorsten (high quality)",
    "Thorsten Emotional – amused",
    "Thorsten Emotional – neutral",
    "Thorsten Emotional – whisper",
    "Natural voice (slow, uses the graphics card)",
  ]);
  expect(labels("en")).toEqual([
    "Alan (British)",
    "Northern English Male (British)",
    "Ryan (American, high quality)",
    "Natural voice (slow, uses the graphics card)",
  ]);
  expect(options.find((o) => o.label === "Karlsson")).toEqual({ id: "piper:de_DE-karlsson-low", label: "Karlsson", lang: "de", kind: "standard" });
  expect(options.find((o) => o.id === "natural:en")?.kind).toBe("natural");
});

test("the natural voice is only offered when it is installed", () => {
  expect(voiceOptions(piperList, false).some((o) => o.kind === "natural")).toBe(false);
});

test("voice ids are read strictly", () => {
  expect(parseVoiceId("piper:de_DE-karlsson-low")).toEqual({ kind: "piper", name: "de_DE-karlsson-low", speaker: null });
  expect(parseVoiceId("piper:de_DE-thorsten_emotional-medium:whisper")).toEqual({ kind: "piper", name: "de_DE-thorsten_emotional-medium", speaker: "whisper" });
  expect(parseVoiceId("natural:de")).toEqual({ kind: "natural", lang: "de" });
  for (const bad of ["", "piper:", "piper:..\\..\\evil", "piper:a/b", "natural:fr", "natural", "other:x", "piper:x:y:z", 7 as any, null as any]) {
    expect(parseVoiceId(bad)).toBeNull();
  }
});

// ---------- choosing and speaking ----------

function router(over: { naturalInstalled?: boolean; naturalFails?: boolean; chosen?: { de: string; en: string }; list?: typeof piperList | Error } = {}) {
  const calls: string[] = [];
  const saved: { de: string; en: string }[] = [];
  let stopped = 0;
  const r = new VoiceRouter({
    chosen: over.chosen ?? { ...DEFAULT_VOICES },
    onChange: (c) => saved.push({ ...c }),
    piper: {
      listVoices: async () => {
        if (over.list instanceof Error) throw over.list;
        return over.list ?? piperList;
      },
      speak: async (text, lang, voice) => {
        calls.push(`piper ${lang} ${voice ? voice.name + (voice.speaker ? ":" + voice.speaker : "") : "default"}: ${text}`);
        return new Uint8Array([1]);
      },
    },
    natural: {
      get installed() {
        return over.naturalInstalled ?? true;
      },
      speak: async (text, lang) => {
        calls.push(`natural ${lang}: ${text}`);
        if (over.naturalFails) throw new Error("out of memory");
        return new Uint8Array([2]);
      },
      stop: () => void stopped++,
    },
  });
  return { r, calls, saved, stopped: () => stopped };
}

test("before the list is known only the choice is reported, and speaking uses the default voice", async () => {
  const t = router();
  expect(t.r.info()).toEqual({ options: [], chosen: DEFAULT_VOICES });
  await t.r.speak("Hallo.", "de");
  expect(t.calls).toEqual(["piper de default: Hallo."]);
});

test("each language speaks with its chosen voice", async () => {
  const t = router();
  await t.r.refresh();
  expect(t.r.choose("de", "piper:de_DE-thorsten_emotional-medium:whisper")).toBe(true);
  expect(t.r.choose("en", "natural:en")).toBe(true);
  await t.r.speak("Leise.", "de");
  await t.r.speak("Quiet.", "en");
  expect(t.calls).toEqual(["piper de de_DE-thorsten_emotional-medium:whisper: Leise.", "natural en: Quiet."]);
  expect(t.saved.at(-1)).toEqual({ de: "piper:de_DE-thorsten_emotional-medium:whisper", en: "natural:en" });
  expect(t.r.info().chosen.en).toBe("natural:en");
});

test("a voice of the wrong language, an unknown voice or nonsense cannot be chosen", async () => {
  const t = router();
  await t.r.refresh();
  for (const [lang, id] of [["de", "piper:en_GB-alan-medium"], ["en", "natural:de"], ["de", "piper:no-such-voice"], ["de", ""], ["fr", "natural:de"]] as const) {
    expect(t.r.choose(lang as any, id)).toBe(false);
  }
  expect(t.saved).toEqual([]);
  expect(t.r.info().chosen).toEqual(DEFAULT_VOICES);
});

test("one sentence can be spoken with a voice that is not the chosen one, to listen before choosing", async () => {
  const t = router();
  await t.r.refresh();
  await t.r.speak("Probe.", "de", "piper:de_DE-thorsten-high");
  await t.r.speak("Probe.", "de", "piper:en_US-ryan-high"); // wrong language: ignored, the chosen voice speaks
  expect(t.calls).toEqual(["piper de de_DE-thorsten-high: Probe.", "piper de de_DE-karlsson-low: Probe."]);
  expect(t.r.info().chosen).toEqual(DEFAULT_VOICES);
});

test("when the natural voice fails, the sentence is spoken with a standard voice, its program is stopped, and the players are told once", async () => {
  const notices: string[] = [];
  let now = 1_000_000;
  let stopped = 0;
  const calls: string[] = [];
  let fails = true;
  const r = new VoiceRouter({
    chosen: { de: "natural:de", en: DEFAULT_VOICES.en },
    now: () => now,
    later: () => {},
    onProblem: (text) => notices.push(text),
    piper: { listVoices: async () => piperList, speak: async (text, lang, voice) => (calls.push(`piper ${lang} ${voice?.name ?? "default"}`), new Uint8Array([1])) },
    natural: {
      installed: true,
      speak: async () => {
        calls.push("natural");
        if (fails) throw new Error("out of memory");
        return new Uint8Array([2]);
      },
      stop: () => void stopped++,
    },
  });
  await r.refresh();
  expect([...(await r.speak("Hallo.", "de"))]).toEqual([1]);
  expect(calls).toEqual(["natural", "piper de de_DE-karlsson-low"]);
  expect(stopped).toBe(1);
  expect(notices).toEqual(["The natural voice is not working just now, so the standard voice is speaking. It will be tried again in a few minutes."]);
  // The next sentences do not wait on the broken voice again, and nobody is told twice.
  await r.speak("Noch einer.", "de");
  await r.speak("Und noch einer.", "de");
  expect(calls.filter((c) => c === "natural")).toHaveLength(1);
  expect(notices).toHaveLength(1);
  // After the pause it is tried again, and works.
  fails = false;
  now += 5 * 60 * 1000 + 1;
  expect([...(await r.speak("Wieder da.", "de"))]).toEqual([2]);
});

test("when the default voice's file is gone, another voice of that language speaks", async () => {
  const withoutKarlsson = piperList.filter((v) => v.name !== "de_DE-karlsson-low");
  const t = router({ list: withoutKarlsson });
  await t.r.refresh();
  expect(t.r.info().chosen.de).toBe("piper:de_DE-thorsten-high");
  await t.r.speak("Hallo.", "de");
  expect(t.calls).toEqual(["piper de de_DE-thorsten-high: Hallo."]);
});

test("a remembered voice that no longer exists falls back to the default without changing the saved choice", async () => {
  const t = router({ chosen: { de: "piper:de_DE-gone-low", en: "natural:en" }, naturalInstalled: false });
  await t.r.refresh();
  expect(t.r.info().chosen).toEqual(DEFAULT_VOICES);
  await t.r.speak("Hallo.", "de");
  await t.r.speak("Hello.", "en");
  expect(t.calls).toEqual(["piper de de_DE-karlsson-low: Hallo.", "piper en en_GB-alan-medium: Hello."]);
  // Falling back is not a choice: nothing was saved over what the players had picked.
  expect(t.saved).toEqual([]);
});

test("the natural voice's program is stopped as soon as no language uses it", async () => {
  const t = router();
  await t.r.refresh();
  t.r.choose("de", "natural:de");
  t.r.choose("en", "natural:en");
  t.r.choose("de", DEFAULT_VOICES.de);
  expect(t.stopped()).toBe(0);
  t.r.choose("en", DEFAULT_VOICES.en);
  expect(t.stopped()).toBe(1);
});

test("listening to the natural voice without choosing it does not leave it running", async () => {
  const timers: { cb: () => void; ms: number }[] = [];
  let stopped = 0;
  const r = new VoiceRouter({
    chosen: { ...DEFAULT_VOICES },
    later: (cb, ms) => void timers.push({ cb, ms }),
    piper: { listVoices: async () => piperList, speak: async () => new Uint8Array([1]) },
    natural: { installed: true, speak: async () => new Uint8Array([2]), stop: () => void stopped++ },
  });
  await r.refresh();
  await r.speak("Probe.", "de", "natural:de");
  expect(timers).toHaveLength(1);
  expect(timers[0].ms).toBe(3 * 60 * 1000);
  // Listened again before the time was up: only the newest timer counts.
  await r.speak("Probe.", "de", "natural:de");
  timers[0].cb();
  expect(stopped).toBe(0);
  timers[1].cb();
  expect(stopped).toBe(1);
  // While it is the chosen voice it may rest longer, but it too lets go of the graphics card
  // when nobody has spoken for a while (it loads again with the next sentence).
  r.choose("en", "natural:en");
  await r.speak("Hello.", "en");
  expect(timers.at(-1)!.ms).toBe(10 * 60 * 1000);
  timers.at(-1)!.cb();
  expect(stopped).toBe(2);
});

test("the idle timer never stops the natural voice in the middle of a sentence", async () => {
  const timers: (() => void)[] = [];
  let stopped = 0;
  let finish!: () => void;
  const r = new VoiceRouter({
    chosen: { de: "natural:de", en: DEFAULT_VOICES.en },
    later: (cb) => void timers.push(cb),
    piper: { listVoices: async () => piperList, speak: async () => new Uint8Array([1]) },
    natural: { installed: true, speak: () => new Promise((res) => (finish = () => res(new Uint8Array([2])))), stop: () => void stopped++ },
  });
  await r.refresh();
  const first = r.speak("Eins.", "de");
  finish();
  await first;
  const second = r.speak("Zwei.", "de");
  await new Promise((res) => setImmediate(res));
  timers[0]();
  expect(stopped).toBe(0);
  finish();
  await second;
});

test("a voice list that cannot be fetched leaves the router working", async () => {
  const t = router({ list: new Error("speech not ready") });
  await t.r.refresh();
  expect(t.r.info().options).toEqual([]);
  await t.r.speak("Hallo.", "de");
  expect(t.calls).toEqual(["piper de default: Hallo."]);
});
