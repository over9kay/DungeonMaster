import { useEffect, useRef } from "preact/hooks";
import type { ClientMsg, Lane } from "../../shared/protocol.ts";
import { heroForLane } from "../sheet.ts";
import { openSheet, setRoundText, type UiState } from "../store.ts";
import type { Speech } from "../useSpeech.ts";
import { LaneDice } from "./LaneDice.tsx";
import { LaneRolls } from "./LaneRolls.tsx";
import { LaneConditions, LaneStats, LaneTurn } from "./LaneStats.tsx";
import { tabToNextBox } from "./tabToNextBox.ts";

type SetState = (update: (s: UiState) => UiState) => void;

/**
 * One player's box, kept short so many players fit without scrolling: the name with LB and HP on one line,
 * dice, conditions and the waiting rolls on the next, then a slim text box that grows while typed in.
 * The name opens the hero's sheet.
 */
export function LaneBox({ lane, index, state, setState, speech, send }: { lane: Lane; index: number; state: UiState; setState: SetState; speech: Speech; send: (m: ClientMsg) => boolean }) {
  // On a guest's page only their own character's box can be played in; the others show name and numbers.
  const others = state.guest !== null && state.seat !== lane.id;
  /** The guest who plays this character, as the host and the other guests see it. */
  const playedBy = state.seats.find((seat) => seat.laneId === lane.id)?.name ?? null;
  const hero = heroForLane(lane, state.party);
  const talking = state.talk?.laneId === lane.id ? state.talk.phase : null;
  const note = state.talkNote?.laneId === lane.id ? state.talkNote.text : null;
  /** The rolls this window took back with ✕: their going away is not the round being sent. */
  const dropped = useRef(new Set<string>()).current;
  const box = useRef<HTMLElement>(null);
  // A player who holds their key may sit below the fold: bring their box into view.
  useEffect(() => {
    if (talking === "listening") box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [talking]);
  return (
    <section ref={box} class={`lane ${talking ? "is-talking" : ""} ${others ? "is-others" : ""}`}>
      <header class="lane-head">
        {!state.guest && <button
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
        </button>}
        <h3>
          <button
            type="button"
            class="lane-name"
            title={`Open ${lane.label}'s sheet`}
            onClick={(e) => {
              (e.currentTarget as HTMLElement).blur();
              setState((s) => openSheet(s, lane.id));
            }}
          >
            {lane.label}
          </button>
          {playedBy && state.guest && state.seat !== lane.id && (
            <span class="lane-guest" title={`Played by ${playedBy}, from their own screen`}>
              {playedBy}
            </span>
          )}
          {/* The host can take the character back: for a friend who left, or one who sat down in the wrong chair. */}
          {playedBy && !state.guest && (
            <button type="button" class="lane-guest is-button" title={`Played by ${playedBy}, from their own screen. Press to take ${lane.label} back.`} aria-label={`Take ${lane.label} back from ${playedBy}`} onClick={() => send({ type: "unseat", laneId: lane.id })}>
              {playedBy} ✕
            </button>
          )}
        </h3>
        <LaneStats lane={lane} hero={hero} state={state} send={send} />
      </header>
      {!others && <div class="lane-tools">
        <LaneDice lane={lane} hero={hero} state={state} send={send} dropped={dropped} />
        <LaneConditions lane={lane} hero={hero} state={state} send={send} />
        <LaneTurn lane={lane} hero={hero} state={state} />
        <span class={`talk-state ${talking ? "is-live" : ""}`} role="status">
          {talking === "listening" ? "Listening…" : talking === "working" ? "Working it out…" : (note ?? "")}
        </span>
        <LaneRolls lane={lane} state={state} send={send} dropped={dropped} />
      </div>}
      {!others && <textarea
        class="lane-input"
        data-lane-index={index}
        data-lane-id={lane.id}
        rows={1}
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
      />}
    </section>
  );
}
