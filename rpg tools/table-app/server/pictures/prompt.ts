import type { HeroLook, Looks } from "./looks.ts";

const MAX_PROMPT = 2000;
const MAX_REFERENCES = 4;
/** Room kept for the scene itself when many heroes with long looks share a picture. */
const SCENE_RESERVE = 500;
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth"];

export type Shape = "square" | "wide" | "tall";

export function sizeFor(shape: Shape | undefined): { width: number; height: number } {
  if (shape === "square") return { width: 1024, height: 1024 };
  if (shape === "tall") return { width: 768, height: 1280 };
  return { width: 1280, height: 768 };
}

/** What the GM says about a scene, piece by piece. Only the subject is required. */
export interface SceneParts {
  subject: string;
  setting?: string;
  others?: string;
  view?: string;
  light?: string;
  mood?: string;
}

const sentence = (text: string | undefined, max: number): string => {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const cut = clip(clean, max).replace(/[.\s]+$/, "");
  return `${cut}.`;
};

/**
 * Puts a scene into the order an image model reads best: the main thing first, then where,
 * who else, from where it is seen, the light and the mood. Each piece is kept short, because
 * the model paints the first few things it reads and loses the rest.
 */
export function composeScene(parts: SceneParts): string {
  return [
    sentence(parts.subject, 320),
    sentence(parts.setting, 260),
    sentence(parts.others, 260),
    sentence(parts.view, 140),
    sentence(parts.light, 140),
    sentence(parts.mood, 100),
  ]
    .filter(Boolean)
    .join(" ");
}

/** The fixed style without its own lighting, for a scene that brings its own. */
export function styleWithoutLight(style: string): string {
  return style
    .replace(/,?\s*(dramatic\s+)?(torch|candle|fire|lantern|moon|sun)light\b/gi, "")
    .replace(/\s+,/g, ",")
    .replace(/,\s*\./g, ".")
    .trim();
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface Person {
  name: string;
  label: string;
  look: HeroLook | null;
}

/** Cuts text to a length at a word boundary. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[,;:\s]+$/, "");
}

/**
 * Builds the text for the image model.
 *
 * No hero's name may reach the model: a name such as "Bear" is painted as the animal. Every
 * name (as written, in capitals, possessive or German genitive, or just its first word) is
 * replaced by a nameless label. Heroes with stored looks get those looks added, and their
 * portrait as a reference picture; heroes without stored looks become "the first adventurer".
 */
export function buildPrompt(
  looks: Looks,
  description: string,
  heroes: string[],
  partyNames: string[] = [],
  opts: { /** The scene says how it is lit: the style's own lighting is left out. */ ownLight?: boolean; /** False: heroes are painted from their written looks only. */ portraits?: boolean } = {},
): { prompt: string; localPrompt: string; references: string[] } {
  const style = opts.ownLight ? styleWithoutLight(looks.style) : looks.style;
  const people: Person[] = [];
  for (const [name, look] of Object.entries(looks.heroes)) {
    if (name.trim()) people.push({ name: name.trim(), label: look.label, look });
  }
  let unknown = 0;
  for (const raw of partyNames) {
    const name = raw.trim();
    if (!name || people.some((p) => p.name.toLowerCase() === name.toLowerCase())) continue;
    people.push({ name, label: `the ${ORDINALS[unknown] ?? `${unknown + 1}th`} adventurer`, look: null });
    unknown++;
  }

  // What to look for: each full name, and the first word of a longer name when that word is not
  // somebody else's name ("Krongar" for "Krongar the Mighty").
  const aliases = new Map<string, Person>();
  for (const p of people) aliases.set(p.name, p);
  for (const p of people) {
    const first = p.name.split(/\s+/)[0];
    if (first !== p.name && first.length >= 3 && !aliases.has(first)) aliases.set(first, p);
  }
  const byMatch = new Map<string, Person>();
  for (const [alias, p] of aliases) {
    byMatch.set(alias, p);
    byMatch.set(alias.toUpperCase(), p);
  }
  // Longest first, so "Wolf Fang" is not read as "Wolf". Lower-case "bear" is left alone:
  // "a bear trap" is about the animal.
  const alternatives = [...byMatch.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);

  const mentioned = new Set<Person>();
  let text = description.replace(/\s+/g, " ").trim();
  if (alternatives.length) {
    const names = new RegExp(`(?<![\\p{L}\\p{N}])(${alternatives.join("|")})(['’]s|s)?(?![\\p{L}\\p{N}])`, "gu");
    // One pass with a function: labels put in are never searched again, and "$" in a label is literal.
    text = text.replace(names, (_whole, name: string, genitive: string | undefined) => {
      const person = byMatch.get(name)!;
      mentioned.add(person);
      return person.label + (genitive ? "'s" : "");
    });
  }
  const wanted = new Set(heroes.map((h) => h.trim().toLowerCase()));
  for (const p of people) if (wanted.has(p.name.toLowerCase())) mentioned.add(p);

  const shown = people.filter((p) => mentioned.has(p) && p.look);
  // Share the room fairly, so a crowd never squeezes out the scene or the last hero.
  const fixed = shown.reduce((sum, p) => sum + p.label.length + 60, 0);
  const forLooks = MAX_PROMPT - style.length - 2 - Math.min(text.length, SCENE_RESERVE) - fixed;
  const each = shown.length ? Math.max(40, Math.floor(forLooks / shown.length)) : 0;

  const references: string[] = [];
  const who = shown.map((p) => {
    const look = p.look!;
    const described = clip(look.looks, each);
    if (opts.portraits !== false && look.portrait && references.length < MAX_REFERENCES) {
      references.push(look.portrait);
      return `${p.label} is the person in image ${references.length}, keep that face exactly: ${described}.`;
    }
    return `${p.label} is ${described}.`;
  });

  const tail = who.length ? ` ${who.join(" ")}` : "";
  const room = Math.max(100, MAX_PROMPT - style.length - tail.length - 1);

  // The model on this PC reads only about the first 60 words and takes no reference pictures:
  // a little style, then the scene, then each hero's looks in brief.
  const briefStyle = clip(style.split(",")[0], 90).replace(/[.\s]+$/, "");
  const briefLooks = shown.map((p) => `${p.label}: ${clip(p.look!.looks, 80)}`).join("; ");
  const localPrompt = [`${briefStyle}.`, clip(text, 190), briefLooks].filter(Boolean).join(" ").slice(0, 420);

  return { prompt: `${style} ${clip(text, room)}${tail}`.slice(0, MAX_PROMPT), localPrompt, references };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Where a new picture is saved, relative to the campaign folder. */
export function pictureFileName(caption: string, at: Date): string {
  const slug =
    caption
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48)
      .replace(/-+$/, "") || "picture";
  const day = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
  const time = `${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}`;
  return `pictures/${day}/${time}-${slug}.jpg`;
}
