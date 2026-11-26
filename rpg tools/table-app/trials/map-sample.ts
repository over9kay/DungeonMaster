// Throwaway: draws a sample map to "rpg tools/picture-trial/sample-map.svg" to look at the style.
import fs from "node:fs";
import path from "node:path";
import { applyMapUpdate, sanitizeMap } from "../shared/map.ts";
import { renderMapSvg } from "../shared/mapRender.ts";

const first = sanitizeMap({
  title: "The Temple Court of Zalut",
  width: 16,
  height: 11,
  areas: [
    { id: "court", name: "Courtyard", terrain: "street", x: 0, y: 5, w: 16, h: 6 },
    { id: "garden", name: "Garden", terrain: "grass", x: 11, y: 6, w: 5, h: 5 },
    { id: "temple", name: "Temple", terrain: "stone", x: 2, y: 0, w: 8, h: 5 },
    { id: "pool", name: "Pool", terrain: "water", x: 5, y: 1, w: 2, h: 2 },
    { id: "vestry", name: "Vestry", terrain: "wood", x: 10, y: 1, w: 3, h: 3 },
    { id: "sand", terrain: "sand", x: 0, y: 9, w: 4, h: 2 },
  ],
  doors: [
    { x: 5, y: 4, side: "s", kind: "open" },
    { x: 6, y: 4, side: "s", kind: "open" },
    { x: 9, y: 2, side: "e", kind: "locked" },
    { x: 12, y: 3, side: "s", kind: "secret" },
    { x: 4, y: 2, side: "e" }, // not on a wall: must be reported, not drawn
  ],
  features: [
    { x: 3, y: 0, kind: "altar", label: "Altar" },
    { x: 8, y: 0, kind: "statue" },
    { x: 2, y: 4, kind: "pillar" },
    { x: 9, y: 4, kind: "pillar" },
    { x: 11, y: 1, kind: "chest", label: "Offerings" },
    { x: 12, y: 7, kind: "tree" },
    { x: 14, y: 9, kind: "tree" },
    { x: 13, y: 8, kind: "well" },
    { x: 7, y: 8, kind: "fire", label: "Brazier" },
    { x: 1, y: 6, kind: "barrel" },
    { x: 2, y: 9, kind: "rock" },
    { x: 8, y: 3, kind: "stairs", label: "Down" },
  ],
  tokens: [
    { id: "bear", name: "Bear", kind: "hero", x: 5, y: 6 },
    { id: "wolf", name: "Wolf", kind: "hero", x: 6, y: 6 },
    { id: "izzara", name: "Izzara", kind: "ally", x: 6, y: 7 },
    { name: "Temple guard 1", kind: "foe", x: 4, y: 3 },
    { name: "Temple guard 2", kind: "foe", x: 7, y: 3 },
    { name: "Priest", kind: "foe", x: 3, y: 1 },
    { name: "Beggar", kind: "neutral", x: 14, y: 6 },
  ],
});
console.log("draw warnings:", first.warnings);
const second = applyMapUpdate(first.map, {
  tokens: [{ id: "bear", x: 5, y: 5 }, { id: "wolf", x: 5, y: 5 }, { id: "izzara", x: 5, y: 5 }],
  remove_tokens: ["Temple guard 2"],
  add_doors: [{ x: 9, y: 2, side: "e", kind: "open" }],
});
console.log("update warnings:", second.warnings);
const out = path.resolve(import.meta.dirname, "..", "..", "picture-trial");
fs.writeFileSync(path.join(out, "sample-map.svg"), renderMapSvg(first.map));
fs.writeFileSync(path.join(out, "sample-map-after-update.svg"), renderMapSvg(second.map));
console.log("written to", out);
