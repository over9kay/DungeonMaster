import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg, DamageDie, Hero, Lane, RollRequest } from "../../shared/protocol.ts";
import { ratingValues } from "../../shared/sheet.ts";
import {
  DAMAGE_DICE,
  DEFAULT_DICE,
  careerChoice,
  choiceName,
  chooseSheetValue,
  combatChoices,
  damageRequest,
  extraLabel,
  rollSummary,
  rollsFor,
  roundTookRolls,
  signed,
  stepExtra,
  stepModifier,
  taskRequest,
  type DiceSettings,
  type SheetChoice,
} from "../dice.ts";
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
export function LaneDice({ lane, hero, state, send, dropped }: { lane: Lane; hero: Hero | null; state: UiState; send: (m: ClientMsg) => boolean; dropped: Set<string> }) {
  const [settings, setSettings] = useState<DiceSettings>(DEFAULT_DICE);
  const [open, setOpen] = useState(false);
  /** The attribute picked for a career roll ("Mind" before "Hunter"). */
  const [attribute, setAttribute] = useState<string | null>(null);
  const waitingIds = rollsFor(state.pendingRolls, lane.id).map((r) => r.id);
  const waitingKey = waitingIds.join(",");

  // The round was sent (this lane's rolls left, and not by its ✕): back to a plain roll.
  const before = useRef(waitingIds);
  useEffect(() => {
    if (roundTookRolls(before.current, waitingIds, dropped)) {
      setSettings(DEFAULT_DICE);
      setAttribute(null);
    }
    before.current = waitingIds;
  }, [waitingKey]);

  const combat = combatChoices(hero);
  const attributes = ratingValues(hero?.ratings, "attributes") ?? [];
  const careers = ratingValues(hero?.ratings, "careers") ?? [];
  const isUsed = (c: { attribute: string; with: string }) => settings.use?.attribute === c.attribute && settings.use.with === c.with;
  /** A sheet value sets the modifier; choosing the one in use again lets go of it (back to +0). */
  const pick = (c: SheetChoice) => setSettings((s) => (isUsed(c) ? { ...s, modifier: 0, use: null } : chooseSheetValue(s, c)));

  const roll = (request: RollRequest) => {
    send({ type: "roll", laneId: lane.id, request });
    setOpen(false);
  };
  const changed = settings.extra !== 0 || settings.modifier !== 0 || settings.use !== null;
  const summary = rollSummary(settings);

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
          {changed && <span class="dice-roll-set">{settings.use ? ` ${choiceName(settings.use)}` : ""}{settings.extra !== 0 ? (settings.extra > 0 ? ` +${settings.extra}d` : ` −${-settings.extra}d`) : ""}{settings.modifier !== 0 ? ` ${signed(settings.modifier)}` : ""}</span>}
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
          {combat.length > 0 && (
            <div class="dice-row">
              <span class="dice-row-name">Fight</span>
              {combat.map((c) => (
                <button
                  type="button"
                  class={`dice-pick ${isUsed(c) ? "is-on" : ""}`}
                  key={choiceName(c)}
                  aria-pressed={isUsed(c)}
                  title={`${choiceName(c)} = ${signed(c.value)}${c.note ? ` (${c.note})` : ""}`}
                  onClick={blurred(() => pick(c))}
                >
                  {choiceName(c)} <b>{signed(c.value)}</b>
                </button>
              ))}
            </div>
          )}
          {attributes.length > 0 && careers.length > 0 && (
            <>
              <div class="dice-row">
                <span class="dice-row-name">Attribute</span>
                {attributes.map((a) => (
                  <button
                    type="button"
                    class={`dice-pick ${attribute === a.name ? "is-on" : ""}`}
                    key={a.name}
                    aria-pressed={attribute === a.name}
                    title={`${a.name} ${signed(a.value)}: then choose a career`}
                    onClick={blurred(() => setAttribute(attribute === a.name ? null : a.name))}
                  >
                    {a.name} <b>{signed(a.value)}</b>
                  </button>
                ))}
              </div>
              <div class="dice-row">
                <span class="dice-row-name">Career</span>
                {careers.map((c) => {
                  const choice = attribute ? careerChoice(hero, attribute, c.name) : null;
                  return (
                    <button
                      type="button"
                      class={`dice-pick ${choice && isUsed(choice) ? "is-on" : ""}`}
                      key={c.name}
                      disabled={!choice}
                      aria-pressed={choice ? isUsed(choice) : false}
                      title={choice ? `${choiceName(choice)} = ${signed(choice.value)}` : `${c.name} ${signed(c.value)}: choose an attribute first`}
                      onClick={blurred(() => choice && pick(choice))}
                    >
                      {c.name} <b>{choice ? signed(choice.value) : signed(c.value)}</b>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <div class="dice-row">
            <span class="dice-row-name">Modifier</span>
            <button type="button" class="dice-step" title="Modifier −1" aria-label="Modifier minus 1" disabled={settings.modifier <= -10} onClick={blurred(() => setSettings((s) => stepModifier(s, -1)))}>
              −
            </button>
            <span class="dice-value">
              {settings.use ? `${choiceName(settings.use)}, ` : ""}
              {signed(settings.modifier)}
            </span>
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

/**
 * The lane's rolls waiting for the round, in one slim line: the newest as a chip, and "+N" that unfolds the
 * earlier ones below it. Each has a ✕ that takes it back (the GM never hears of it). Gone once sent.
 */
export function LaneRolls({ lane, state, send, dropped }: { lane: Lane; state: UiState; send: (m: ClientMsg) => boolean; dropped: Set<string> }) {
  const rolls = rollsFor(state.pendingRolls, lane.id);
  const [showAll, setShowAll] = useState(false);
  // Folded again once the round has taken the rolls.
  useEffect(() => {
    if (rolls.length <= 1) setShowAll(false);
  }, [rolls.length]);
  if (rolls.length === 0) return null;
  // A plain "Task Roll" needs no name in the box: it is what the Roll button makes. Damage and the like keep theirs.
  const plain = (r: (typeof rolls)[number]) => (r.label === "Task Roll" ? { ...r, label: "" } : r);
  const newest = rolls[rolls.length - 1];
  const earlier = rolls.slice(0, -1).reverse();
  const takeBack = (r: (typeof rolls)[number]) => (
    <button
      type="button"
      class="roll-drop"
      title="Take this roll back"
      aria-label={`Take back ${lane.label}'s roll of ${r.total}`}
      onClick={blurred(() => {
        if (send({ type: "dropRoll", laneId: lane.id, rollId: r.id })) dropped.add(r.id);
      })}
    >
      ✕
    </button>
  );
  return (
    <div class="lane-rolls" aria-live="polite" aria-label={`${lane.label}'s rolls, sent with the round`} title="Rolled: goes to the GM with the round">
      <div class="lane-rolls-line">
        <span class="roll-waiting is-newest" key={newest.id}>
          <RollCard roll={plain(newest)} size="chip" />
          {takeBack(newest)}
        </span>
        {earlier.length > 0 && (
          <button
            type="button"
            class={`roll-more ${showAll ? "is-on" : ""}`}
            aria-expanded={showAll}
            title={showAll ? "Hide the earlier rolls" : "Show the earlier rolls"}
            aria-label={`${earlier.length} earlier ${earlier.length === 1 ? "roll" : "rolls"} of ${lane.label}`}
            onClick={blurred(() => setShowAll(!showAll))}
          >
            +{earlier.length}
          </button>
        )}
      </div>
      {showAll && earlier.length > 0 && (
        <div class="roll-chips">
          {earlier.map((r) => (
            <span class="roll-waiting" key={r.id}>
              <RollCard roll={plain(r)} size="chip" />
              {takeBack(r)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
