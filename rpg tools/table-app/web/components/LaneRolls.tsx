import { useEffect, useState } from "preact/hooks";
import { mainRoll } from "../../shared/dice.ts";
import type { ClientMsg, Lane, Tag } from "../../shared/protocol.ts";
import { rollsFor, afterChoices, afterTitle, payingTags, canTakeBack } from "../dice.ts";
import type { UiState } from "../store.ts";
import { blurred } from "./blurred.ts";
import { RollCard } from "./RollCard.tsx";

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
