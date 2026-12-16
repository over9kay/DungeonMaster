import { mainRoll, type AddDef, type DiceDef, type RollDef } from "../../shared/dice.ts";
import type { Hero, Lane, RollRequest } from "../../shared/protocol.ts";
import { ratingValues } from "../../shared/sheet.ts";
import {
  adjustText,
  chooseLimit,
  clearAdjust,
  clearLimit,
  explodeCost,
  hasAdjust,
  hasPenalties,
  limitChoices,
  penaltyText,
  stepAdjust,
  toggleWaive,
  choiceName,
  chooseSheetValue,
  crossChoice,
  defaultDice,
  extraLabel,
  extraMax,
  isSet,
  mainRequest,
  numberRange,
  numberText,
  pairChoices,
  rollSummary,
  samePick,
  setText,
  sideModifier,
  sideRequest,
  sideRolls,
  signed,
  singleChoices,
  stepExtra,
  stepLimit,
  stepModifier,
  trayTitle,
  withArticle,
  type DiceSettings,
  type SheetChoice,
} from "../dice.ts";
import { blurred } from "./blurred.ts";

/** A pool shows the sheet's numbers as they are (5 dice); a sum or fate dice with their sign (+5). */
const shown = (def: RollDef, n: number) => (def.engine === "pool" ? String(n) : signed(n));

/** The Roll button and the arrow that opens the tray, in the lane's header. */
export function DiceButtons({ dice, lane, settings, open, onRoll, onToggle }: { dice: DiceDef; lane: Lane; settings: DiceSettings; open: boolean; onRoll: () => void; onToggle: () => void }) {
  const main = mainRoll(dice);
  const changed = isSet(settings, main);
  const summary = rollSummary(settings, main);
  return (
    <span class="dice-buttons">
      <button type="button" class={`btn btn-small dice-roll ${changed ? "is-set" : ""}`} title={`${main.name}: ${summary}`} aria-label={`${main.name} for ${lane.label}: ${summary}`} onClick={blurred(onRoll)}>
        <span aria-hidden="true">🎲</span> Roll
        {changed && <span class="dice-roll-set">{setText(settings, main)}</span>}
      </button>
      <button type="button" class={`btn btn-small dice-more ${open ? "is-on" : ""}`} aria-expanded={open} title={open ? "Close the dice" : trayTitle(dice)} aria-label={`More dice for ${lane.label}`} onClick={blurred(onToggle)}>
        ▾
      </button>
    </span>
  );
}

/** The rows of one way to add sheet values: named pairs in one row, any-with-any in two, single values in one. */
function AddRows({ add, index, def, hero, settings, firsts, pick, setFirst }: { add: AddDef; index: number; def: RollDef; hero: Hero | null; settings: DiceSettings; firsts: Record<number, string>; pick: (c: SheetChoice) => void; setFirst: (index: number, name: string | null) => void }) {
  const isUsed = (c: SheetChoice) => samePick(settings.use, c);
  if (add.from.length === 2 && !add.pairs) {
    const firstValues = ratingValues(hero?.ratings, add.from[0]) ?? [];
    const secondValues = ratingValues(hero?.ratings, add.from[1]) ?? [];
    if (firstValues.length === 0 || secondValues.length === 0) return null;
    const first = firsts[index] ?? null;
    return (
      <>
        <div class="dice-row">
          <span class="dice-row-name">{add.names[0]}</span>
          {firstValues.map((a) => (
            <button type="button" class={`dice-pick ${first === a.name ? "is-on" : ""}`} key={a.name} aria-pressed={first === a.name} title={`${a.name} ${shown(def, a.value)}: then choose ${withArticle(add.names[1])}`} onClick={blurred(() => setFirst(index, first === a.name ? null : a.name))}>
              {a.name} <b>{shown(def, a.value)}</b>
            </button>
          ))}
        </div>
        <div class="dice-row">
          <span class="dice-row-name">{add.names[1]}</span>
          {secondValues.map((c) => {
            const choice = first ? crossChoice(hero, add, first, c.name) : null;
            return (
              <button
                type="button"
                class={`dice-pick ${choice && isUsed(choice) ? "is-on" : ""}`}
                key={c.name}
                disabled={!choice}
                aria-pressed={choice ? isUsed(choice) : false}
                title={choice ? `${choiceName(choice)} = ${shown(def, choice.value)}` : `${c.name} ${shown(def, c.value)}: choose ${withArticle(add.names[0])} first`}
                onClick={blurred(() => choice && pick(choice))}
              >
                {c.name} <b>{choice ? shown(def, choice.value) : shown(def, c.value)}</b>
              </button>
            );
          })}
        </div>
      </>
    );
  }
  const choices = add.pairs ? pairChoices(hero, add) : singleChoices(hero, add);
  if (choices.length === 0) return null;
  return (
    <div class="dice-row">
      <span class="dice-row-name">{add.names[0]}</span>
      {choices.map((c) => (
        <button type="button" class={`dice-pick ${isUsed(c) ? "is-on" : ""}`} key={choiceName(c)} aria-pressed={isUsed(c)} title={`${choiceName(c)} = ${shown(def, c.value)}${c.note ? ` (${c.note})` : ""}`} onClick={blurred(() => pick(c))}>
          {choiceName(c)} <b>{shown(def, c.value)}</b>
        </button>
      ))}
    </div>
  );
}

/**
 * The open tray, drawn from the game's pack: extra dice, the sheet values that may be added, the number, a pool's
 * limit, and the buttons that roll. It keeps nothing itself: `settings` and `firsts` (the first value picked of an
 * any-with-any pair, "Mind" before "Hunter") are the lane's.
 */
export function DiceTrayBody({
  dice,
  lane,
  hero,
  settings,
  firsts,
  change,
  setFirst,
  roll,
  trackerName,
}: {
  dice: DiceDef;
  lane: Lane;
  hero: Hero | null;
  settings: DiceSettings;
  firsts: Record<number, string>;
  change: (to: (s: DiceSettings) => DiceSettings) => void;
  setFirst: (index: number, name: string | null) => void;
  roll: (request: RollRequest) => void;
  /** A tracker's name by its id, for what a paid roll costs when the character has no sheet. */
  trackerName?: (id: string) => string | undefined;
}) {
  const main = mainRoll(dice);
  const adjust = hasAdjust(main) ? main.modifier! : null;
  const penalty = hasPenalties(main) && (settings.penalty ?? 0) !== 0 ? penaltyText(settings) : null;
  /** The row of the sheet's penalties: "Wounds". */
  const penaltyRow = (main.modifier?.penalties ?? []).join(", ");
  const limits = limitChoices(hero, main);
  const cost = explodeCost(main, hero, trackerName);
  const range = numberRange(main);
  const extra = main.engine === "sum" ? main.extra : undefined;
  const pool = main.engine === "pool" ? main : null;
  /** A sheet value sets the number; choosing the one in use again lets go of it (back to a plain roll's number). */
  const pick = (c: SheetChoice) => change((s) => (samePick(s.use, c) ? { ...s, modifier: defaultDice(main).modifier, use: null } : chooseSheetValue(s, c, main)));
  return (
    <div class="dice-tray" role="group" aria-label={`Dice for ${lane.label}`}>
      {extra && (
        <div class="dice-row">
          <span class="dice-row-name">Dice</span>
          <button type="button" class="dice-step" title={`One more ${extra.penalty} die`} aria-label={`One more ${extra.penalty} die`} disabled={settings.extra <= -extraMax(main)} onClick={blurred(() => change((s) => stepExtra(s, -1, main)))}>
            −
          </button>
          <span class={`dice-value ${settings.extra > 0 ? "is-bonus" : settings.extra < 0 ? "is-penalty" : ""}`}>{extraLabel(settings.extra, main)}</span>
          <button type="button" class="dice-step" title={`One more ${extra.bonus} die`} aria-label={`One more ${extra.bonus} die`} disabled={settings.extra >= extraMax(main)} onClick={blurred(() => change((s) => stepExtra(s, 1, main)))}>
            +
          </button>
        </div>
      )}
      {(main.adds ?? []).map((add, i) => (
        <AddRows add={add} index={i} def={main} hero={hero} settings={settings} firsts={firsts} pick={pick} setFirst={setFirst} key={i} />
      ))}
      {range && !pool && (
        <div class="dice-row">
          <span class="dice-row-name">Modifier</span>
          <button type="button" class="dice-step" title="Modifier −1" aria-label="Modifier minus 1" disabled={settings.modifier <= range.min} onClick={blurred(() => change((s) => stepModifier(s, -1, main)))}>
            −
          </button>
          <span class="dice-value">
            {settings.use ? `${choiceName(settings.use)}, ` : ""}
            {signed(settings.modifier)}
          </span>
          <button type="button" class="dice-step" title="Modifier +1" aria-label="Modifier plus 1" disabled={settings.modifier >= range.max} onClick={blurred(() => change((s) => stepModifier(s, 1, main)))}>
            +
          </button>
        </div>
      )}
      {range && pool && (
        <div class="dice-row">
          <span class="dice-row-name">Pool</span>
          <button type="button" class="dice-step" title="One die fewer" aria-label="One die fewer" disabled={settings.modifier <= range.min} onClick={blurred(() => change((s) => stepModifier(s, -1, main)))}>
            −
          </button>
          <span class="dice-value">
            {settings.use ? `${choiceName(settings.use)}, ` : ""}
            {numberText(settings, main)}
          </span>
          <button type="button" class="dice-step" title="One die more" aria-label="One die more" disabled={settings.modifier >= range.max} onClick={blurred(() => change((s) => stepModifier(s, 1, main)))}>
            +
          </button>
        </div>
      )}
      {penalty && (
        <div class="dice-row">
          <span class="dice-row-name">{penaltyRow}</span>
          <span class={`dice-value ${settings.waive ? "" : "is-penalty"}`}>{penalty}</span>
          <button
            type="button"
            class={`dice-pick ${settings.waive ? "is-on" : ""}`}
            aria-pressed={!!settings.waive}
            title={settings.waive ? `Count the sheet's ${penaltyRow.toLowerCase()} again` : `Leave the sheet's ${penaltyRow.toLowerCase()} out of this roll (damage resistance)`}
            onClick={blurred(() => change((s) => toggleWaive(s)))}
          >
            Waive
          </button>
        </div>
      )}
      {adjust && (
        <div class="dice-row">
          <span class="dice-row-name">Dice</span>
          <button type="button" class="dice-step" title="One die fewer" aria-label="Dice modifier minus 1" disabled={(settings.adjust ?? 0) <= adjust.min} onClick={blurred(() => change((s) => stepAdjust(s, -1, main)))}>
            −
          </button>
          <span class={`dice-value ${(settings.adjust ?? 0) < 0 ? "is-penalty" : (settings.adjust ?? 0) > 0 ? "is-bonus" : ""}`}>{adjustText(settings, main) ?? signed(0)}</span>
          <button type="button" class="dice-step" title="One die more" aria-label="Dice modifier plus 1" disabled={(settings.adjust ?? 0) >= adjust.max} onClick={blurred(() => change((s) => stepAdjust(s, 1, main)))}>
            +
          </button>
          {(settings.adjust ?? 0) !== 0 && (
            <button type="button" class="dice-pick" title="Clear: no dice of your own" onClick={blurred(() => change((s) => clearAdjust(s)))}>
              Clear
            </button>
          )}
        </div>
      )}
      {pool?.limit && limits.length > 0 && (
        <div class="dice-row">
          <span class="dice-row-name">{pool.limit.name}</span>
          {limits.map((v) => (
            <button type="button" class={`dice-pick ${settings.limitUse === v.name ? "is-on" : ""}`} key={v.name} aria-pressed={settings.limitUse === v.name} title={`${pool.limit!.name}: ${v.name} ${v.value}`} onClick={blurred(() => change((s) => chooseLimit(s, v)))}>
              {v.name} <b>{v.value}</b>
            </button>
          ))}
          <button type="button" class={`dice-pick ${settings.limit === null ? "is-on" : ""}`} aria-pressed={settings.limit === null} title={`No ${pool.limit.name.toLowerCase()}`} onClick={blurred(() => change((s) => clearLimit(s)))}>
            None
          </button>
        </div>
      )}
      {pool?.limit && (
        <div class="dice-row">
          <span class="dice-row-name">{pool.limit.name}</span>
          <button type="button" class="dice-step" title={`${pool.limit.name} −1`} aria-label={`${pool.limit.name} minus 1`} disabled={settings.limit === null} onClick={blurred(() => change((s) => stepLimit(s, -1, main)))}>
            −
          </button>
          <span class="dice-value">{settings.limit === null ? "None" : settings.limitUse ? `${settings.limitUse} ${settings.limit}` : settings.limit}</span>
          <button type="button" class="dice-step" title={`${pool.limit.name} +1`} aria-label={`${pool.limit.name} plus 1`} disabled={settings.limit !== null && settings.limit >= pool.limit.max} onClick={blurred(() => change((s) => stepLimit(s, 1, main)))}>
            +
          </button>
        </div>
      )}
      {pool?.explode && cost && (
        <div class="dice-row">
          <button
            type="button"
            class={`dice-pick ${settings.explode && cost.can ? "is-on" : ""}`}
            aria-pressed={settings.explode && cost.can}
            disabled={!cost.can}
            title={`${pool.explode.name}: costs ${cost.amount} ${cost.what}${cost.dice > 0 ? `, ${cost.dice} more ${cost.dice === 1 ? "die" : "dice"}` : ""}, every die showing ${pool.dice.sides} is rolled again${pool.explode.noLimit ? ", no limit" : ""}${cost.can ? "" : ` (not enough ${cost.what})`}`}
            onClick={blurred(() => change((s) => ({ ...s, explode: !s.explode })))}
          >
            {pool.explode.name} <b>{`${cost.amount} ${cost.what}`}</b>
          </button>
        </div>
      )}
      {pool?.explode && !cost && (
        <div class="dice-row">
          <button type="button" class={`dice-pick ${settings.explode ? "is-on" : ""}`} aria-pressed={settings.explode} title={`${pool.explode.name}: every die showing ${pool.dice.sides} is rolled again`} onClick={blurred(() => change((s) => ({ ...s, explode: !s.explode })))}>
            {pool.explode.name}
          </button>
        </div>
      )}
      <div class="dice-row">
        <button type="button" class="btn btn-small dice-task" onClick={blurred(() => roll(mainRequest(settings, main)))}>
          {main.name}
        </button>
        {sideRolls(dice).map((row) => (
          <>
            {row.name && <span class="dice-row-name">{row.name}</span>}
            {row.rolls.map((def) => (
              <button type="button" class="btn btn-small dice-damage" key={def.id} title={`${def.name}${def.modifier && !pool && settings.modifier !== 0 ? ` ${signed(settings.modifier)}` : ""}`} onClick={blurred(() => roll(sideRequest(def, sideModifier(settings, main))))}>
                {def.button ?? def.name}
              </button>
            ))}
          </>
        ))}
      </div>
    </div>
  );
}
