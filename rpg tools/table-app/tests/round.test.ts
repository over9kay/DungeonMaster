import { expect, test } from "vitest";
import type { TableRoll } from "../shared/protocol.ts";
import { buildTableNote, formatRound, openingPrompt } from "../server/table/round.ts";
import { bolGame } from "./helpers/tableHelpers.ts";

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
  const note = buildTableNote({ game: bolGame, campaignFolder: "The Dreamwine of Urceb", lanes: [] });
  expect(note).toContain("The Dreamwine of Urceb");
  expect(note).toContain("use exactly this one, and never create or pick another");
  expect(note).toContain("roll_dice");
  expect(note).toContain("gm-notes-SPOILERS.md");
});

test("table note lists heroes and heroless players", () => {
  const note = buildTableNote({ game: bolGame, campaignFolder: "X", lanes: [bear, anna] });
  expect(note).toContain("- Bear");
  expect(note).toContain("- Anna (no hero yet");
  expect(note).toContain("(player: <name>)");
});

test("openingPrompt for resume", () => {
  expect(openingPrompt({ campaign: "saga", resume: true, lanes: [bear], isNewSaga: false })).toBe(
    "We are back at the table. Continue where we stopped.",
  );
});

test("openingPrompt adds the hero conditions still on screen as one sentence", () => {
  const conditions = "Wolf Poisoned; Izzara Stunned";
  expect(openingPrompt({ campaign: "saga", resume: true, lanes: [bear], isNewSaga: false, conditions })).toBe(
    "We are back at the table. Continue where we stopped. Conditions still on screen from before: Wolf Poisoned; Izzara Stunned.",
  );
  expect(openingPrompt({ campaign: "saga", resume: false, lanes: [bear, wolf], isNewSaga: false, conditions })).toBe(
    "Continue our saga. At the table today: Bear, Wolf. Give us the recap and open the scene. Conditions still on screen from before: Wolf Poisoned; Izzara Stunned.",
  );
  expect(openingPrompt({ campaign: "saga", resume: false, lanes: [bear], isNewSaga: false, conditions: null })).not.toContain("still on screen");
});

test("openingPrompt for a new saga names the table and asks for session zero", () => {
  const p = openingPrompt({ campaign: "saga", resume: false, lanes: [bear, anna], isNewSaga: true });
  expect(p).toContain("At the table: Bear, Anna.");
  expect(p).toContain("session zero");
});

test("openingPrompt for continuing a saga names who is at the table today", () => {
  expect(openingPrompt({ campaign: "saga", resume: false, lanes: [bear, wolf], isNewSaga: false })).toBe(
    "Continue our saga. At the table today: Bear, Wolf. Give us the recap and open the scene.",
  );
});

test("the GM is told to picture new important things unasked, with whatever makes pictures here", () => {
  const withPainter = buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [], pictures: true });
  expect(withPainter).toContain("12. Show new things without being asked.");
  expect(withPainter).toContain("with `paint` (or `draw_picture` while pictures are switched to your own drawings)");
  expect(withPainter).toMatch(/a character who matters.*a notable item.*a new area/s);
  const without = buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [] });
  expect(without).toContain("10. Show new things without being asked.");
  expect(without).toContain("into the same reply with `draw_picture`:");
  expect(without).not.toContain("`paint`");
});

test("a new saga starts in English without the question", () => {
  for (const pictures of [true, false]) {
    expect(buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [], pictures })).toMatch(/Start a new saga in English, without asking which language to play in\. If the players write in another language, simply carry on in theirs/);
  }
});

test("openingPrompt for a resume without the GM's memory asks for a recap from the saga's files", () => {
  expect(openingPrompt({ campaign: "saga", resume: true, noMemory: true, lanes: [bear], isNewSaga: false })).toBe(
    "We are back at the table, on another PC or after a break: your memory of our last evening is not available here. Read the saga's chronicle and party, and the newest transcript in its transcripts folder that is not empty, give us a short recap, then continue where we stopped.",
  );
  // The evening that was stopped is named, since resuming starts a new, empty transcript.
  expect(openingPrompt({ campaign: "saga", resume: true, noMemory: true, lastTranscript: "transcripts/2026-11-27-1957.md", lanes: [bear], isNewSaga: false })).toContain(
    "the transcript of that evening (transcripts/2026-11-27-1957.md in the saga's folder)",
  );
  // The flag only matters when resuming.
  expect(openingPrompt({ campaign: "saga", resume: false, noMemory: true, lanes: [bear, wolf], isNewSaga: false })).toBe(
    "Continue our saga. At the table today: Bear, Wolf. Give us the recap and open the scene.",
  );
  expect(openingPrompt({ campaign: "saga", resume: true, noMemory: false, lanes: [bear], isNewSaga: false })).toBe(
    "We are back at the table. Continue where we stopped.",
  );
});

test("the note asks for labelled character lines and a hidden voice hint, after the fight rule", () => {
  for (const pictures of [false, true]) {
    const note = buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [], pictures });
    const n = pictures ? 15 : 13;
    expect(note).toContain(`
${n}. Your replies are read aloud, and the people of the story (not the heroes) can speak in voices of their own.`);
    expect(note).toContain('`**Tarsk:** "Turn back, fools!" he snarls.`');
    expect(note).toContain("`<!-- voice: Tarsk, man, young -->`");
    expect(note).toContain("Never read or write `cast.json`.");
    expect(note.indexOf(`${n - 1}. When a fight begins`)).toBeLessThan(note.indexOf(`${n}. Your replies are read aloud`));
  }
});

// ---------- the Table's dice and the fight ----------


const roll = (over: Partial<TableRoll> = {}): TableRoll => ({
  id: "r1", laneId: 1, who: "Bear", kind: "task", label: "Task Roll, 1 bonus die", dice: [2, 5, 6], kept: [5, 6], modifier: 2, total: 13,
  text: "3d6 (2,5,6) keep highest 2 = 11 +2 = 13", at: "2026-11-29T20:00:00.000Z", ...over,
});

test("formatRound puts a player's Table dice after their words, or alone", () => {
  expect(formatRound([{ laneId: 1, label: "Bear", text: "I cleave the guard.", rolls: [roll()] }])).toBe(
    "Bear: I cleave the guard. [Table dice: Task Roll, 1 bonus die: 3d6 (2,5,6) keep highest 2 = 11 +2 = 13]",
  );
  expect(formatRound([{ laneId: 2, label: "Wolf", text: "  ", rolls: [roll({ label: "Damage d6H", text: "2d6 (2,5) keep highest 1 = 5" })] }])).toBe("Wolf: [Table dice: Damage d6H: 2d6 (2,5) keep highest 1 = 5]");
  expect(
    formatRound([
      { laneId: 2, label: "Wolf", text: "", rolls: [] },
      { laneId: 1, label: "Bear", text: "", rolls: [roll({ dice: [6, 6], kept: [6, 6], natural: 12, label: "Task Roll", text: "2d6 (6,6) = 12" }), roll({ label: "Damage d6", text: "1d6 (4) = 4" })] },
    ]),
  ).toBe("Bear: [Table dice: Task Roll: 2d6 (6,6) = 12, natural 12; Damage d6: 1d6 (4) = 4]");
});

test("openingPrompt without the GM's memory tells it the fight on screen", () => {
  const p = openingPrompt({ campaign: "saga", resume: true, noMemory: true, lanes: [bear], isNewSaga: false, board: "Fight, round 2, turn: Chief." });
  expect(p.endsWith("continue where we stopped. The fight on screen now: Fight, round 2, turn: Chief.")).toBe(true);
  expect(openingPrompt({ campaign: "saga", resume: true, noMemory: false, lanes: [bear], isNewSaga: false, board: "Fight" })).toBe("We are back at the table. Continue where we stopped.");
  expect(openingPrompt({ campaign: "saga", resume: true, noMemory: true, lanes: [bear], isNewSaga: false, board: null })).not.toContain("fight");
});

test("the note explains the Table dice, button changes to party.md and the fight tools", () => {
  for (const pictures of [false, true]) {
    const note = buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [], pictures });
    expect(note).toContain("5. For your own rolls (NPCs, creatures, damage) use the `roll_dice` tool");
    expect(note).toContain("Give each roll a short `for`");
    expect(note).toContain("Mark a Task Roll with `task: true`; only then do the players see a natural 12 or 2 on your roll.");
    expect(note).toContain("`[Table dice: …]`: they are already rolled, so never roll again for them.");
    expect(note).toContain("6. Save Lifeblood and Hero Point changes to `party.md` as they happen, because the screen shows them live. Change only that number with Edit");
    expect(note).toContain("`(Table: since your last reply the players changed on screen: …)`");
    const n = pictures ? 14 : 12;
    expect(note).toContain(`\n${n}. When a fight begins, put it on the players' screen with \`start_fight\``);
    for (const word of ["update_fight", "end_fight", "Never write `fight.json` yourself."]) expect(note).toContain(word);
    // The fight rule comes after the language rule.
    expect(note.indexOf(`${n - 1}. Start a new saga in English`)).toBeLessThan(note.indexOf(`${n}. When a fight begins`));
  }
});

test("the note tells the GM about secret rolls and modifiers that already hold the sheet's numbers", () => {
  const note = buildTableNote({ game: bolGame, campaignFolder: "Saga", lanes: [] });
  expect(note).toContain("`secret: true`");
  expect(note).toContain("the players see only that you rolled");
  expect(note).toContain("e.g. `Task Roll: Strength + Melee, +6`");
  expect(note).toContain("Never write a secret roll's dice, result or purpose in your reply");
});
