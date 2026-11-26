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
  const options = voiceOptions(piperList);
  const labels = (lang: string) => options.filter((o) => o.lang === lang).map((o) => o.label);
  expect(labels("de")).toEqual(["Karlsson", "Thorsten (high quality)", "Thorsten Emotional – amused", "Thorsten Emotional – neutral", "Thorsten Emotional – whisper"]);
  expect(labels("en")).toEqual(["Alan (British)", "Northern English Male (British)", "Ryan (American, high quality)"]);
  expect(options.find((o) => o.label === "Karlsson")).toEqual({ id: "piper:de_DE-karlsson-low", label: "Karlsson", lang: "de" });
});

test("voice ids are read strictly", () => {
  expect(parseVoiceId("piper:de_DE-karlsson-low")).toEqual({ name: "de_DE-karlsson-low", speaker: null });
  expect(parseVoiceId("piper:de_DE-thorsten_emotional-medium:whisper")).toEqual({ name: "de_DE-thorsten_emotional-medium", speaker: "whisper" });
  for (const bad of ["", "piper:", "piper:..\\..\\evil", "piper:a/b", "natural:de", "other:x", "piper:x:y:z", 7 as any, null as any]) {
    expect(parseVoiceId(bad)).toBeNull();
  }
});

// ---------- choosing and speaking ----------

function router(over: { chosen?: { de: string; en: string }; list?: typeof piperList | Error } = {}) {
  const calls: string[] = [];
  const saved: { de: string; en: string }[] = [];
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
  });
  return { r, calls, saved };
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
  expect(t.r.choose("en", "piper:en_US-ryan-high")).toBe(true);
  await t.r.speak("Leise.", "de");
  await t.r.speak("Quiet.", "en");
  expect(t.calls).toEqual(["piper de de_DE-thorsten_emotional-medium:whisper: Leise.", "piper en en_US-ryan-high: Quiet."]);
  expect(t.saved.at(-1)).toEqual({ de: "piper:de_DE-thorsten_emotional-medium:whisper", en: "piper:en_US-ryan-high" });
  expect(t.r.info().chosen.en).toBe("piper:en_US-ryan-high");
});

test("a voice of the wrong language, an unknown voice or nonsense cannot be chosen", async () => {
  const t = router();
  await t.r.refresh();
  for (const [lang, id] of [["de", "piper:en_GB-alan-medium"], ["en", "natural:en"], ["de", "piper:no-such-voice"], ["de", ""], ["fr", "piper:de_DE-karlsson-low"]] as const) {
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

test("when the default voice's file is gone, another voice of that language speaks", async () => {
  const withoutKarlsson = piperList.filter((v) => v.name !== "de_DE-karlsson-low");
  const t = router({ list: withoutKarlsson });
  await t.r.refresh();
  expect(t.r.info().chosen.de).toBe("piper:de_DE-thorsten-high");
  await t.r.speak("Hallo.", "de");
  expect(t.calls).toEqual(["piper de de_DE-thorsten-high: Hallo."]);
});

test("a remembered voice that no longer exists (such as the removed natural voice) falls back to the default without changing the saved choice", async () => {
  const t = router({ chosen: { de: "piper:de_DE-gone-low", en: "natural:en" } });
  await t.r.refresh();
  expect(t.r.info().chosen).toEqual(DEFAULT_VOICES);
  await t.r.speak("Hallo.", "de");
  await t.r.speak("Hello.", "en");
  expect(t.calls).toEqual(["piper de de_DE-karlsson-low: Hallo.", "piper en en_GB-alan-medium: Hello."]);
  // Falling back is not a choice: nothing was saved over what the players had picked.
  expect(t.saved).toEqual([]);
});

test("a voice list that cannot be fetched leaves the router working", async () => {
  const t = router({ list: new Error("speech not ready") });
  await t.r.refresh();
  expect(t.r.info().options).toEqual([]);
  await t.r.speak("Hallo.", "de");
  expect(t.calls).toEqual(["piper de default: Hallo."]);
});
