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

test("the GM is told to picture new important things unasked, with whatever makes pictures here", () => {
  const withPainter = buildTableNote({ campaignFolder: "Saga", lanes: [], pictures: true });
  expect(withPainter).toContain("12. Show new things without being asked.");
  expect(withPainter).toContain("with `paint` (or `draw_picture` while pictures are switched to your own drawings)");
  expect(withPainter).toMatch(/a character who matters.*a notable item.*a new area/s);
  const without = buildTableNote({ campaignFolder: "Saga", lanes: [] });
  expect(without).toContain("10. Show new things without being asked.");
  expect(without).toContain("into the same reply with `draw_picture`:");
  expect(without).not.toContain("`paint`");
});

test("a new saga starts in English without the question", () => {
  for (const pictures of [true, false]) {
    expect(buildTableNote({ campaignFolder: "Saga", lanes: [], pictures })).toMatch(/Start a new saga in English, without asking which language to play in\. If the players write in another language, simply carry on in theirs/);
  }
});

test("openingPrompt for a resume without the GM's memory asks for a recap from the saga's files", () => {
  expect(openingPrompt({ resume: true, noMemory: true, lanes: [bear], isNewSaga: false })).toBe(
    "We are back at the table, on another PC or after a break: your memory of our last evening is not available here. Read the saga's chronicle and party, and the newest transcript in its transcripts folder that is not empty, give us a short recap, then continue where we stopped.",
  );
  // The evening that was stopped is named, since resuming starts a new, empty transcript.
  expect(openingPrompt({ resume: true, noMemory: true, lastTranscript: "transcripts/2026-11-27-1957.md", lanes: [bear], isNewSaga: false })).toContain(
    "the transcript of that evening (transcripts/2026-11-27-1957.md in the saga's folder)",
  );
  // The flag only matters when resuming.
  expect(openingPrompt({ resume: false, noMemory: true, lanes: [bear, wolf], isNewSaga: false })).toBe(
    "Continue our saga. At the table today: Bear, Wolf. Give us the recap and open the scene.",
  );
  expect(openingPrompt({ resume: true, noMemory: false, lanes: [bear], isNewSaga: false })).toBe(
    "We are back at the table. Continue where we stopped.",
  );
});
