import { expect, test } from "vitest";
import { renderInventorySvg, sanitizeInventory } from "../shared/inventory.ts";

const sword = {
  name: "Frostbiss",
  note: "Valgardisches Langschwert, d6+2, klirrend kalt",
  shapes: [
    { shape: "rect", x: 46, y: 8, w: 8, h: 60, fill: "steel", rotate: 45 },
    { shape: "rect", x: 34, y: 62, w: 32, h: 6, fill: "bronze", rotate: 45 },
    { shape: "circle", x: 20, y: 72, w: 10, fill: "gold" },
    { shape: "line", x: 10, y: 90, x2: 90, y2: 90, stroke: "#336699", width: 3 },
    { shape: "polygon", points: [[50, 5], [60, 20], [40, 20]], fill: "none" },
  ],
};

test("a sheet keeps who carries what, with names, notes, counts and drawings", () => {
  const { sheet, warnings } = sanitizeInventory({
    title: "Inventar",
    groups: [{ name: "Thorvald", items: [sword, { name: "Fackeln", count: 3, shapes: [{ shape: "rect", x: 45, y: 30, w: 10, h: 60, fill: "wood" }] }] }],
  });
  expect(warnings).toEqual([]);
  expect(sheet.title).toBe("Inventar");
  expect(sheet.groups[0].items.map((i) => [i.name, i.count, i.shapes.length])).toEqual([["Frostbiss", 1, 5], ["Fackeln", 3, 1]]);
  const [blade, , pommel, line, tip] = sheet.groups[0].items[0].shapes;
  expect(blade).toMatchObject({ shape: "rect", fill: "#b4bbc0", stroke: "#2a1f14", rotate: 45 });
  // A circle is an ellipse as wide as it is high.
  expect(pommel).toMatchObject({ shape: "ellipse", w: 10, h: 10, fill: "#e2c14a" });
  expect(line).toMatchObject({ shape: "line", fill: "none", stroke: "#336699", width: 3 });
  expect(tip).toMatchObject({ shape: "polygon", fill: "none" });
});

test("nonsense is left out or put right, never drawn as it came", () => {
  const { sheet, warnings } = sanitizeInventory({
    title: "<script>alert(1)</script>",
    groups: [
      "junk",
      { name: "A", items: [null, { note: "no name" }, { name: "Odd", shapes: [{ shape: "star" }, { shape: "polygon", points: [[1, 1]] }, { shape: "rect", x: 9999, y: -9999, w: -5, fill: "url(#x)", stroke: "javascript:alert(1)" }, 7] }] },
      { name: "Empty", items: [] },
    ],
  });
  expect(sheet.groups).toHaveLength(1);
  const odd = sheet.groups[0].items[0];
  expect(odd.shapes).toHaveLength(1);
  expect(odd.shapes[0]).toMatchObject({ x: 120, y: -20, w: 0.5, fill: "#b9b1a0", stroke: "#2a1f14" });
  expect(warnings.join(" ")).toContain("2 items left out");
  const svg = renderInventorySvg(sheet);
  expect(svg).not.toContain("<script");
  expect(svg).not.toContain("javascript:");
  expect(svg).toContain("&lt;script&gt;");
});

test("an item without a drawing gets a plain mark, and the GM is told", () => {
  const { sheet, warnings } = sanitizeInventory({ groups: [{ name: "A", items: [{ name: "Rope" }] }] });
  expect(warnings.join(" ")).toContain("no drawing");
  expect(sheet.title).toBe("Inventory");
  expect(renderInventorySvg(sheet)).toContain("<polygon");
});

test("the sheet shows every name, note and count in real writing, each drawing inside its own box", () => {
  const { sheet } = sanitizeInventory({
    title: "Inventar von Thorvald und Sigrun",
    groups: [
      { name: "Thorvald", items: [sword, { name: "Fackeln", count: 3, shapes: [] }] },
      { name: "Sigrun", items: [{ name: "Heiltrank", note: "Stellt 1d6 Lebenskraft wieder her, schmeckt nach Rauch und altem Honig und noch viel mehr Text der abgeschnitten wird am Ende", shapes: [] }] },
    ],
  });
  const svg = renderInventorySvg(sheet);
  for (const word of ["Inventar von Thorvald und Sigrun", ">Thorvald<", ">Sigrun<", ">Frostbiss<", ">Fackeln<", "×3", ">Heiltrank<", "Valgardisches Langschwert"]) expect(svg).toContain(word);
  expect((svg.match(/class="item"/g) ?? []).length).toBe(3);
  expect((svg.match(/<clipPath/g) ?? []).length).toBe(3);
  // A long note is wrapped and cut, never run across the card.
  const notes = [...svg.matchAll(/class="item-note"[^>]*>([^<]*)</g)].map((m) => m[1]);
  expect(Math.max(...notes.map((n) => n.length))).toBeLessThan(40);
  expect(notes.at(-1)!.endsWith("…")).toBe(true);
  expect(svg.startsWith("<svg")).toBe(true);
  expect(svg.endsWith("</svg>")).toBe(true);
});

test("a sheet with nothing on it still draws", () => {
  expect(renderInventorySvg(sanitizeInventory({}).sheet)).toContain("Nothing is carried.");
});
