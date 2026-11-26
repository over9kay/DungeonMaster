import type { Looks } from "./looks.ts";

const MAX_PROMPT = 2000;
const MAX_REFERENCES = 4;

export type Shape = "square" | "wide" | "tall";

export function sizeFor(shape: Shape | undefined): { width: number; height: number } {
  if (shape === "square") return { width: 1024, height: 1024 };
  if (shape === "tall") return { width: 768, height: 1280 };
  return { width: 1280, height: 768 };
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/**
 * The hero's name as a whole word, written as the name is ("Bear") or in capitals ("BEAR").
 * Lower-case "bear" is left alone: "a bear trap" is about the animal.
 */
const nameRegExp = (name: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${escapeRegExp(name)}|${escapeRegExp(name.toUpperCase())})(?![\\p{L}\\p{N}])`, "gu");

/**
 * Builds the text for the image model. Hero names are taken out and replaced by a nameless
 * label plus the hero's stored looks: a name such as "Bear" would otherwise be painted literally.
 */
export function buildPrompt(looks: Looks, description: string, heroes: string[]): { prompt: string; references: string[] } {
  let text = description.replace(/\s+/g, " ").trim();
  const wanted = new Set(heroes.map((h) => h.trim().toLowerCase()));
  const shown: { label: string; looks: string; portrait: string | null }[] = [];

  for (const [name, look] of Object.entries(looks.heroes)) {
    const mentioned = nameRegExp(name).test(text);
    if (mentioned) text = text.replace(nameRegExp(name), look.label);
    if (mentioned || wanted.has(name.toLowerCase())) shown.push(look);
  }

  const references: string[] = [];
  const who = shown.map((look) => {
    if (look.portrait && references.length < MAX_REFERENCES) {
      references.push(look.portrait);
      return `${look.label} is the person in image ${references.length}, keep that face exactly: ${look.looks}.`;
    }
    return `${look.label} is ${look.looks}.`;
  });

  const tail = who.length ? ` ${who.join(" ")}` : "";
  const room = Math.max(100, MAX_PROMPT - looks.style.length - tail.length - 1);
  return { prompt: `${looks.style} ${text.slice(0, room).trim()}${tail}`.slice(0, MAX_PROMPT), references };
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
