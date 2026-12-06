import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { mainRoll, type AddDef, type DiceDef, type RollDef } from "../../shared/dice.ts";
import type { ClientMsg, Hero, Lane, RollRequest, Tag } from "../../shared/protocol.ts";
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
  paidRollCame,
  payable,
  penaltyText,
  stepAdjust,
  toggleWaive,
  withSheet,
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
  rollsFor,
  roundTookRolls,
  samePick,
  setText,
  afterChoices,
  afterTitle,
  payingTags,
  canTakeBack,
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

/**
 * A player's dice, in the lane's header: Roll makes the game's main roll at once with the lane's settings, and the
 * arrow opens a tray (beside the box) for what the game's pack offers: extra dice, a modifier, sheet values, other rolls.
 * Rolling is allowed while the GM is answering: the rolls wait and go with the next round.
 */
export function LaneDice({ lane, hero, state, send, dropped }: { lane: Lane; hero: Hero | null; state: UiState; send: (m: ClientMsg) => boolean; dropped: Set<string> }) {
  const dice = state.dice;
  const plain = dice ? defaultDice(mainRoll(dice)) : null;
  const [settings, setSettings] = useState<DiceSettings | null>(null);
  const [open, setOpen] = useState(false);
  /** The first value picked for an any-with-any pair ("Mind" before "Hunter"), by the row's place in the pack. */
  const [firsts, setFirsts] = useState<Record<number, string>>({});
  const waitingIds = rollsFor(state.pendingRolls, lane.id).filter((r) => r.sent === undefined).map((r) => r.id);
  const waitingKey = waitingIds.join(",");

  // The round was sent (this lane's rolls left, and not by its ✕): back to a plain roll.
  const before = useRef(waitingIds);
  useEffect(() => {
    if (roundTookRolls(before.current, waitingIds, dropped)) {
      setSettings(null);
      setFirsts({});
    }
    before.current = waitingIds;
  }, [waitingKey]);
  // A paid explode (Push the Limit) is off again only once a roll paid for from this lane is there: a roll the Table
  // refused (the GM busy, nothing to pay with) leaves the switch on. Every roll of the lane counts, sent or not.
  const laneRolls = rollsFor(state.pendingRolls, lane.id);
  const allKey = laneRolls.map((r) => r.id).join(",");
  const seen = useRef(laneRolls.map((r) => r.id));
  /** When a paid roll was last sent and has not come back yet: a second press does not pay twice. */
  const paying = useRef(0);
  useEffect(() => {
    if (paidRollCame(seen.current, laneRolls, lane.id)) {
      paying.current = 0;
      setSettings((s) => (s?.explode ? { ...s, explode: false } : s));
    }
    seen.current = laneRolls.map((r) => r.id);
  }, [allKey]);

  if (!dice || !plain) return null;
  const main = mainRoll(dice);
  // The sheet's penalties and a limit chosen from the sheet follow the sheet; a paid switch the sheet cannot pay is off.
  const now = payable(withSheet(settings ?? plain, main, hero), main, hero);
  const trackerName = (id: string) => state.blankTrackers.find((t) => t.id === id)?.name;
  const roll = (request: RollRequest) => {
    const paid = !!request.explode && main.engine === "pool" && !!main.explode?.pays;
    // A paid roll on its way: another press waits for it (or for a few seconds, if the Table refused it).
    if (paid && Date.now() - paying.current < 3000) return;
    if (!send({ type: "roll", laneId: lane.id, request })) return;
    if (paid) paying.current = Date.now();
    setOpen(false);
  };
  return (
    <>
      <DiceButtons dice={dice} lane={lane} settings={now} open={open} onRoll={() => roll(mainRequest(now, main))} onToggle={() => setOpen(!open)} />
      {open && (
        <TrayBeside onClose={() => setOpen(false)}>
        <DiceTrayBody
          dice={dice}
          lane={lane}
          hero={hero}
          settings={now}
          firsts={firsts}
          change={(to) => setSettings((s) => to(withSheet(s ?? plain, main, hero)))}
          setFirst={(index, name) =>
            setFirsts((f) => {
              const next = { ...f };
              if (name === null) delete next[index];
              else next[index] = name;
              return next;
            })
          }
          roll={roll}
          trackerName={trackerName}
        />
        </TrayBeside>
      )}
    </>
  );
}

/** Below this width the players sit above the story (styles.css): there the tray opens inside the box, as it always did. */
const NARROW = "(max-width: 60rem)";
const TRAY_OPENS = "table-tray-opens";

/**
 * Where an open tray stands: beside its player's box, over the story, so that the boxes below it stay where they
 * are. It starts level with the box and moves up where the window's foot would cut it off. In a narrow window, where
 * nothing is beside the boxes, it opens inside the box. Esc, or a click anywhere outside the box and the tray, closes it.
 */
function TrayBeside({ children, onClose }: { children: ComponentChildren; onClose: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const [beside, setBeside] = useState(() => !window.matchMedia(NARROW).matches);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const narrow = window.matchMedia(NARROW).matches;
      setBeside(!narrow);
      const pop = el.current;
      const lane = pop?.closest(".lane");
      if (narrow || !pop || !lane) return setAt(null);
      const box = lane.getBoundingClientRect();
      const left = Math.max(8, Math.min(box.right + 6, window.innerWidth - pop.offsetWidth - 8));
      const top = Math.max(8, Math.min(box.top, window.innerHeight - pop.offsetHeight - 8));
      setAt((old) => (old && old.left === left && old.top === top ? old : { left, top }));
    };
    place();
    const watcher = new ResizeObserver(place);
    if (el.current) watcher.observe(el.current);
    window.addEventListener("resize", place);
    // The list of boxes scrolls, and the tray goes with its box.
    window.addEventListener("scroll", place, true);
    return () => {
      watcher.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, []);
  useEffect(() => {
    // One tray at a time: a tray that opens (also from the keyboard, which presses nothing) closes the others.
    const mine = {};
    const onOther = (e: Event) => (e as CustomEvent).detail !== mine && onClose();
    window.dispatchEvent(new CustomEvent(TRAY_OPENS, { detail: mine }));
    window.addEventListener(TRAY_OPENS, onOther);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onPress = (e: PointerEvent) => {
      const lane = el.current?.closest(".lane");
      if (e.target instanceof Node && !el.current?.contains(e.target) && !lane?.contains(e.target)) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPress, true);
    return () => {
      window.removeEventListener(TRAY_OPENS, onOther);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPress, true);
    };
  }, []);
  return (
    <div class={`tray-place ${beside ? "is-beside" : ""}`} ref={el} style={beside && at ? { left: `${at.left}px`, top: `${at.top}px` } : beside ? { visibility: "hidden" } : undefined}>
      {children}
    </div>
  );
}

/**
 * The lane's rolls waiting for the round, in one slim line: the newest as a chip, and "+N" that unfolds the
 * earlier ones below it. Each has a ✕ that takes it back (the GM never hears of it). Gone once sent.
 */
const SENT_TITLE = "The GM has read this roll. What you still do to it goes with the next round.";

export function LaneRolls({ lane, state, send, dropped }: { lane: Lane; state: UiState; send: (m: ClientMsg) => boolean; dropped: Set<string> }) {
  const rolls = rollsFor(state.pendingRolls, lane.id);
  const [showAll, setShowAll] = useState(false);
  // A follow-up paid from something on the scene, when several things could pay: which one is being chosen.
  const [paying, setPaying] = useState<string | null>(null);
  // Folded again once the round has taken the rolls.
  useEffect(() => {
    if (rolls.length <= 1) setShowAll(false);
  }, [rolls.length]);
  if (rolls.length === 0) return null;
  // A plain main roll ("Task Roll") needs no name in the box: it is what the Roll button makes. Damage and the like keep theirs.
  const mainName = state.dice ? mainRoll(state.dice).name : null;
  const plain = (r: (typeof rolls)[number]) => (r.label === mainName ? { ...r, label: "" } : r);
  const newest = rolls[rolls.length - 1];
  const earlier = rolls.slice(0, -1).reverse();
  const trackerName = (id: string) => state.blankTrackers.find((t) => t.id === id)?.name;
  /** What can still be done to a roll (an invoke, a reroll), as small buttons beside it. */
  const after = (r: (typeof rolls)[number]) => {
    const choices = afterChoices(r, state.dice);
    if (choices.length === 0) return null;
    const go = (a: (typeof choices)[number], tag?: Tag) => {
      setPaying(null);
      send({ type: "rollAfter", laneId: lane.id, rollId: r.id, after: a.id, ...(tag ? { tag: { target: tag.on ?? { scene: true }, text: tag.text } } : {}) });
    };
    const buttons = choices.flatMap((a) => {
      if (a.pays?.tag === undefined) {
        return [
          <button type="button" class="roll-after-btn" key={a.id} title={afterTitle(a, trackerName)} onClick={blurred(() => go(a))}>
            {a.name}
          </button>,
        ];
      }
      // Paid from something on the scene: there only while something can pay; with several, the player says which.
      const tags = payingTags(a, state.board);
      if (tags.length === 0) return [];
      const key = `${r.id}:${a.id}`;
      return [
        <button type="button" class={`roll-after-btn ${paying === key && tags.length > 1 ? "is-on" : ""}`} key={a.id} aria-expanded={tags.length > 1 ? paying === key : undefined} title={tags.length === 1 ? `${afterTitle(a, trackerName)}: ${tags[0].text}` : afterTitle(a, trackerName)} onClick={blurred(() => (tags.length === 1 ? go(a, tags[0]) : setPaying(paying === key ? null : key)))}>
          {a.name}
        </button>,
        ...(paying === key && tags.length > 1
          ? [
              <span class="roll-after-from" key={`${a.id}-from`} role="group" aria-label={`${a.name}: from what`}>
                {tags.map((t) => (
                  <button type="button" class="roll-after-btn" key={`${JSON.stringify(t.on)}:${t.text}`} onClick={blurred(() => go(a, t))}>
                    {t.text} ×{t.count}
                  </button>
                ))}
              </span>,
            ]
          : []),
      ];
    });
    if (buttons.length === 0) return null;
    return <span class="roll-afters">{buttons}</span>;
  };
  const takeBack = (r: (typeof rolls)[number]) => !canTakeBack(r, state.dice) ? null : (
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
        <span class={`roll-waiting is-newest ${newest.sent !== undefined ? "is-sent" : ""}`} key={newest.id} title={newest.sent !== undefined ? SENT_TITLE : undefined}>
          <RollCard roll={plain(newest)} size="chip" dice={state.dice ?? undefined} />
          {takeBack(newest)}
          {after(newest)}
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
            <span class={`roll-waiting ${r.sent !== undefined ? "is-sent" : ""}`} key={r.id} title={r.sent !== undefined ? SENT_TITLE : undefined}>
              <RollCard roll={plain(r)} size="chip" dice={state.dice ?? undefined} />
              {takeBack(r)}
              {after(r)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
