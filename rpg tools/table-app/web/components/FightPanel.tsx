import type { JSX } from "preact";
import type { ClientMsg, FightClick, Foe } from "../../shared/protocol.ts";
import { conditionsWithoutLane, foeLine, isDown, nextTurnState, stripText, turnText } from "../fight.ts";
import { heroForLane } from "../sheet.ts";
import type { UiState } from "../store.ts";
import { BUSY_TITLE, ConditionEditor, pressed } from "./LaneStats.tsx";
import "../fight.css";

type Send = (m: ClientMsg) => boolean;

function FoeRow({ foe, busy, click }: { foe: Foe; busy: boolean; click: (c: FightClick) => void }) {
  const down = isDown(foe);
  const rabble = foe.kind === "rabble";
  const count = foe.count ?? 0;
  const lb = foe.lifeblood;
  // The server clamps too; greying out the end stops makes the limits visible.
  const canDown = rabble ? count > 0 : !!lb && lb.current > 0;
  const canUp = rabble ? count < (foe.start ?? count) : !!lb && lb.current < lb.max;
  const op = rabble ? "rabble" : "foeLifeblood";
  const [minus, plus] = rabble ? ["One falls", "One more standing"] : ["Lifeblood −1", "Lifeblood +1"];
  const title = (t: string) => (busy ? BUSY_TITLE : t);
  return (
    <li class={`foe ${down ? "is-down" : ""}`}>
      <div class="foe-line">
        <span class="foe-name">
          {foeLine(foe)}
          <em class="foe-kind">{foe.kind}</em>
        </span>
        <span class="foe-steps">
          <button type="button" class="fstep" disabled={busy || !canDown} title={title(minus)} aria-label={`${foe.name}: ${minus}`} onClick={pressed(() => click({ op, foeId: foe.id, delta: -1 }))}>
            −
          </button>
          <button type="button" class="fstep" disabled={busy || !canUp} title={title(plus)} aria-label={`${foe.name}: ${plus}`} onClick={pressed(() => click({ op, foeId: foe.id, delta: 1 }))}>
            +
          </button>
        </span>
      </div>
      <ConditionEditor
        conditions={foe.conditions}
        busy={busy}
        label={foe.name}
        onChange={(condition, on) => click({ op: "condition", target: { foeId: foe.id }, condition, on })}
      />
    </li>
  );
}

/**
 * Conditions on companions, and on heroes whose player has no box tonight, with the same chips and ✕.
 * Hidden when there are none.
 */
/** Conditions on companions and heroes that have no player box at this table. */
function othersOf(state: UiState) {
  const laneHeroes = state.lanes.map((lane) => heroForLane(lane, state.party)?.name ?? null);
  return conditionsWithoutLane(state.board ?? null, laneHeroes);
}

function OthersConditions({ state, send }: { state: UiState; send: Send }): JSX.Element | null {
  const others = othersOf(state);
  if (others.length === 0) return null;
  return (
    <div class="fight-others">
      <h3>Heroes &amp; companions</h3>
      <ul>
        {others.map(({ name, conditions }) => (
          <li key={name}>
            <span class="fight-others-name">{name}</span>
            <ConditionEditor
              conditions={conditions}
              busy={state.busy}
              label={name}
              onChange={(condition, on) => send({ type: "fightClick", click: { op: "condition", target: { hero: name }, condition, on } })}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The fight overview at the top of the pictures column, while a fight is on. Outside a fight it still shows
 * the conditions on companions and heroes without a player box (they outlast the fight), so they can be cleared.
 */
export function FightPanel({ state, send }: { state: UiState; send: Send }): JSX.Element | null {
  const fight = state.board?.fight;
  if (!fight) {
    if (othersOf(state).length === 0) return null;
    return (
      <section class="fight-panel is-quiet" aria-label="Conditions">
        <OthersConditions state={state} send={send} />
      </section>
    );
  }
  const busy = state.busy;
  const click = (c: FightClick) => send({ type: "fightClick", click: c });
  const turn = turnText(fight.turn);
  const next = nextTurnState(fight.order, busy);
  return (
    <section class="fight-panel" aria-label="The fight">
      <h2>Fight · Round {fight.round}</h2>
      <div class="fight-turn">
        <span class="fight-turn-text">{turn || "No turn set"}</span>
        <button type="button" class="btn btn-small" disabled={next.disabled} title={next.title} onClick={pressed(() => click({ op: "nextTurn" }))}>
          Next turn ▸
        </button>
      </div>
      {fight.order.length > 0 && (
        <p class="fight-order">
          {fight.order.map((name, i) => (
            <span key={`${name}-${i}`} class={fight.turn && name.toLowerCase() === fight.turn.toLowerCase() ? "is-now" : ""}>
              {name}
            </span>
          ))}
        </p>
      )}
      <ul class="foes">
        {fight.foes.map((foe) => (
          <FoeRow key={foe.id} foe={foe} busy={busy} click={click} />
        ))}
      </ul>
      <OthersConditions state={state} send={send} />
    </section>
  );
}

/**
 * The fight on one line at the top of the story, for a narrow window where the pictures column is hidden,
 * with the conditions no player box shows under it (only when `send` is given, so they can be cleared).
 */
export function FightStrip({ state, send }: { state: UiState; send?: Send }): JSX.Element | null {
  const board = state.board;
  if (!board?.fight) {
    if (!send || othersOf(state).length === 0) return null;
    return (
      <div class="fight-strip">
        <OthersConditions state={state} send={send} />
      </div>
    );
  }
  return (
    <div class="fight-strip">
      <div class="fight-strip-line" role="status">
        {stripText(board)}
      </div>
      {send && <OthersConditions state={state} send={send} />}
    </div>
  );
}
