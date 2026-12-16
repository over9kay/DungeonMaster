import type { ComponentChildren } from "preact";
import { InviteFriends } from "./InvitePanel.tsx";
import { useEffect, useRef, useState } from "preact/hooks";
import { isLook, LOOK_IDS, lookInfo } from "../../shared/looks.ts";
import { gameWords } from "../words.ts";
import { gameSounds, isSceneId, sceneLabel } from "../../shared/ambience.ts";
import type { ClientMsg, GmModelOption, PictureSource } from "../../shared/protocol.ts";
import type { Ambience } from "../useAmbience.ts";
import type { UiState } from "../store.ts";
import type { Speech } from "../useSpeech.ts";
import { GuidePanel, type GuideGame } from "./GuidePanel.tsx";
import { WorldPanel } from "./WorldPanel.tsx";
import { versionsLine } from "../versions.ts";
import { VoicePanel } from "./VoicePanel.tsx";

interface Props {
  state: UiState;
  send: (msg: ClientMsg) => boolean;
  speech: Speech;
  /** The background sound; given at the table only. */
  ambience?: Ambience;
  /** Opens the list of keys (at the table only): offered under Help. */
  onKeys?: () => void;
  /** Buttons that belong to one screen only (Leave table, Accounts & keys). */
  children?: ComponentChildren;
}

/**
 * The options at the top of every screen. In the bar itself: microphone, the GM's voice, and the background sound
 * with its scene. Behind Settings: the narrator voices, the voice's speed, the sound's volume, where pictures come
 * from, which AI and model plays the GM, and the look. Behind Help: the keys and the guide.
 */
/** Said on the window when a panel of the bar opens, and when the table's Keys panel does: each closes for the other. */
export const PANEL_OPENS = "table-panel-opens";
export const KEYS_OPEN = "table-keys-open";

export function OptionsBar({ state, send, speech, ambience, onKeys, children }: Props) {
  const [choosingVoices, setChoosingVoices] = useState(false);
  const [readingGuide, setReadingGuide] = useState(false);
  const [readingWorld, setReadingWorld] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const settingsClose = useRef<HTMLButtonElement>(null);
  const words = gameWords(state);
  // Esc closes what is open; the Settings' Close button has the focus, as in the other panels.
  useEffect(() => {
    if (!settingsOpen && !helpOpen) return;
    if (settingsOpen) settingsClose.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (setSettingsOpen(false), setHelpOpen(false));
    // A press anywhere else closes them too: while one is open the talk keys rest, and play should not stall on it.
    const onPress = (e: PointerEvent) => {
      if (e.target instanceof Element && !e.target.closest(".voice-panel, .topbar-actions .btn-toggle")) (setSettingsOpen(false), setHelpOpen(false));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPress, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPress, true);
    };
  }, [settingsOpen, helpOpen]);
  // One panel at a time: they all open in the same place. (The Keys panel is the table's; it listens too.)
  useEffect(() => {
    if (settingsOpen || helpOpen) setChoosingVoices(false);
    if (settingsOpen || helpOpen || choosingVoices) window.dispatchEvent(new CustomEvent(PANEL_OPENS));
  }, [settingsOpen, helpOpen, choosingVoices]);
  useEffect(() => {
    const onKeysPanel = () => (setSettingsOpen(false), setHelpOpen(false), setChoosingVoices(false));
    window.addEventListener(KEYS_OPEN, onKeysPanel);
    return () => window.removeEventListener(KEYS_OPEN, onKeysPanel);
  }, []);
  const pictures = state.pictures;
  return (
    <div class="topbar-actions">
      {/* The microphone is the host's: a guest listens, and types. */}
      {!state.guest && (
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
      )}
      {(!state.guest || state.screen === "table") && (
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
      {ambience && ambience.on && state.screen === "table" && !state.guest && (
        <>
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
              {gameSounds(state.game?.sounds).map((id) => (
                <option value={id} key={id}>
                  {sceneLabel(id)}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {!state.guest && !speech.ready && state.speech.status !== "off" && <span class="leave-note">{speech.reason}</span>}
      {!state.guest && <InviteFriends state={state} send={send} onOpen={() => (setSettingsOpen(false), setHelpOpen(false), setChoosingVoices(false))} />}
      <button
        type="button"
        class={`btn btn-small btn-toggle ${settingsOpen ? "is-on" : ""}`}
        aria-expanded={settingsOpen}
        title="Voices, voice speed, sound volume, where pictures come from, which AI and model plays the Game Master, and the look"
        onClick={() => (setSettingsOpen(!settingsOpen), setHelpOpen(false))}
      >
        Settings
      </button>
      <button type="button" class={`btn btn-small btn-toggle ${helpOpen || readingGuide ? "is-on" : ""}`} aria-expanded={helpOpen} title="The keys, and a short guide for your first evening" onClick={() => (setHelpOpen(!helpOpen), setSettingsOpen(false))}>
        Help
      </button>
      {state.screen === "table" && state.world && (
        <button type="button" class={`btn btn-small btn-toggle ${readingWorld ? "is-on" : ""}`} title={`What the table has settled about the world of this ${words.campaign}`} onClick={() => (setHelpOpen(false), setSettingsOpen(false), setReadingWorld(true))}>
          World
        </button>
      )}
      {children}
      {settingsOpen && (
        <div class="voice-panel settings-panel" role="dialog" aria-label="Settings">
          <header>
            <h2>Settings</h2>
            <button type="button" class="btn btn-small" ref={settingsClose} onClick={() => setSettingsOpen(false)}>
              Close
            </button>
          </header>
          <div class="settings-rows">
      {speech.ready && state.voices && state.voices.options.length > 0 && (
        <button
          type="button"
          class={`btn btn-small btn-toggle ${choosingVoices ? "is-on" : ""}`}
          aria-expanded={choosingVoices}
          title="Choose the narrator's voice for German and for English"
          onClick={() => (setChoosingVoices(true), setSettingsOpen(false))}
        >
          Voices
        </button>
      )}
      {speech.ready && (
        <label class="speed" title="How fast the GM speaks">
          Voice speed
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
          <label class="speed sound-volume" title="How loud the background sound is in this window">
            Sound volume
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
          title={`Which AI and model plays the Game Master. A change counts from the GM's next reply; the story carries on (another AI starts with a short recap). ${
            state.model.options.find((o) => o.id === state.model!.chosen)?.note ?? ""
          }`}
        >
          GM
          <select
            value={state.model.chosen}
            aria-label="Which AI and model plays the Game Master"
            onChange={(e) => send({ type: "setModel", model: (e.target as HTMLSelectElement).value })}
          >
            {modelGroups(state.model.options).map(({ group, options }) => {
              const rows = options.map((o) => (
                <option value={o.id} key={o.id} title={o.note} disabled={o.disabled}>
                  {o.label}
                </option>
              ));
              return group ? (
                <optgroup label={group} key={group}>
                  {rows}
                </optgroup>
              ) : (
                rows
              );
            })}
          </select>
        </label>
      )}
      {state.screen === "table" && state.look && !state.guest && (
        <label class="picture-source" title={`The look of this ${words.campaign}. It is kept with the ${words.campaign}; "As the game has it" follows the game's own look.`}>
          Look
          <select
            value={state.game && !state.ownLook ? "" : state.look}
            aria-label="The look of the page"
            onChange={(e) => {
              const value = (e.target as HTMLSelectElement).value;
              send({ type: "setCampaignLook", folder: state.saga, look: isLook(value) ? value : null });
            }}
          >
            {state.game && <option value="">As the game has it ({lookInfo(state.game.look).name})</option>}
            {LOOK_IDS.map((id) => (
              <option value={id} key={id} title={lookInfo(id).words}>
                {lookInfo(id).name}
              </option>
            ))}
          </select>
        </label>
      )}
          </div>
        </div>
      )}
      {helpOpen && (
        <div class="voice-panel help-menu" role="dialog" aria-label="Help">
          {onKeys && (
            <button type="button" class="btn btn-small" title="Which keys do what" onClick={() => (setHelpOpen(false), onKeys())}>
              Keys
            </button>
          )}
          <button type="button" class="btn btn-small" title="A short guide for your first evening" onClick={() => (setHelpOpen(false), setReadingGuide(true))}>
            How to play
          </button>
          {versionsLine(state.version, state.screen === "table" ? (state.game ? [state.game] : []) : state.systems) && (
            <p class="help-versions">{versionsLine(state.version, state.screen === "table" ? (state.game ? [state.game] : []) : state.systems)}</p>
          )}
        </div>
      )}
      {choosingVoices && state.voices && <VoicePanel voices={state.voices} send={send} onClose={() => setChoosingVoices(false)} />}
      {readingWorld && state.world && <WorldPanel text={state.world} campaign={words.campaign} onClose={() => setReadingWorld(false)} />}
      {readingGuide && <GuidePanel games={state.screen === "table" ? (state.game ? [state.game] : []) : state.systems.filter((s) => !s.problem) as GuideGame[]} onClose={() => setReadingGuide(false)} />}
    </div>
  );
}

/**
 * The GM menu's rows by AI. With Claude alone it is one plain list, as it always was; with another AI each AI's
 * models stand under its name (Claude's have no group of their own).
 */
export function modelGroups(options: GmModelOption[]): { group: string | null; options: GmModelOption[] }[] {
  const others = [...new Set(options.flatMap((o) => (o.group ? [o.group] : [])))];
  if (!others.length) return [{ group: null, options }];
  return [{ group: "Claude", options: options.filter((o) => !o.group) }, ...others.map((g) => ({ group: g, options: options.filter((o) => o.group === g) }))];
}
