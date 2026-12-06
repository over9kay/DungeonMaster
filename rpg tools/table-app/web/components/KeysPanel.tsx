import { useEffect, useRef } from "preact/hooks";

/** The small panel that says which keys do what. */
export function KeysPanel({ micOn, character = "character", onClose }: { micOn: boolean; /** What the game calls a player's character: "hero". */ character?: string; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const rows: [string, string][] = [
    ["Enter", "Sends everything that was typed or spoken to the GM."],
    ["Shift + Enter", "A new line in your box."],
    ["Tab", "Moves to the next player's box."],
    ["Esc", "Leaves the text box, so the talk keys work again. Also closes a picture or a panel."],
    ["Hold Space", `Talk for the whole table${micOn ? "" : " (switch the Mic on first)"}.`],
    ["Hold 1 to 6", `Talk as your ${character}: the number next to your name${micOn ? "" : " (switch the Mic on first)"}.`],
    ["← and →", "In a picture opened large: the one before and the one after."],
  ];
  return (
    <div class="voice-panel keys-panel" role="dialog" aria-label="Keys">
      <header>
        <h2>Keys</h2>
        <button type="button" class="btn btn-small" ref={closeButton} onClick={onClose}>
          Close
        </button>
      </header>
      <dl>
        {rows.map(([key, what]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
