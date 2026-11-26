import { expect, test } from "vitest";
import { DEFAULT_WIDTHS, dragWidths, fitWidths } from "../web/layout.ts";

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
