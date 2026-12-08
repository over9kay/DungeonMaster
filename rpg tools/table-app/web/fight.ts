// The fight overview on screen, as the game's pack describes it (shared\scene.ts). Pure logic, no DOM.
import { awaitsScores, isDown as fighterDown, same, scoreOrder, tagsOn, tickedText, trackOf, type Board, type Fight, type Fighter, type ScenePage, type Tag, type TagKindDef } from "../shared/scene.ts";

export { same };

/** A hero's tags of one kind (they live outside the fight); the name is matched ignoring case. */
export function tagsOf(board: Board | null, heroName: string | null, kindId: string): Tag[] {
  if (!board || !heroName) return [];
  return tagsOn(board, { hero: heroName }, kindId);
}

/** True while a fight is on and it is this fighter's turn (ignoring case). */
export function isTurnOf(board: Board | null, name: string | null): boolean {
  const turn = board?.fight?.turn;
  return !!turn && !!name && same(turn, name);
}

/** The zone a hero or companion stands in during a fight, or "". */
export function zoneOf(board: Board | null, name: string | null): string {
  const zones = board?.fight?.zones;
  if (!zones || !name) return "";
  const key = Object.keys(zones).find((k) => same(k, name));
  return key ? zones[key] : "";
}

/** "Bear's turn", "Goblins' turn", or "" when nobody's turn is set. */
export function turnText(turn: string | null): string {
  const name = turn?.trim() ?? "";
  if (!name) return "";
  return /s$/i.test(name) ? `${name}' turn` : `${name}'s turn`;
}

/** Out of the fight: nobody standing, nothing left, or every box full. */
export function isDown(scene: ScenePage, f: Fighter): boolean {
  return fighterDown(scene as never, f);
}

/** "Goblins · 4 of 5 left" / "Skull-Priest · LB 6/10" / "Goblins · down". */
export function foeLine(scene: ScenePage, f: Fighter): string {
  if (isDown(scene, f)) return `${f.name} · down`;
  const parts = Object.entries(f.tracks).map(([id, v]) => {
    const def = trackOf(scene as never, id);
    if (def?.kind === "count") return `${v.current} of ${v.max} left`;
    // Boxes ticked one by one are drawn as boxes beside the name, not said in it.
    if (def?.kind === "ticked") return "";
    return `${def?.short ?? def?.name ?? id} ${v.current}/${v.max}`;
  });
  return [f.name, ...parts.filter(Boolean)].join(" · ");
}

/** The words on a track's two buttons. */
export function stepTitles(scene: ScenePage, trackId: string): [string, string] {
  const def = trackOf(scene as never, trackId);
  if (def?.kind === "count") return ["One falls", "One more standing"];
  const name = def?.name ?? trackId;
  return [`${name} −1`, `${name} +1`];
}

/** The fight on one line, for a narrow window: "Fight · Round 2 · Bear's turn · Goblins 4/5 · Skull-Priest 6/10". */
export function stripText(scene: ScenePage, board: Board): string {
  const fight = board.fight;
  if (!fight) return "";
  const parts = [scene.words.title, `Round ${fight.round}`];
  const turn = turnText(fight.turn);
  if (turn) parts.push(turn);
  for (const f of fight.who) {
    const n = Object.entries(f.tracks)
      .map(([id, v]) => {
        const def = trackOf(scene as never, id);
        return def?.kind === "ticked" ? `${def.short ?? def.name} ${tickedText(def, v)}` : `${v.current}/${v.max}`;
      })
      .join(" ");
    parts.push(isDown(scene, f) ? `${f.name} down` : n ? `${f.name} ${n}` : f.name);
  }
  return parts.join(" · ");
}

/**
 * The heroes and companions whose tags of this kind the fight panel shows, because no player box does: every name
 * with tags that is not one of the lane heroes (ignoring case), or, for a kind the boxes do not show at all, every
 * name with tags and (during a fight) everyone of the party, so one can be given.
 */
export function tagsWithoutLane(board: Board | null, kind: TagKindDef, laneHeroes: (string | null)[], party: string[]): { name: string; tags: Tag[] }[] {
  const laned = laneHeroes.filter((n): n is string => !!n);
  const names: string[] = [];
  const add = (n: string) => {
    if (!names.some((x) => same(x, n))) names.push(n);
  };
  for (const t of board?.tags ?? []) if (t.kind === kind.id && t.on && "hero" in t.on) add(t.on.hero);
  if (!kind.onBox && !kind.gmGives && board?.fight) party.forEach(add);
  return names
    .filter((name) => !kind.onBox || !laned.some((n) => same(n, name)))
    .map((name) => ({ name, tags: tagsOf(board, name, kind.id) }));
}

/** The zones the scene knows: where someone stands or something lies. */
export function zonesOf(board: Board | null): string[] {
  const out: string[] = [];
  const add = (z: string | undefined) => {
    if (z && !out.some((x) => same(x, z))) out.push(z);
  };
  for (const f of board?.fight?.who ?? []) add(f.zone);
  for (const z of Object.values(board?.fight?.zones ?? {})) add(z);
  for (const t of board?.tags ?? []) if (t.on && "zone" in t.on) add(t.on.zone);
  return out;
}

export interface NextStep {
  op: "nextTurn" | "nextPass" | "newRound";
  label: string;
  disabled: boolean;
  title: string;
}

/**
 * The button that moves the fight on. It is off until the GM has set an order of action, and while the GM is
 * answering. By score it becomes "Next pass" when everyone has acted, and "New round" when nobody is above zero.
 */
export function nextStep(scene: ScenePage, fight: Fight, busy: boolean): NextStep {
  const wait = "Wait until the GM has finished";
  if (scene.order.kind === "score") {
    const order = scoreOrder(fight);
    if (order.length === 0) return { op: "nextTurn", label: "Next turn ▸", disabled: true, title: "The GM has not set an order of action yet." };
    const left = order.filter((x) => x.score > 0 && !x.acted && !(fight.turn && same(fight.turn, x.name)));
    if (fight.turn !== null || left.length > 0) return { op: "nextTurn", label: "Next turn ▸", disabled: busy, title: busy ? wait : "Pass the turn to the next highest score" };
    const drop = scene.order.drop;
    if (order.some((x) => x.score > drop)) return { op: "nextPass", label: "Next pass ▸", disabled: busy, title: busy ? wait : `Everyone has acted: all scores drop by ${drop}` };
    if (awaitsScores(fight)) return { op: "newRound", label: "New round ▸", disabled: true, title: `A new round: the GM gives everyone's ${scene.order.name}` };
    return { op: "newRound", label: "New round ▸", disabled: busy, title: busy ? wait : "Nobody is above zero: a new round begins" };
  }
  if (fight.order.length === 0) return { op: "nextTurn", label: "Next turn ▸", disabled: true, title: "The GM has not set an order of action yet." };
  if (busy) return { op: "nextTurn", label: "Next turn ▸", disabled: true, title: wait };
  return { op: "nextTurn", label: "Next turn ▸", disabled: false, title: "Pass the turn to the next in order" };
}

const an = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");
/** "a condition", "an aspect". */
export const aTag = (kind: TagKindDef): string => `${an(kind.name)} ${kind.name.toLowerCase()}`;
/** "Conditions". */
export const tagsTitle = (kind: TagKindDef): string => kind.plural.charAt(0).toUpperCase() + kind.plural.slice(1);

/** The heading of a fight: "Fight · Round 2", and for a game that counts passes, "· Pass 1" too. */
export function fightHeading(scene: ScenePage, fight: Fight): string {
  const pass = scene.order.kind === "score" ? ` · Pass ${fight.pass ?? 1}` : "";
  return `${scene.words.title} · Round ${fight.round}${pass}`;
}

/** Which tab the pictures column shows while a fight is on: the fight, or the map and pictures. */
export type SideTab = "fight" | "map";
export interface SideView {
  tab: SideTab;
  /** A picture came in while the fight tab was open, so the map tab is marked "new". */
  unseen: boolean;
  fightOn: boolean;
  /** The newest picture's id when last looked, to see a new one come in. */
  newest: string | null;
}
export const SIDE_START: SideView = { tab: "fight", unseen: false, fightOn: false, newest: null };

/**
 * The column after a change at the table. A fight that starts opens on the fight tab. A picture that comes in while
 * the fight tab is open marks the map tab "new" rather than taking the fight away. Outside a fight there are no tabs.
 */
export function nextSideView(view: SideView, fightOn: boolean, newest: string | null): SideView {
  if (!fightOn) return view.fightOn || view.unseen || view.newest !== newest ? { ...view, fightOn: false, unseen: false, newest } : view;
  if (!view.fightOn) return { tab: "fight", unseen: false, fightOn: true, newest };
  if (newest === view.newest) return view;
  return { ...view, newest, unseen: newest !== null && (view.unseen || view.tab === "fight") };
}

/** A tab chosen by hand; opening the map clears its "new" mark. */
export function chooseSideTab(view: SideView, tab: SideTab): SideView {
  return { ...view, tab, unseen: tab === "map" ? false : view.unseen };
}
