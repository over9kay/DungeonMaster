// The background sounds the Table can play: one looping sound per kind of scene.
// The sound files are web/public/ambience/<id>.ogg; who made them is in web/public/ambience/CREDITS.txt.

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
] as const;

export type SceneId = (typeof SCENES)[number]["id"];

export const SCENE_IDS = SCENES.map((s) => s.id) as unknown as readonly [SceneId, ...SceneId[]];

export function isSceneId(x: unknown): x is SceneId {
  return typeof x === "string" && SCENES.some((s) => s.id === x);
}

export const sceneLabel = (id: SceneId): string => SCENES.find((s) => s.id === id)?.label ?? id;

/** Where the window finds a scene's sound. */
export const sceneFile = (id: SceneId): string => `/ambience/${id}.ogg`;
