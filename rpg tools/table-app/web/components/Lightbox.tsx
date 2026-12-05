import { useEffect, useRef } from "preact/hooks";
import type { HistoryEntry } from "../store.ts";

/** A picture opened large, with the way to the one before and after it in the history. */
export function Lightbox({ history, id, onMove, onClose }: { history: HistoryEntry[]; id: string; onMove: (id: string) => void; onClose: () => void }) {
  const at = history.findIndex((h) => h.id === id);
  const picture = history[at];
  const step = useRef<(by: number) => void>(() => {});
  step.current = (by) => {
    const next = history[at + by];
    if (next) onMove(next.id);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") step.current(-1);
      else if (e.key === "ArrowRight") step.current(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (!picture) return null;
  const arrow = (by: number, label: string, sign: string) => (
    <button
      type="button"
      class={`lightbox-step ${by < 0 ? "is-back" : "is-on"}`}
      disabled={!history[at + by]}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        step.current(by);
      }}
    >
      {sign}
    </button>
  );
  return (
    <div class="modal-backdrop lightbox" role="dialog" aria-modal="true" aria-label={picture.caption} onClick={onClose}>
      {arrow(-1, "The picture before this one (left arrow key)", "‹")}
      <figure>
        <img src={picture.url} alt={picture.caption} />
        <figcaption>
          {picture.caption} · {at + 1} of {history.length} · click anywhere or press Esc to close
        </figcaption>
      </figure>
      {arrow(1, "The picture after this one (right arrow key)", "›")}
    </div>
  );
}
