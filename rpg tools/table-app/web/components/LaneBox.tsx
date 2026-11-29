import { useRef } from "preact/hooks";
import type { ClientMsg, Lane } from "../../shared/protocol.ts";
import { heroForLane } from "../sheet.ts";
import { openSheet, setRoundText, type UiState } from "../store.ts";
import type { Speech } from "../useSpeech.ts";
import { LaneDice, LaneRolls } from "./DiceTray.tsx";
import { LaneConditions, LaneStats } from "./LaneStats.tsx";
import { tabToNextBox } from "./tabToNextBox.ts";

type SetState = (update: (s: UiState) => UiState) => void;

export function LaneBox({ lane, index, state, setState, speech, send }: { lane: Lane; index: number; state: UiState; setState: SetState; speech: Speech; send: (m: ClientMsg) => boolean }) {
  const hero = heroForLane(lane, state.party);
  const talking = state.talk?.laneId === lane.id ? state.talk.phase : null;
  const note = state.talkNote?.laneId === lane.id ? state.talkNote.text : null;
  /** The rolls this window took back with ✕: their going away is not the round being sent. */
  const dropped = useRef(new Set<string>()).current;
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
        <LaneDice lane={lane} hero={hero} state={state} send={send} dropped={dropped} />
        <button type="button" class="btn btn-small" onClick={() => setState((s) => openSheet(s, lane.id))}>
          Sheet
        </button>
      </header>
      <div class="lane-stats">
        <LaneStats lane={lane} hero={hero} state={state} send={send} />
        <span class={`talk-state ${talking ? "is-live" : ""}`} role="status">
          {talking === "listening" ? "Listening…" : talking === "working" ? "Working it out…" : (note ?? "")}
        </span>
      </div>
      <LaneConditions lane={lane} hero={hero} state={state} send={send} />
      <LaneRolls lane={lane} state={state} send={send} dropped={dropped} />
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
          tabToNextBox(e);
        }}
      />
    </section>
  );
}
