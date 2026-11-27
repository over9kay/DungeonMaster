import { expect, test } from "vitest";
import { DEFAULT_LAYOUT, DEFAULT_WIDTHS, dragGroup, dragWidths, fitGroup, fitWidths, readLayout } from "../web/layout.ts";

test("in a wide window the areas keep the widths that were chosen", () => {
  expect(fitWidths({ players: 400, side: 500 }, 1900)).toEqual({ players: 400, side: 500 });
  expect(fitWidths(DEFAULT_WIDTHS, 1900)).toEqual(DEFAULT_WIDTHS);
});

test("in a smaller window the pictures give way first, then the players, and the story keeps its room", () => {
  expect(fitWidths({ players: 400, side: 500 }, 1200)).toEqual({ players: 400, side: 464 });
  expect(fitWidths({ players: 400, side: 500 }, 900)).toEqual({ players: 364, side: 200 });
  expect(fitWidths({ players: 400, side: 500 }, 300)).toEqual({ players: 220, side: 200 });
});

test("nonsense widths become usable ones", () => {
  expect(fitWidths({ players: -50, side: NaN }, 1900)).toEqual({ players: 220, side: 380 });
  expect(fitWidths(null as any, 1900)).toEqual(DEFAULT_WIDTHS);
});

test("dragging a divider changes the area beside it and stops at the limits", () => {
  const start = { players: 340, side: 380 };
  expect(dragWidths(start, "players", 100, 1900)).toEqual({ players: 440, side: 380 });
  expect(dragWidths(start, "players", -500, 1900)).toEqual({ players: 220, side: 380 });
  // Moving the right divider to the left makes the pictures wider.
  expect(dragWidths(start, "side", -100, 1900)).toEqual({ players: 340, side: 480 });
  expect(dragWidths(start, "side", 900, 1900)).toEqual({ players: 340, side: 200 });
  // Neither can push the story below its smallest width.
  expect(dragWidths(start, "players", 5000, 1900)).toEqual({ players: 1184, side: 380 });
  expect(dragWidths(start, "side", -5000, 1900)).toEqual({ players: 340, side: 1224 });
});

test("the bottom frame keeps its chosen height where it fits, and never crowds out the rest", () => {
  expect(fitGroup(200, 900)).toBe(200);
  expect(fitGroup(DEFAULT_LAYOUT.group, 900)).toBe(110);
  // Too high for the window: as high as leaves room above it.
  expect(fitGroup(800, 900)).toBe(580);
  // Never lower than one line of writing, even in a very low window.
  expect(fitGroup(10, 900)).toBe(72);
  expect(fitGroup(500, 300)).toBe(72);
  expect(fitGroup(NaN, 900)).toBe(110);
  expect(fitGroup("big", 900)).toBe(110);
});

test("dragging the bar above the bottom frame up makes it higher, down lower, within the limits", () => {
  expect(dragGroup(110, -90, 900)).toBe(200);
  expect(dragGroup(200, 60, 900)).toBe(140);
  expect(dragGroup(110, 500, 900)).toBe(72);
  expect(dragGroup(110, -5000, 900)).toBe(580);
});

test("what was remembered is read piece by piece, also from before the bottom frame existed", () => {
  expect(readLayout('{"players":400,"side":300,"group":150}')).toEqual({ players: 400, side: 300, group: 150 });
  expect(readLayout('{"players":400,"side":300}')).toEqual({ players: 400, side: 300, group: 110 });
  expect(readLayout('{"players":"wide","group":null}')).toEqual(DEFAULT_LAYOUT);
  expect(readLayout("not json")).toEqual(DEFAULT_LAYOUT);
  expect(readLayout(null)).toEqual(DEFAULT_LAYOUT);
  expect(readLayout("7")).toEqual(DEFAULT_LAYOUT);
});
