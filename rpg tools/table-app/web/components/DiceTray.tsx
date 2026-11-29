import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg, DamageDie, Lane, RollRequest } from "../../shared/protocol.ts";
import { DAMAGE_DICE, DEFAULT_DICE, damageRequest, extraLabel, rollsFor, signed, stepExtra, stepModifier, taskRequest, type DiceSettings } from "../dice.ts";
import type { UiState } from "../store.ts";
import { RollCard } from "./RollCard.tsx";

/**
 * Every dice button gives the keyboard back at once: Space and Enter are the talk and send keys, and a
 * focused button would catch them (and click itself again).
 */
function blurred(run: () => void) {
  return (e: Event) => {
    (e.currentTarget as HTMLElement).blur();
    run();
  };
}

/**
 * A player's dice, in the lane's header: Roll makes a Task Roll at once with the lane's settings, and the
 * arrow opens a tray (inside the box) for bonus and penalty dice, a modifier and damage dice.
 * Rolling is allowed while the GM is answering: the rolls wait and go with the next round.
 */
export function LaneDice({ lane, state, send }: { lane: Lane; state: UiState; send: (m: ClientMsg) => boolean }) {
  const [settings, setSettings] = useState<DiceSettings>(DEFAULT_DICE);
  const [open, setOpen] = useState(false);
  const waiting = rollsFor(state.pendingRolls, lane.id).length;

  // The round was sent (this lane's rolls went from some to none): back to a plain roll.
  const before = useRef(waiting);
  useEffect(() => {
    if (before.current > 0 && waiting === 0) setSettings(DEFAULT_DICE);
    before.current = waiting;
  }, [waiting]);

  const roll = (request: RollRequest) => {
    send({ type: "roll", laneId: lane.id, request });
    setOpen(false);
  };
  const changed = settings.extra !== 0 || settings.modifier !== 0;
  const summary = `${extraLabel(settings.extra)}, ${signed(settings.modifier)}`;

  return (
    <>
      <span class="dice-buttons">
        <button
          type="button"
          class={`btn btn-small dice-roll ${changed ? "is-set" : ""}`}
          title={`Task Roll: ${summary}`}
          aria-label={`Task Roll for ${lane.label}: ${summary}`}
          onClick={blurred(() => roll(taskRequest(settings)))}
        >
          <span aria-hidden="true">🎲</span> Roll
          {changed && <span class="dice-roll-set">{settings.extra !== 0 ? (settings.extra > 0 ? ` +${settings.extra}d` : ` −${-settings.extra}d`) : ""}{settings.modifier !== 0 ? ` ${signed(settings.modifier)}` : ""}</span>}
        </button>
        <button
          type="button"
          class={`btn btn-small dice-more ${open ? "is-on" : ""}`}
          aria-expanded={open}
          title={open ? "Close the dice" : "Bonus and penalty dice, a modifier, damage"}
          aria-label={`More dice for ${lane.label}`}
          onClick={blurred(() => setOpen(!open))}
        >
          ▾
        </button>
      </span>
      {open && (
        <div class="dice-tray" role="group" aria-label={`Dice for ${lane.label}`}>
          <div class="dice-row">
            <span class="dice-row-name">Dice</span>
            <button type="button" class="dice-step" title="One more penalty die" aria-label="One more penalty die" disabled={settings.extra <= -3} onClick={blurred(() => setSettings((s) => stepExtra(s, -1)))}>
              −
            </button>
            <span class={`dice-value ${settings.extra > 0 ? "is-bonus" : settings.extra < 0 ? "is-penalty" : ""}`}>{extraLabel(settings.extra)}</span>
            <button type="button" class="dice-step" title="One more bonus die" aria-label="One more bonus die" disabled={settings.extra >= 3} onClick={blurred(() => setSettings((s) => stepExtra(s, 1)))}>
              +
            </button>
          </div>
          <div class="dice-row">
            <span class="dice-row-name">Modifier</span>
            <button type="button" class="dice-step" title="Modifier −1" aria-label="Modifier minus 1" disabled={settings.modifier <= -10} onClick={blurred(() => setSettings((s) => stepModifier(s, -1)))}>
              −
            </button>
            <span class="dice-value">{signed(settings.modifier)}</span>
            <button type="button" class="dice-step" title="Modifier +1" aria-label="Modifier plus 1" disabled={settings.modifier >= 15} onClick={blurred(() => setSettings((s) => stepModifier(s, 1)))}>
              +
            </button>
          </div>
          <div class="dice-row">
            <button type="button" class="btn btn-small dice-task" onClick={blurred(() => roll(taskRequest(settings)))}>
              Task Roll
            </button>
            <span class="dice-row-name">Damage</span>
            {DAMAGE_DICE.map((die: DamageDie) => (
              <button
                type="button"
                class="btn btn-small dice-damage"
                key={die}
                title={`Damage ${die}${settings.modifier !== 0 ? ` ${signed(settings.modifier)}` : ""}`}
                onClick={blurred(() => roll(damageRequest(die, settings.modifier)))}
              >
                {die}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** The lane's rolls waiting for the round: the newest big, the earlier ones as chips. Gone once sent. */
export function LaneRolls({ lane, state }: { lane: Lane; state: UiState }) {
  const rolls = rollsFor(state.pendingRolls, lane.id);
  if (rolls.length === 0) return null;
  const newest = rolls[rolls.length - 1];
  return (
    <div class="lane-rolls" aria-live="polite">
      <RollCard roll={newest} size="big" key={newest.id} />
      {rolls.length > 1 && (
        <div class="roll-chips">
          {rolls.slice(0, -1).map((r) => (
            <RollCard roll={r} size="chip" key={r.id} />
          ))}
        </div>
      )}
      <p class="roll-note">Goes to the GM with the round.</p>
    </div>
  );
}
