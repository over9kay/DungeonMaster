// The board in words, for what the Game Master is told.
import { tickedText, awaitsScores, counterRange, isDown, same, scoreOrder, tagKindOf, trackOf, type Board, type Fighter, type SceneDef, type Tag } from "../../../shared/scene.ts";
import { lower } from "./board.ts";
import { type PartyWords, HERO_WORDS, capital } from "./words.ts";

/** "Off Balance ×1"; where several kinds of tag can lie in the same place, all but the first are named: "Off Balance [boost] ×1". */
const tagTextOf = (s: SceneDef) => (t: Tag) => {
  const place = t.on === null ? "scene" : "zone" in t.on ? "zone" : "fighter";
  const first = s.tags.find((k) => k.owners.includes(place));
  const kind = first && first.id !== t.kind ? tagKindOf(s, t.kind) : undefined;
  return `${t.text}${kind ? ` [${lower(kind.name)}]` : ""}${t.count ? ` ×${t.count}` : ""}${t.hidden ? " (hidden)" : ""}`;
};

function fighterText(s: SceneDef, board: Board, f: Fighter): string {
  const tags = board.tags.filter((t) => t.on && "fighter" in t.on && t.on.fighter === f.id);
  const cond = tags.length ? ` (${tags.map(tagTextOf(s)).join(", ")})` : "";
  const notes = [f.side === "ally" ? "ally" : f.side === "owned" ? `${f.owner ?? "a player"}'s` : "", f.zone ? `in ${f.zone}` : ""].filter(Boolean);
  const name = notes.length ? `${f.name} [${notes.join(", ")}]` : f.name;
  if (isDown(s, f)) return `${name} down${cond}`;
  const tracks = Object.entries(f.tracks).map(([trackId, v]) => {
    const def = trackOf(s, trackId)!;
    if (def.kind === "ticked") return `${def.name} ${tickedText(def, v)}`;
    return def.kind === "count" ? `${v.current} of ${v.max} standing` : `${def.name} ${v.current}/${v.max}`;
  });
  return `${name}${tracks.length ? ` ${tracks.join(", ")}` : ""}${cond}`;
}

/** The heroes and companions with a tag or a zone: "Wolf Poisoned", "Bear [in Roof] Stunned, Prone". */
function heroParts(s: SceneDef, board: Board): string[] {
  const names: string[] = [];
  for (const t of board.tags) if (t.on && "hero" in t.on && !names.some((n) => same(n, (t.on as { hero: string }).hero))) names.push(t.on.hero);
  for (const n of Object.keys(board.fight?.zones ?? {})) if (!names.some((x) => same(x, n))) names.push(n);
  return names.map((name) => {
    const tags = board.tags.filter((t) => t.on && "hero" in t.on && same(t.on.hero, name));
    const zoneKey = Object.keys(board.fight?.zones ?? {}).find((k) => same(k, name));
    const zone = zoneKey ? ` [in ${board.fight!.zones![zoneKey]}]` : "";
    return `${name}${zone}${tags.length ? ` ${tags.map(tagTextOf(s)).join(", ")}` : ""}`;
  });
}

/** What lies on the scene and its zones, and the counters that are not where they start. */
function sceneParts(s: SceneDef, board: Board, all = true): string[] {
  const out: string[] = [];
  const scene = board.tags.filter((t) => t.on === null);
  const tagText = tagTextOf(s);
  if (scene.length) out.push(`Scene: ${scene.map(tagText).join(", ")}`);
  const zones: string[] = [];
  for (const t of board.tags) if (t.on && "zone" in t.on && !zones.some((z) => same(z, (t.on as { zone: string }).zone))) zones.push(t.on.zone);
  for (const zone of zones) out.push(`Zone ${zone}: ${board.tags.filter((t) => t.on && "zone" in t.on && same(t.on.zone, zone)).map(tagText).join(", ")}`);
  for (const c of s.counters ?? []) {
    const r = counterRange(c);
    const v = board.counters[c.id] ?? r.start;
    if (v === r.start && !(all && c.gmKept)) continue;
    out.push(`${c.name} ${v}${c.gmKept ? (board.revealed?.includes(c.id) ? " (shown to the players)" : " (kept from the players)") : ""}`);
  }
  return out;
}

/** What stays on screen outside a fight, "Wolf Poisoned; Bear Stunned, Prone"; null when there is nothing. */
export function describeStaying(s: SceneDef, board: Board): string | null {
  const quiet = { ...board, fight: null };
  const parts = [...heroParts(s, quiet), ...sceneParts(s, quiet, false)];
  return parts.length ? parts.join("; ") : null;
}

/** The whole board in a few plain sentences, for the GM. */
export function describeBoard(s: SceneDef, board: Board, party: PartyWords = HERO_WORDS): string {
  const heroes = heroParts(s, board);
  const heroText = heroes.length ? ` ${capital(party.characters)}: ${heroes.join("; ")}.` : "";
  const sceneText = sceneParts(s, board, !!board.fight)
    .map((p) => ` ${p}.`)
    .join("");
  const f = board.fight;
  const title = s.words.title;
  if (!f) return `No ${lower(title)} on screen.${heroText}${sceneText}`;
  const pass = s.order.kind === "score" ? `, pass ${f.pass ?? 1}` : "";
  const head = `${title}, round ${f.round}${pass}${f.turn ? `, turn: ${f.turn}` : ""}.`;
  let order = f.order.length ? ` Order: ${f.order.join(", ")}.` : "";
  if (s.order.kind === "score") {
    const drop = s.order.drop;
    const list = scoreOrder(f).map((x) => `${x.name} ${x.score}${x.first ? " (goes first)" : ""}${x.acted ? " (acted)" : ""}`);
    order = list.length ? ` ${s.order.name}: ${list.join(", ")}.` : ` No ${lower(s.order.name)} given yet.`;
    if (list.length && !f.turn) order += scoreOrder(f).some((x) => x.score > 0 && !x.acted) ? "" : awaitsScores(f) ? " A new round: give scores." : scoreOrder(f).some((x) => x.score > drop) ? " The pass is over: next_pass." : " The round is over: new_round, then scores.";
  }
  const who = f.who.length ? ` ${f.who.map((x) => fighterText(s, board, x)).join("; ")}.` : ` No ${s.words.many} left.`;
  return head + order + who + heroText + sceneText;
}
