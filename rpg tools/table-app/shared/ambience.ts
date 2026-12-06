// The background sounds the Table can play: one looping sound per kind of scene.
// The sound files are web/public/ambience/<id>.ogg; who made them is in web/public/ambience/CREDITS.txt.
// A game's pack names the sounds it offers (system.json "sounds"); a pack that names none offers the first fourteen,
// the sounds of the old world.

export const SCENES = [
  { id: "tavern", label: "Tavern" },
  { id: "village", label: "Village & market" },
  { id: "forest", label: "Forest" },
  { id: "swamp", label: "Swamp" },
  { id: "desert", label: "Desert wind" },
  { id: "night", label: "Night outdoors" },
  { id: "campfire", label: "Campfire" },
  { id: "rain", label: "Rain" },
  { id: "storm", label: "Storm" },
  { id: "cave", label: "Cave" },
  { id: "crypt", label: "Crypt & dark halls" },
  { id: "castle", label: "Castle at night" },
  { id: "ship", label: "Ship at sea" },
  { id: "battle", label: "Battle" },
  // The city of today and tomorrow.
  { id: "street", label: "City street" },
  { id: "citynight", label: "City at night" },
  { id: "cityrain", label: "Rain on a city street" },
  { id: "bar", label: "Bar" },
  { id: "club", label: "Outside a nightclub" },
  { id: "industrial", label: "Factory & machines" },
  { id: "abandoned", label: "Abandoned building" },
  { id: "office", label: "Office" },
  { id: "serverroom", label: "Server room" },
  { id: "garage", label: "Parking garage" },
  { id: "subway", label: "Underpass & subway" },
  { id: "sirens", label: "Sirens" },
  { id: "gunfight", label: "Gunfight" },
] as const;

export type SceneId = (typeof SCENES)[number]["id"];

export const SCENE_IDS = SCENES.map((s) => s.id) as unknown as readonly [SceneId, ...SceneId[]];

/** The sounds of a game whose pack names none: the old world's. */
export const DEFAULT_SOUNDS: readonly SceneId[] = SCENE_IDS.slice(0, 14);

export function isSceneId(x: unknown): x is SceneId {
  return typeof x === "string" && SCENES.some((s) => s.id === x);
}

/** The sounds a game offers, in its pack's order (the ones the Table has), or the old world's. */
export function gameSounds(sounds?: readonly string[] | null): readonly SceneId[] {
  const known = (sounds ?? []).filter(isSceneId);
  return known.length ? known : DEFAULT_SOUNDS;
}

export const sceneLabel = (id: SceneId): string => SCENES.find((s) => s.id === id)?.label ?? id;

/** Where the window finds a scene's sound. */
export const sceneFile = (id: SceneId): string => `/ambience/${id}.ogg`;
