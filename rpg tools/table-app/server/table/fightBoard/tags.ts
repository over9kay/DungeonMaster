// Finding a fighter or a character by what the GM wrote, and the short notes ("tags") that lie on them, on zones
// and on the scene.
import { same, sameOn, type Board, type Fight, type Fighter, type SceneDef, type Tag, type TagKindDef, type TagOn } from "../../../shared/scene.ts";
import { MAX_TAGS, lower, isInt, str } from "./board.ts";

export function findFighter(fight: Fight, q: string): Fighter | undefined {
  return fight.who.find((f) => same(f.id, q)) ?? fight.who.find((f) => same(f.name, q));
}

export function knownNames(fight: Fight | null, names: string[]): string {
  const all = [...(fight?.who.map((f) => f.name) ?? []), ...names];
  return all.length ? all.join(", ") : "nobody";
}

export function unknownFighter(s: SceneDef, fight: Fight, q: string): string {
  return `No ${s.words.one} called "${q}" is in the ${lower(s.words.title)}. The ${s.words.many} are: ${fight.who.map((f) => f.name).join(", ") || "none"}.`;
}

/** A fighter by name: an opponent, or a hero or companion by the party's spelling. */
export function findWho(board: Board, q: string, names: string[]): { on: TagOn & object; name: string } | null {
  const fighter = board.fight ? findFighter(board.fight, q) : undefined;
  if (fighter) return { on: { fighter: fighter.id }, name: fighter.name };
  const hero = names.find((n) => same(n, q)) ?? storedHero(board, q);
  return hero ? { on: { hero }, name: hero } : null;
}

/** A hero or companion who is no longer in the party but still has a tag: it can still be taken off. */
export function storedHero(board: Board, q: string): string | undefined {
  for (const t of board.tags) if (t.on && "hero" in t.on && same(t.on.hero, q)) return t.on.hero;
  return undefined;
}

export const ownerName = (board: Board, on: TagOn): string => {
  if (on === null) return "The scene";
  if ("fighter" in on) return board.fight?.who.find((f) => f.id === on.fighter)?.name ?? on.fighter;
  return "hero" in on ? on.hero : on.zone;
};

export const aKind = (kind: TagKindDef) => `${/^[aeiou]/i.test(kind.name) ? "an" : "a"} ${lower(kind.name)}`;
const tagLength = (kind: TagKindDef) => `${/^[aeiou]/i.test(kind.name) ? "An" : "A"} ${lower(kind.name)} is ${kind.length <= 24 ? "a short word or two" : "a short phrase"} (at most ${kind.length} letters).`;

type TagChange = { error: string } | { changed: boolean; name: string; text: string; tag?: Tag };

/** Puts a tag on or takes it off. Returns the error, or whether anything changed. */
export function setTag(board: Board, kind: TagKindDef, on: TagOn, raw: unknown, put: boolean, more: { count?: unknown; hidden?: unknown } = {}, player = false): TagChange {
  const text = str(raw, kind.length);
  if (!text) return { error: tagLength(kind) };
  const name = ownerName(board, on);
  // Hero tags are kept under the party's spelling.
  // For a player a hidden tag is not there: not found, not counted, not touched. One of the same words may lie beside it.
  const seen = (t: Tag) => t.kind === kind.id && sameOn(t.on, on) && !(player && t.hidden);
  const mine = (t: Tag) => seen(t) && same(t.text, text);
  const at = board.tags.findIndex(mine);
  const stored = at === -1 ? text : board.tags[at].text;
  let changed = false;
  if (put) {
    if (more.count !== undefined && !(kind.counts && isInt(more.count, 0, kind.counts.max))) return { error: kind.counts ? `count is a whole number from 0 to ${kind.counts.max}.` : `${kind.name}: these have no count.` };
    if (more.hidden !== undefined && !(kind.hide && typeof more.hidden === "boolean")) return { error: kind.hide ? "hidden is true or false." : `${kind.name}: these cannot be hidden.` };
    let tag: Tag;
    if (at === -1) {
      if (board.tags.filter(seen).length >= kind.per) return { error: `${name} already has ${kind.per} ${kind.plural}; take one off first.` };
      if (board.tags.length >= MAX_TAGS) return { error: `At most ${MAX_TAGS} ${kind.plural} fit on the screen.` };
      tag = { kind: kind.id, text, on };
      if (kind.counts?.start !== undefined && more.count === undefined) tag.count = kind.counts.start;
      board.tags.push(tag);
      changed = true;
    } else {
      tag = board.tags[at];
    }
    if (more.count !== undefined && (tag.count ?? 0) !== more.count) {
      if (more.count) tag.count = more.count as number;
      else delete tag.count;
      changed = true;
    }
    // One that is gone when used up cannot be put on already used up.
    if (kind.counts?.gone && !tag.count) return { error: `${kind.name}: one with no ${kind.counts.name} left is not there; take it off instead.` };
    if (more.hidden !== undefined && !!tag.hidden !== more.hidden) {
      if (more.hidden) tag.hidden = true;
      else delete tag.hidden;
      changed = true;
    }
    // Shown by the Game Master, it takes the place of one the players put beside it.
    if (!player && !tag.hidden) board.tags = board.tags.filter((t) => t === tag || !mine(t));
    return { changed, name, text: stored, tag };
  }
  if (at !== -1) {
    if (player) board.tags.splice(at, 1);
    else board.tags = board.tags.filter((t) => !mine(t));
    changed = true;
  }
  return { changed, name, text: stored };
}
