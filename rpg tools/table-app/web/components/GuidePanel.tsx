import { useEffect, useRef } from "preact/hooks";
import { GUIDE, splitGuideText } from "../guide.ts";

/** What the guide says of one game: all of it from the game's pack. */
export interface GuideGame {
  name: string;
  about?: string;
  dice?: string;
  characters: string;
  campaign: string;
}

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
export function GuidePanel({ games = [], onClose }: { /** The game being played, or on the start page the games this Table has: each gets a few lines of its own. */ games?: GuideGame[]; onClose: () => void }) {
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
        {games.length > 0 && (
          <section class="guide-section guide-games" aria-labelledby="guide-games">
            <h3 id="guide-games">{games.length === 1 ? `Tonight's game: ${games[0].name}` : "The games on this Table"}</h3>
            {games.map((g) => (
              <p key={g.name}>
                {games.length > 1 && <b class="guide-control">{g.name}. </b>}
                {g.about ?? ""} {g.dice ? `Dice: ${g.dice}.` : ""} Players' characters are called {g.characters}, and a whole story is a {g.campaign}.
              </p>
            ))}
          </section>
        )}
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
