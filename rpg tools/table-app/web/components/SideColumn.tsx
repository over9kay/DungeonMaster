import type { JSX } from "preact";
import { useRef, useState } from "preact/hooks";
import type { ClientMsg } from "../../shared/protocol.ts";
import { chooseSideTab, fightHeading, nextSideView, SIDE_START, type SideTab, type SideView } from "../fight.ts";
import type { HistoryEntry, UiState } from "../store.ts";
import { gameWords } from "../words.ts";
import { FightPanel } from "./FightPanel.tsx";
import { PicturePanel } from "./PicturePanel.tsx";

type Send = (msg: ClientMsg) => boolean;

/**
 * The column right of the story. Outside a fight it is the map and pictures (with any lasting tags above them).
 * While a fight is on it has two tabs, so the fight gets the whole height: the fight, and the map and pictures.
 */
export function SideColumn({ state, send, history, shown, onChoose, onZoom }: { state: UiState; send: Send; history: HistoryEntry[]; shown: HistoryEntry | null; onChoose: (id: string | null) => void; onZoom: (id: string) => void }): JSX.Element {
  const scene = state.sceneDef;
  const fight = scene && state.board?.fight;
  const view = useRef<SideView>(SIDE_START);
  const [, redraw] = useState(0);
  view.current = nextSideView(view.current, !!fight, history.at(-1)?.id ?? null);
  const pick = (tab: SideTab) => {
    view.current = chooseSideTab(view.current, tab);
    redraw((n) => n + 1);
  };
  const pictures = <PicturePanel character={gameWords(state).character} history={history} shown={shown} onChoose={onChoose} onZoom={onZoom} />;
  const count = history.length > 0 && <span class="count">{history.length}</span>;

  if (!scene || !fight) {
    return (
      <aside class="side">
        <FightPanel state={state} send={send} />
        <h2>Map &amp; pictures {count}</h2>
        {pictures}
      </aside>
    );
  }
  const { tab, unseen } = view.current;
  // Arrow keys move between the two tabs, as in any tab list.
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const other: SideTab = tab === "fight" ? "map" : "fight";
    pick(other);
    (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`#side-tab-${other}`)?.focus();
  };
  return (
    <aside class="side has-tabs">
      <div class="side-tabs" role="tablist" aria-label="Fight or map" onKeyDown={onKey}>
        <button type="button" role="tab" id="side-tab-fight" class={`side-tab${tab === "fight" ? " is-on" : ""}`} aria-selected={tab === "fight"} aria-controls="side-panel-fight" tabIndex={tab === "fight" ? 0 : -1} onClick={() => pick("fight")}>
          {fightHeading(scene, fight)}
        </button>
        <button type="button" role="tab" id="side-tab-map" class={`side-tab${tab === "map" ? " is-on" : ""}`} aria-selected={tab === "map"} aria-controls="side-panel-map" tabIndex={tab === "map" ? 0 : -1} onClick={() => pick("map")} title={unseen ? "A new map or picture came in" : "Map & pictures"}>
          Map {unseen ? <span class="side-tab-new">new</span> : count}
        </button>
      </div>
      <div class="side-tabpanel is-fight" role="tabpanel" id="side-panel-fight" aria-labelledby="side-tab-fight" hidden={tab !== "fight"}>
        <FightPanel state={state} send={send} />
      </div>
      <div class="side-tabpanel" role="tabpanel" id="side-panel-map" aria-labelledby="side-tab-map" hidden={tab !== "map"}>
        {pictures}
      </div>
    </aside>
  );
}
