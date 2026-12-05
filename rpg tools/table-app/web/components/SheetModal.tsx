import { useEffect, useRef } from "preact/hooks";
import { heroForLane, toSheetView } from "../sheet.ts";
import { closeSheet, type UiState } from "../store.ts";

type SetState = (update: (s: UiState) => UiState) => void;

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function SheetModal({ state, setState }: { state: UiState; setState: SetState }) {
  const lane = state.lanes.find((l) => l.id === state.openSheet);
  const close = () => setState(closeSheet);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!lane) return null;
  // Reads from the live party, so an open sheet follows the GM's changes.
  const hero = heroForLane(lane, state.party);
  const view = hero ? toSheetView(hero) : null;

  return (
    <div class="modal-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={`Character sheet: ${lane.label}`}>
        <button type="button" class="sheet-close btn btn-small" ref={closeButton} onClick={close}>
          Close
        </button>
        {!view && (
          <>
            <h2>{lane.label}</h2>
            <p class="sheet-none">No hero yet. The GM will create one with you.</p>
          </>
        )}
        {view && (
          <>
            <h2>{view.title}</h2>
            {view.player && <p class="sheet-player">played by {view.player}</p>}
            {view.rawFallback !== null ? (
              <pre class="sheet-raw">{view.rawFallback}</pre>
            ) : (
              <>
                <div class="sheet-vitals">
                  <div class="vital">
                    <span>Lifeblood</span>
                    <b>{view.lifeblood ? `${view.lifeblood.current} / ${view.lifeblood.max}` : "–"}</b>
                  </div>
                  <div class="vital">
                    <span>Hero Points</span>
                    <b>{view.heroPoints ? `${view.heroPoints.current} / ${view.heroPoints.max}` : "–"}</b>
                  </div>
                </div>
                <div class="sheet-grid">
                  {(
                    [
                      ["Attributes", view.attributes],
                      ["Combat", view.combat],
                      ["Careers", view.careers],
                    ] as const
                  ).map(
                    ([name, rows]) =>
                      rows.length > 0 && (
                        <section key={name}>
                          <h3>{name}</h3>
                          <dl class="scores">
                            {rows.map(([label, value]) => (
                              <div key={label}>
                                <dt>{label}</dt>
                                <dd>{name === "Careers" ? value : signed(value)}</dd>
                              </div>
                            ))}
                          </dl>
                        </section>
                      ),
                  )}
                </div>
                <div class="sheet-lists">
                  {view.lists.map(([name, items]) => (
                    <section key={name}>
                      <h3>{name}</h3>
                      <ul>
                        {items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
                {view.other.length > 0 && (
                  <dl class="sheet-other">
                    {view.other.map(([name, value]) => (
                      <div key={name}>
                        <dt>{name}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
