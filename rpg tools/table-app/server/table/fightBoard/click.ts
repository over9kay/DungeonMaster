// The players' clicks on the board.
import { tickedText, withTick, awaitsScores, counterRange, same, sameOn, tagKindOf, trackOf, type Board, type FightClick, type SceneDef, type TagOn } from "../../../shared/scene.ts";
import type { Untold } from "../untold.ts";
import { MAX_ZONE, lower, isInt, str, clone } from "./board.ts";
import { storedHero, ownerName, aKind, setTag } from "./tags.ts";
import { advanceTurn, nextPass, newRound } from "./turns.ts";

const NOT_A_CLICK = "Not a click.";

/** A click on the screen. Returns the new board and what to tell the GM, or why not. */
export function applyClick(s: SceneDef, board: Board, click: FightClick, names: string[]): { ok: true; board: Board; untold: Untold[] } | { ok: false; error: string } {
  const b = clone(board);
  const c: any = click;
  const bad = { ok: false as const, error: NOT_A_CLICK };
  if (!c || typeof c !== "object") return bad;
  if (c.op === "tag" || c.op === "tagCount") {
    const kind = typeof c.kind === "string" ? tagKindOf(s, c.kind) : undefined;
    const t = c.target;
    if (!kind || !t || typeof t !== "object") return bad;
    let on: TagOn | undefined;
    if (typeof t.fighter === "string") on = b.fight?.who.some((f) => f.id === t.fighter) && kind.owners.includes("fighter") ? { fighter: t.fighter } : undefined;
    else if (typeof t.hero === "string") {
      const hero = names.find((n) => same(n, t.hero)) ?? (c.op === "tag" && c.on === false ? storedHero(b, t.hero) : undefined);
      on = hero && kind.owners.includes("fighter") ? { hero } : undefined;
    } else if (typeof t.zone === "string") {
      const zone = str(t.zone, MAX_ZONE);
      if (!zone || !kind.owners.includes("zone")) return bad;
      on = { zone };
    } else if (t.scene === true) {
      if (!kind.owners.includes("scene")) return bad;
      on = null;
    } else return bad;
    if (on === undefined) return { ok: false, error: "That fighter is not on the screen." };
    const where = on === null ? "scene" : "zone" in on ? `zone ${on.zone}` : null;
    if (c.op === "tagCount") {
      if ((c.delta !== 1 && c.delta !== -1) || !kind.counts) return bad;
      if (c.delta === 1 && kind.gmGives) return { ok: false, error: `Only the Game Master gives ${aKind(kind)}.` };
      const text = str(c.text, kind.length);
      // A tag the players cannot see cannot be clicked.
      const tag = text ? b.tags.find((x) => x.kind === kind.id && !x.hidden && sameOn(x.on, on!) && same(x.text, text)) : undefined;
      if (!tag) return { ok: false, error: "That is not on the screen any more." };
      const from = tag.count ?? 0;
      const to = Math.max(0, Math.min(kind.counts.max, from + c.delta));
      if (to) tag.count = to;
      else if (kind.counts.gone) b.tags = b.tags.filter((x) => x !== tag);
      else delete tag.count;
      const label = `${tag.text} (${where ?? ownerName(b, on)}) ${kind.counts.name}`;
      return { ok: true, board: b, untold: from === to ? [] : [{ key: `tagcount:${kind.id}:${JSON.stringify(on)}:${lower(tag.text)}`, label, from: String(from), to: String(to), kind: "change" }] };
    }
    if (typeof c.on !== "boolean") return bad;
    if (c.on && kind.gmGives) return { ok: false, error: `Only the Game Master gives ${aKind(kind)}.` };
    // The players cannot touch what is kept from them, and nothing they do tells them it is there.
    const r = setTag(b, kind, on, c.text, c.on, {}, true);
    if ("error" in r) return { ok: false, error: r.error };
    if (!r.changed) return { ok: true, board: b, untold: [] };
    // A state of a fighter reads as "Bear is now stunned"; anything else is named with its kind.
    const plain = kind.owners.length === 1 && !kind.counts;
    const untold: Untold = plain
      ? { key: `cond:${r.name}:${lower(r.text)}`, label: r.name, from: c.on ? "off" : "on", to: c.on ? "on" : "off", kind: "condition" }
      : { key: `tag:${kind.id}:${JSON.stringify(on)}:${lower(r.text)}`, label: `${kind.name} "${r.text}" (${where ?? r.name})`, from: c.on ? "off" : "on", to: c.on ? "on" : "off", kind: "change" };
    return { ok: true, board: b, untold: [untold] };
  }
  if (c.op === "counter") {
    const def = (s.counters ?? []).find((d) => d.id === c.id);
    if (!def || def.gmKept || (c.delta !== 1 && c.delta !== -1)) return bad;
    const r = counterRange(def);
    const from = b.counters[def.id] ?? r.start;
    const to = Math.max(r.min, Math.min(r.max, from + c.delta));
    b.counters[def.id] = to;
    return { ok: true, board: b, untold: from === to ? [] : [{ key: `counter:${def.id}`, label: def.name, from: String(from), to: String(to), kind: "change" }] };
  }
  const fight = b.fight;
  const title = lower(s.words.title);
  // These are shown to the players, so they never name the GM's tools.
  if (!fight) return { ok: false, error: `There is no ${title} on screen.` };
  if (c.op === "nextTurn") {
    const before = { turn: fight.turn, round: fight.round };
    if (advanceTurn(s, fight)) return { ok: false, error: "The GM has not set an order of action yet." };
    const untold: Untold[] = [{ key: "turn", label: "Turn", from: before.turn ?? "nobody", to: fight.turn ?? "nobody", kind: "change" }];
    if (fight.round !== before.round) untold.push({ key: "round", label: "Round", from: String(before.round), to: String(fight.round), kind: "change" });
    return { ok: true, board: b, untold: untold.filter((u) => u.from !== u.to) };
  }
  if (c.op === "nextPass" || c.op === "newRound") {
    const before = { turn: fight.turn, round: fight.round, pass: fight.pass ?? 1 };
    if (s.order.kind !== "score") return bad;
    // A round that has just begun waits for its scores; it is not begun twice.
    if (c.op === "newRound" && awaitsScores(fight)) return { ok: false, error: `The GM has not given this round's ${s.order.name} yet.` };
    if (c.op === "nextPass" ? nextPass(s, fight) : newRound(s, fight)) return { ok: false, error: "The GM has not set an order of action yet." };
    const untold: Untold[] = [];
    if (fight.round !== before.round) untold.push({ key: "round", label: "Round", from: String(before.round), to: String(fight.round), kind: "change" });
    untold.push({ key: "pass", label: "Pass", from: String(before.pass), to: String(fight.pass ?? 1), kind: "change" });
    untold.push({ key: "turn", label: "Turn", from: before.turn ?? "nobody", to: fight.turn ?? "nobody", kind: "change" });
    return { ok: true, board: b, untold: untold.filter((u) => u.from !== u.to) };
  }
  if (c.op === "score") {
    if (s.order.kind !== "score" || (c.delta !== 1 && c.delta !== -1)) return bad;
    const entry = typeof c.name === "string" ? fight.scores?.find((x) => same(x.name, c.name)) : undefined;
    if (!entry) return { ok: false, error: "That name is not in the order any more." };
    const from = entry.score;
    entry.score = Math.max(0, Math.min(s.order.max, from + c.delta));
    return { ok: true, board: b, untold: from === entry.score ? [] : [{ key: `score:${lower(entry.name)}`, label: `${entry.name} ${s.order.name}`, from: String(from), to: String(entry.score), kind: "change" }] };
  }
  if (c.op === "track") {
    if (c.delta !== 1 && c.delta !== -1) return bad;
    const f = fight.who.find((x) => x.id === c.id);
    if (!f) return { ok: false, error: `That ${s.words.one} is not in the ${title} any more.` };
    const def = typeof c.track === "string" ? trackOf(s, c.track) : undefined;
    const v = def ? f.tracks[def.id] : undefined;
    if (!def || !v) return bad;
    if ((def.kind === "ticked") !== (c.box !== undefined)) return bad;
    if (def.kind === "ticked" && !isInt(c.box, 0, v.max - 1)) return bad;
    const show = (n: number) => (def.kind === "count" ? String(n) : def.kind === "ticked" ? tickedText(def, { current: n, max: v.max }) : `${n}/${v.max}`);
    const from = show(v.current);
    v.current = def.kind === "ticked" ? withTick(v, c.box!, c.delta === 1) : Math.max(0, Math.min(v.max, v.current + c.delta));
    const to = show(v.current);
    const label = def.kind === "count" ? `${f.name} standing` : `${f.name} ${def.name}`;
    return { ok: true, board: b, untold: from === to ? [] : [{ key: `foe:${f.id}:${def.id}`, label, from, to, kind: "change" }] };
  }
  return bad;
}
