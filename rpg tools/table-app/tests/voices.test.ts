import { expect, test } from "vitest";
import { DEFAULT_VOICES, VoiceRouter, parseVoiceId, voiceOptions } from "../server/voice/voices.ts";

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
  expect(t.r.info()).toEqual({ options: [], chosen: DEFAULT_VOICES, online: null });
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

// ---------- voices made over the internet ----------

function withOnline(over: { fails?: string | null; available?: boolean; chosen?: { de: string; en: string } } = {}) {
  const state = { fails: over.fails ?? null, retryAfter: undefined as number | undefined, now: 1_000_000, used: 0 };
  const calls: string[] = [];
  const notices: string[] = [];
  const r = new VoiceRouter({
    chosen: over.chosen ?? { de: "azure:de-DE-ConradNeural", en: DEFAULT_VOICES.en },
    now: () => state.now,
    onProblem: (text) => notices.push(text),
    piper: { listVoices: async () => piperList, speak: async (_t, lang, voice) => (calls.push(`piper ${lang} ${voice?.name ?? "default"}`), new Uint8Array([1])) },
    online: {
      available: over.available ?? true,
      listVoices: async () =>
        over.available === false
          ? []
          : [
              { name: "de-DE-Grant:MAI-Voice-2.1-Flash", label: "Grant (male, storyteller)", lang: "de" as const },
              { name: "de-DE-ConradNeural", label: "Conrad (male)", lang: "de" as const },
              { name: "en-GB-RyanNeural", label: "Ryan (male, British)", lang: "en" as const },
            ],
      speak: async (text, name) => {
        calls.push(`online ${name}`);
        if (state.fails) throw Object.assign(new Error("x"), { reason: state.fails, retryAfter: state.retryAfter });
        state.used += text.length;
        return new Uint8Array([9]);
      },
      usage: () => ({ used: state.used, limit: 450_000 }),
    },
  });
  return { r, calls, notices, state };
}

test("online voices are offered after this PC's own, marked as online, with the month's use", async () => {
  const t = withOnline();
  await t.r.refresh();
  const de = t.r.info().options.filter((o) => o.lang === "de");
  expect(de.at(-1)).toEqual({ id: "azure:de-DE-ConradNeural", label: "Conrad (male)", lang: "de", online: true });
  expect(de[0].online).toBeUndefined();
  expect(t.r.info().online).toEqual({ used: 0, limit: 450_000 });
  expect([...(await t.r.speak("Hallo.", "de"))]).toEqual([9]);
  expect(t.calls).toEqual(["online de-DE-ConradNeural"]);
  expect(t.r.info().online!.used).toBe(6);
  // English still speaks on this PC, and an online voice can be listened to before choosing.
  await t.r.speak("Hello.", "en");
  await t.r.speak("Hello.", "en", "azure:en-GB-RyanNeural");
  expect(t.calls.slice(1)).toEqual(["piper en en_GB-alan-medium", "online en-GB-RyanNeural"]);
  expect(t.r.choose("en", "azure:de-DE-ConradNeural")).toBe(false);
  expect(t.r.choose("en", "azure:en-GB-RyanNeural")).toBe(true);
});

test("without the key there are no online voices, and a remembered one falls back to this PC", async () => {
  const t = withOnline({ available: false });
  await t.r.refresh();
  expect(t.r.info().options.some((o) => o.online)).toBe(false);
  expect(t.r.info().online).toBeNull();
  expect(t.r.info().chosen.de).toBe(DEFAULT_VOICES.de);
  await t.r.speak("Hallo.", "de");
  expect(t.calls).toEqual(["piper de de_DE-karlsson-low"]);
});

test("when the online voice fails, this PC's voice speaks, the players are told once, and it is tried again later", async () => {
  const t = withOnline({ fails: "unreachable" });
  await t.r.refresh();
  expect([...(await t.r.speak("Hallo.", "de"))]).toEqual([1]);
  expect(t.calls).toEqual(["online de-DE-ConradNeural", "piper de de_DE-karlsson-low"]);
  expect(t.notices).toHaveLength(1);
  expect(t.notices[0]).toContain("could not be reached");
  await t.r.speak("Noch einer.", "de");
  expect(t.calls.filter((c) => c.startsWith("online"))).toHaveLength(1);
  expect(t.notices).toHaveLength(1);
  t.state.fails = null;
  t.state.now += 5 * 60 * 1000 + 1;
  expect([...(await t.r.speak("Wieder da.", "de"))]).toEqual([9]);
});

test("a used-up allowance is said in plain words and not retried every few minutes", async () => {
  const t = withOnline({ fails: "usedUp" });
  await t.r.refresh();
  await t.r.speak("Hallo.", "de");
  expect(t.notices[0]).toContain("free allowance for the online voice is used up");
  t.state.now += 10 * 60 * 1000;
  await t.r.speak("Hallo.", "de");
  expect(t.calls.filter((c) => c.startsWith("online"))).toHaveLength(1);
  t.state.now += 60 * 60 * 1000;
  await t.r.speak("Hallo.", "de");
  expect(t.calls.filter((c) => c.startsWith("online"))).toHaveLength(2);
});

test("when Microsoft is busy, this PC's voice speaks for at most a minute and the players are not bothered", async () => {
  const t = withOnline({ fails: "busy" });
  await t.r.refresh();
  t.state.retryAfter = 600; // asked for ten minutes: still only one
  expect([...(await t.r.speak("Hallo.", "de"))]).toEqual([1]);
  expect(t.notices).toEqual([]);
  t.state.fails = null;
  t.state.now += 59 * 1000;
  await t.r.speak("Hallo.", "de");
  expect(t.calls.filter((c) => c.startsWith("online"))).toHaveLength(1);
  t.state.now += 1001;
  expect([...(await t.r.speak("Hallo.", "de"))]).toEqual([9]);

  // A shorter Retry-After is kept to.
  t.state.fails = "busy";
  t.state.retryAfter = 5;
  await t.r.speak("Hallo.", "de");
  t.state.fails = null;
  t.state.now += 5001;
  await t.r.speak("Hallo.", "de");
  expect(t.calls.filter((c) => c.startsWith("online"))).toHaveLength(4);
  expect(t.notices).toEqual([]);
});

test("a busy spell does not cut short a longer rest, and a used-up allowance no longer says 'busy'", async () => {
  const t = withOnline({ fails: "usedUp" });
  await t.r.refresh();
  await t.r.speak("Hallo.", "de");
  expect(t.notices[0]).not.toContain("busy");
  t.state.fails = "busy";
  t.state.now += 61 * 60 * 1000;
  await t.r.speak("Hallo.", "de"); // busy: a minute's rest
  t.state.fails = null;
  t.state.now += 61 * 1000;
  expect([...(await t.r.speak("Hallo.", "de"))]).toEqual([9]);
});

test("Grant can be chosen as the German narrator and is then what 'chosen' reports", async () => {
  const t = withOnline();
  await t.r.refresh();
  expect(t.r.info().options).toContainEqual({ id: "azure:de-DE-Grant:MAI-Voice-2.1-Flash", label: "Grant (male, storyteller)", lang: "de", online: true });
  expect(t.r.choose("de", "azure:de-DE-Grant:MAI-Voice-2.1-Flash")).toBe(true);
  expect(t.r.info().chosen.de).toBe("azure:de-DE-Grant:MAI-Voice-2.1-Flash");
  await t.r.speak("Es war einmal.", "de");
  expect(t.calls).toEqual(["online de-DE-Grant:MAI-Voice-2.1-Flash"]);
});

test("a character's own online voice speaks, and falls back to this PC's standard voice when it fails", async () => {
  const t = withOnline({ chosen: { de: "azure:de-DE-Grant:MAI-Voice-2.1-Flash", en: DEFAULT_VOICES.en } });
  await t.r.refresh();
  await t.r.speak("Halt!", "de", "azure:de-DE-ConradNeural");
  expect(t.calls).toEqual(["online de-DE-ConradNeural"]);
  t.state.fails = "failed";
  expect([...(await t.r.speak("Halt!", "de", "azure:de-DE-ConradNeural"))]).toEqual([1]);
  // Not the narrator: the standard voice of this PC.
  expect(t.calls.slice(1)).toEqual(["online de-DE-ConradNeural", "piper de de_DE-karlsson-low"]);
});

test("a character voice that is not on offer is ignored, and the narrator speaks", async () => {
  const t = withOnline();
  await t.r.refresh();
  for (const id of ["azure:de-DE-Seraphina:DragonHDLatestNeural", "azure:en-GB-RyanNeural", "azure:", "nonsense"]) {
    await t.r.speak("Halt!", "de", id);
  }
  expect(t.calls).toEqual(Array(4).fill("online de-DE-ConradNeural"));
});
