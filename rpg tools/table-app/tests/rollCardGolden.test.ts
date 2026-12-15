// How a roll of Lemuria's dice is drawn (web\components\RollCard.tsx), big and as a chip, was written down from the
// code as it was before dice became general (fixtures\lemuria-rollcards.golden.json). The card is held to it.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import type { TableRoll } from "../shared/protocol.ts";
import { RollCard } from "../web/components/RollCard.tsx";
import { LEMURIA_DICE } from "./helpers/lemuriaSheets.ts";
import { markup } from "./helpers/render.ts";

const file = path.join(import.meta.dirname, "fixtures", "lemuria-rollcards.golden.json");
const base = { id: "r", laneId: 1, who: "Bear", at: "2026-12-06T20:00:00.000Z" };

export const LEMURIA_ROLLS: Record<string, TableRoll> = {
  "a plain Task Roll": { ...base, kind: "task", label: "Task Roll", dice: [3, 5], kept: [3, 5], modifier: 0, total: 8, text: "2d6 (3,5) = 8" },
  "a Task Roll whose name the box leaves out": { ...base, kind: "task", label: "", dice: [3, 5], kept: [3, 5], modifier: 0, total: 8, text: "2d6 (3,5) = 8" },
  "a natural 12 from the sheet with a bonus die": { ...base, kind: "task", label: "Task Roll, 1 bonus die: Strength + Melee, +6", dice: [6, 2, 6], kept: [6, 6], modifier: 6, total: 18, natural: 12, text: "3d6 (6,2,6) keep highest 2 = 12 +6 = 18" },
  "a natural 2 with penalty dice": { ...base, kind: "task", label: "Task Roll, 2 penalty dice", dice: [1, 4, 1, 5], kept: [1, 1], modifier: -1, total: 1, natural: 2, text: "4d6 (1,4,1,5) keep lowest 2 = 2 -1 = 1" },
  "two dice alike, one dropped": { ...base, kind: "task", label: "Task Roll, 1 bonus die", dice: [5, 5, 2], kept: [5, 5], modifier: 0, total: 10, text: "3d6 (5,5,2) keep highest 2 = 10" },
  "damage d3": { ...base, kind: "damage", label: "Damage d3", dice: [6], kept: [3], modifier: 0, total: 3, text: "d3 (6→3) = 3" },
  "damage d6": { ...base, kind: "damage", label: "Damage d6", dice: [4], kept: [4], modifier: 2, total: 6, text: "1d6 (4) = 4 +2 = 6" },
  "damage d6H": { ...base, kind: "damage", label: "Damage d6H", dice: [5, 1], kept: [5], modifier: 3, total: 8, text: "2d6 (5,1) keep highest 1 = 5 +3 = 8" },
  "damage d6L": { ...base, kind: "damage", label: "Damage d6L", dice: [5, 1], kept: [1], modifier: -1, total: 0, text: "2d6 (5,1) keep lowest 1 = 1 -1 = 0" },
  "the GM's roll": { ...base, laneId: null, who: "GM", kind: "gm", label: "Chief attacks Bear", dice: [6, 6], kept: [6, 6], modifier: 2, total: 14, natural: 12, text: "2d6 (6,6) = 12 +2 = 14" },
  "the GM's roll on another die, unnamed": { ...base, laneId: null, who: "GM", kind: "gm", label: "", dice: [17], kept: [17], modifier: 0, total: 17, text: "1d20 (17) = 17" },
  "the GM's secret roll": { ...base, laneId: null, who: "GM", kind: "gm", label: "", dice: [], kept: [], modifier: 0, total: 0, text: "", secret: true },
};

test("Lemuria's rolls are drawn as they were", () => {
  const now: Record<string, { big: string; chip: string }> = {};
  for (const [name, roll] of Object.entries(LEMURIA_ROLLS)) now[name] = { big: markup(RollCard({ roll, size: "big", dice: LEMURIA_DICE })), chip: markup(RollCard({ roll, size: "chip", dice: LEMURIA_DICE })) };
  // (Only ever set by hand, once, on the code as it was: WRITE_DICE_RECORD=1.)
  if (process.env.WRITE_DICE_RECORD === "1" && !fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(now, null, 1) + "\n");
  expect(now).toEqual(JSON.parse(fs.readFileSync(file, "utf8")));
});
