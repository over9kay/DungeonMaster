import { useEffect, useRef } from "preact/hooks";

/**
 * "Go back to here" on a chat message, with its question. Going back undoes everything after
 * the message, so it is asked for twice; the safe answer has the focus.
 */
export function GoBack({ asking, players, busy, onAsk, onCancel, onGo }: { asking: boolean; players: boolean; busy: boolean; onAsk: () => void; onCancel: () => void; onGo: () => void }) {
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) stay.current?.focus();
  }, [asking]);
  if (!asking) {
    return (
      <button
        type="button"
        class="go-back"
        disabled={busy}
        title={busy ? "Wait until the GM has finished (or press Stop)" : players ? "Go back to just before this was sent: everything from here on is undone" : "Go back to this point: everything after it is undone"}
        onClick={onAsk}
      >
        ↶ Go back to here
      </button>
    );
  }
  return (
    <span class="go-back-ask" role="alertdialog" aria-label="Go back to this point?">
      {players ? "Go back to before this was sent? It and everything after it is undone." : "Go back to this point? Everything after it is undone."}
      <button type="button" class="btn btn-small btn-danger" disabled={busy} onClick={onGo}>
        Yes, go back
      </button>
      <button type="button" class="btn btn-small" ref={stay} onClick={onCancel}>
        No
      </button>
    </span>
  );
}
