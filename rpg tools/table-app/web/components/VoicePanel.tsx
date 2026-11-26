import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg, VoiceLang, VoicesInfo } from "../../shared/protocol.ts";

const SAMPLE: Record<VoiceLang, string> = {
  de: "Der Keller ist lang und niedrig, gesäumt von Fässern so groß wie Ochsenkarren. Oben rasseln die Würfel, als wäre nichts geschehen.",
  en: "The cellar is long and low, lined with tuns the size of oxcarts. Overhead the dice rattle on, as if nothing had happened.",
};
const LANGS: [VoiceLang, string][] = [
  ["de", "German narrator"],
  ["en", "English narrator"],
];

/**
 * The panel where the players choose the narrator's voice for each language. Picking a voice
 * in the menu changes nothing yet: Listen plays it, and only Use makes it the narrator.
 */
export function VoicePanel({ voices, send, onClose }: { voices: VoicesInfo; send: (msg: ClientMsg) => boolean; onClose: () => void }) {
  const [picked, setPicked] = useState<Partial<Record<VoiceLang, string>>>({});
  const [loading, setLoading] = useState<VoiceLang | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const pending = useRef<AbortController | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // Closing the panel ends the audition: nothing starts playing after it is gone.
      pending.current?.abort();
      player.current?.pause();
    };
  }, []);

  /** What the menu shows: the player's pick if that voice still exists, else the voice in use. */
  const shown = (lang: VoiceLang): string => {
    const pick = picked[lang];
    return pick && voices.options.some((o) => o.lang === lang && o.id === pick) ? pick : voices.chosen[lang];
  };

  const listen = async (lang: VoiceLang) => {
    if (loading) return;
    player.current?.pause();
    setProblem(null);
    setLoading(lang);
    const abort = new AbortController();
    pending.current = abort;
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: SAMPLE[lang], lang, voice: shown(lang) }),
        signal: abort.signal,
      });
      if (!res.ok) throw new Error("no audio");
      const blob = await res.blob();
      if (abort.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.addEventListener("ended", () => URL.revokeObjectURL(url));
      player.current = audio;
      await audio.play();
    } catch {
      if (!abort.signal.aborted) setProblem("That voice could not be played just now.");
    } finally {
      if (!abort.signal.aborted) setLoading(null);
    }
  };

  return (
    <div class="voice-panel" role="dialog" aria-label="Narrator voices">
      <header>
        <h2>Narrator voices</h2>
        <button type="button" class="btn btn-small" ref={closeButton} onClick={onClose}>
          Close
        </button>
      </header>
      {LANGS.map(([lang, title]) => {
        const options = voices.options.filter((o) => o.lang === lang);
        const inUse = shown(lang) === voices.chosen[lang];
        return (
          <div class="voice-row" key={lang}>
            <label>
              {title}
              <select value={shown(lang)} onChange={(e) => setPicked({ ...picked, [lang]: (e.target as HTMLSelectElement).value })}>
                {[false, true].map((online) => {
                  const group = options.filter((o) => Boolean(o.online) === online);
                  if (group.length === 0) return null;
                  return (
                    <optgroup label={online ? "Online (Microsoft Azure), more natural" : "On this PC"} key={String(online)}>
                      {group.map((o) => (
                        <option value={o.id} key={o.id}>
                          {o.label}
                          {o.id === voices.chosen[lang] ? " ✓" : ""}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </label>
            <button type="button" class="btn btn-small" disabled={loading !== null} onClick={() => void listen(lang)}>
              {loading === lang ? "Preparing…" : "Listen"}
            </button>
            <button
              type="button"
              class="btn btn-small"
              disabled={inUse}
              onClick={() => send({ type: "setVoice", lang, voice: shown(lang) })}
            >
              {inUse ? "In use" : "Use"}
            </button>
          </div>
        );
      })}
      <p class="voice-note">Pick a voice and press Listen to hear it. It only becomes the narrator when you press Use.</p>
      {voices.online && (
        <p class="voice-note">
          Online voices need the internet, and what the GM says is sent to Microsoft to be spoken. Used this month:{" "}
          {voices.online.used.toLocaleString("en")} of {voices.online.limit.toLocaleString("en")} free characters (
          {Math.min(100, Math.round((voices.online.used / voices.online.limit) * 100))}%). When they are used up, a voice on this PC speaks
          instead.
        </p>
      )}
      {problem && (
        <p class="voice-note is-error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
