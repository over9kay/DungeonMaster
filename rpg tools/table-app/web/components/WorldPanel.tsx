import DOMPurify from "dompurify";
import { useEffect, useMemo, useRef } from "preact/hooks";
import { gmHtml } from "../markdown.ts";

/**
 * The campaign's world.md, for everyone to read: the world as the table made it up. It keeps the modal-backdrop
 * class on purpose: the talk keys stay off while it is open (see useSpeech).
 */
export function WorldPanel({ text, campaign, onClose }: { text: string; /** What this game calls a whole story: "campaign". */ campaign: string; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    // Caught before the table's own keys: Enter would otherwise send the round while players are only reading.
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
  const html = useMemo(() => DOMPurify.sanitize(gmHtml(text)), [text]);

  return (
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="The world" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="accounts guide world">
        <header>
          <h2>The world</h2>
          <div class="accounts-head-actions">
            <button type="button" class="btn btn-small" ref={closeButton} onClick={onClose}>
              Close
            </button>
          </div>
        </header>
        <p class="accounts-intro">What the table has settled about the world of this {campaign}. The Game Master keeps it up to date.</p>
        <div class="world-text prose" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}
