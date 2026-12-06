import { Fragment, type JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg, FightClick, Hero, Lane } from "../../shared/protocol.ts";
import { boxTagKinds, type Tag, type TagKindDef } from "../../shared/scene.ts";
import { aTag, isTurnOf, tagsOf, tagsTitle, zoneOf } from "../fight.ts";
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

/** "Your turn" during a fight (it also outlines the whole box), and the zone the character stands in. */
export function LaneTurn({ lane, hero, state }: { lane: Lane; hero: Hero | null; state: UiState }): JSX.Element | null {
  const name = hero?.name ?? lane.heroName;
  const zone = zoneOf(state.board ?? null, name);
  const turn = isTurnOf(state.board ?? null, name);
  if (!zone) return turn ? <span class="turn-tag">Your turn</span> : null;
  return (
    <>
      <span class="zone-tag" title="Where the character stands">
        {zone}
      </span>
      {turn && <span class="turn-tag">Your turn</span>}
    </>
  );
}

/**
 * The tags of one kind on one owner (Lemuria: conditions) as chips with ✕, and a "+" list of the usual ones plus
 * "Other…", a small text field. Used under each hero's box, on each opponent, and on the scene and its zones.
 */
export function TagEditor({ kind, tags, busy, onChange, onCount, label, compact = false }: { kind: TagKindDef; tags: Tag[]; busy: boolean; onChange: (text: string, on: boolean) => void; onCount?: (text: string, delta: 1 | -1) => void; label: string; compact?: boolean }) {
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
  const has = (c: string) => tags.some((x) => x.text.toLowerCase() === c.toLowerCase());
  const close = () => {
    setOpen(false);
    setTyping(false);
    setText("");
  };
  const add = (c: string) => {
    const tag = c.trim().slice(0, kind.length);
    if (tag && !has(tag)) onChange(tag, true);
    close();
  };
  const offered = (kind.offered ?? []).filter((c) => !has(c));
  const counts = kind.counts;
  const one = aTag(kind);
  // What only the Game Master gives has nothing to show until one is there.
  if (kind.gmGives && tags.length === 0) return null;
  return (
    <div class="fconds" aria-label={`${tagsTitle(kind)} of ${label}`}>
      {tags.map((t) => (
        <Fragment key={t.text}>
          <button type="button" class="fcond" disabled={busy} title={busy ? BUSY_TITLE : "Click to remove"} onClick={pressed(() => onChange(t.text, false))}>
            {t.text} <span aria-hidden="true">✕</span>
          </button>
          {counts && onCount && (
            <span class="fcond-count" title={counts.name}>
              <button type="button" class="fstep" disabled={busy || !t.count} title={busy ? BUSY_TITLE : `${counts.name} −1`} aria-label={`${t.text}: ${counts.name} −1`} onClick={pressed(() => onCount(t.text, -1))}>
                −
              </button>
              <span class="fcond-n">{t.count ?? 0}</span>
              {!kind.gmGives && <button type="button" class="fstep" disabled={busy || (t.count ?? 0) >= counts.max} title={busy ? BUSY_TITLE : `${counts.name} +1`} aria-label={`${t.text}: ${counts.name} +1`} onClick={pressed(() => onCount(t.text, 1))}>
                +
              </button>}
            </span>
          )}
        </Fragment>
      ))}
      {!open && !kind.gmGives && tags.length < kind.per && (
        <button
          type="button"
          class="fcond-add"
          disabled={busy}
          title={busy ? BUSY_TITLE : `Give ${label} ${one}`}
          aria-label={`Give ${label} ${one}`}
          onClick={pressed(() => (offered.length || (kind.offered ?? []).length ? setOpen(true) : (setOpen(true), setTyping(true))))}
        >
          {compact ? `+ ${kind.short ?? kind.name}` : `+ ${kind.name}`}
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
          class={`fcond-other ${kind.length > 24 ? "is-long" : ""}`.trim()}
          maxLength={kind.length}
          value={text}
          placeholder={`${kind.name}, then Enter`}
          aria-label={`Other ${kind.name.toLowerCase()} for ${label}`}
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

/** The hero's tags under the lane's numbers, for the kinds the game shows on the box (Lemuria: conditions). Hidden when the lane has no hero or the game has none. */
export function LaneConditions({ hero, state, send }: { lane: Lane; hero: Hero | null; state: UiState; send: Send }): JSX.Element | null {
  const kinds = boxTagKinds(state.sceneDef as never);
  if (!hero || kinds.length === 0) return null;
  const click = (c: FightClick) => send({ type: "fightClick", click: c });
  const target = { hero: hero.name };
  return (
    <div class="lane-conds">
      {kinds.map((kind) => (
        <TagEditor
          key={kind.id}
          kind={kind}
          tags={tagsOf(state.board ?? null, hero.name, kind.id)}
          busy={state.busy}
          onChange={(text, on) => click({ op: "tag", kind: kind.id, target, text, on })}
          onCount={kind.counts ? (text, delta) => click({ op: "tagCount", kind: kind.id, target, text, delta }) : undefined}
          label={hero.name}
          compact
        />
      ))}
    </div>
  );
}
