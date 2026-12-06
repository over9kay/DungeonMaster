import { gameWords } from "../words.ts";
import type { JSX } from "preact";
import { useState } from "preact/hooks";
import type { ClientMsg, FightClick, Fighter } from "../../shared/protocol.ts";
import { boxLabel, counterRange, isTicked, kindName, scoreOrder, tagsOn, type Board, type ScenePage, type TagKindDef, type TagTarget } from "../../shared/scene.ts";
import { foeLine, isDown, nextStep, same, stepTitles, stripText, tagsWithoutLane, turnText, zoneOf, zonesOf } from "../fight.ts";
import { heroForLane } from "../sheet.ts";
import type { UiState } from "../store.ts";
import { BUSY_TITLE, TagEditor, pressed } from "./LaneStats.tsx";
import "../fight.css";

type Send = (m: ClientMsg) => boolean;
type Click = (c: FightClick) => void;

/** A TagEditor wired to one owner: a fighter, a hero, a zone or the scene. */
function Tags({ kind, board, target, busy, label, click }: { kind: TagKindDef; board: Board; target: TagTarget; busy: boolean; label: string; click: Click }) {
  const on = "scene" in target ? null : target;
  return (
    <TagEditor
      kind={kind}
      tags={tagsOn(board, on, kind.id)}
      busy={busy}
      label={label}
      onChange={(text, put) => click({ op: "tag", kind: kind.id, target, text, on: put })}
      onCount={kind.counts ? (text, delta) => click({ op: "tagCount", kind: kind.id, target, text, delta }) : undefined}
    />
  );
}

function FoeRow({ scene, board, foe, busy, click }: { scene: ScenePage; board: Board; foe: Fighter; busy: boolean; click: Click }) {
  const down = isDown(scene, foe);
  const title = (t: string) => (busy ? BUSY_TITLE : t);
  const tracks = Object.entries(foe.tracks);
  const side = foe.side === "ally" ? "ally" : foe.side === "owned" ? `${foe.owner ?? "a player"}'s` : "";
  const kinds = scene.tags.filter((k) => k.owners.includes("fighter"));
  const tags = kinds.map((kind) => <Tags key={kind.id} kind={kind} board={board} target={{ fighter: foe.id }} busy={busy} label={foe.name} click={click} />);
  return (
    <li class={`foe ${down ? "is-down" : ""}${side ? " is-ours" : ""}`}>
      <div class={tracks.length > 1 ? "foe-line is-many" : "foe-line"}>
        <span class="foe-name">
          {foeLine(scene, foe)}
          <em class="foe-kind">{kindName(scene as never, foe.kind)}</em>
          {side && <em class="foe-side">{side}</em>}
          {foe.zone && <em class="foe-zone">{foe.zone}</em>}
        </span>
        {tracks.map(([trackId, v]) => {
          const [minus, plus] = stepTitles(scene, trackId);
          const def = scene.tracks.find((t) => t.id === trackId);
          if (def?.kind === "ticked") {
            // Boxes ticked one by one: each is its own button, with its number on it.
            return (
              <span class="foe-steps foe-ticks" key={trackId}>
                <span class="foe-steps-name">{def.short ?? def.name}</span>
                <span class="fticks">
                  {Array.from({ length: v.max }, (_, box) => {
                    const on = isTicked(v, box);
                    const what = `${def.name} ${boxLabel(def, box)}`;
                    return (
                      <button type="button" class={`ftick ${on ? "is-on" : ""}`} key={box} disabled={busy} aria-pressed={on} title={title(on ? `Clear ${what}` : `Tick ${what}`)} aria-label={`${foe.name}: ${what}`} onClick={pressed(() => click({ op: "track", id: foe.id, track: trackId, delta: on ? -1 : 1, box }))}>
                        {boxLabel(def, box)}
                      </button>
                    );
                  })}
                </span>
              </span>
            );
          }
          return (
            // The server clamps too; greying out the end stops makes the limits visible.
            <span class="foe-steps" key={trackId}>
              {tracks.length > 1 && <span class="foe-steps-name">{def?.short ?? def?.name ?? trackId}</span>}
              <button type="button" class="fstep" disabled={busy || v.current <= 0} title={title(minus)} aria-label={`${foe.name}: ${minus}`} onClick={pressed(() => click({ op: "track", id: foe.id, track: trackId, delta: -1 }))}>
                −
              </button>
              <button type="button" class="fstep" disabled={busy || v.current >= v.max} title={title(plus)} aria-label={`${foe.name}: ${plus}`} onClick={pressed(() => click({ op: "track", id: foe.id, track: trackId, delta: 1 }))}>
                +
              </button>
            </span>
          );
        })}
      </div>
      {kinds.length > 1 ? <div class="foe-tags">{tags}</div> : tags}
    </li>
  );
}

/** The heroes and companions whose tags no player box shows, by kind. */
function othersOf(state: UiState, scene: ScenePage) {
  const laneHeroes = state.lanes.map((lane) => heroForLane(lane, state.party)?.name ?? null);
  // Tags the boxes do not show can be given to everyone who plays tonight.
  const party = laneHeroes.filter((n): n is string => !!n);
  const kinds = scene.tags.filter((k) => k.owners.includes("fighter"));
  const names: string[] = [];
  const rows = kinds.map((kind) => ({ kind, rows: tagsWithoutLane(state.board ?? null, kind, laneHeroes, party) }));
  for (const r of rows) for (const row of r.rows) if (!names.some((n) => same(n, row.name))) names.push(row.name);
  return names.map((name) => ({ name, kinds: rows.filter((r) => r.rows.some((x) => same(x.name, name))).map((r) => r.kind) }));
}

/**
 * Tags on companions, and on heroes whose player has no box tonight, with the same chips and ✕.
 * Hidden when there are none.
 */
function OthersConditions({ state, scene, send, tagged = false }: { state: UiState; scene: ScenePage; send: Send; tagged?: boolean }): JSX.Element | null {
  const board = state.board;
  // The closed strip of a narrow window shows only those who carry something.
  const others = othersOf(state, scene).filter((o) => !tagged || (board?.tags ?? []).some((t) => t.on !== null && "hero" in t.on && same(t.on.hero, o.name)));
  if (others.length === 0 || !board) return null;
  const click: Click = (c) => send({ type: "fightClick", click: c });
  return (
    <div class="fight-others">
      <h3>{gameWords(state).Characters} &amp; companions</h3>
      <ul>
        {others.map(({ name, kinds }) => (
          <li key={name}>
            <span class="fight-others-name">{name}</span>
            {kinds.map((kind) => (
              <Tags key={kind.id} kind={kind} board={board} target={{ hero: name }} busy={state.busy} label={name} click={click} />
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** True when the scene has something to show outside a fight: a tag on it or a zone, or a counter that has moved. */
function sceneHasSomething(scene: ScenePage, board: Board): boolean {
  if (board.tags.some((t) => t.on === null || "zone" in t.on)) return true;
  return (scene.counters ?? []).some((c) => board.counters[c.id] !== undefined && board.counters[c.id] !== counterRange(c).start);
}

/** What lies on the scene and its zones, and the scene's counters. During a fight tags can be added; outside one only what is there is shown. */
function ScenePart({ scene, board, busy, click }: { scene: ScenePage; board: Board; busy: boolean; click: Click }): JSX.Element | null {
  const inFight = !!board.fight;
  const there = (k: TagKindDef, on: { zone: string } | null) => (inFight && !k.gmGives) || tagsOn(board, on, k.id).length > 0;
  const sceneKinds = scene.tags.filter((k) => k.owners.includes("scene") && there(k, null));
  const zoneKinds = scene.tags.filter((k) => k.owners.includes("zone"));
  const zones = zonesOf(board)
    .map((zone) => ({ zone, kinds: zoneKinds.filter((k) => there(k, { zone })) }))
    .filter((z) => z.kinds.length > 0);
  const counters = (scene.counters ?? []).filter((c) => board.counters[c.id] !== undefined && (inFight || board.counters[c.id] !== counterRange(c).start));
  if (sceneKinds.length === 0 && zones.length === 0 && counters.length === 0) return null;
  return (
    <div class="fight-scene">
      {counters.length > 0 && (
        <ul class="fight-counters">
          {counters.map((c) => {
            const v = board.counters[c.id];
            const r = counterRange(c);
            return (
              <li key={c.id}>
                <span class="fight-counter-name">{c.name}</span>
                {!c.gmKept && (
                  <button type="button" class="fstep" disabled={busy || v <= r.min} title={busy ? BUSY_TITLE : `${c.name} −1`} aria-label={`${c.name} −1`} onClick={pressed(() => click({ op: "counter", id: c.id, delta: -1 }))}>
                    −
                  </button>
                )}
                <span class="fight-counter-n">{v}</span>
                {!c.gmKept && (
                  <button type="button" class="fstep" disabled={busy || v >= r.max} title={busy ? BUSY_TITLE : `${c.name} +1`} aria-label={`${c.name} +1`} onClick={pressed(() => click({ op: "counter", id: c.id, delta: 1 }))}>
                    +
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {sceneKinds.length > 0 && (
        <div class="fight-zone">
          <h3>Scene</h3>
          {sceneKinds.map((kind) => (
            <Tags key={kind.id} kind={kind} board={board} target={{ scene: true }} busy={busy} label="the scene" click={click} />
          ))}
        </div>
      )}
      {zones.map(({ zone, kinds }) => (
        <div class="fight-zone" key={zone}>
          <h3>{zone}</h3>
          {kinds.map((kind) => (
            <Tags key={kind.id} kind={kind} board={board} target={{ zone }} busy={busy} label={zone} click={click} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** The order of action: a list of names, or everyone's score with [−]/[+], the highest first. */
function Order({ scene, board, busy, click }: { scene: ScenePage; board: Board; busy: boolean; click: Click }): JSX.Element | null {
  const fight = board.fight!;
  const zone = (name: string) => {
    const z = fight.who.find((f) => same(f.name, name))?.zone ?? zoneOf(board, name);
    return z ? <i class="fight-order-zone">{z}</i> : null;
  };
  const now = (name: string) => !!fight.turn && name.toLowerCase() === fight.turn.toLowerCase();
  if (scene.order.kind === "score") {
    const list = scoreOrder(fight);
    const max = scene.order.max;
    const what = scene.order.name;
    if (list.length === 0) return null;
    return (
      <ul class="fight-scores" aria-label={what}>
        {list.map((x) => (
          <li key={x.name} class={`${now(x.name) ? "is-now" : ""}${x.acted ? " is-acted" : ""}${x.score <= 0 ? " is-out" : ""}`.trim()}>
            <span class="fight-score-name">
              {x.name}
              {x.first && <em title="Goes first this round">first</em>}
              {zone(x.name)}
            </span>
            <button type="button" class="fstep" disabled={busy || x.score <= 0} title={busy ? BUSY_TITLE : `${what} −1`} aria-label={`${x.name}: ${what} −1`} onClick={pressed(() => click({ op: "score", name: x.name, delta: -1 }))}>
              −
            </button>
            <span class="fight-score-n">{x.score}</span>
            <button type="button" class="fstep" disabled={busy || x.score >= max} title={busy ? BUSY_TITLE : `${what} +1`} aria-label={`${x.name}: ${what} +1`} onClick={pressed(() => click({ op: "score", name: x.name, delta: 1 }))}>
              +
            </button>
          </li>
        ))}
      </ul>
    );
  }
  if (fight.order.length === 0) return null;
  return (
    <p class="fight-order">
      {fight.order.map((name, i) => (
        <span key={`${name}-${i}`} class={now(name) ? "is-now" : ""}>
          {name}
          {zone(name)}
        </span>
      ))}
    </p>
  );
}

/**
 * The fight overview at the top of the pictures column, while a fight is on. Outside a fight it still shows
 * what stays: tags on companions and heroes without a player box, on the scene and its zones, and the counters.
 */
export function FightPanel({ state, send }: { state: UiState; send: Send }): JSX.Element | null {
  const scene = state.sceneDef;
  const board = state.board;
  if (!scene || !board) return null;
  const fight = board.fight;
  const busy = state.busy;
  const click: Click = (c) => send({ type: "fightClick", click: c });
  if (!fight) {
    if (othersOf(state, scene).length === 0 && !sceneHasSomething(scene, board)) return null;
    return (
      <section class="fight-panel is-quiet" aria-label={scene.tags.length === 1 ? scene.tags[0].plural.charAt(0).toUpperCase() + scene.tags[0].plural.slice(1) : "The scene"}>
        <ScenePart scene={scene} board={board} busy={busy} click={click} />
        <OthersConditions state={state} scene={scene} send={send} />
      </section>
    );
  }
  const turn = turnText(fight.turn);
  const next = nextStep(scene, fight, busy);
  const title = scene.words.title;
  return (
    <section class={scene.sceneFirst ? "fight-panel is-tall" : "fight-panel"} aria-label={`The ${title.toLowerCase()}`}>
      <h2>
        {title} · Round {fight.round}
        {scene.order.kind === "score" && ` · Pass ${fight.pass ?? 1}`}
      </h2>
      <div class="fight-turn">
        <span class="fight-turn-text">{turn || "No turn set"}</span>
        <button type="button" class="btn btn-small" disabled={next.disabled} title={next.title} onClick={pressed(() => click({ op: next.op }))}>
          {next.label}
        </button>
      </div>
      <Order scene={scene} board={board} busy={busy} click={click} />
      {scene.sceneFirst && <ScenePart scene={scene} board={board} busy={busy} click={click} />}
      <ul class="foes">
        {fight.who.map((foe) => (
          <FoeRow key={foe.id} scene={scene} board={board} foe={foe} busy={busy} click={click} />
        ))}
      </ul>
      {!scene.sceneFirst && <ScenePart scene={scene} board={board} busy={busy} click={click} />}
      <OthersConditions state={state} scene={scene} send={send} />
    </section>
  );
}

/**
 * The fight on one line at the top of the story, for a narrow window where the pictures column is hidden. With
 * `send` it can be opened into the whole panel (the next-turn step, the opponents, the scene's tags); closed, it
 * still shows the tags no player box shows, so they can be cleared.
 */
export function FightStrip({ state, send }: { state: UiState; send?: Send }): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const scene = state.sceneDef;
  const board = state.board;
  if (!scene || !board) return null;
  if (!board.fight) {
    if (!send || (othersOf(state, scene).length === 0 && !sceneHasSomething(scene, board))) return null;
    return (
      <div class="fight-strip">
        <ScenePart scene={scene} board={board} busy={state.busy} click={(c) => send({ type: "fightClick", click: c })} />
        <OthersConditions state={state} scene={scene} send={send} />
      </div>
    );
  }
  const what = scene.words.title.toLowerCase();
  return (
    <div class={`fight-strip${open && send ? " is-open" : ""}`}>
      <div class="fight-strip-head">
        <div class="fight-strip-line" role="status">
          {stripText(scene, board)}
        </div>
        {send && (
          <button type="button" class="btn btn-small fight-strip-toggle" aria-expanded={open} title={open ? `Fold the ${what} away` : `Open the whole ${what}`} onClick={pressed(() => setOpen(!open))}>
            {open ? "Close ▴" : "Open ▾"}
          </button>
        )}
      </div>
      {send && (open ? <FightPanel state={state} send={send} /> : <OthersConditions state={state} scene={scene} send={send} tagged />)}
    </div>
  );
}
