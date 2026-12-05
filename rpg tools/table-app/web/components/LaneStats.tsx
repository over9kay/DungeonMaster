import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg, FightClick, Hero, Lane, Stat } from "../../shared/protocol.ts";
import { CONDITIONS, conditionsOf, isTurnOf, statButtons } from "../fight.ts";
import type { UiState } from "../store.ts";
import "../fight.css";

type Send = (m: ClientMsg) => boolean;

export const BUSY_TITLE = "Wait until the GM has finished";

/**
 * A click handler that first gives the keyboard back to the table: a button that kept the focus
 * would be clicked again by Space or Enter, which are the talk and send keys.
 */
export function pressed(fn: () => void) {
  return (e: Event) => {
    (e.currentTarget as HTMLElement | null)?.blur();
    fn();
  };
}

function StatControl({ label, name, stat, busy, low, onStep }: { label: string; name: string; stat: Stat | null; busy: boolean; low?: boolean; onStep: (delta: 1 | -1) => void }) {
  const b = statButtons(stat, busy);
  const value = stat ? `${stat.current}/${stat.max}` : "–";
  return (
    <span class={`fstat ${low ? "is-low" : ""}`} title={b.show ? name : `${name}: ${b.title}`}>
      <b>{label}</b>
      {b.show && (
        <button type="button" class="fstep" disabled={b.disabled} title={b.disabled ? b.title : `${name} −1`} aria-label={`${name} −1`} onClick={pressed(() => onStep(-1))}>
          −
        </button>
      )}
      <span class="fstat-num">{value}</span>
      {b.show && (
        <button type="button" class="fstep" disabled={b.disabled} title={b.disabled ? b.title : `${name} +1`} aria-label={`${name} +1`} onClick={pressed(() => onStep(1))}>
          +
        </button>
      )}
    </span>
  );
}

/** A hero's Lifeblood and Hero Points with [−]/[+]. */
export function LaneStats({ lane, hero, state, send }: { lane: Lane; hero: Hero | null; state: UiState; send: Send }): JSX.Element | null {
  const lb = hero?.lifeblood ?? null;
  const low = !!lb && lb.current / Math.max(1, lb.max) <= 0.34;
  const step = (stat: "lifeblood" | "heroPoints") => (delta: 1 | -1) => send({ type: "heroStat", laneId: lane.id, stat, delta });
  return (
    <>
      <StatControl label="LB" name="Lifeblood" stat={lb} busy={state.busy} low={low} onStep={step("lifeblood")} />
      <StatControl label="HP" name="Hero Points" stat={hero?.heroPoints ?? null} busy={state.busy} onStep={step("heroPoints")} />
    </>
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
