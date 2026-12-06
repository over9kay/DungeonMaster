import { useEffect, useRef } from "preact/hooks";
import type { HistoryEntry } from "../store.ts";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2026-11-26" as "26 November 2026"; the portraits' folder (always called "heroes" on disk) by what the game calls its characters: "Heroes". */
function groupLabel(group: string, character: string): string {
  if (group === "heroes") return `${character.charAt(0).toUpperCase()}${character.slice(1)} portraits`;
  const m = group.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m && MONTHS[Number(m[2]) - 1] ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : group || "Other";
}

/** The Map & pictures panel: the chosen picture large, and below it everything posted so far. */
export function PicturePanel({ history, shown, onChoose, onZoom, character = "character" }: { /** What the game calls a player's character: "hero". */ character?: string; history: HistoryEntry[]; shown: HistoryEntry | null; onChoose: (id: string | null) => void; onZoom: (id: string) => void }) {
  const at = shown ? history.findIndex((h) => h.id === shown.id) : -1;
  const strip = useRef<HTMLDivElement>(null);
  // The chosen picture's small copy is kept in view in the list.
  useEffect(() => {
    strip.current?.querySelector(".thumb.is-shown")?.scrollIntoView({ block: "nearest" });
  }, [shown?.id]);
  if (!shown) {
    return (
      <div class="side-empty">
        <p>No picture yet.</p>
        <p class="hint">Ask the GM for a map of where you are, or to paint a scene, a place or your {character}.</p>
      </div>
    );
  }
  // Newest day first, and within a day the newest first: what was just posted is at the top.
  const groups: { name: string; entries: HistoryEntry[] }[] = [];
  for (const entry of [...history].reverse()) {
    const last = groups.at(-1);
    if (last && last.name === entry.group) last.entries.push(entry);
    else groups.push({ name: entry.group, entries: [entry] });
  }
  return (
    <>
      <figure class="side-picture">
        <button type="button" class="picture-button" onClick={() => onZoom(shown.id)} aria-label={`Enlarge picture: ${shown.caption}`}>
          <img src={shown.url} alt={shown.caption} />
        </button>
        <figcaption>{shown.caption}</figcaption>
      </figure>
      <nav class="history-nav" aria-label="Go through the pictures">
        <button type="button" class="btn btn-small" disabled={at <= 0} title="The one before" aria-label="The picture before this one" onClick={() => onChoose(history[at - 1].id)}>
          ‹
        </button>
        <span>
          {at + 1} of {history.length}
        </span>
        <button type="button" class="btn btn-small" disabled={at >= history.length - 1} title="The one after" aria-label="The picture after this one" onClick={() => onChoose(history[at + 1].id)}>
          ›
        </button>
        <button type="button" class="btn btn-small" disabled={at >= history.length - 1} title="Back to the newest picture or map" onClick={() => onChoose(null)}>
          Newest
        </button>
      </nav>
      <div class="history" ref={strip} aria-label="Everything posted so far">
        {groups.map((g, i) => (
          <section key={`${g.name}-${i}`}>
            <h3>{groupLabel(g.name, character)}</h3>
            <div class="thumbs">
              {g.entries.map((entry) => (
                <button
                  type="button"
                  class={`thumb ${entry.id === shown.id ? "is-shown" : ""}`}
                  key={entry.id}
                  title={entry.caption}
                  aria-label={`Show: ${entry.caption}`}
                  aria-current={entry.id === shown.id}
                  onClick={() => onChoose(entry.id)}
                >
                  <img src={entry.url} alt="" loading="lazy" />
                  <span>{entry.caption}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
