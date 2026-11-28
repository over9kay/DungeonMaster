import DOMPurify from "dompurify";
import type { ComponentChildren } from "preact";
import { marked } from "marked";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { GROUP_LANE, type ChatItem, type ClientMsg, type Lane } from "../../shared/protocol.ts";
import { pointFor } from "../../shared/goBack.ts";
import { heroForLane } from "../sheet.ts";
import { canSend, choosePicture, clearSent, historyIdFor, openSheet, pictureHistory, roundEntries, setRoundText, type HistoryEntry, type UiState } from "../store.ts";
import { sendsRound } from "../talkKeys.ts";
import type { Speech } from "../useSpeech.ts";
import { DEFAULT_LAYOUT, dragGroup, dragWidths, fitGroup, fitWidths, loadLayout, saveLayout, type Layout, type Widths } from "../layout.ts";
import { OptionsBar } from "./OptionsBar.tsx";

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

function GmMessage({ item, back }: { item: Extract<ChatItem, { kind: "gm" }>; back?: ComponentChildren }) {
  const html = useMemo(() => renderMarkdown(item.text), [item.text]);
  return (
    <article class={`msg msg-gm ${item.done ? "" : "is-writing"}`}>
      <div class="msg-who">GM {back}</div>
      <div class="msg-body prose" dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}

/**
 * "Go back to here" on a chat message, with its question. Going back undoes everything after
 * the message, so it is asked for twice; the safe answer has the focus.
 */
function GoBack({ asking, players, busy, onAsk, onCancel, onGo }: { asking: boolean; players: boolean; busy: boolean; onAsk: () => void; onCancel: () => void; onGo: () => void }) {
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) stay.current?.focus();
  }, [asking]);
  if (!asking) {
    return (
      <button
        type="button"
        class="go-back"
        disabled={busy}
        title={busy ? "Wait until the GM has finished (or press Stop)" : players ? "Go back to just before this was sent: everything from here on is undone" : "Go back to this point: everything after it is undone"}
        onClick={onAsk}
      >
        ↶ Go back to here
      </button>
    );
  }
  return (
    <span class="go-back-ask" role="alertdialog" aria-label="Go back to this point?">
      {players ? "Go back to before this was sent? It and everything after it is undone." : "Go back to this point? Everything after it is undone."}
      <button type="button" class="btn btn-small btn-danger" disabled={busy} onClick={onGo}>
        Yes, go back
      </button>
      <button type="button" class="btn btn-small" ref={stay} onClick={onCancel}>
        No
      </button>
    </span>
  );
}

type Picture = Extract<ChatItem, { kind: "picture" }>;

/** A picture opened large, with the way to the one before and after it in the history. */
function Lightbox({ history, id, onMove, onClose }: { history: HistoryEntry[]; id: string; onMove: (id: string) => void; onClose: () => void }) {
  const at = history.findIndex((h) => h.id === id);
  const picture = history[at];
  const step = useRef<(by: number) => void>(() => {});
  step.current = (by) => {
    const next = history[at + by];
    if (next) onMove(next.id);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") step.current(-1);
      else if (e.key === "ArrowRight") step.current(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (!picture) return null;
  const arrow = (by: number, label: string, sign: string) => (
    <button
      type="button"
      class={`lightbox-step ${by < 0 ? "is-back" : "is-on"}`}
      disabled={!history[at + by]}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        step.current(by);
      }}
    >
      {sign}
    </button>
  );
  return (
    <div class="modal-backdrop lightbox" role="dialog" aria-modal="true" aria-label={picture.caption} onClick={onClose}>
      {arrow(-1, "The picture before this one (left arrow key)", "‹")}
      <figure>
        <img src={picture.url} alt={picture.caption} />
        <figcaption>
          {picture.caption} · {at + 1} of {history.length} · click anywhere or press Esc to close
        </figcaption>
      </figure>
      {arrow(1, "The picture after this one (right arrow key)", "›")}
    </div>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2026-11-26" as "26 November 2026"; the portraits' folder as "Heroes". */
function groupLabel(group: string): string {
  if (group === "heroes") return "Heroes";
  const m = group.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m && MONTHS[Number(m[2]) - 1] ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : group || "Other";
}

/** The Map & pictures panel: the chosen picture large, and below it everything posted so far. */
function PicturePanel({ history, shown, onChoose, onZoom }: { history: HistoryEntry[]; shown: HistoryEntry | null; onChoose: (id: string | null) => void; onZoom: (id: string) => void }) {
  const at = shown ? history.findIndex((h) => h.id === shown.id) : -1;
  const strip = useRef<HTMLDivElement>(null);
  // The chosen picture's small copy is kept in view in the list.
  useEffect(() => {
    strip.current?.querySelector(".thumb.is-shown")?.scrollIntoView({ block: "nearest" });
  }, [shown?.id]);
  if (!shown) {
    return (
      <div class="side-empty">
        <p>No picture yet.</p>
        <p class="hint">Ask the GM for a map of where you are, or to paint a scene, a place or your hero.</p>
      </div>
    );
  }
  // Newest day first, and within a day the newest first: what was just posted is at the top.
  const groups: { name: string; entries: HistoryEntry[] }[] = [];
  for (const entry of [...history].reverse()) {
    const last = groups.at(-1);
    if (last && last.name === entry.group) last.entries.push(entry);
    else groups.push({ name: entry.group, entries: [entry] });
  }
  return (
    <>
      <figure class="side-picture">
        <button type="button" class="picture-button" onClick={() => onZoom(shown.id)} aria-label={`Enlarge picture: ${shown.caption}`}>
          <img src={shown.url} alt={shown.caption} />
        </button>
        <figcaption>{shown.caption}</figcaption>
      </figure>
      <nav class="history-nav" aria-label="Go through the pictures">
        <button type="button" class="btn btn-small" disabled={at <= 0} title="The one before" aria-label="The picture before this one" onClick={() => onChoose(history[at - 1].id)}>
          ‹
        </button>
        <span>
          {at + 1} of {history.length}
        </span>
        <button type="button" class="btn btn-small" disabled={at >= history.length - 1} title="The one after" aria-label="The picture after this one" onClick={() => onChoose(history[at + 1].id)}>
          ›
        </button>
        <button type="button" class="btn btn-small" disabled={at >= history.length - 1} title="Back to the newest picture or map" onClick={() => onChoose(null)}>
          Newest
        </button>
      </nav>
      <div class="history" ref={strip} aria-label="Everything posted so far">
        {groups.map((g, i) => (
          <section key={`${g.name}-${i}`}>
            <h3>{groupLabel(g.name)}</h3>
            <div class="thumbs">
              {g.entries.map((entry) => (
                <button
                  type="button"
                  class={`thumb ${entry.id === shown.id ? "is-shown" : ""}`}
                  key={entry.id}
                  title={entry.caption}
                  aria-label={`Show: ${entry.caption}`}
                  aria-current={entry.id === shown.id}
                  onClick={() => onChoose(entry.id)}
                >
                  <img src={entry.url} alt="" loading="lazy" />
                  <span>{entry.caption}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

function Chat({ state, onZoom, onGoBack }: { state: UiState; onZoom: (id: string) => void; onGoBack: (id: string) => void }) {
  /** The message whose "go back?" question is showing. */
  const [asking, setAsking] = useState<string | null>(null);
  const backFor = (item: ChatItem) =>
    pointFor(state.chat, state.points, item.id) === null ? null : (
      <GoBack
        asking={asking === item.id}
        players={item.kind === "players"}
        busy={state.busy}
        onAsk={() => setAsking(item.id)}
        onCancel={() => setAsking(null)}
        onGo={() => {
          setAsking(null);
          onGoBack(item.id);
        }}
      />
    );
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
        if (item.kind === "gm") return <GmMessage item={item} key={item.id} back={backFor(item)} />;
        if (item.kind === "players") {
          return (
            <article class="msg msg-players" key={item.id}>
              {item.entries.map((e) => (
                <p key={e.laneId}>
                  <span class="msg-who">{e.label}</span> {e.text}
                </p>
              ))}
              {backFor(item)}
            </article>
          );
        }
        if (item.kind === "picture") {
          return (
            <figure class="msg msg-picture" key={item.id}>
              <button type="button" class="picture-button" onClick={() => onZoom(item.id)} aria-label={`Enlarge picture: ${item.caption}`}>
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
          tabToNextBox(e);
        }}
      />
    </section>
  );
}

/**
 * [Tab] goes straight to the next player's box (and from the last one to the Everyone box), skipping the
 * buttons in between; [Shift]+[Tab] goes back. From the last box, Tab leaves the boxes as usual.
 */
function tabToNextBox(e: KeyboardEvent): void {
  if (e.key !== "Tab" || e.ctrlKey || e.altKey || e.metaKey) return;
  const boxes = [...document.querySelectorAll<HTMLTextAreaElement>("textarea.lane-input")];
  const at = boxes.indexOf(e.target as HTMLTextAreaElement);
  const next = boxes[at + (e.shiftKey ? -1 : 1)];
  if (at < 0 || !next) return;
  e.preventDefault();
  next.focus();
}

/** The whole table speaking as one: the group microphone (hold Space) and a box to type for everyone. */
function GroupBox({ state, setState, speech }: { state: UiState; setState: SetState; speech: Speech }) {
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

/** The small panel that says which keys do what. */
function KeysPanel({ micOn, onClose }: { micOn: boolean; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const rows: [string, string][] = [
    ["Enter", "Sends everything that was typed or spoken to the GM."],
    ["Shift + Enter", "A new line in your box."],
    ["Tab", "Moves to the next player's box."],
    ["Esc", "Leaves the text box, so the talk keys work again. Also closes a picture or a panel."],
    ["Hold Space", `Talk for the whole table${micOn ? "" : " (switch the Mic on first)"}.`],
    ["Hold 1 to 6", `Talk as your hero: the number next to your name${micOn ? "" : " (switch the Mic on first)"}.`],
    ["← and →", "In a picture opened large: the one before and the one after."],
  ];
  return (
    <div class="voice-panel keys-panel" role="dialog" aria-label="Keys">
      <header>
        <h2>Keys</h2>
        <button type="button" class="btn btn-small" ref={closeButton} onClick={onClose}>
          Close
        </button>
      </header>
      <dl>
        {rows.map(([key, what]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * A divider between two areas: drag it, or focus it and use the arrow keys; a double click
 * puts the sizes back. `axis` "x" is an upright bar moved sideways, "y" a lying bar moved up and down.
 */
function Splitter({ name, axis, label, onDrag, onDone, onReset }: { name: string; axis: "x" | "y"; label: string; onDrag: (by: number, fresh: boolean) => void; onDone: () => void; onReset: () => void }) {
  const from = useRef<number | null>(null);
  const [less, more] = axis === "x" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
  const end = () => {
    if (from.current === null) return;
    from.current = null;
    onDone();
  };
  return (
    <div
      class={`splitter splitter-${name}`}
      role="separator"
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-label={label}
      title={`${label}: drag to resize, double-click to reset`}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        from.current = axis === "x" ? e.clientX : e.clientY;
        onDrag(0, true);
      }}
      onPointerMove={(e) => {
        if (from.current !== null) onDrag((axis === "x" ? e.clientX : e.clientY) - from.current, false);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onDblClick={onReset}
      onKeyDown={(e) => {
        if (e.key !== less && e.key !== more) return;
        e.preventDefault();
        onDrag(e.key === less ? -24 : 24, true);
        onDone();
      }}
    />
  );
}

export function TableScreen({ state, setState, send, speech }: Props) {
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
    if (!send({ type: "sendRound", entries: chosen })) return;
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
    <div class="table" ref={tableEl} style={{ "--players-w": `${widths.players}px`, "--side-w": `${widths.side}px`, "--group-h": `${groupHeight}px` } as any}>
      <header class="topbar">
        <div class="brand">The Lemuria Table</div>
        <h1 class="saga-title">{state.saga}</h1>
        <OptionsBar state={state} send={send} speech={speech}>
          {history.length > 0 && (
            <button type="button" class="btn btn-small only-narrow" title="Look through the maps and pictures" onClick={() => setZoomed((shown ?? history.at(-1)!).id)}>
              Pictures ({history.length})
            </button>
          )}
          <button type="button" class={`btn btn-small btn-toggle ${keysOpen ? "is-on" : ""}`} aria-expanded={keysOpen} title="Which keys do what" onClick={() => setKeysOpen(!keysOpen)}>
            Keys
          </button>
          {keysOpen && <KeysPanel micOn={speech.micOn} onClose={() => setKeysOpen(false)} />}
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
        </OptionsBar>
      </header>

      <section class="players" aria-label="The players">
        <div class="lanes">
          {state.lanes.map((lane, index) => (
            <LaneBox lane={lane} index={index} state={state} setState={setState} speech={speech} key={lane.id} />
          ))}
        </div>
        <div class="round">
          <div class="round-actions">
            {state.busy && (
              <button type="button" class="btn btn-small" onClick={() => send({ type: "stopGm" })}>
                Stop
              </button>
            )}
            <button type="button" class="btn btn-primary" ref={sendButton} disabled={!canSend(state)} title="Enter" onClick={() => sendRound()}>
              {state.busy ? "The GM is answering…" : "Send to GM"}
            </button>
          </div>
        </div>
      </section>
      <Splitter name="players" axis="x" label="Between the players and the story" onDrag={onDragWidth("players")} onDone={saveSizes} onReset={resetSizes} />

      <Chat state={state} onZoom={openLarge} onGoBack={(itemId) => send({ type: "goBack", itemId })} />

      <Splitter name="side" axis="x" label="Between the story and the pictures" onDrag={onDragWidth("side")} onDone={saveSizes} onReset={resetSizes} />
      <aside class="side">
        <h2>
          Map &amp; pictures {history.length > 0 && <span class="count">{history.length}</span>}
        </h2>
        <PicturePanel history={history} shown={shown} onChoose={choose} onZoom={setZoomed} />
      </aside>
      <Splitter name="group" axis="y" label="Above the whole table's box" onDrag={onDragGroup} onDone={saveSizes} onReset={resetSizes} />
      <GroupBox state={state} setState={setState} speech={speech} />
      {large && <Lightbox history={history} id={large} onMove={setZoomed} onClose={() => setZoomed(null)} />}
    </div>
  );
}
