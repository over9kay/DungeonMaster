// The looks the Table has. A look is one file of colour and type roles (web\themes\<id>.css); a game's pack names
// the one that is its own, and a campaign may choose another.

export const LOOKS = [
  { id: "torchlit", name: "Torchlit", words: "warm stone, bronze and red" },
  { id: "lantern", name: "Lantern", words: "ink blue, sky blue and amber" },
  { id: "neon", name: "Neon", words: "near-black, magenta and cyan" },
] as const;

export type LookId = (typeof LOOKS)[number]["id"];
export const LOOK_IDS = LOOKS.map((l) => l.id) as [LookId, ...LookId[]];
/** The look of a page that belongs to no game: the start page before a campaign is picked. */
export const DEFAULT_LOOK: LookId = "torchlit";
/** A look's name and what it is like, for a menu. */
export const lookInfo = (id: LookId) => LOOKS.find((l) => l.id === id)!;
export const isLook = (x: unknown): x is LookId => typeof x === "string" && (LOOK_IDS as string[]).includes(x);
