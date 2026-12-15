// The Game Master's tools on the board: start_fight, update_fight and end_fight.
import { amountArg, withTick, awaitsScores, counterRange, kindOf, listWords, same, sameOn, startArg, trackOf, type Board, type Fight, type Fighter, type SceneDef, type Tag, type TagKindDef, type TagOn, type TrackDef } from "../../../shared/scene.ts";
import { type GmFightCall, MAX_FIGHTERS, MAX_NAME, MAX_ZONE, MAX_TAGS, lower, noFight, isInt, str, clone, orList, hasCount, slug, cleanTexts, withoutFight } from "./board.ts";
import { type PartyWords, HERO_WORDS, aWord } from "./words.ts";
import { findFighter, knownNames, unknownFighter, findWho, ownerName, setTag } from "./tags.ts";
import { cleanOrder, nextByScore, advanceTurn, nextPass, newRound, leaveOrder, fightOnly, quietWords } from "./turns.ts";

function makeFighters(s: SceneDef, board: Board, args: unknown, names: string[], party: PartyWords = HERO_WORDS): { who: Fighter[]; tags: Tag[] } | { error: string } {
  const w = s.words;
  if (!Array.isArray(args)) return { error: `${w.many} must be a list.` };
  const existing = board.fight?.who ?? [];
  const out: Fighter[] = [];
  const tags: Tag[] = [];
  const taken = [...existing];
  for (const a of args as any[]) {
    const base = str(a?.name, MAX_NAME);
    if (!base) return { error: `Each ${w.one} needs a name of at most ${MAX_NAME} letters.` };
    const kind = typeof a.kind === "string" ? kindOf(s, a.kind) : undefined;
    if (!kind) return { error: `${base}: kind must be ${orList(s.kinds.map((k) => k.id))}.` };
    const starts: { kind: TagKindDef; texts: string[] }[] = [];
    for (const tk of s.tags) {
      if (!tk.start || !tk.owners.includes("fighter")) continue;
      const texts = cleanTexts(a[tk.start] ?? [], tk);
      if (!texts) return { error: `${base}: ${tk.start} must be ${tk.length <= 24 ? "short words" : "short"} (at most ${tk.length} letters each).` };
      starts.push({ kind: tk, texts });
    }
    let name = base;
    for (let n = 2; taken.some((f) => same(f.name, name)); n++) name = `${base} ${n}`;
    let id = slug(base);
    const stem = id;
    for (let n = 2; taken.some((f) => f.id === id); n++) id = `${stem}-${n}`;
    const tracks: Fighter["tracks"] = {};
    for (const trackId of kind.tracks) {
      const def = trackOf(s, trackId)!;
      const v = a[startArg(def)];
      if (!isInt(v, 1, def.max)) {
        if (def.kind === "count") return { error: `${base} are ${kind.id}: give ${startArg(def)}, how many of them there are (1 to ${def.max}).` };
        return { error: `${base} ${hasCount(s, kind.id) ? "are" : "is a"} ${kind.id}: give ${startArg(def)} (1 to ${def.max}).` };
      }
      tracks[trackId] = def.kind === "boxes" || def.kind === "ticked" ? { current: 0, max: v } : { current: v, max: v };
    }
    const fighter: Fighter = { id, name, kind: kind.id, tracks };
    if (s.sides && a.side !== undefined && a.side !== "opponent") {
      if (a.side !== "ally" && a.side !== "owned") return { error: `${base}: side must be opponent, ally or owned.` };
      fighter.side = a.side;
      if (a.side === "owned") {
        const owner = typeof a.owner === "string" ? names.find((n) => same(n, a.owner)) : undefined;
        if (!owner) return { error: `${base}: an owned ${w.one} needs owner, the name of ${aWord(party.character)} or companion (${names.join(", ") || "none are known"}).` };
        fighter.owner = owner;
      }
    }
    if (s.zones && a.zone !== undefined) {
      const zone = str(a.zone, MAX_ZONE);
      if (!zone) return { error: `${base}: zone is a name of at most ${MAX_ZONE} letters.` };
      fighter.zone = zone;
    }
    out.push(fighter);
    taken.push(fighter);
    for (const st of starts) for (const text of st.texts) tags.push({ kind: st.kind.id, text, on: { fighter: id }, ...(st.kind.counts?.start !== undefined ? { count: st.kind.counts.start } : {}) });
  }
  if (taken.length > MAX_FIGHTERS) return { error: `At most ${MAX_FIGHTERS} ${w.many} fit on the screen.` };
  return { who: out, tags };
}

const TOO_MANY_TAGS = `That is more than fits on the screen (at most ${MAX_TAGS} texts on fighters and the scene together).`;

/** A GM tool call on the board. All or nothing: on any error nothing changes. */
export function applyGmFight(s: SceneDef, board: Board, call: GmFightCall, names: string[], party: PartyWords = HERO_WORDS): { ok: true; board: Board } | { ok: false; error: string } {
  let b = clone(board);
  const args: any = call?.args ?? {};
  const w = s.words;
  const l = listWords(s);
  const title = lower(w.title);
  const scored = s.order.kind === "score";
  if (call?.op === "end") {
    b = withoutFight(b);
    if (args[s.gm.clear] === true) b.tags = [];
    return { ok: true, board: b };
  }
  const errors: string[] = [];
  const list = (v: unknown) => (v === undefined ? [] : Array.isArray(v) ? v : (errors.push("Lists must be lists."), []));

  /** scores, score_changes and first, for start and update. */
  const scores = (fight: Fight) => {
    if (s.order.kind !== "score") return;
    const max = s.order.max;
    for (const x of list(args.scores)) {
      const asked = str(x?.who, MAX_NAME);
      // Only those in the scene have a score, under the name they are known by: a slip of the pen is not a new actor.
      const name = asked ? findWho(b, asked, names)?.name : undefined;
      if (!asked) errors.push(`Each score needs who, a name of at most ${MAX_NAME} letters.`);
      else if (!name) errors.push(`Nobody called "${asked}" is known. Known are: ${knownNames(b.fight, names)}.`);
      else if (!isInt(x.score, 0, max)) errors.push(`score is a whole number from 0 to ${max}.`);
      else {
        // Equal scores act as they were given: a score given again goes to the end.
        const rest = fight.scores!.filter((y) => !same(y.name, name));
        if (rest.length >= MAX_FIGHTERS) errors.push(`At most ${MAX_FIGHTERS} names fit in the order.`);
        else fight.scores = [...rest, { name, score: x.score }];
        delete fight.fresh;
      }
    }
    // Who has left the party is out of the order.
    fight.scores = fight.scores!.filter((y) => findWho(b, y.name, names));
    const known = (q: unknown) => (typeof q === "string" ? (findWho(b, q, names)?.name ?? q) : undefined);
    for (const x of list(args.score_changes)) {
      const who = known(x?.who);
      const entry = who ? fight.scores!.find((y) => same(y.name, who)) : undefined;
      if (entry && isInt(x.by, -max, max) && x.by !== 0) delete fight.fresh;
      if (!entry) errors.push(`"${String(x?.who ?? "")}" has no score yet; give it with scores.`);
      else if (!isInt(x.by, -max, max) || x.by === 0) errors.push(`by is a whole number from -${max} to ${max}, not 0.`);
      else entry.score = Math.max(0, Math.min(max, entry.score + x.by));
    }
    if (args.first !== undefined) {
      if (args.first === "" || args.first === null) fight.first = null;
      else {
        const who = known(args.first);
        const entry = who ? fight.scores!.find((y) => same(y.name, who)) : undefined;
        if (!entry) errors.push(`first: "${String(args.first)}" has no score yet; give it with scores.`);
        else fight.first = entry.name;
      }
    }
  };
  /** zones: where fighters stand. */
  const zones = (fight: Fight) => {
    if (!s.zones) return;
    for (const z of list(args.zones)) {
      const who = typeof z?.who === "string" ? findWho(b, z.who, names) : null;
      const zone = z?.zone === "" ? "" : str(z?.zone, MAX_ZONE);
      if (!who) errors.push(`Nobody called "${String(z?.who ?? "")}" is known. Known are: ${knownNames(b.fight, names)}.`);
      else if (zone === null) errors.push(`zone is a name of at most ${MAX_ZONE} letters, or "" for none.`);
      else if ("fighter" in who.on) {
        const f = fight.who.find((x) => x.id === (who.on as { fighter: string }).fighter)!;
        if (zone) f.zone = zone;
        else delete f.zone;
      } else {
        const all = { ...(fight.zones ?? {}) };
        for (const k of Object.keys(all)) if (same(k, who.name)) delete all[k];
        if (zone) all[who.name] = zone;
        if (Object.keys(all).length) fight.zones = all;
        else delete fight.zones;
      }
    }
  };
  const tags = () => {
    for (const kind of s.tags) {
      const onlyFighters = kind.owners.length === 1 && kind.owners[0] === "fighter";
      const target = (c: any): TagOn | undefined => {
        if (typeof c?.who === "string" && c.who.trim()) {
          const who = kind.owners.includes("fighter") ? findWho(b, c.who, names) : null;
          if (!who) errors.push(kind.owners.includes("fighter") ? `Nobody called "${c.who}" is known. Known are: ${knownNames(b.fight, names)}.` : `${kind.name}: these do not lie on a fighter.`);
          return who ? who.on : undefined;
        }
        if (onlyFighters) {
          errors.push(`Nobody called "${String(c?.who ?? "")}" is known. Known are: ${knownNames(b.fight, names)}.`);
          return undefined;
        }
        if (c?.zone !== undefined) {
          const zone = kind.owners.includes("zone") ? str(c.zone, MAX_ZONE) : null;
          if (!zone) errors.push(kind.owners.includes("zone") ? `zone is a name of at most ${MAX_ZONE} letters.` : `${kind.name}: these do not lie on a zone.`);
          return zone ? { zone } : undefined;
        }
        if (!kind.owners.includes("scene")) {
          errors.push(`${kind.name}: say who or which zone it is on.`);
          return undefined;
        }
        return null;
      };
      for (const [field, put] of [[kind.on, true], [kind.off, false]] as const) {
        for (const c of list(args[field])) {
          const on = target(c);
          if (on === undefined) continue;
          const r = setTag(b, kind, on, c?.[kind.text], put, put ? { count: c?.count, hidden: c?.hidden } : {});
          if ("error" in r) errors.push(r.error);
        }
      }
      if (!kind.counts) continue;
      for (const c of list(args[kind.counts.arg])) {
        const on = target(c);
        if (on === undefined) continue;
        const text = str(c?.[kind.text], kind.length);
        const tag = text ? b.tags.find((t) => t.kind === kind.id && sameOn(t.on, on) && same(t.text, text)) : undefined;
        if (!tag) errors.push(`${ownerName(b, on)} has no ${lower(kind.name)} "${String(c?.[kind.text] ?? "")}".`);
        else if (!isInt(c.by, -kind.counts.max, kind.counts.max) || c.by === 0) errors.push(`by is a whole number from -${kind.counts.max} to ${kind.counts.max}, not 0.`);
        else {
          const count = Math.max(0, Math.min(kind.counts.max, (tag.count ?? 0) + c.by));
          if (count) tag.count = count;
          else if (kind.counts.gone) b.tags = b.tags.filter((t) => t !== tag);
          else delete tag.count;
        }
      }
    }
  };
  const counters = () => {
    for (const c of list(args.counters)) {
      const all = s.counters ?? [];
      const def = all.find((d) => d.id === c?.counter) ?? (typeof c?.counter === "string" ? all.find((d) => same(d.name, c.counter)) : undefined);
      if (!def) {
        errors.push(`counter must be ${orList((s.counters ?? []).map((d) => d.id))}.`);
        continue;
      }
      const r = counterRange(def);
      const now = b.counters[def.id] ?? r.start;
      if (c.to !== undefined && c.by !== undefined) errors.push(`${def.name}: give by (a change) or to (a new number), not both.`);
      else if (c.to !== undefined) {
        if (!isInt(c.to, r.min, r.max)) errors.push(`${def.name}: to is a whole number from ${r.min} to ${r.max}.`);
        else b.counters[def.id] = c.to;
      } else if (c.by !== undefined) {
        if (!isInt(c.by, -999, 999) || c.by === 0) errors.push(`${def.name}: by is a whole number, not 0.`);
        else b.counters[def.id] = Math.max(r.min, Math.min(r.max, now + c.by));
      } else if (c.reveal === undefined) errors.push(`${def.name}: give by (a change) or to (a new number).`);
      if (c.reveal !== undefined) {
        if (!def.gmKept || typeof c.reveal !== "boolean") errors.push(def.gmKept ? "reveal is true or false." : `${def.name} is always shown.`);
        else {
          const shown = new Set(b.revealed ?? []);
          if (c.reveal) shown.add(def.id);
          else shown.delete(def.id);
          if (shown.size) b.revealed = [...shown];
          else delete b.revealed;
        }
      }
    }
  };
  const failed = () => ({ ok: false as const, error: `Nothing was changed. ${[...new Set(errors)].join(" ")}` });

  if (call?.op === "start") {
    const given = args[l.list];
    if (!Array.isArray(given) || given.length === 0) return { ok: false, error: `A ${title} needs at least one ${w.one}.` };
    // A new fight replaces the old one, with the tags on its opponents.
    b = withoutFight(b);
    const made = makeFighters(s, b, given, names, party);
    if ("error" in made) return { ok: false, error: made.error };
    const order = scored || args.order === undefined ? [] : cleanOrder(args.order);
    if ("error" in order) return { ok: false, error: order.error };
    const turn = args.turn === undefined ? (order[0] ?? null) : str(args.turn, MAX_NAME);
    if (args.turn !== undefined && turn === null) return { ok: false, error: `turn is a name of at most ${MAX_NAME} letters.` };
    const round = args.round === undefined ? 1 : args.round;
    if (!isInt(round, 1, 99)) return { ok: false, error: "round is a whole number from 1 to 99." };
    const fight: Fight = { round, turn, order, who: made.who };
    b.fight = fight;
    b.tags.push(...made.tags);
    if (b.tags.length > MAX_TAGS) return { ok: false, error: TOO_MANY_TAGS };
    if (scored) {
      fight.scores = [];
      fight.pass = 1;
      fight.acted = [];
      fight.first = null;
      scores(fight);
      if (args.turn === undefined) fight.turn = nextByScore(fight);
    }
    if (errors.length) return { ok: false, error: [...new Set(errors)].join(" ") };
    return { ok: true, board: b };
  }
  if (call?.op !== "update") return { ok: false, error: "Unknown fight change." };
  const fight = b.fight;
  if (!fight) {
    // Tags on heroes, zones and the scene, and the counters, outlast a fight, so they can change without one; nothing else can.
    const given = (k: string) => args[k] !== undefined && args[k] !== false && !(Array.isArray(args[k]) && args[k].length === 0);
    const needs = fightOnly(s).filter(given);
    const quietly = quietWords(s, party);
    if (needs.length) return { ok: false, error: `No ${title} is on screen${quietly ? `, so only ${quietly} can change now` : ""}. Start a ${title} with start_fight before you change: ${needs.join(", ")}.` };
    const quiet = [...s.tags.flatMap((k) => [k.on, k.off, ...(k.counts ? [k.counts.arg] : [])]), ...(s.counters?.length ? ["counters"] : [])];
    if (!quiet.some(given)) return { ok: false, error: noFight(s) };
    tags();
    counters();
    if (errors.length) return failed();
    return { ok: true, board: b };
  }

  if (args[l.add] !== undefined) {
    const made = makeFighters(s, b, args[l.add], names, party);
    if ("error" in made) errors.push(made.error);
    else {
      fight.who.push(...made.who);
      b.tags.push(...made.tags);
      if (b.tags.length > MAX_TAGS) errors.push(TOO_MANY_TAGS);
    }
  }
  for (const track of s.tracks) {
    for (const change of track.changes) {
      for (const d of list(args[change.arg])) {
        const amount = d?.[amountArg(track)];
        const f = typeof d?.[w.one] === "string" ? findFighter(fight, d[w.one]) : undefined;
        if (!f) errors.push(unknownFighter(s, fight, String(d?.[w.one] ?? "")));
        else if (!f.tracks[track.id]) errors.push(wrongTrack(s, f, track));
        else if (!isInt(amount, 1, track.max)) errors.push(`${change.arg} ${amountArg(track)} is a whole number from 1 to ${track.max}.`);
        else if (track.kind === "ticked") {
          // Which box, counted from 1: it is ticked or cleared, whatever it was.
          const v = f.tracks[track.id];
          if (amount > v.max) errors.push(`${f.name} has ${v.max === 1 ? "one box" : `${v.max} boxes`} of ${track.name}: ${change.arg} box is 1${v.max === 1 ? "" : ` to ${v.max}`}.`);
          else v.current = withTick(v, amount - 1, change.by === 1);
        } else {
          const v = f.tracks[track.id];
          // More can join a group counted by heads than it started with; a pool stays within its most.
          if (track.kind === "count" && change.by > 0) {
            v.current = Math.min(track.max, v.current + change.by * amount);
            v.max = Math.max(v.max, v.current);
          } else v.current = Math.max(0, Math.min(v.max, v.current + change.by * amount));
        }
      }
    }
  }
  tags();
  const removed: Fighter[] = [];
  for (const q of list(args[l.remove])) {
    const f = typeof q === "string" ? findFighter(fight, q) : undefined;
    if (!f) errors.push(unknownFighter(s, fight, String(q)));
    else {
      fight.who = fight.who.filter((x) => x !== f);
      b.tags = b.tags.filter((t) => !(t.on && "fighter" in t.on && t.on.fighter === f.id));
      removed.push(f);
    }
  }
  // By score, a step that already puts the turn on the next one (the turn-holder leaves, a new pass, a new round,
  // new scores) is not followed by next_turn in the same call: nobody loses a turn they did not have.
  let placed = false;
  const held = fight.turn;
  if (removed.length) leaveOrder(s, fight, removed);
  if (scored) {
    if (held !== fight.turn) placed = true;
    // A round the players have already begun is not begun again.
    if (args.new_round === true) {
      const err = awaitsScores(fight) ? null : newRound(s, fight);
      if (err) errors.push(err);
      placed = true;
    }
    if (args.next_pass === true) {
      const err = nextPass(s, fight);
      if (err) errors.push(err);
      placed = true;
    }
    const before = fight.turn;
    scores(fight);
    // New scores at the start of a pass: the highest of them acts.
    if (before === null && !(fight.acted ?? []).length && args.turn === undefined && (args.scores !== undefined || args.score_changes !== undefined || args.first !== undefined)) {
      fight.turn = nextByScore(fight);
      placed = true;
    }
  } else if (args.order !== undefined) {
    const order = cleanOrder(args.order);
    if ("error" in order) errors.push(order.error);
    else fight.order = order;
  }
  zones(fight);
  counters();
  if (args.turn !== undefined) {
    const turn = str(args.turn, MAX_NAME);
    if (!turn) errors.push(`turn is a name of at most ${MAX_NAME} letters.`);
    else fight.turn = turn;
  }
  if (args.next_turn === true && !placed) {
    const err = advanceTurn(s, fight);
    if (err) errors.push(err);
  }
  if (args.round !== undefined) {
    if (!isInt(args.round, 1, 99)) errors.push("round is a whole number from 1 to 99.");
    else fight.round = args.round;
  }
  if (errors.length) return failed();
  return { ok: true, board: b };
}

/** "Goblins are rabble, counted as a group: use fall for those taken out." / "Chief is a tough: use damage for their Lifeblood." */
function wrongTrack(s: SceneDef, f: Fighter, asked: TrackDef): string {
  const own = Object.keys(f.tracks).map((t) => trackOf(s, t)!);
  const count = own.find((t) => t.kind === "count");
  const arg = (t: TrackDef) => t.changes.find((c) => c.by === (t.kind === "boxes" || t.kind === "ticked" ? 1 : -1))?.arg ?? t.changes[0]?.arg;
  if (count && arg(count)) return `${f.name} are ${f.kind}, counted as a group: use ${arg(count)} for those taken out.`;
  const other = own.find((t) => arg(t));
  if (other) return `${f.name} is a ${f.kind}: use ${arg(other)} for their ${other.name}.`;
  return `${f.name} ${count ? "are" : "is a"} ${f.kind} and ${count ? "have" : "has"} no ${asked.name}.`;
}
