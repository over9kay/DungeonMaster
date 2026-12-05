import { expect, test } from "vitest";
import { renderDrawingSvg, sanitizeDrawing } from "../shared/drawing.ts";

test("a drawing is cleaned up: known shapes, colours and sizes only", () => {
  const { drawing, warnings } = sanitizeDrawing({
    title: "  The   Gate\n",
    format: "tall",
    background: { top: "night", bottom: "url(#x)" },
    shapes: [
      { shape: "rect", x: 0, y: 60, w: 100, h: 80, fill: "sand", stroke: "none" },
      { shape: "circle", x: 70, y: 5, w: 12, h: 99, fill: "MOON" },
      { shape: "blob", points: [[10, 90], [40, 60], [80, 90]], fill: "javascript:alert(1)", opacity: 7 },
      { shape: "curve", points: [[0, 0], [9999, -9999]], stroke: "jungle", width: 500 },
      { shape: "curve", points: [[1, 1]] },
      { shape: "image", href: "http://example.com/x.png" },
      { shape: "polygon", points: [[1, 1], ["2", 2], [3, 3]] },
      "nonsense",
    ],
    labels: [{ x: 50, y: 500, text: "<b>Bear</b>", size: 100 }, { text: "" }, 7],
  });
  expect(drawing.title).toBe("The Gate");
  expect(drawing.format).toBe("tall");
  expect(drawing.background).toEqual({ top: "#1b2238", bottom: "#1b2238" });
  expect(drawing.shapes.map((s) => s.shape)).toEqual(["rect", "ellipse", "blob", "curve"]);
  expect(drawing.shapes[1]).toMatchObject({ w: 12, h: 12, fill: "#f1ecd0" });
  expect(drawing.shapes[2]).toMatchObject({ fill: "#b9b1a0", opacity: 1 });
  expect(drawing.shapes[3]).toMatchObject({ fill: "none", stroke: "#2f5d3a", width: 20, points: [[0, 0], [200, -140]] });
  expect(drawing.labels).toEqual([{ x: 50, y: 140, text: "<b>Bear</b>", size: 9, colour: "#2a1f14" }]);
  expect(warnings).toEqual(["4 shapes were left out (unknown kind, or too few points)."]);
});

test("nonsense becomes an empty drawing instead of an error, and long ones are cut", () => {
  expect(sanitizeDrawing(null).drawing).toMatchObject({ title: "Drawing", format: "wide", shapes: [], labels: [] });
  const many = sanitizeDrawing({ shapes: Array.from({ length: 300 }, () => ({ shape: "rect" })) });
  expect(many.drawing.shapes.length).toBe(160);
  expect(many.warnings).toEqual(["Only the first 160 shapes were drawn."]);
});

test("the picture is drawn from the cleaned data only, with its title for the history", () => {
  const { drawing } = sanitizeDrawing({
    title: "Bear & the <Serpent>",
    shapes: [
      { shape: "rect", x: 0, y: 70, w: 160, h: 30, fill: "sand" },
      { shape: "blob", points: [[10, 90], [40, 60], [80, 90]], fill: "jungle" },
      { shape: "curve", points: [[0, 0], [50, 50], [100, 0]], stroke: "blood", width: 3 },
      { shape: "ellipse", x: 10, y: 10, w: 20, h: 10, rotate: 30, opacity: 0.5 },
      { shape: "line", x: 1, y: 2, x2: 3, y2: 4 },
      { shape: "polygon", points: [[1, 1], [2, 2], [3, 1]] },
    ],
    labels: [{ x: 20, y: 20, text: 'A "sign"', colour: "white" }],
  });
  const svg = renderDrawingSvg(drawing);
  expect(svg.startsWith("<svg xmlns=")).toBe(true);
  expect(svg).toContain("<title>Bear &amp; the &lt;Serpent&gt;</title>");
  expect(svg).toContain('viewBox="0 0 166 115"');
  expect(svg).toMatch(/<path d="M10 90C[\d. C-]+Z" fill="#2f5d3a"/);
  expect(svg).toMatch(/<path d="M0 0C[\d. C-]+ 100 0" fill="none" stroke="#8a1c14" stroke-width="3"/);
  expect(svg).toContain('opacity="0.5" transform="rotate(30 20 15)"');
  expect(svg).toContain("A &quot;sign&quot;</text>");
  // Light writing gets a dark edge.
  expect(svg).toContain('fill="#fffaf0" stroke="#2a1f14"');
  expect(svg).not.toMatch(/<script|href|javascript|<image|<foreignObject/i);
});
