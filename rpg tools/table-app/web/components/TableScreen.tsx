import DOMPurify from "dompurify";
import { marked } from "marked";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { GROUP_LANE, type ChatItem, type ClientMsg, type Lane, type PictureSource } from "../../shared/protocol.ts";
import { heroForLane } from "../sheet.ts";
import { canSend, clearSent, openSheet, roundEntries, setRoundText, type UiState } from "../store.ts";
import { sendsRound } from "../talkKeys.ts";
import type { Speech } from "../useSpeech.ts";
import { VoicePanel } from "./VoicePanel.tsx";

type SetState = (update: (s: UiState) => UiState) => void;
interface Props {
  state: UiState;
  setState: SetState;
  send: (msg: ClientMsg) => boolean;
  speech: Speech;
}

function renderMarkdown(text: string): string {
  return DOMPurify.sanitize(marked.parse(text, { async: false, breaks: true, gfm: true }) as string);
}

function GmMessage({ item }: { item: Extract<ChatItem, { kind: "gm" }> }) {
  const html = useMemo(() => renderMarkdown(item.text), [item.text]);
  return (
    <article class={`msg msg-gm ${item.done ? "" : "is-writing"}`}>
      <div class="msg-who">GM</div>
      <div class="msg-body prose" dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}

type Picture = Extract<ChatItem, { kind: "picture" }>;

function Lightbox({ picture, onClose }: { picture: Picture; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div class="modal-backdrop lightbox" role="dialog" aria-modal="true" aria-label={picture.caption} onClick={onClose}>
      <figure>
        <img src={picture.url} alt={picture.caption} />
        <figcaption>{picture.caption} · click anywhere or press Esc to close</figcaption>
      </figure>
    </div>
  );
}

function Chat({ state, onZoom }: { state: UiState; onZoom: (picture: Picture) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastItem = state.chat.at(-1);
  const thinking = state.busy && !(lastItem?.kind === "gm" && !lastItem.done);

  // Follow the newest text unless the players scrolled up to re-read something.
  useEffect(() => {
    const el = box.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  });

  return (
    <div
      class="chat"
      ref={box}
      onScroll={() => {
        const el = box.current!;
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}
    >
      {state.chat.length === 0 && !state.busy && <p class="chat-empty">The table is set. Say what your heroes do.</p>}
      {state.chat.map((item) => {
        if (item.kind === "gm") return <GmMessage item={item} key={item.id} />;
        if (item.kind === "players") {
          return (
            <article class="msg msg-players" key={item.id}>
              {item.entries.map((e) => (
                <p key={e.laneId}>
                  <span class="msg-who">{e.label}</span> {e.text}
                </p>
              ))}
            </article>
          );
        }
        if (item.kind === "picture") {
          return (
            <figure class="msg msg-picture" key={item.id}>
              <button type="button" class="picture-button" onClick={() => onZoom(item)} aria-label={`Enlarge picture: ${item.caption}`}>
                <img
                  src={item.url}
                  alt={item.caption}
                  onLoad={() => {
                    // A picture gets its height only once loaded: follow it down like new text.
                    const el = box.current;
                    if (el && stick.current) el.scrollTop = el.scrollHeight;
                  }}
                />
              </button>
              <figcaption>{item.caption}</figcaption>
            </figure>
          );
        }
        return (
          <p class={`msg msg-notice is-${item.level}`} key={item.id} role={item.level === "error" ? "alert" : "status"}>
            {item.text}
          </p>
        );
      })}
      {thinking && (
        <p class="thinking" role="status">
          The GM is thinking<span class="dots" aria-hidden="true" />
        </p>
      )}
    </div>
  );
}

function LaneBox({ lane, index, state, setState, speech }: { lane: Lane; index: number; state: UiState; setState: SetState; speech: Speech }) {
  const hero = heroForLane(lane, state.party);
  const talking = state.talk?.laneId === lane.id ? state.talk.phase : null;
  const note = state.talkNote?.laneId === lane.id ? state.talkNote.text : null;
  const stat = (s: { current: number; max: number } | null | undefined) => (s ? `${s.current}/${s.max}` : "–");
  const hurt = hero?.lifeblood ? hero.lifeblood.current / Math.max(1, hero.lifeblood.max) : 1;
  return (
    <section class={`lane ${talking ? "is-talking" : ""}`}>
      <header class="lane-head">
        <button
          type="button"
          class="lane-key"
          disabled={!speech.micOn}
          title={speech.micOn ? `Hold to talk (or hold the ${lane.id} key)` : "Switch the Mic on to talk"}
          aria-label={`Hold to talk as ${lane.label}`}
          onPointerDown={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            speech.startTalk(lane.id);
          }}
          onPointerUp={() => speech.stopTalk()}
          onPointerCancel={() => speech.stopTalk()}
        >
          {lane.id}
        </button>
        <h3>{lane.label}</h3>
        <button type="button" class="btn btn-small" onClick={() => setState((s) => openSheet(s, lane.id))}>
          Sheet
        </button>
      </header>
      <div class="lane-stats">
        <span class={`stat ${hurt <= 0.34 ? "is-low" : ""}`} title="Lifeblood">
          <b>LB</b> {stat(hero?.lifeblood)}
        </span>
        <span class="stat" title="Hero Points">
          <b>HP</b> {stat(hero?.heroPoints)}
        </span>
        <span class={`talk-state ${talking ? "is-live" : ""}`} role="status">
          {talking === "listening" ? "Listening…" : talking === "working" ? "Working it out…" : (note ?? "")}
        </span>
      </div>
      <textarea
        class="lane-input"
        data-lane-index={index}
        data-lane-id={lane.id}
        rows={2}
        value={state.round[lane.id] ?? ""}
        placeholder={`What does ${lane.label} do?`}
        aria-label={`What does ${lane.label} do?`}
        onInput={(e) => {
          const text = (e.target as HTMLTextAreaElement).value;
          setState((s) => setRoundText(s, lane.id, text));
        }}
        onKeyDown={(e) => {
          // Esc hands the keyboard back to the table, so Space and the number keys are talk keys again.
          // (Enter is handled for the whole page: it sends the round.)
          if (e.key === "Escape") (e.target as HTMLTextAreaElement).blur();
        }}
      />
    </section>
  );
}

/** The whole table speaking as one: the group microphone (hold Space) and a box to type for everyone. */
function GroupBox({ state, setState, speech }: { state: UiState; setState: SetState; speech: Speech }) {
  const talking = state.talk?.laneId === GROUP_LANE.id ? state.talk.phase : null;
  const note = state.talkNote?.laneId === GROUP_LANE.id ? state.talkNote.text : null;
  return (
    <section class={`group ${talking ? "is-talking" : ""}`}>
      <button
        type="button"
        class="lane-key group-key"
        disabled={!speech.micOn}
        title={speech.micOn ? "Hold to talk for the whole table (or hold Space)" : "Switch the Mic on to talk"}
        aria-label="Hold to talk for the whole table"
        onPointerDown={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          speech.startTalk(GROUP_LANE.id);
        }}
        onPointerUp={() => speech.stopTalk()}
        onPointerCancel={() => speech.stopTalk()}
      >
        Space
      </button>
      <h3>{GROUP_LANE.label}</h3>
      <textarea
        class="lane-input"
        data-lane-id={GROUP_LANE.id}
        rows={1}
        value={state.round[GROUP_LANE.id] ?? ""}
        placeholder="What does the whole table say or do?"
        aria-label="What does the whole table say or do?"
        onInput={(e) => {
          const text = (e.target as HTMLTextAreaElement).value;
          setState((s) => setRoundText(s, GROUP_LANE.id, text));
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") (e.target as HTMLTextAreaElement).blur();
        }}
      />
      <span class={`talk-state ${talking ? "is-live" : ""}`} role="status">
        {talking === "listening" ? "Listening…" : talking === "working" ? "Working it out…" : (note ?? "")}
      </span>
    </section>
  );
}

export function TableScreen({ state, setState, send, speech }: Props) {
  const sendButton = useRef<HTMLButtonElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [choosingVoices, setChoosingVoices] = useState(false);
  const [zoomed, setZoomed] = useState<Picture | null>(null);
  // The side panel shows the map that just changed, or else the newest picture.
  const latestPicture =
    state.chat.find((c): c is Picture => c.kind === "picture" && c.id === state.focusPicture) ??
    state.chat.findLast((c): c is Picture => c.kind === "picture") ??
    null;
  // A map that is open large keeps up with its updates.
  const zoomedNow = zoomed ? (state.chat.find((c): c is Picture => c.kind === "picture" && c.id === zoomed.id) ?? zoomed) : null;
  // Always the newest state, so a key pressed right after typing never sends an older round.
  const latest = useRef(state);
  latest.current = state;

  const sendRound = (only?: number) => {
    const now = latest.current;
    if (now.busy) return;
    const entries = roundEntries(now);
    const chosen = only === undefined ? entries : entries.filter((e) => e.laneId === only);
    if (chosen.length === 0) return;
    if (!send({ type: "sendRound", entries: chosen })) return;
    setState((s) => clearSent(s, chosen));
  };

  // A picture or a sheet open on top: Enter belongs to that, not to the round.
  const covered = useRef(false);
  covered.current = zoomed !== null || state.openSheet !== null;

  // Enter sends the whole round, from a text box or from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const sends = sendsRound({
        key: e.key,
        shift: e.shiftKey,
        ctrl: e.ctrlKey,
        alt: e.altKey,
        composing: e.isComposing,
        repeat: e.repeat,
        targetTag: target?.tagName ?? "BODY",
        targetType: target instanceof HTMLInputElement ? target.type : "",
      });
      if (!sends || covered.current) return;
      e.preventDefault();
      // With "send immediately" switched on, Enter in a player's box sends just that player's line.
      const laneId = target instanceof HTMLTextAreaElement ? Number(target.dataset.laneId) : NaN;
      if (latest.current.sendImmediately && Number.isInteger(laneId)) sendRound(laneId);
      else sendRound();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div class="table">
      <header class="topbar">
        <div class="brand">The Lemuria Table</div>
        <h1 class="saga-title">{state.saga}</h1>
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
          {state.pictures && (state.pictures.cloudflare || state.pictures.local || state.pictures.chatgpt) && (
            <label class="picture-source" title="Where pictures are painted. Automatic: Cloudflare, and ChatGPT for fine pictures. Cloudflare: quick, about 80 a day. ChatGPT: the best pictures, a minute or two each. This PC: simpler pictures, no limit.">
              Pictures
              <select
                value={state.pictures.source}
                aria-label="Where pictures are painted"
                onChange={(e) => send({ type: "setPictureSource", source: (e.target as HTMLSelectElement).value as PictureSource })}
              >
                <option value="auto">Automatic</option>
                <option value="cloudflare" disabled={!state.pictures.cloudflare}>
                  Cloudflare
                </option>
                {state.pictures.chatgpt && <option value="chatgpt">ChatGPT (best, slow)</option>}
                <option value="local" disabled={!state.pictures.local}>
                  This PC
                </option>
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
          {leaving ? (
            <>
              <span class="leave-note">Saved. You can resume later.</span>
              <button type="button" class="btn btn-small btn-primary" onClick={() => send({ type: "endEvening" })}>
                Yes, leave
              </button>
              <button type="button" class="btn btn-small" onClick={() => setLeaving(false)}>
                Stay
              </button>
            </>
          ) : (
            <button type="button" class="btn btn-small" onClick={() => setLeaving(true)}>
              Leave table
            </button>
          )}
        </div>
      </header>

      {choosingVoices && state.voices && <VoicePanel voices={state.voices} send={send} onClose={() => setChoosingVoices(false)} />}

      <Chat state={state} onZoom={setZoomed} />

      <aside class="side">
        <h2>Map &amp; pictures</h2>
        {latestPicture ? (
          <figure class="side-picture">
            <button type="button" class="picture-button" onClick={() => setZoomed(latestPicture)} aria-label={`Enlarge picture: ${latestPicture.caption}`}>
              <img src={latestPicture.url} alt={latestPicture.caption} />
            </button>
            <figcaption>{latestPicture.caption}</figcaption>
          </figure>
        ) : (
          <div class="side-empty">
            <p>No picture yet.</p>
            <p class="hint">Ask the GM for a map of where you are, or to paint a scene, a place or your hero.</p>
          </div>
        )}
      </aside>
      {zoomedNow && <Lightbox picture={zoomedNow} onClose={() => setZoomed(null)} />}

      <section class="round" aria-label="This round">
        <h2>This round</h2>
        <div class="round-entries">
          {[...((state.round[GROUP_LANE.id] ?? "").trim() ? [GROUP_LANE] : []), ...state.lanes].map((lane) => {
            const text = (state.round[lane.id] ?? "").trim();
            return (
              <p class={text ? "" : "is-empty"} key={lane.id}>
                <b>{lane.label}:</b> {text || "nothing yet"}
              </p>
            );
          })}
        </div>
        <div class="round-actions">
          {state.busy && (
            <button type="button" class="btn btn-small" onClick={() => send({ type: "stopGm" })}>
              Stop
            </button>
          )}
          <button
            type="button"
            class="btn btn-primary"
            ref={sendButton}
            disabled={!canSend(state)}
            title="Enter"
            onClick={() => sendRound()}
          >
            {state.busy ? "The GM is answering…" : "Send to GM"}
          </button>
        </div>
      </section>

      <section class="lanes" style={{ "--lane-count": state.lanes.length } as any}>
        <GroupBox state={state} setState={setState} speech={speech} />
        {state.lanes.map((lane, index) => (
          <LaneBox lane={lane} index={index} state={state} setState={setState} speech={speech} key={lane.id} />
        ))}
        <p class="talk-hint">
          <b>Enter</b> sends everything to the GM.
          {speech.micOn && (
            <>
              {" "}Hold <b>Space</b> to talk for the whole table, or your <b>number key</b> to talk as your hero. Press <b>Esc</b> first if you were typing.
            </>
          )}
        </p>
      </section>
    </div>
  );
}
