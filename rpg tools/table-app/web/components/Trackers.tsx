import type { JSX } from "preact";
import type { SheetPenalty, Tracker, TrackerChange } from "../../shared/protocol.ts";
import { BUSY_TITLE, GM_KEEPS_TITLE, penaltyText, shownPenalties, trackerButtons, trackerText } from "../sheet.ts";

// A character's live numbers, as the game's pack names them: on the closed player box (short, with a label) and on
// the open sheet (with their names). A click asks the server for one step or one box; the page changes nothing itself.

type Change = (c: TrackerChange) => void;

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

/** The boxes of a ticked track, each a button. `blur`: on the closed box the keyboard goes back to the table. */
function Ticks({ t, busy, onChange, blur }: { t: Tracker & { kind: "boxes"; mode: "ticked" }; busy: boolean; onChange: Change; blur: boolean }) {
  const b = trackerButtons(t, busy);
  return (
    <span class="fticks">
      {t.ticked.map((on, i) => {
        const click = () => onChange({ tick: i, on: !on });
        return (
          <button
            type="button"
            class={`ftick ${on ? "is-on" : ""}`}
            key={i}
            disabled={!b.show || b.disabled}
            aria-pressed={on}
            aria-label={`${t.name}, box ${i + 1} of ${t.ticked.length}`}
            title={b.show && !b.disabled ? `${t.name}: ${on ? "clear" : "tick"} box ${i + 1}` : b.title}
            onClick={blur ? pressed(click) : click}
          >
            {t.values ? t.values[i] : ""}
          </button>
        );
      })}
    </span>
  );
}

/** One live number on the closed player box: its label, the number, and [−]/[+] or its boxes. */
export function BoxTracker({ t, busy, onChange }: { t: Tracker; busy: boolean; onChange: Change }): JSX.Element {
  const label = t.short ?? t.name;
  if (t.kind === "boxes" && t.mode === "ticked") {
    return (
      <span class="fstat is-ticks" title={t.name}>
        <b>{label}</b>
        <Ticks t={t} busy={busy} onChange={onChange} blur />
      </span>
    );
  }
  const b = trackerButtons(t, busy);
  const boxes = t.kind === "boxes";
  const down = boxes ? `${t.name}: clear one box` : `${t.name} −1`;
  const up = boxes ? `${t.name}: fill one box` : `${t.name} +1`;
  return (
    <span class={`fstat ${t.kind === "pool" && t.low ? "is-low" : ""}`} title={b.show ? t.name : `${t.name}: ${b.title}`}>
      <b>{label}</b>
      {b.show && (
        <button type="button" class="fstep" disabled={b.disabled} title={b.disabled ? b.title : down} aria-label={down} onClick={pressed(() => onChange({ step: -1 }))}>
          −
        </button>
      )}
      <span class="fstat-num">{trackerText(t)}</span>
      {b.show && (
        <button type="button" class="fstep" disabled={b.disabled} title={b.disabled ? b.title : up} aria-label={up} onClick={pressed(() => onChange({ step: 1 }))}>
          +
        </button>
      )}
    </span>
  );
}

/** The penalties that are not 0, as small chips: "Hurt −2". */
export function PenaltyChips({ penalties }: { penalties: readonly SheetPenalty[] | undefined }): JSX.Element | null {
  const shown = shownPenalties(penalties);
  if (shown.length === 0) return null;
  return (
    <>
      {shown.map((p) => (
        <span class="fpen" key={p.name} title={`${p.name}: ${p.value} on rolls, from the boxes filled`}>
          {penaltyText(p)}
        </span>
      ))}
    </>
  );
}

/**
 * The boxes of a counted track as pips, in groups of the pack's group. More filled than there are boxes: every pip
 * is filled. A track of more than 60 boxes gets no pips: its number says it all.
 */
function Pips({ filled, size, group }: { filled: number; size: number; group?: number }) {
  if (size > 60) return null;
  return (
    <span class="pips" aria-hidden="true">
      {Array.from({ length: size }, (_, i) => (
        <i key={i} class={`pip ${i < filled ? "is-on" : ""} ${group && i > 0 && i % group === 0 ? "is-first" : ""}`} />
      ))}
    </span>
  );
}

/**
 * One live number on the open sheet, under its name. Boxes can always be changed here. A number that stands on the
 * closed box is only shown (its buttons are there); one that does not gets its buttons here.
 */
export function SheetTracker({ t, busy, onChange }: { t: Tracker; busy: boolean; onChange: Change }): JSX.Element {
  const b = trackerButtons(t, busy);
  const step = (delta: 1 | -1, label: string) => (
    <button type="button" class="fstep" disabled={b.disabled} title={b.disabled ? b.title : label} aria-label={label} onClick={() => onChange({ step: delta })}>
      {delta === 1 ? "+" : "−"}
    </button>
  );
  if (t.kind === "slots") {
    return (
      <div class="vital is-wide">
        <span>{t.name}</span>
        <ul class="slots">
          {t.slots.map((s, i) => (
            <li key={i} class={s.text ? "" : "is-free"}>
              <span class="slot-name">
                {s.name}
                {s.value !== undefined || s.restriction ? ` (${[s.value, s.restriction].filter((x) => x !== undefined && x !== "").join(", ")})` : ""}
              </span>
              <span class="slot-text">{s.text || "free"}</span>
              {s.count !== undefined && <span class="chip" title="Free uses left">{s.count}</span>}
              {s.marked && <span class="chip is-mark">{t.mark ?? "marked"}</span>}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (t.kind === "tags") {
    return (
      <div class="vital is-wide">
        <span>{t.name}</span>
        <ul class="tags">
          {t.tags.map((tag, i) => (
            <li key={i}>
              {tag.text}
              {tag.count !== undefined && <span class="chip" title="Free uses left">{tag.count}</span>}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (t.kind === "none") {
    return (
      <div class="vital" title={t.written !== undefined ? `${GM_KEEPS_TITLE}: the Table cannot read this line as a number` : undefined}>
        <span>{t.name}</span>
        {t.written !== undefined && t.written !== "" ? <em class="vital-written">{t.written}</em> : <b>–</b>}
      </div>
    );
  }
  if (t.kind === "boxes" && t.mode === "ticked") {
    return (
      <div class="vital">
        <span>{t.name}</span>
        <Ticks t={t} busy={busy} onChange={onChange} blur={false} />
      </div>
    );
  }
  if (t.kind === "boxes") {
    return (
      <div class="vital">
        <span>{t.name}</span>
        <div class="vital-row">
          {b.show && step(-1, `${t.name}: clear one box`)}
          <b>
            {t.filled} / {t.size}
          </b>
          {b.show && step(1, `${t.name}: fill one box`)}
        </div>
        <Pips filled={t.filled} size={t.size} group={t.group} />
      </div>
    );
  }
  // A pool or a counter. On the closed box it has its buttons there.
  const buttons = b.show && !t.onBox;
  return (
    <div class="vital" title={t.gmKept ? GM_KEEPS_TITLE : undefined}>
      <span>{t.name}</span>
      {buttons ? (
        <div class="vital-row">
          {step(-1, `${t.name} −1`)}
          <b>{t.kind === "pool" ? `${t.current} / ${t.max}` : t.value}</b>
          {step(1, `${t.name} +1`)}
        </div>
      ) : (
        <b>{t.kind === "pool" ? `${t.current} / ${t.max}` : t.value}</b>
      )}
      {t.kind === "counter" && t.aside && (
        <small class="vital-aside">
          {t.aside.word} {t.aside.value}
        </small>
      )}
    </div>
  );
}

export { BUSY_TITLE };
