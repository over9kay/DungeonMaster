import fs from "node:fs";
import path from "node:path";

/** How one hero looks, for the image model. Lives in the campaign folder as looks.json. */
export interface HeroLook {
  /** A short nameless handle used inside prompts, e.g. "the bearded giant". */
  label: string;
  /** What the hero looks like, without their name. */
  looks: string;
  /** Reference portrait, relative to the campaign folder, or null when there is none yet. */
  portrait: string | null;
}

export interface Looks {
  /** Style line put in front of every picture so they look like one book. */
  style: string;
  heroes: Record<string, HeroLook>;
}

export const DEFAULT_STYLE =
  "Pulp sword-and-sorcery illustration in the style of a 1970s fantasy paperback cover, oil painting, dramatic torchlight, rich shadows, heroic anatomy.";

const FILE = "looks.json";

export function readLooks(campaignDir: string): Looks {
  const fallback: Looks = { style: DEFAULT_STYLE, heroes: {} };
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(campaignDir, FILE), "utf8"));
    const heroes: Record<string, HeroLook> = {};
    for (const [name, value] of Object.entries(raw?.heroes ?? {})) {
      const v = value as Partial<HeroLook>;
      if (typeof v?.looks !== "string" || !v.looks.trim()) continue;
      heroes[name] = {
        label: typeof v.label === "string" && v.label.trim() ? v.label.trim() : `the hero`,
        looks: v.looks.trim(),
        portrait: typeof v.portrait === "string" && v.portrait ? v.portrait : null,
      };
    }
    return { style: typeof raw?.style === "string" && raw.style.trim() ? raw.style.trim() : DEFAULT_STYLE, heroes };
  } catch {
    return fallback;
  }
}

/** The name as a whole word, in any case ("the bearded giant" does not contain "Bear"). */
const containsWord = (text: string, word: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(text);

/** Saves one hero's look. Returns the look as stored. */
export function setHeroLook(campaignDir: string, hero: string, look: HeroLook): HeroLook {
  const looks = readLooks(campaignDir);
  let label = look.label.trim().replace(/[.!?]+$/, "");
  // A hero's name inside the label would bring back the problem the label exists to avoid:
  // "Bear" grows bear ears, "Wolf" turns people into wolves.
  if (!label || containsWord(label, hero)) label = `hero number ${Object.keys({ ...looks.heroes, [hero]: 1 }).indexOf(hero) + 1}`;
  const stored: HeroLook = { label, looks: look.looks.trim(), portrait: look.portrait };
  looks.heroes[hero] = stored;
  const file = path.join(campaignDir, FILE);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(looks, null, 2));
  fs.renameSync(tmp, file);
  return stored;
}
