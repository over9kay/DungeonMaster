import { useEffect, useRef } from "preact/hooks";
import { GUIDE, splitGuideText } from "../guide.ts";

/** A line of the guide, with its buttons in bold and its keys as keys. */
function GuideText({ text }: { text: string }) {
  return (
    <>
      {splitGuideText(text).map((piece, i) =>
        piece.kind === "control" ? (
          <b class="guide-control" key={i}>
            {piece.text}
          </b>
        ) : piece.kind === "key" ? (
          <kbd class="guide-key" key={i}>
            {piece.text}
          </kbd>
        ) : (
          piece.text
        ),
      )}
    </>
  );
}

/**
 * "How to play": a short guide for the first evening, in place of a README. It keeps the
 * modal-backdrop class on purpose: the talk keys stay off while it is open (see useSpeech).
 */
export function GuidePanel({ onClose }: { onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    // Caught before the table's own keys: at the table, Enter would otherwise send the round
    // while players are only reading. Enter on the Close button still closes.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "Enter" && e.target !== closeButton.current) {
        e.stopPropagation();
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="How to play" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="accounts guide">
        <header>
          <h2>How to play</h2>
          <div class="accounts-head-actions">
            <button type="button" class="btn btn-small" ref={closeButton} onClick={onClose}>
              Close
            </button>
          </div>
        </header>
        <p class="accounts-intro">A short guide for your first evening. Press Esc or Close to go back to the game.</p>
        {GUIDE.map((section) => (
          <section class="guide-section" key={section.id} aria-labelledby={`guide-${section.id}`}>
            <h3 id={`guide-${section.id}`}>{section.heading}</h3>
            {section.blocks.map((block, i) =>
              block.kind === "text" ? (
                <p key={i}>
                  <GuideText text={block.text} />
                </p>
              ) : (
                <ul key={i}>
                  {block.items.map((item, j) => (
                    <li key={j}>
                      <GuideText text={item} />
                    </li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
