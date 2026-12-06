import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg, FightClick, Hero, Lane } from "../../shared/protocol.ts";
import { CONDITIONS, conditionsOf, isTurnOf } from "../fight.ts";
import { BUSY_TITLE, boxTrackers, isCrowded } from "../sheet.ts";
import type { UiState } from "../store.ts";
import { BoxTracker, PenaltyChips, pressed } from "./Trackers.tsx";
import "../fight.css";

type Send = (m: ClientMsg) => boolean;

export { BUSY_TITLE, pressed };

/**
 * A character's live numbers on the closed player box, as the game's pack names them (Lemuria: Lifeblood and Hero
 * Points with [−]/[+]). A player without a character yet sees the game's numbers as dashes.
 */
export function LaneStats({ lane, hero, state, send }: { lane: Lane; hero: Hero | null; state: UiState; send: Send }): JSX.Element | null {
  const trackers = boxTrackers(hero, state.blankTrackers);
  return (
    <span class={`lane-stats ${isCrowded(trackers, hero?.penalties) ? "is-many" : ""}`}>
      {trackers.map((t) => (
        <BoxTracker key={t.id} t={t} busy={state.busy} onChange={(change) => send({ type: "tracker", laneId: lane.id, tracker: t.id, change })} />
      ))}
      <PenaltyChips penalties={hero?.penalties} />
    </span>
  );
}

/** "Your turn" during a fight (it also outlines the whole box). */
export function LaneTurn({ lane, hero, state }: { lane: Lane; hero: Hero | null; state: UiState }): JSX.Element | null {
  return isTurnOf(state.board ?? null, hero?.name ?? lane.heroName) ? <span class="turn-tag">Your turn</span> : null;
}

/**
 * Condition chips with ✕ and a "+ Condition" list (the usual ones plus "Other…", a small text field).
 * Used under each hero's box and on each foe in the fight panel.
 */
export function ConditionEditor({ conditions, busy, onChange, label, compact = false }: { conditions: string[]; busy: boolean; onChange: (condition: string, on: boolean) => void; label: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (typing) field.current?.focus();
  }, [typing]);
  useEffect(() => {
    if (busy) {
      setOpen(false);
      setTyping(false);
    }
  }, [busy]);
  const has = (c: string) => conditions.some((x) => x.toLowerCase() === c.toLowerCase());
  const close = () => {
    setOpen(false);
    setTyping(false);
    setText("");
  };
  const add = (c: string) => {
    const condition = c.trim().slice(0, 24);
    if (condition && !has(condition)) onChange(condition, true);
    close();
  };
  const offered = CONDITIONS.filter((c) => !has(c));
  return (
    <div class="fconds" aria-label={`Conditions of ${label}`}>
      {conditions.map((c) => (
        <button type="button" class="fcond" key={c} disabled={busy} title={busy ? BUSY_TITLE : "Click to remove"} onClick={pressed(() => onChange(c, false))}>
          {c} <span aria-hidden="true">✕</span>
        </button>
      ))}
      {!open && conditions.length < 6 && (
        <button
          type="button"
          class="fcond-add"
          disabled={busy}
          title={busy ? BUSY_TITLE : `Give ${label} a condition`}
          aria-label={`Give ${label} a condition`}
          onClick={pressed(() => setOpen(true))}
        >
          {compact ? "+ Cond." : "+ Condition"}
        </button>
      )}
      {open && !typing && (
        <span class="fcond-list">
          {offered.map((c) => (
            <button type="button" class="fcond-pick" key={c} disabled={busy} onClick={pressed(() => add(c))}>
              {c}
            </button>
          ))}
          <button type="button" class="fcond-pick" disabled={busy} onClick={pressed(() => setTyping(true))}>
            Other…
          </button>
          <button type="button" class="fcond-pick is-cancel" title="Close the list" onClick={pressed(close)}>
            ✕
          </button>
        </span>
      )}
      {open && typing && (
        <input
          ref={field}
          type="text"
          class="fcond-other"
          maxLength={24}
          value={text}
          placeholder="Condition, then Enter"
          aria-label={`Other condition for ${label}`}
          onInput={(e) => setText((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              (e.currentTarget as HTMLInputElement).blur();
              add(text);
            } else if (e.key === "Escape") {
              e.preventDefault();
              (e.currentTarget as HTMLInputElement).blur();
              close();
            }
          }}
          onBlur={close}
        />
      )}
    </div>
  );
}

/** The hero's conditions under the lane's numbers. Hidden when the lane has no hero. */
export function LaneConditions({ hero, state, send }: { lane: Lane; hero: Hero | null; state: UiState; send: Send }): JSX.Element | null {
  if (!hero) return null;
  const click = (condition: string, on: boolean) => {
    const c: FightClick = { op: "condition", target: { hero: hero.name }, condition, on };
    send({ type: "fightClick", click: c });
  };
  return (
    <div class="lane-conds">
      <ConditionEditor conditions={conditionsOf(state.board ?? null, hero.name)} busy={state.busy} onChange={click} label={hero.name} compact />
    </div>
  );
}
