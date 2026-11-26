// Throwaway: draws sample maps into dist/ so they can be looked at in the browser
// (http://localhost:4747/sample-map.svg and /sample-sprites.svg while the Table runs).
import fs from "node:fs";
import path from "node:path";
import { FEATURE_KINDS, FIGURES, sanitizeMap } from "../shared/map.ts";
import { renderMapSvg } from "../shared/mapRender.ts";

const scene = sanitizeMap({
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
  ],
  features: [
    { x: 3, y: 0, kind: "altar", label: "Altar" },
    { x: 8, y: 0, kind: "statue" },
    { x: 2, y: 4, kind: "pillar" },
    { x: 9, y: 4, kind: "pillar" },
    { x: 11, y: 1, kind: "chest", label: "Offerings" },
    { x: 12, y: 1, kind: "bookshelf" },
    { x: 12, y: 7, kind: "tree" },
    { x: 14, y: 9, kind: "tree" },
    { x: 13, y: 8, kind: "well" },
    { x: 7, y: 8, kind: "fire", label: "Brazier" },
    { x: 1, y: 6, kind: "barrel" },
    { x: 2, y: 6, kind: "crate" },
    { x: 2, y: 9, kind: "rock" },
    { x: 9, y: 9, kind: "cart" },
    { x: 8, y: 3, kind: "stairs", label: "Down" },
  ],
  tokens: [
    { id: "bear", name: "Bear", kind: "hero", figure: "warrior", x: 5, y: 6 },
    { id: "wolf", name: "Wolf", kind: "hero", figure: "rogue", x: 6, y: 6 },
    { id: "izzara", name: "Izzara", kind: "ally", figure: "sorcerer", x: 6, y: 7 },
    { name: "Temple guard 1", kind: "foe", figure: "guard", x: 4, y: 3 },
    { name: "Temple guard 2", kind: "foe", figure: "guard", x: 7, y: 3 },
    { name: "High priest", kind: "foe", figure: "priest", x: 3, y: 1 },
    { name: "Temple serpent", kind: "foe", figure: "serpent", x: 6, y: 2 },
    { name: "Beggar", kind: "neutral", x: 14, y: 6 },
    { name: "Hound", kind: "ally", figure: "beast", x: 4, y: 7 },
    { name: "Acolyte 1", kind: "foe", figure: "priest", x: 8, y: 2 },
    { name: "Acolyte 2", kind: "foe", figure: "priest", x: 8, y: 2 },
    { name: "Rat 1", kind: "foe", figure: "beast", x: 11, y: 3 },
    { name: "Rat 2", kind: "foe", figure: "beast", x: 11, y: 3 },
    { name: "Rat 3", kind: "foe", figure: "beast", x: 11, y: 3 },
    { name: "Rat 4", kind: "foe", figure: "beast", x: 11, y: 3 },
    { name: "Rat 5", kind: "foe", figure: "beast", x: 11, y: 3 },
  ],
});
console.log("warnings:", scene.warnings);

const kinds = ["hero", "ally", "foe", "neutral"];
const sheet = sanitizeMap({
  title: "Every figure and every object",
  width: 13,
  height: 7,
  areas: [{ id: "floor", terrain: "stone", walls: false, x: 0, y: 0, w: 13, h: 7 }],
  tokens: FIGURES.map((figure, i) => ({ name: figure, figure, kind: kinds[i % 4], x: 1 + (i % 6) * 2, y: Math.floor(i / 6) })),
  features: FEATURE_KINDS.map((kind, i) => ({ kind, label: kind, x: (i % 13), y: 3 + Math.floor(i / 13) * 2 })),
});

const out = path.resolve(import.meta.dirname, "..", "dist");
fs.writeFileSync(path.join(out, "sample-map.svg"), renderMapSvg(scene.map));
fs.writeFileSync(path.join(out, "sample-sprites.svg"), renderMapSvg(sheet.map));
console.log("written to", out);
