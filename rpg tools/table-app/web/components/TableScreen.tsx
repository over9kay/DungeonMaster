import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ClientMsg } from "../../shared/protocol.ts";
import { canSend, choosePicture, clearSent, historyIdFor, pictureHistory, roundEntries, type UiState } from "../store.ts";
import { sendsRound } from "../talkKeys.ts";
import { gameWords } from "../words.ts";
import type { Ambience } from "../useAmbience.ts";
import type { Speech } from "../useSpeech.ts";
import { DEFAULT_LAYOUT, dragGroup, dragWidths, fitGroup, fitWidths, loadLayout, saveLayout, type Layout, type Widths } from "../layout.ts";
import { Chat } from "./Chat.tsx";
import { FightStrip } from "./FightPanel.tsx";
import { GroupBox } from "./GroupBox.tsx";
import { KeysPanel } from "./KeysPanel.tsx";
import { LaneBox } from "./LaneBox.tsx";
import { Lightbox } from "./Lightbox.tsx";
import { KEYS_OPEN, OptionsBar, PANEL_OPENS } from "./OptionsBar.tsx";
import { SideColumn } from "./SideColumn.tsx";
import { Splitter } from "./Splitter.tsx";

type SetState = (update: (s: UiState) => UiState) => void;

/** A guest's first step in an evening: whom they play. A character another guest plays is not offered. */
function SeatPicker({ state, send }: { state: UiState; send: (msg: ClientMsg) => boolean }) {
  return (
    <div class="seat-picker">
      <h2>Who are you playing?</h2>
      <div class="seat-choices">
        {state.lanes.map((lane) => {
          const taken = state.seats.find((seat) => seat.laneId === lane.id);
          return (
            <button type="button" class="btn" disabled={!!taken} onClick={() => send({ type: "sit", laneId: lane.id })} key={lane.id}>
              {lane.label}
              {taken && <span class="seat-taken"> (played by {taken.name})</span>}
            </button>
          );
        })}
      </div>
      <p class="seat-note">You can follow the story without choosing. To say what your character does, and to roll for them, choose one.</p>
    </div>
  );
}

interface Props {
  state: UiState;
  setState: SetState;
  send: (msg: ClientMsg) => boolean;
  speech: Speech;
  ambience: Ambience;
}

export function TableScreen({ state, setState, send, speech, ambience }: Props) {
  const sendButton = useRef<HTMLButtonElement>(null);
  // The areas of the table: the sizes the players chose, fitted into the window as it is now.
  const tableEl = useRef<HTMLDivElement>(null);
  const [wanted, setWanted] = useState<Layout>(loadLayout);
  const [tableSize, setTableSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const dragStart = useRef<Layout>(wanted);
  const wantedNow = useRef(wanted);
  wantedNow.current = wanted;
  useEffect(() => {
    const el = tableEl.current;
    if (!el) return;
    const measure = () => setTableSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    // Belt and braces: the window's own signals too, in case the watcher is held back (a tab in the background).
    window.addEventListener("resize", measure);
    document.addEventListener("visibilitychange", measure);
    return () => {
      watcher.disconnect();
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", measure);
    };
  }, []);
  const widths = fitWidths(wanted, tableSize.width);
  const groupHeight = fitGroup(wanted.group, tableSize.height);
  /** The sizes as they are on screen now: where a drag starts from. */
  const fitted = (): Layout => ({ ...fitWidths(wantedNow.current, tableSize.width), group: fitGroup(wantedNow.current.group, tableSize.height) });
  const change = (next: Layout) => {
    wantedNow.current = next;
    setWanted(next);
  };
  const onDragWidth = (edge: keyof Widths) => (by: number, fresh: boolean) => {
    if (fresh) dragStart.current = fitted();
    change({ ...dragWidths(dragStart.current, edge, by, tableSize.width), group: dragStart.current.group });
  };
  const onDragGroup = (by: number, fresh: boolean) => {
    if (fresh) dragStart.current = fitted();
    change({ ...dragStart.current, group: dragGroup(dragStart.current.group, by, tableSize.height) });
  };
  const saveSizes = () => saveLayout(wantedNow.current);
  const resetSizes = () => {
    change(DEFAULT_LAYOUT);
    saveLayout(DEFAULT_LAYOUT);
  };
  const [leaving, setLeaving] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  useEffect(() => {
    const close = () => setKeysOpen(false);
    window.addEventListener(PANEL_OPENS, close);
    return () => window.removeEventListener(PANEL_OPENS, close);
  }, []);
  /** Id of the picture that is open large. */
  const [zoomed, setZoomed] = useState<string | null>(null);
  const history = useMemo(() => pictureHistory(state), [state.gallery, state.chat]);
  // The side panel shows the chosen picture, the map that just changed, or else the newest.
  const shown = history.find((h) => h.id === state.focusPicture) ?? history.at(-1) ?? null;
  const choose = (id: string | null) => setState((s) => choosePicture(s, id));
  // Only a picture that is really in the history can be open large.
  const large = zoomed !== null && history.some((h) => h.id === zoomed) ? zoomed : null;
  const openLarge = (id: string) => setZoomed(historyIdFor(latest.current, id));
  // Always the newest state, so a key pressed right after typing never sends an older round.
  const latest = useRef(state);
  latest.current = state;

  const sendRound = (only?: number) => {
    const now = latest.current;
    if (now.busy) return;
    const entries = roundEntries(now);
    const chosen = only === undefined ? entries : entries.filter((e) => e.laneId === only);
    if (chosen.length === 0) return;
    if (!send({ type: "sendRound", entries: chosen, ...(only === undefined ? {} : { only: true }) })) return;
    setState((s) => clearSent(s, chosen));
    // Sent: the keyboard goes back to the table, as after Esc, so the talk keys work at once.
    (document.activeElement as HTMLElement | null)?.blur?.();
  };

  // A picture or a sheet open on top: Enter belongs to that, not to the round.
  const covered = useRef(false);
  covered.current = large !== null || state.openSheet !== null;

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
    <div class={`table ${state.guest ? "is-guest" : ""}`} ref={tableEl} style={{ "--players-w": `${widths.players}px`, "--side-w": `${widths.side}px`, "--group-h": `${groupHeight}px` } as any}>
      <header class="topbar">
        <div class="brand">
          <span class="brand-name">The Table</span>
          {state.game && (
            <span class="game-badge" title={state.game.name}>
              {state.game.badge}
            </span>
          )}
        </div>
        <h1 class="saga-title">{state.saga}</h1>
        <OptionsBar state={state} send={send} speech={speech} ambience={ambience} onKeys={() => (window.dispatchEvent(new CustomEvent(KEYS_OPEN)), setKeysOpen(true))}>
          {history.length > 0 && (
            <button type="button" class="btn btn-small only-narrow" title="Look through the maps and pictures" onClick={() => setZoomed((shown ?? history.at(-1)!).id)}>
              Pictures ({history.length})
            </button>
          )}
          {keysOpen && <KeysPanel micOn={speech.micOn} character={gameWords(state).character} onClose={() => setKeysOpen(false)} />}
          {/* A guest can give their character back and choose another. */}
          {state.guest && state.seat !== null && (
            <button type="button" class="btn btn-small" title="Choose another character" onClick={() => send({ type: "sit", laneId: null })}>
              Change character
            </button>
          )}
          {/* Ending the evening is the host's. */}
          {!state.guest &&
            (leaving ? (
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
          ))}
        </OptionsBar>
      </header>

      <section class="players" aria-label="The players">
        {state.guest && state.seat === null && <SeatPicker state={state} send={send} />}
        <div class="lanes">
          {/* A guest's own character comes first: on a phone it is the box under the thumb. */}
          {[...state.lanes]
            .sort((a, b) => Number(b.id === state.seat) - Number(a.id === state.seat))
            .map((lane, index) => (
              <LaneBox lane={lane} index={index} state={state} setState={setState} speech={speech} send={send} key={lane.id} />
            ))}
        </div>
        <div class="round">
          <div class="round-actions">
            {state.busy && !state.guest && (
              <button type="button" class="btn btn-small" onClick={() => send({ type: "stopGm" })}>
                Stop
              </button>
            )}
            {(!state.guest || state.seat !== null) && (
              <button type="button" class="btn btn-primary" ref={sendButton} disabled={!canSend(state)} title="Enter" onClick={() => sendRound()}>
                {state.busy ? "The GM is answering…" : state.guest ? "Send to the table" : "Send to GM"}
              </button>
            )}
          </div>
          {/* The host sends the round: until then a guest sees what they said, and can say it again differently. */}
          {state.guest && state.waiting && (
            <p class="guest-waiting" role="status">
              You said: “{state.waiting}” Your host sends it to the GM with the round.
            </p>
          )}
        </div>
      </section>
      <Splitter name="players" axis="x" label="Between the players and the story" onDrag={onDragWidth("players")} onDone={saveSizes} onReset={resetSizes} />

      <Chat state={state} onZoom={openLarge} onGoBack={(itemId) => send({ type: "goBack", itemId })} top={<FightStrip state={state} send={send} />} />

      <Splitter name="side" axis="x" label="Between the story and the pictures" onDrag={onDragWidth("side")} onDone={saveSizes} onReset={resetSizes} />
      <SideColumn state={state} send={send} history={history} shown={shown} onChoose={choose} onZoom={setZoomed} />
      {!state.guest && <Splitter name="group" axis="y" label="Above the whole table's box" onDrag={onDragGroup} onDone={saveSizes} onReset={resetSizes} />}
      {/* The box of the whole table is the host's: it speaks for everyone in the room. */}
      {!state.guest && <GroupBox state={state} setState={setState} speech={speech} />}
      {large && <Lightbox history={history} id={large} onMove={setZoomed} onClose={() => setZoomed(null)} />}
    </div>
  );
}
