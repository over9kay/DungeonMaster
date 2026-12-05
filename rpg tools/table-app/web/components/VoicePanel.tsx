import { useEffect, useRef, useState } from "preact/hooks";
import type { CastEntry, ClientMsg, VoiceLang, VoicesInfo } from "../../shared/protocol.ts";

const SAMPLE: Record<VoiceLang, string> = {
  de: "Der Keller ist lang und niedrig, gesäumt von Fässern so groß wie Ochsenkarren. Oben rasseln die Würfel, als wäre nichts geschehen.",
  en: "The cellar is long and low, lined with tuns the size of oxcarts. Overhead the dice rattle on, as if nothing had happened.",
};
/** What a character says when the players listen to its voice. */
const CHARACTER_SAMPLE: Record<VoiceLang, string> = {
  de: "Noch einen Schritt, Fremder, und du lernst, wie kalt mein Stahl ist.",
  en: "One more step, stranger, and you will learn how cold my steel is.",
};
const LANGS: [VoiceLang, string][] = [
  ["de", "German narrator"],
  ["en", "English narrator"],
];
const LANG_NAMES: Record<VoiceLang, string> = { de: "German", en: "English" };

/**
 * The panel where the players choose the narrator's voice for each language. Picking a voice
 * in the menu changes nothing yet: Listen plays it, and only Use makes it the narrator.
 * While an evening is open it also lists the story's characters and their voices; there a
 * pick from the menu counts at once.
 */
export function VoicePanel({ voices, send, onClose }: { voices: VoicesInfo; send: (msg: ClientMsg) => boolean; onClose: () => void }) {
  const [picked, setPicked] = useState<Partial<Record<VoiceLang, string>>>({});
  /** What Listen is preparing: a narrator language, or "<character key>:<language>". */
  const [loading, setLoading] = useState<string | null>(null);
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

  const listen = async (what: string, lang: VoiceLang, voice: string, text: string) => {
    if (loading) return;
    player.current?.pause();
    setProblem(null);
    setLoading(what);
    const abort = new AbortController();
    pending.current = abort;
    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang, voice }),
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
    <div class="voice-panel" role="dialog" aria-label="Voices">
      <header>
        <h2>Voices</h2>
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
            <button type="button" class="btn btn-small" disabled={loading !== null} onClick={() => void listen(lang, lang, shown(lang), SAMPLE[lang])}>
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
      {voices.cast && (
        <CharacterVoices voices={voices} cast={voices.cast} send={send} loading={loading} listen={(c, lang, voice) => void listen(`${c.key}:${lang}`, lang, voice, CHARACTER_SAMPLE[lang])} />
      )}
      {problem && (
        <p class="voice-note is-error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

/** The story's characters who have spoken, each with its own voice per language. */
function CharacterVoices({
  voices,
  cast,
  send,
  loading,
  listen,
}: {
  voices: VoicesInfo;
  cast: CastEntry[];
  send: (msg: ClientMsg) => boolean;
  loading: string | null;
  listen: (c: CastEntry, lang: VoiceLang, voice: string) => void;
}) {
  const on = voices.characterVoices !== false;
  const options = voices.castOptions ?? [];
  return (
    <section class="cast-voices" aria-label="Character voices">
      <h3>Character voices</h3>
      <label class="voice-switch">
        <input type="checkbox" checked={on} onChange={(e) => send({ type: "setCharacterVoices", on: (e.target as HTMLInputElement).checked })} />
        Characters speak in their own voices
      </label>
      {!on ? (
        <p class="voice-note">Everything is read by the narrator.</p>
      ) : options.length === 0 ? (
        <p class="voice-note">Characters only get their own voices when the online voices are working.</p>
      ) : cast.length === 0 ? (
        <p class="voice-note">When people in the story speak, they appear here with the voice they were given.</p>
      ) : (
        cast.map((c) => (
          <div class="cast-row" key={c.key}>
            <div class="cast-name">{c.name}</div>
            {(["de", "en"] as const).map((lang) => {
              const current = c.voices[lang];
              if (!current) return null;
              // The narrator's voice is never a character's.
              const choices = options.filter((o) => o.lang === lang && o.id !== voices.chosen[lang]);
              return (
                <div class="voice-row" key={lang}>
                  <label>
                    {LANG_NAMES[lang]}
                    <select value={current} onChange={(e) => send({ type: "setCharacterVoice", key: c.key, lang, voice: (e.target as HTMLSelectElement).value })}>
                      {!choices.some((o) => o.id === current) && <option value={current}>(not available now)</option>}
                      {choices.map((o) => (
                        <option value={o.id} key={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" class="btn btn-small" disabled={loading !== null} onClick={() => listen(c, lang, current)}>
                    {loading === `${c.key}:${lang}` ? "Preparing…" : "Listen"}
                  </button>
                  <button
                    type="button"
                    class="btn btn-small"
                    disabled={!c.byPlayers[lang]}
                    title="Let the Table choose this character's voice again"
                    onClick={() => send({ type: "setCharacterVoice", key: c.key, lang, voice: null })}
                  >
                    Automatic
                  </button>
                </div>
              );
            })}
          </div>
        ))
      )}
    </section>
  );
}
