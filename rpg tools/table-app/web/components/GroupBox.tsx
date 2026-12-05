import { GROUP_LANE } from "../../shared/protocol.ts";
import { setRoundText, type UiState } from "../store.ts";
import type { Speech } from "../useSpeech.ts";
import { tabToNextBox } from "./tabToNextBox.ts";

type SetState = (update: (s: UiState) => UiState) => void;

/** The whole table speaking as one: the group microphone (hold Space) and a box to type for everyone. */
export function GroupBox({ state, setState, speech }: { state: UiState; setState: SetState; speech: Speech }) {
  const talking = state.talk?.laneId === GROUP_LANE.id ? state.talk.phase : null;
  const note = state.talkNote?.laneId === GROUP_LANE.id ? state.talkNote.text : null;
  return (
    <section class={`group ${talking ? "is-talking" : ""}`} aria-label="The whole table">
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
          tabToNextBox(e);
        }}
      />
      <span class={`talk-state ${talking ? "is-live" : ""}`} role="status">
        {talking === "listening" ? "Listening…" : talking === "working" ? "Working it out…" : (note ?? "")}
      </span>
    </section>
  );
}
