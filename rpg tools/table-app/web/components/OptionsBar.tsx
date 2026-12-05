import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { isSceneId, SCENES } from "../../shared/ambience.ts";
import type { ClientMsg, PictureSource } from "../../shared/protocol.ts";
import type { Ambience } from "../useAmbience.ts";
import type { UiState } from "../store.ts";
import type { Speech } from "../useSpeech.ts";
import { GuidePanel } from "./GuidePanel.tsx";
import { VoicePanel } from "./VoicePanel.tsx";

interface Props {
  state: UiState;
  send: (msg: ClientMsg) => boolean;
  speech: Speech;
  /** The background sound; given at the table only. */
  ambience?: Ambience;
  /** Buttons that belong to one screen only (Leave table, Accounts & keys). */
  children?: ComponentChildren;
}

/**
 * The options at the top of every screen: microphone, the GM's voice and its speed, the
 * narrator voices, where pictures come from, which Claude model plays the GM, and the guide.
 */
export function OptionsBar({ state, send, speech, ambience, children }: Props) {
  const [choosingVoices, setChoosingVoices] = useState(false);
  const [readingGuide, setReadingGuide] = useState(false);
  const pictures = state.pictures;
  return (
    <div class="topbar-actions">
      <button
        type="button"
        class={`btn btn-small btn-toggle ${speech.micOn ? "is-on" : ""}`}
        disabled={!speech.ready}
        aria-pressed={speech.micOn}
        title={speech.ready ? "Players talk by holding their number key" : speech.reason}
        onClick={() => speech.setMicOn(!speech.micOn)}
      >
        Mic: {speech.micOn ? "on" : "off"}
      </button>
      <button
        type="button"
        class={`btn btn-small btn-toggle ${speech.voiceOn ? "is-on" : ""}`}
        disabled={!speech.ready}
        aria-pressed={speech.voiceOn}
        title={speech.ready ? "The GM reads the story aloud" : speech.reason}
        onClick={() => speech.setVoiceOn(!speech.voiceOn)}
      >
        GM voice: {speech.voiceOn ? "on" : "off"}
      </button>
      {speech.ready && state.voices && state.voices.options.length > 0 && (
        <button
          type="button"
          class={`btn btn-small btn-toggle ${choosingVoices ? "is-on" : ""}`}
          aria-expanded={choosingVoices}
          title="Choose the narrator's voice for German and for English"
          onClick={() => setChoosingVoices(!choosingVoices)}
        >
          Voices
        </button>
      )}
      {speech.voiceOn && (
        <label class="speed" title="How fast the GM speaks">
          <input
            type="range"
            min="0.7"
            max="1.4"
            step="0.05"
            value={speech.speed}
            aria-label="GM voice speed"
            onInput={(e) => speech.setSpeed(Number((e.target as HTMLInputElement).value))}
          />
          <span>{speech.speed.toFixed(2).replace(/0$/, "")}×</span>
        </label>
      )}
      {ambience && state.screen === "table" && (
        <button
          type="button"
          class={`btn btn-small btn-toggle ${ambience.on ? "is-on" : ""}`}
          aria-pressed={ambience.on}
          title={
            speech.speaker
              ? "Background sound for the scene. The GM sets it; you can change it here."
              : "Background sound for the scene. Another tab of the Table plays it."
          }
          onClick={() => ambience.setOn(!ambience.on)}
        >
          Sound: {ambience.on ? "on" : "off"}
        </button>
      )}
      {ambience && ambience.on && state.screen === "table" && (
        <>
          <label class="speed sound-volume" title="How loud the background sound is in this window">
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={ambience.volume}
              aria-label="Background sound volume"
              onInput={(e) => ambience.setVolume(Number((e.target as HTMLInputElement).value))}
            />
            <span>{Math.round(ambience.volume * 100)}%</span>
          </label>
          <label class="picture-source" title="Background sound for the scene. The GM sets it; you can change it here.">
            Scene
            <select
              value={state.scene ?? ""}
              aria-label="Background sound for the scene"
              onChange={(e) => {
                const value = (e.target as HTMLSelectElement).value;
                ambience.setScene(isSceneId(value) ? value : null);
              }}
            >
              <option value="">None</option>
              {SCENES.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {pictures && (
        <label
          class="picture-source"
          title="Where pictures come from. Automatic: Cloudflare, and ChatGPT for fine pictures. Cloudflare simple: quick, about 80 a day. Cloudflare fine: follows the scene more closely, about 6 a day. ChatGPT: the best pictures, a minute or two each. This PC: simpler pictures, no limit. GM's own drawings: the GM draws the scene itself from simple shapes, at once and without any limit."
        >
          Pictures
          <select
            value={pictures.source}
            aria-label="Where pictures come from"
            onChange={(e) => send({ type: "setPictureSource", source: (e.target as HTMLSelectElement).value as PictureSource })}
          >
            <option value="auto" disabled={!pictures.cloudflare && !pictures.local && !pictures.chatgpt}>
              Automatic
            </option>
            <option value="cloudflare" disabled={!pictures.cloudflare}>
              Cloudflare simple (80 a day)
            </option>
            <option value="cloudflareFine" disabled={!pictures.cloudflare}>
              Cloudflare fine (6 a day)
            </option>
            {pictures.chatgpt && <option value="chatgpt">ChatGPT (best, slow)</option>}
            <option value="local" disabled={!pictures.local}>
              This PC
            </option>
            <option value="claude">GM's own drawings</option>
          </select>
        </label>
      )}
      {state.model && (
        <label
          class="picture-source"
          title={`Which Claude model plays the Game Master. A change counts from the GM's next reply; the story carries on. ${
            state.model.options.find((o) => o.id === state.model!.chosen)?.note ?? ""
          }`}
        >
          GM
          <select
            value={state.model.chosen}
            aria-label="Which Claude model plays the Game Master"
            onChange={(e) => send({ type: "setModel", model: (e.target as HTMLSelectElement).value })}
          >
            {state.model.options.map((o) => (
              <option value={o.id} key={o.id} title={o.note}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {!speech.ready && state.speech.status !== "off" && <span class="leave-note">{speech.reason}</span>}
      {/* On every screen, so the guide is one click away on the start page and at the table. */}
      <button
        type="button"
        class={`btn btn-small btn-toggle ${readingGuide ? "is-on" : ""}`}
        title="A short guide for your first evening"
        onClick={() => setReadingGuide(true)}
      >
        How to play
      </button>
      {children}
      {choosingVoices && state.voices && <VoicePanel voices={state.voices} send={send} onClose={() => setChoosingVoices(false)} />}
      {readingGuide && <GuidePanel onClose={() => setReadingGuide(false)} />}
    </div>
  );
}
