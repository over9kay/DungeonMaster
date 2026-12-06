import { useEffect, useRef } from "preact/hooks";
import type { ClientMsg } from "../../shared/protocol.ts";
import { gameWords } from "../words.ts";
import { heroForLane, penaltyText, shownPenalties, signed, writtenSheet } from "../sheet.ts";
import { closeSheet, type UiState } from "../store.ts";
import { SheetTracker } from "./Trackers.tsx";

type SetState = (update: (s: UiState) => UiState) => void;

export function SheetModal({ state, setState, send }: { state: UiState; setState: SetState; send: (m: ClientMsg) => boolean }) {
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
  const penalties = shownPenalties(hero?.penalties);

  return (
    <div class="modal-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={`Character sheet: ${lane.label}`}>
        <button type="button" class="sheet-close btn btn-small" ref={closeButton} onClick={close}>
          Close
        </button>
        {!hero && (
          <>
            <h2>{lane.label}</h2>
            <p class="sheet-none">No {gameWords(state).character} yet. The GM will create one with you.</p>
          </>
        )}
        {hero && (
          <>
            <h2>{hero.title}</h2>
            {hero.description && <p class="sheet-desc">{hero.description}</p>}
            {hero.player && <p class="sheet-player">played by {hero.player}</p>}
            {hero.plain ? (
              <pre class="sheet-raw">{writtenSheet(hero)}</pre>
            ) : (
              <>
                {hero.trackers.length > 0 && (
                  <div class="sheet-vitals">
                    {hero.trackers.map((t) => (
                      <SheetTracker key={t.id} t={t} busy={state.busy} onChange={(change) => send({ type: "tracker", laneId: lane.id, tracker: t.id, change })} />
                    ))}
                  </div>
                )}
                {penalties.length > 0 && (
                  <p class="sheet-penalties">
                    {penalties.map((p) => (
                      <span class="chip" key={p.name} title="From the boxes filled">
                        {penaltyText(p)}
                      </span>
                    ))}
                  </p>
                )}
                <div class="sheet-grid">
                  {hero.ratings.map((group) => (
                    <section key={group.id}>
                      <h3>{group.name}</h3>
                      <dl class="scores">
                        {group.values.map((v, i) => (
                          <div key={i}>
                            <dt>{v.name}</dt>
                            <dd>{group.show === "signed" ? signed(v.value) : v.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  ))}
                </div>
                <div class="sheet-lists">
                  {hero.lists.map((list) => (
                    <section key={list.name}>
                      <h3>{list.name}</h3>
                      <ul>
                        {list.items.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
                {hero.rest.length > 0 && (
                  <dl class="sheet-other">
                    {hero.rest.map((line, i) => (
                      <div key={i}>
                        <dt>{line.name}</dt>
                        <dd>{line.value}</dd>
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
