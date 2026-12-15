import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { mainRoll } from "../../shared/dice.ts";
import type { ClientMsg, Hero, Lane, RollRequest } from "../../shared/protocol.ts";
import {
  paidRollCame,
  payable,
  withSheet,
  defaultDice,
  mainRequest,
  rollsFor,
  roundTookRolls,
  type DiceSettings,
} from "../dice.ts";
import type { UiState } from "../store.ts";
import { DiceButtons, DiceTrayBody } from "./DiceTray.tsx";

/**
 * A player's dice, in the lane's header: Roll makes the game's main roll at once with the lane's settings, and the
 * arrow opens a tray (beside the box) for what the game's pack offers: extra dice, a modifier, sheet values, other rolls.
 * Rolling is allowed while the GM is answering: the rolls wait and go with the next round.
 */
export function LaneDice({ lane, hero, state, send, dropped }: { lane: Lane; hero: Hero | null; state: UiState; send: (m: ClientMsg) => boolean; dropped: Set<string> }) {
  const dice = state.dice;
  const plain = dice ? defaultDice(mainRoll(dice)) : null;
  const [settings, setSettings] = useState<DiceSettings | null>(null);
  const [open, setOpen] = useState(false);
  /** The first value picked for an any-with-any pair ("Mind" before "Hunter"), by the row's place in the pack. */
  const [firsts, setFirsts] = useState<Record<number, string>>({});
  const waitingIds = rollsFor(state.pendingRolls, lane.id).filter((r) => r.sent === undefined).map((r) => r.id);
  const waitingKey = waitingIds.join(",");

  // The round was sent (this lane's rolls left, and not by its ✕): back to a plain roll.
  const before = useRef(waitingIds);
  useEffect(() => {
    if (roundTookRolls(before.current, waitingIds, dropped)) {
      setSettings(null);
      setFirsts({});
    }
    before.current = waitingIds;
  }, [waitingKey]);
  // A paid explode (Push the Limit) is off again only once a roll paid for from this lane is there: a roll the Table
  // refused (the GM busy, nothing to pay with) leaves the switch on. Every roll of the lane counts, sent or not.
  const laneRolls = rollsFor(state.pendingRolls, lane.id);
  const allKey = laneRolls.map((r) => r.id).join(",");
  const seen = useRef(laneRolls.map((r) => r.id));
  /** When a paid roll was last sent and has not come back yet: a second press does not pay twice. */
  const paying = useRef(0);
  useEffect(() => {
    if (paidRollCame(seen.current, laneRolls, lane.id)) {
      paying.current = 0;
      setSettings((s) => (s?.explode ? { ...s, explode: false } : s));
    }
    seen.current = laneRolls.map((r) => r.id);
  }, [allKey]);

  if (!dice || !plain) return null;
  const main = mainRoll(dice);
  // The sheet's penalties and a limit chosen from the sheet follow the sheet; a paid switch the sheet cannot pay is off.
  const now = payable(withSheet(settings ?? plain, main, hero), main, hero);
  const trackerName = (id: string) => state.blankTrackers.find((t) => t.id === id)?.name;
  const roll = (request: RollRequest) => {
    const paid = !!request.explode && main.engine === "pool" && !!main.explode?.pays;
    // A paid roll on its way: another press waits for it (or for a few seconds, if the Table refused it).
    if (paid && Date.now() - paying.current < 3000) return;
    if (!send({ type: "roll", laneId: lane.id, request })) return;
    if (paid) paying.current = Date.now();
    setOpen(false);
  };
  return (
    <>
      <DiceButtons dice={dice} lane={lane} settings={now} open={open} onRoll={() => roll(mainRequest(now, main))} onToggle={() => setOpen(!open)} />
      {open && (
        <TrayBeside onClose={() => setOpen(false)}>
          <DiceTrayBody
            dice={dice}
            lane={lane}
            hero={hero}
            settings={now}
            firsts={firsts}
            change={(to) => setSettings((s) => to(withSheet(s ?? plain, main, hero)))}
            setFirst={(index, name) =>
              setFirsts((f) => {
                const next = { ...f };
                if (name === null) delete next[index];
                else next[index] = name;
                return next;
              })
            }
            roll={roll}
            trackerName={trackerName}
          />
        </TrayBeside>
      )}
    </>
  );
}

/** Below this width the players sit above the story (styles.css): there the tray opens inside the box, as it always did. */
const NARROW = "(max-width: 60rem)";
const TRAY_OPENS = "table-tray-opens";

/**
 * Where an open tray stands: beside its player's box, over the story, so that the boxes below it stay where they
 * are. It starts level with the box and moves up where the window's foot would cut it off. In a narrow window, where
 * nothing is beside the boxes, it opens inside the box. Esc, or a click anywhere outside the box and the tray, closes it.
 */
function TrayBeside({ children, onClose }: { children: ComponentChildren; onClose: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const [beside, setBeside] = useState(() => !window.matchMedia(NARROW).matches);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const narrow = window.matchMedia(NARROW).matches;
      setBeside(!narrow);
      const pop = el.current;
      const lane = pop?.closest(".lane");
      if (narrow || !pop || !lane) return setAt(null);
      const box = lane.getBoundingClientRect();
      const left = Math.max(8, Math.min(box.right + 6, window.innerWidth - pop.offsetWidth - 8));
      const top = Math.max(8, Math.min(box.top, window.innerHeight - pop.offsetHeight - 8));
      setAt((old) => (old && old.left === left && old.top === top ? old : { left, top }));
    };
    place();
    const watcher = new ResizeObserver(place);
    if (el.current) watcher.observe(el.current);
    window.addEventListener("resize", place);
    // The list of boxes scrolls, and the tray goes with its box.
    window.addEventListener("scroll", place, true);
    return () => {
      watcher.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, []);
  useEffect(() => {
    // One tray at a time: a tray that opens (also from the keyboard, which presses nothing) closes the others.
    const mine = {};
    const onOther = (e: Event) => (e as CustomEvent).detail !== mine && onClose();
    window.dispatchEvent(new CustomEvent(TRAY_OPENS, { detail: mine }));
    window.addEventListener(TRAY_OPENS, onOther);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onPress = (e: PointerEvent) => {
      const lane = el.current?.closest(".lane");
      if (e.target instanceof Node && !el.current?.contains(e.target) && !lane?.contains(e.target)) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPress, true);
    return () => {
      window.removeEventListener(TRAY_OPENS, onOther);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPress, true);
    };
  }, []);
  return (
    <div class={`tray-place ${beside ? "is-beside" : ""}`} ref={el} style={beside && at ? { left: `${at.left}px`, top: `${at.top}px` } : beside ? { visibility: "hidden" } : undefined}>
      {children}
    </div>
  );
}
