import { z } from "zod";

/** Boxes ticked one by one on an opponent: at most this many. */
export const MAX_TICKED_BOXES = 12;

// What a pack says about its fights and scenes (the "scene" part of system.json): which kinds of opponents there
// are and what is counted on each, how the order of action is kept, which short notes ("tags": conditions, aspects)
// can lie on a fighter, a zone or the scene, and which counters the scene has. The Table shows and counts them. It
// never decides who is hit: the Game Master does, with the three fight tools, whose words also come from here.
//
// docs\DEVELOPING.md, "Scenes from the pack", has an example.

// A word every object already has ("constructor") would be found where nothing was given.
const free = (x: string) => !(x in {});
const id = z.string().regex(/^[a-z][A-Za-z0-9]{0,23}$/, "must be a name of at most 24 letters and digits that starts with a small letter").refine(free, "is a word the Table cannot use");
/** A name of a setting of the Game Master's fight tools: "damage", "conditions_on". */
const arg = z.string().regex(/^[a-z][a-z0-9_]{1,29}$/, "must be a tool word in small letters, digits and _").refine(free, "is a word the Table cannot use");
const name = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[^\r\n\t`:;,\[\]]+$/, "must be a short name without : ; , [ ] or line breaks");
const word = z.string().regex(/^[\p{L}](?:[\p{L} '-]{0,29}[\p{L}])?$/u, "must be a plain word");
const small = z.string().regex(/^[a-z]{2,20}$/, "must be one word in small letters");
const says = z.string().trim().min(1).max(200).regex(/^[^\r\n\t`]+$/, "must be one line of plain text");
const long = z.string().trim().min(1).max(900).regex(/^[^\r\n\t]+$/, "must be one line of text");
const yes = z.literal(true, { error: "can only be true: leave the entry out otherwise" });

/**
 * One thing counted on an opponent.
 *   count   a group by heads: 4 of 6 standing; gone at 0
 *   pool    a number that goes down: Lifeblood 6/10; gone at 0
 *   boxes   boxes that fill up: Stress 2/3; gone when full
 *   ticked  boxes ticked one by one, each with its number on it: Stress [1][2][3], or the pack's own numbers
 *           (`values`: [2, 4, 6]). Nobody is "gone" by it: the Game Master says when someone is taken out.
 */
const track = z.strictObject({
  id,
  name,
  /** On the narrow lines of the screen: "LB". */
  short: z.string().trim().min(1).max(6).regex(/^[^\r\n\t`·]+$/).optional(),
  kind: z.enum(["count", "pool", "boxes", "ticked"]),
  /** The highest it can start at (ticked: the most boxes, at most 12). */
  max: z.int().min(1).max(99),
  /** Ticked only: what is printed on the boxes, first box first, one for each of the most boxes. Without it: 1, 2, 3. */
  values: z.array(z.int().min(0).max(99)).min(1).max(MAX_TICKED_BOXES).optional(),
  /** The tool word a new opponent's number is given with; the track's id when left out. */
  arg: arg.optional(),
  /** What the Game Master's tool says about that word: "Toughs and villains: their Lifeblood". */
  says: says.optional(),
  /** The tool words that change it: { arg: "damage", by: -1, says: "Lifeblood a tough or villain lost" }. */
  changes: z.array(z.strictObject({ arg, by: z.union([z.literal(1), z.literal(-1)]), says: says.optional() })).max(4),
});

const kind = z.strictObject({
  id,
  /** As the screen shows it beside the name; the id when left out. */
  name: name.optional(),
  /** The tracks an opponent of this kind has, by id. */
  tracks: z.array(id).max(4),
});

/** Who a tag may lie on: a fighter (an opponent, a hero, a companion), a zone, or the scene itself. */
const owner = z.enum(["fighter", "zone", "scene"]);

const tagKind = z.strictObject({
  id,
  /** One of them: "Condition". */
  name,
  /** More than one, in small letters: "conditions". */
  plural: word,
  /** On the button of the closed player box: "Cond.". */
  short: z.string().trim().min(1).max(8).optional(),
  /** How long one may be (at most 60 characters). */
  length: z.int().min(4).max(60),
  /** How many one owner may carry. */
  per: z.int().min(1).max(12),
  owners: z.array(owner).min(1).max(3).refine((o) => new Set(o).size === o.length, "names an owner twice"),
  /** The tool words: a list that puts them on, a list that takes them off, the field that holds the text. */
  on: arg,
  off: arg,
  text: arg,
  /** The field of a new opponent that lists the ones it starts with: "conditions". */
  start: arg.optional(),
  /** A small number on each one (free invokes): its name and the tool word that changes it. */
  counts: z
    .strictObject({
      name,
      arg,
      max: z.int().min(1).max(9),
      /** The count a new one has when none is given (a boost: 1). */
      start: z.int().min(1).max(9).optional(),
      /** One whose count is used up is taken off (a boost). */
      gone: yes.optional(),
    })
    .refine((c) => c.start === undefined || c.start <= c.max, "starts above its highest count")
    .refine((c) => !c.gone || c.start !== undefined, "is taken off when used up, so a new one needs a count to start with (start)")
    .optional(),
  /** The Game Master may keep one from the players. */
  hide: yes.optional(),
  /** The usual ones, offered in a list on screen. */
  offered: z.array(z.string().trim().min(1).max(60)).max(16).optional(),
  /** Each hero's are shown on the closed player box, with a button to add one. */
  onBox: yes.optional(),
  /** Only the Game Master puts these on: the players get no button to add one, and can still use one up or take it off. */
  gmGives: yes.optional(),
});

const counter = z.strictObject({
  id,
  name,
  /** Only the Game Master sees and changes it, until it is revealed. */
  gmKept: yes.optional(),
  min: z.int().min(-99).max(0).optional(),
  max: z.int().min(1).max(999).optional(),
  start: z.int().min(-99).max(999).optional(),
});

const order = z.discriminatedUnion("kind", [
  /** A list of names that goes round; past the end a new round begins. */
  z.strictObject({ kind: z.literal("list") }),
  /**
   * Everyone has a score; the highest acts first. When all have acted the pass is over: everyone loses `drop` and
   * those still above zero act again. When nobody is, a new round begins and new scores are given.
   */
  z.strictObject({ kind: z.literal("score"), name, drop: z.int().min(1).max(99), max: z.int().min(1).max(99) }),
]);

export const sceneSchema = z
  .strictObject({
    words: z.strictObject({
      /** What a fight is called on screen: "Fight". */
      title: name,
      /** One opponent and more than one, in small letters: "foe", "foes". */
      one: small,
      many: small,
    }),
    tracks: z.array(track).max(8),
    kinds: z.array(kind).min(1).max(8),
    order,
    tags: z.array(tagKind).max(4),
    counters: z.array(counter).max(6).optional(),
    /** Each fighter may stand in a named zone. */
    zones: yes.optional(),
    /** Beside opponents there are allies, and fighters that belong to a player (a drone, a spirit). */
    sides: yes.optional(),
    /** What lies on the scene (its tags and counters) is shown above the opponents, not below them. */
    sceneFirst: yes.optional(),
    /** What the Game Master's fight tools say, in the pack's words. */
    gm: z.strictObject({
      start: long,
      update: long,
      end: long,
      /** About an opponent's name. */
      name: says,
      /** About the order of action (a list) or the scores. */
      order: says,
      /** About who a tag is put on. */
      who: says.optional(),
      /** The tool word of end_fight that also clears the tags that would stay. */
      clear: arg,
    }),
  })
  .superRefine((scene, ctx) => {
    const issue = (message: string, path: (string | number)[]) => ctx.addIssue({ code: "custom", message, path });
    const twice = (list: string[]) => list.find((x, i) => list.indexOf(x) !== i);
    const t = twice(scene.tracks.map((x) => x.id));
    if (t) issue(`"${t}" is the id of two tracks`, ["tracks"]);
    const k = twice(scene.kinds.map((x) => x.id));
    if (k) issue(`"${k}" is the id of two kinds`, ["kinds"]);
    const g = twice(scene.tags.map((x) => x.id));
    if (g) issue(`"${g}" is the id of two kinds of tags`, ["tags"]);
    const c = twice((scene.counters ?? []).map((x) => x.id));
    if (c) issue(`"${c}" is the id of two counters`, ["counters"]);
    scene.kinds.forEach((kd, i) => {
      for (const tr of kd.tracks) if (!scene.tracks.some((x) => x.id === tr)) issue(`names the track "${tr}", which the scene does not have`, ["kinds", i, "tracks"]);
      const again = twice(kd.tracks);
      if (again) issue(`names the track "${again}" twice`, ["kinds", i, "tracks"]);
    });
    for (const tr of scene.tracks) if (!scene.kinds.some((kd) => kd.tracks.includes(tr.id))) issue(`no kind has the track "${tr.id}"`, ["tracks"]);
    scene.tracks.forEach((tr, i) => {
      if (tr.kind === "ticked" && tr.max > MAX_TICKED_BOXES) issue(`"${tr.id}" has boxes that are ticked one by one: at most ${MAX_TICKED_BOXES} of them`, ["tracks", i, "max"]);
      if (tr.values && tr.kind !== "ticked") issue(`"${tr.id}" has numbers for its boxes, but only boxes ticked one by one carry numbers`, ["tracks", i, "values"]);
      else if (tr.values && tr.values.length !== tr.max) issue(`"${tr.id}" needs one number for each of its ${tr.max} boxes`, ["tracks", i, "values"]);
    });
    if (scene.tags.some((x) => x.owners.includes("zone")) && !scene.zones) issue("a tag can lie on a zone, but the scene has no zones", ["tags"]);
    for (const cn of scene.counters ?? []) {
      const lo = cn.min ?? 0;
      const hi = cn.max ?? 99;
      if ((cn.start ?? 0) < lo || (cn.start ?? 0) > hi) issue(`"${cn.id}" starts outside its lowest and highest number`, ["counters"]);
    }
    // Every word of the tools is used once: two settings of the same name would hide each other.
    const words = toolWords(scene as SceneDef);
    const w = twice(words);
    if (w) issue(`the tool word "${w}" is used twice`, ["gm"]);
  });

export type SceneDef = z.infer<typeof sceneSchema>;
export type TrackDef = SceneDef["tracks"][number];
export type KindDef = SceneDef["kinds"][number];
export type TagKindDef = SceneDef["tags"][number];
export type CounterDef = NonNullable<SceneDef["counters"]>[number];

/** The words the Table's own settings of the fight tools use; a pack's words may not be one of them. */
export const listWords = (s: SceneDef) => ({ list: s.words.many, add: `add_${s.words.many}`, remove: `remove_${s.words.many}`, one: s.words.one });

/** Every setting the update tool has, to find a word used twice. Fields inside an entry (name, kind, a track's start word) are checked apart. */
function toolWords(s: SceneDef): string[] {
  const l = listWords(s);
  const top = [l.list, l.add, l.remove, "order", "turn", "next_turn", "round", "zones", "scores", "score_changes", "first", "next_pass", "new_round", "counters", s.gm.clear];
  for (const t of s.tracks) for (const ch of t.changes) top.push(ch.arg);
  for (const g of s.tags) {
    top.push(g.on, g.off);
    if (g.counts) top.push(g.counts.arg);
  }
  // Inside a new opponent: its fixed fields, each track's start word, each tag kind's start list.
  const inside = ["name", "kind", "zone", "side", "owner", ...s.tracks.map(startArg), ...s.tags.flatMap((g) => (g.start ? [g.start] : []))];
  const again = inside.find((x, i) => inside.indexOf(x) !== i);
  if (again) return [again, again];
  // The word for one opponent stands beside "count", "amount" or "box" in a change.
  if (["count", "amount", "box"].includes(s.words.one)) return [s.words.one, s.words.one];
  // A tag's text field may not hide one of the fields beside it.
  for (const g of s.tags) if (["who", "zone", "count", "hidden", "by"].includes(g.text)) return [g.text, g.text];
  return top;
}

export const startArg = (t: TrackDef): string => t.arg ?? t.id;
/** The field that holds how much: "count" for heads, "box" for which box of ticked ones (the first is 1), "amount" for everything else. */
export const amountArg = (t: TrackDef): string => (t.kind === "count" ? "count" : t.kind === "ticked" ? "box" : "amount");

/**
 * Boxes ticked one by one are kept as one whole number, a bit for each box (the first box is bit 0), in the place
 * where the other tracks keep their count.
 */
export const isTicked = (v: TrackValue, box: number): boolean => ((v.current >> box) & 1) === 1;
export const withTick = (v: TrackValue, box: number, on: boolean): number => (on ? v.current | (1 << box) : v.current & ~(1 << box));
/** What is printed on a ticked track's boxes: the pack's numbers, or 1, 2, 3. */
export const boxLabel = (def: Pick<TrackDef, "values"> | undefined, box: number): number => def?.values?.[box] ?? box + 1;
/** "[x][ ][ ]", or with the pack's own numbers "2[x] 4[ ] 6[ ]". */
export function tickedText(def: Pick<TrackDef, "values"> | undefined, v: TrackValue): string {
  const boxes = Array.from({ length: v.max }, (_, i) => `${def?.values ? boxLabel(def, i) : ""}[${isTicked(v, i) ? "x" : " "}]`);
  return boxes.join(def?.values ? " " : "");
}
export const trackOf = (s: SceneDef, trackId: string): TrackDef | undefined => s.tracks.find((t) => t.id === trackId);
export const kindOf = (s: SceneDef, kindId: string): KindDef | undefined => s.kinds.find((k) => k.id === kindId);
export const tagKindOf = (s: SceneDef, kindId: string): TagKindDef | undefined => s.tags.find((k) => k.id === kindId);
export const kindName = (s: SceneDef, kindId: string): string => kindOf(s, kindId)?.name ?? kindId;
/** The tag kinds whose tags a hero's closed box shows. */
export const boxTagKinds = (s: SceneDef | null | undefined): TagKindDef[] => s?.tags.filter((k) => k.onBox && k.owners.includes("fighter")) ?? [];
export const counterRange = (c: CounterDef): { min: number; max: number; start: number } => ({ min: c.min ?? 0, max: c.max ?? 99, start: c.start ?? 0 });

/** What the page is told of the scene: everything but the Game Master's tool words. */
export type ScenePage = Omit<SceneDef, "gm">;
export function scenePage(s: SceneDef): ScenePage {
  const { gm: _gm, ...rest } = s;
  return rest;
}

// ---- the board: what fight.json holds and the page is sent ----

export interface TrackValue {
  current: number;
  max: number;
}
export interface Fighter {
  /** Made by the server from the name: "goblins", "goblins-2". */
  id: string;
  /** Shown; duplicate names are numbered by the server: "Goblin 2". */
  name: string;
  /** A kind of the pack. */
  kind: string;
  /** An opponent when left out. */
  side?: "ally" | "owned";
  /** The hero or companion a fighter of side "owned" belongs to. */
  owner?: string;
  zone?: string;
  /** By the track's id. A count's max is how many there were. */
  tracks: Record<string, TrackValue>;
}
/** Where a tag lies: on an opponent (by id), on a hero or companion (by the party's spelling), on a zone, or on the scene (null). */
export type TagOn = { fighter: string } | { hero: string } | { zone: string } | null;
export interface Tag {
  kind: string;
  text: string;
  on: TagOn;
  count?: number;
  /** Kept from the players: never sent to the page. */
  hidden?: true;
}
export interface Fight {
  round: number;
  turn: string | null;
  /** A list order: the names in order. Empty when the order is by score. */
  order: string[];
  who: Fighter[];
  /** An order by score: the pass of this round (from 1), everyone's score in the order given, who has acted this pass, and who goes first whatever the scores. */
  pass?: number;
  scores?: { name: string; score: number }[];
  acted?: string[];
  first?: string | null;
  /** A round by score that has just begun and waits for its scores. */
  fresh?: true;
  /** The zones of heroes and companions (an opponent's zone is on the fighter). */
  zones?: Record<string, string>;
}
/** Everything in fight.json. Tags and counters belong to the scene and stay when a fight ends. */
export interface Board {
  format: 2;
  fight: Fight | null;
  tags: Tag[];
  counters: Record<string, number>;
  /** The Game Master's counters the players may see now. */
  revealed?: string[];
}

export type TagTarget = { fighter: string } | { hero: string } | { zone: string } | { scene: true };
export type FightClick =
  /** `box`: for boxes ticked one by one, which box (the first is 0); delta 1 ticks it, -1 clears it. */
  | { op: "track"; id: string; track: string; delta: 1 | -1; box?: number }
  | { op: "tag"; kind: string; target: TagTarget; text: string; on: boolean }
  | { op: "tagCount"; kind: string; target: TagTarget; text: string; delta: 1 | -1 }
  | { op: "counter"; id: string; delta: 1 | -1 }
  | { op: "score"; name: string; delta: 1 | -1 }
  | { op: "nextTurn" }
  | { op: "nextPass" }
  | { op: "newRound" };

export const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A track at its end: nobody standing, nothing left, every box full. */
export function trackOut(def: TrackDef, v: TrackValue): boolean {
  if (def.kind === "ticked") return false;
  return def.kind === "boxes" ? v.current >= v.max : v.current <= 0;
}
/** Out of the fight: one of the fighter's tracks is at its end. */
export function isDown(s: SceneDef, f: Fighter): boolean {
  return Object.entries(f.tracks).some(([trackId, v]) => {
    const def = trackOf(s, trackId);
    return !!def && trackOut(def, v);
  });
}
/** The tags on one owner, of one kind or of all. */
export function tagsOn(board: Board | null, on: TagOn, kindId?: string): Tag[] {
  return (board?.tags ?? []).filter((t) => (kindId === undefined || t.kind === kindId) && sameOn(t.on, on));
}
export function sameOn(a: TagOn, b: TagOn): boolean {
  if (a === null || b === null) return a === b;
  if ("fighter" in a) return "fighter" in b && a.fighter === b.fighter;
  if ("hero" in a) return "hero" in b && same(a.hero, b.hero);
  return "zone" in b && same(a.zone, b.zone);
}

/** A round by score that has just begun: everyone is at zero and nobody has acted, until the scores are given. */
export function awaitsScores(fight: Fight): boolean {
  return fight.fresh === true && fight.turn === null && (fight.pass ?? 1) === 1 && !(fight.acted ?? []).length && (fight.scores ?? []).every((s) => s.score <= 0);
}

/** The order by score as it is acted: who goes first, then the highest score; equal scores as they were given. */
export function scoreOrder(fight: Fight): { name: string; score: number; acted: boolean; first: boolean }[] {
  const acted = fight.acted ?? [];
  return (fight.scores ?? [])
    .map((s, i) => ({ ...s, i, first: !!fight.first && same(fight.first, s.name), acted: acted.some((a) => same(a, s.name)) }))
    .sort((a, b) => Number(b.first) - Number(a.first) || b.score - a.score || a.i - b.i)
    .map(({ name: n, score, acted: a, first }) => ({ name: n, score, acted: a, first }));
}
