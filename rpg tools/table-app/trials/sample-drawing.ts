import fs from "node:fs";
import { renderDrawingSvg, sanitizeDrawing } from "../shared/drawing.ts";

// The kind of scene the GM would send: a serpent rising from a temple pool before a warrior.
const scene = {
  title: "The Serpent of the Sunken Temple",
  format: "wide",
  background: { top: "night", bottom: "#3a3350" },
  shapes: [
    { shape: "circle", x: 118, y: 6, w: 16, fill: "moon", stroke: "none" },
    { shape: "circle", x: 112, y: 0, w: 28, fill: "moon", stroke: "none", opacity: 0.15 },
    // back wall and pillars
    { shape: "rect", x: 0, y: 30, w: 160, h: 40, fill: "darkstone", stroke: "none" },
    { shape: "polygon", points: [[100, 30], [150, 30], [160, 0], [108, 0]], fill: "night", stroke: "none", opacity: 0.55 },
    { shape: "rect", x: 14, y: 8, w: 12, h: 66, fill: "stone" },
    { shape: "rect", x: 10, y: 4, w: 20, h: 6, fill: "marble" },
    { shape: "rect", x: 62, y: 8, w: 12, h: 62, fill: "stone" },
    { shape: "rect", x: 58, y: 4, w: 20, h: 6, fill: "marble" },
    { shape: "rect", x: 136, y: 14, w: 11, h: 56, fill: "stone" },
    // altar with candles
    { shape: "rect", x: 34, y: 54, w: 22, h: 12, fill: "marble" },
    { shape: "rect", x: 38, y: 48, w: 2, h: 6, fill: "bone" },
    { shape: "rect", x: 50, y: 49, w: 2, h: 5, fill: "bone" },
    { shape: "ellipse", x: 37.5, y: 44, w: 3, h: 5, fill: "flame", stroke: "none" },
    { shape: "ellipse", x: 49.5, y: 45, w: 3, h: 5, fill: "flame", stroke: "none" },
    { shape: "circle", x: 30, y: 37, w: 30, fill: "flame", stroke: "none", opacity: 0.12 },
    // floor
    { shape: "rect", x: 0, y: 66, w: 160, h: 34, fill: "#6d665a", stroke: "none" },
    { shape: "line", x: 0, y: 78, x2: 160, y2: 78, stroke: "darkstone", width: 0.5 },
    { shape: "line", x: 0, y: 90, x2: 160, y2: 90, stroke: "darkstone", width: 0.5 },
    // pool
    { shape: "ellipse", x: 70, y: 68, w: 62, h: 20, fill: "darkstone" },
    { shape: "ellipse", x: 74, y: 70, w: 54, h: 15, fill: "sea" },
    { shape: "ellipse", x: 88, y: 73, w: 24, h: 6, fill: "water", stroke: "none", opacity: 0.5 },
    // serpent: body, belly, head
    { shape: "curve", points: [[100, 78], [108, 60], [96, 44], [106, 28], [98, 18]], stroke: "shadow", width: 11 },
    { shape: "curve", points: [[100, 78], [108, 60], [96, 44], [106, 28], [98, 18]], stroke: "jungle", width: 9 },
    { shape: "curve", points: [[101, 76], [109, 60], [97.5, 44], [107, 29]], stroke: "grass", width: 3 },
    { shape: "blob", points: [[98, 10], [84, 13], [76, 20], [86, 24], [100, 24], [106, 17]], fill: "jungle" },
    { shape: "polygon", points: [[78, 20.5], [86, 22], [84, 28]], fill: "bone" },
    { shape: "circle", x: 92, y: 13.5, w: 4, fill: "yellow" },
    { shape: "ellipse", x: 93.4, y: 14, w: 1.2, h: 3, fill: "black", stroke: "none" },
    { shape: "curve", points: [[76, 21], [70, 23], [66, 21]], stroke: "blood", width: 0.9 },
    // warrior seen from behind, left foreground
    { shape: "polygon", points: [[36, 100], [38, 78], [52, 78], [56, 100]], fill: "leather" },
    { shape: "blob", points: [[34, 80], [36, 62], [45, 58], [54, 62], [56, 80], [45, 84]], fill: "skin" },
    { shape: "blob", points: [[36, 66], [45, 60], [54, 66], [52, 74], [38, 74]], fill: "fur" },
    { shape: "circle", x: 40, y: 48, w: 11, fill: "skin" },
    { shape: "blob", points: [[39.5, 54], [39, 47], [45, 44.5], [51.5, 47], [52, 55], [45.5, 51]], fill: "black" },
    { shape: "circle", x: 50, y: 60, w: 20, fill: "bronze" },
    { shape: "circle", x: 57, y: 67, w: 6, fill: "gold" },
    { shape: "line", x: 33, y: 70, x2: 22, y2: 44, stroke: "steel", width: 1.8 },
    { shape: "line", x: 31.5, y: 68, x2: 36, y2: 66.5, stroke: "bronze", width: 1.6 },
  ],
  labels: [{ x: 45, y: 96, text: "Bear", size: 4, colour: "parchment" }],
};
const { drawing, warnings } = sanitizeDrawing(scene);
console.log(warnings, drawing.shapes.length);
fs.writeFileSync(process.argv[2], renderDrawingSvg(drawing));
