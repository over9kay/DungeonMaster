import { expect, test } from "vitest";
import { buildTableNote, formatRound, openingPrompt } from "../server/round.ts";

const bear = { id: 1, label: "Bear", heroName: "Bear", playerName: null };
const wolf = { id: 2, label: "Wolf", heroName: "Wolf", playerName: null };
const anna = { id: 3, label: "Anna", heroName: null, playerName: "Anna" };

test("formatRound joins entries as Hero: text in lane order", () => {
  expect(
    formatRound([
      { laneId: 2, label: "Wolf", text: " I listen at the door. " },
      { laneId: 1, label: "Bear", text: "I kick it in." },
    ]),
  ).toBe("Bear: I kick it in.\nWolf: I listen at the door.");
});

test("formatRound drops empty entries and returns null for an empty round", () => {
  expect(formatRound([{ laneId: 1, label: "Bear", text: "   " }])).toBeNull();
  expect(formatRound([])).toBeNull();
  expect(
    formatRound([
      { laneId: 1, label: "Bear", text: "" },
      { laneId: 2, label: "Wolf", text: "I wait." },
    ]),
  ).toBe("Wolf: I wait.");
});

test("table note names the campaign folder, the dice tool and the spoiler file", () => {
  const note = buildTableNote({ campaignFolder: "The Dreamwine of Urceb", lanes: [] });
  expect(note).toContain("The Dreamwine of Urceb");
  expect(note).toContain("use exactly this one, and never create or pick another");
  expect(note).toContain("roll_dice");
  expect(note).toContain("gm-notes-SPOILERS.md");
});

test("table note lists heroes and heroless players", () => {
  const note = buildTableNote({ campaignFolder: "X", lanes: [bear, anna] });
  expect(note).toContain("- Bear");
  expect(note).toContain("- Anna (no hero yet");
  expect(note).toContain("(player: <name>)");
});

test("openingPrompt for resume", () => {
  expect(openingPrompt({ resume: true, lanes: [bear], isNewSaga: false })).toBe(
    "We are back at the table. Continue where we stopped.",
  );
});

test("openingPrompt for a new saga names the table and asks for session zero", () => {
  const p = openingPrompt({ resume: false, lanes: [bear, anna], isNewSaga: true });
  expect(p).toContain("At the table: Bear, Anna.");
  expect(p).toContain("session zero");
});

test("openingPrompt for continuing a saga names who is at the table today", () => {
  expect(openingPrompt({ resume: false, lanes: [bear, wolf], isNewSaga: false })).toBe(
    "Continue our saga. At the table today: Bear, Wolf. Give us the recap and open the scene.",
  );
});
