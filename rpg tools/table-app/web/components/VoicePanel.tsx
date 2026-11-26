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

/** The panel where the players choose the narrator's voice for each language and can listen first. */
export function VoicePanel({ voices, send, onClose }: { voices: VoicesInfo; send: (msg: ClientMsg) => boolean; onClose: () => void }) {
  const [loading, setLoading] = useState<VoiceLang | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      player.current?.pause();
    };
  }, []);

  const listen = async (lang: VoiceLang) => {
    if (loading) return;
    player.current?.pause();
    setProblem(null);
    setLoading(lang);
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: SAMPLE[lang], lang, voice: voices.chosen[lang] }),
      });
      if (!res.ok) throw new Error("no audio");
      const url = URL.createObjectURL(await res.blob());
      const audio = new Audio(url);
      audio.addEventListener("ended", () => URL.revokeObjectURL(url));
      player.current = audio;
      await audio.play();
    } catch {
      setProblem("That voice could not be played just now.");
    } finally {
      setLoading(null);
    }
  };

  const usesNatural = LANGS.some(([lang]) => voices.options.find((o) => o.id === voices.chosen[lang])?.kind === "natural");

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
        return (
          <div class="voice-row" key={lang}>
            <label>
              {title}
              <select
                value={voices.chosen[lang]}
                onChange={(e) => send({ type: "setVoice", lang, voice: (e.target as HTMLSelectElement).value })}
              >
                {options.map((o) => (
                  <option value={o.id} key={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" class="btn btn-small" disabled={loading !== null} onClick={() => void listen(lang)}>
              {loading === lang ? "Preparing…" : "Listen"}
            </button>
          </div>
        );
      })}
      {usesNatural && (
        <p class="voice-note">
          The natural voice needs longer to make a sentence than the sentence takes to say, so the GM starts speaking later and pauses between
          sentences. Its first sentence takes about a minute while it loads. It also uses much of the graphics card, so pictures made on this
          PC may fail while it is chosen.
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
