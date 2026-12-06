import { expect, test } from "vitest";
import type { Hero, SheetPenalty, Tracker } from "../shared/protocol.ts";
import { BUSY_TITLE, GM_KEEPS_TITLE, boxTrackers, isCrowded, penaltyText, shownPenalties, signed, trackerButtons, trackerText, writtenSheet } from "../web/sheet.ts";

// What the page makes of a character's live numbers (web\sheet.ts), tried with trackers built by hand: the reading
// itself is the server's and has its own tests.

// ---- Lemuria's two numbers, on the closed box ----
const lifeblood: Tracker = { id: "lifeblood", name: "Lifeblood", short: "LB", onBox: true, kind: "pool", current: 13, max: 15 };
const heroPoints: Tracker = { id: "heroPoints", name: "Hero Points", short: "HP", onBox: true, kind: "pool", current: 3, max: 5 };
/** The same two as a sheet without their lines has them, and as the game's blanks: dashes. */
const noLifeblood: Tracker = { id: "lifeblood", name: "Lifeblood", short: "LB", onBox: true, kind: "none", of: "pool" };
const noHeroPoints: Tracker = { id: "heroPoints", name: "Hero Points", short: "HP", onBox: true, kind: "none", of: "pool" };

// ---- one tracker of every other kind, as another game's pack might name them ----
const luck: Tracker = { id: "luck", name: "Luck", short: "LK", onBox: true, kind: "counter", value: 3, aside: { word: "refresh", value: 3 } };
const coin: Tracker = { id: "coin", name: "Coin", kind: "counter", value: 12500 };
const wounds: Tracker = { id: "wounds", name: "Wounds", short: "W", onBox: true, kind: "boxes", mode: "count", filled: 2, size: 11, group: 3 };
const dread: Tracker = { id: "dread", name: "Dread", short: "D", onBox: true, kind: "boxes", mode: "ticked", ticked: [true, true, false, false, false], values: [1, 2, 3, 4, 5] };
const calm: Tracker = { id: "calm", name: "Calm", short: "C", onBox: true, kind: "boxes", mode: "ticked", ticked: [false, false, false] };
const scars: Tracker = {
  id: "scars",
  name: "Scars",
  kind: "slots",
  mark: "recovering",
  slots: [
    { name: "Light", value: 2, text: "Split Lip", count: 1, marked: true },
    { name: "Deep", value: 4, restriction: "body", text: "" },
    { name: "Lasting", value: 6, text: "Bad Knee" },
  ],
};
const truths: Tracker = { id: "truths", name: "Truths", kind: "tags", tags: [{ text: "Ferry Pilot Without a Ferry" }, { text: "Owes the Wrong People", count: 1 }] };
/** A number only the Game Master changes. */
const heat: Tracker = { id: "heat", name: "Heat", short: "HT", onBox: true, gmKept: true, kind: "counter", value: 2 };

function hero(over: Partial<Hero>): Hero {
  return { name: "Bear", title: "Bear of Valgard", player: null, trackers: [], ratings: [], lists: [], rest: [], penalties: [], raw: "", ...over };
}

// ---- trackerButtons (the three answers statButtons of web\fight.ts gave) ----
test("trackerButtons: hidden for a number the GM keeps", () => {
  // A number the sheet does not have (once: no number at all) gets no buttons: the Game Master writes it first.
  expect(trackerButtons(noLifeblood, false)).toEqual({ show: false, disabled: true, title: "The GM keeps this one" });
  expect(trackerButtons(noLifeblood, true)).toEqual({ show: false, disabled: true, title: "The GM keeps this one" });
});

test("trackerButtons: disabled while the GM is busy", () => {
  expect(trackerButtons(heroPoints, true)).toEqual({ show: true, disabled: true, title: "Wait until the GM has finished" });
});

test("trackerButtons: usable between turns", () => {
  expect(trackerButtons(heroPoints, false)).toEqual({ show: true, disabled: false, title: "" });
});

test("trackerButtons: slots, tags and a tracker with gmKept get no buttons", () => {
  const none = { show: false, disabled: true, title: "The GM keeps this one" };
  for (const t of [scars, truths, heat]) {
    expect(trackerButtons(t, false)).toEqual(none);
    expect(trackerButtons(t, true)).toEqual(none);
  }
  // gmKept decides it, whatever the kind: a pool the pack leaves to the Game Master has none either.
  expect(trackerButtons({ ...lifeblood, gmKept: true }, false)).toEqual(none);
  // A line that could not be read has none, and keeps what is written for the sheet window.
  expect(trackerButtons({ ...noLifeblood, written: "lots" }, false)).toEqual(none);
});

test("trackerButtons: every kind a click can change has them", () => {
  for (const t of [lifeblood, heroPoints, luck, coin, wounds, dread, calm]) {
    expect(trackerButtons(t, false)).toEqual({ show: true, disabled: false, title: "" });
    expect(trackerButtons(t, true)).toEqual({ show: true, disabled: true, title: "Wait until the GM has finished" });
  }
});

test("the two button titles are the texts the page shows", () => {
  expect(GM_KEEPS_TITLE).toBe("The GM keeps this one");
  expect(BUSY_TITLE).toBe("Wait until the GM has finished");
});

// ---- boxTrackers ----
test("boxTrackers: the hero's trackers that stand on the box, in the sheet's order", () => {
  expect(boxTrackers(hero({ trackers: [lifeblood, heroPoints] }), [])).toEqual([lifeblood, heroPoints]);
  // The hero's own numbers, never the blanks, once there is a hero: also when a number is a dash on this sheet.
  expect(boxTrackers(hero({ trackers: [noLifeblood, heroPoints] }), [noLifeblood, noHeroPoints])).toEqual([noLifeblood, heroPoints]);
  expect(boxTrackers(hero({ trackers: [heroPoints, lifeblood] }), [noLifeblood, noHeroPoints])).toEqual([heroPoints, lifeblood]);
});

test("boxTrackers: the game's blanks when there is no hero", () => {
  expect(boxTrackers(null, [noLifeblood, noHeroPoints])).toEqual([noLifeblood, noHeroPoints]);
  expect(boxTrackers(null, [])).toEqual([]);
});

test("boxTrackers: trackers not on the box are left out", () => {
  expect(boxTrackers(hero({ trackers: [lifeblood, luck, coin, wounds, dread, heat, scars, truths] }), [])).toEqual([lifeblood, luck, wounds, dread, heat]);
  const blankCoin: Tracker = { id: "coin", name: "Coin", kind: "none", of: "counter" };
  const blankTruths: Tracker = { id: "truths", name: "Truths", kind: "none", of: "tags" };
  expect(boxTrackers(null, [noLifeblood, blankCoin, blankTruths, noHeroPoints])).toEqual([noLifeblood, noHeroPoints]);
  // A hero whose sheet was read without a pack has no trackers: the box shows none, not the blanks.
  expect(boxTrackers(hero({}), [noLifeblood, noHeroPoints])).toEqual([]);
  expect(boxTrackers(hero({ trackers: [coin, scars] }), [noLifeblood])).toEqual([]);
});

// ---- trackerText ----
test("trackerText: a pool is current/max, as written", () => {
  expect(trackerText(lifeblood)).toBe("13/15");
  expect(trackerText(heroPoints)).toBe("3/5");
  // Limits bind clicks only: below zero and above the maximum are shown as they stand.
  expect(trackerText({ ...lifeblood, current: -3, max: 12, low: true })).toBe("-3/12");
  expect(trackerText({ ...heroPoints, current: 6, max: 5 })).toBe("6/5");
  expect(trackerText({ ...lifeblood, current: 100, max: 120 })).toBe("100/120");
});

test("trackerText: a counter is its number, without the number beside it", () => {
  expect(trackerText(luck)).toBe("3");
  expect(trackerText(coin)).toBe("12500");
  expect(trackerText({ ...coin, value: 0 })).toBe("0");
  expect(trackerText({ ...coin, value: -4 })).toBe("-4");
});

test("trackerText: counted boxes are filled/size", () => {
  expect(trackerText(wounds)).toBe("2/11");
  expect(trackerText({ id: "strain", name: "Strain", kind: "boxes", mode: "count", filled: 0, size: 6 })).toBe("0/6");
  // Written above its size: shown so.
  expect(trackerText({ id: "strain", name: "Strain", kind: "boxes", mode: "count", filled: 8, size: 6 })).toBe("8/6");
});

test("trackerText: ticked boxes are how many are ticked of how many", () => {
  expect(trackerText(dread)).toBe("2/5");
  expect(trackerText(calm)).toBe("0/3");
  expect(trackerText({ ...calm, ticked: [false, true, false, true] })).toBe("2/4");
  expect(trackerText({ ...calm, ticked: [true, true, true] })).toBe("3/3");
});

test("trackerText: slots are how many hold a text of how many", () => {
  expect(trackerText(scars)).toBe("2/3");
  expect(trackerText({ id: "scars", name: "Scars", kind: "slots", slots: [{ name: "Light", text: "" }, { name: "Deep", text: "" }] })).toBe("0/2");
  expect(trackerText({ id: "scars", name: "Scars", kind: "slots", slots: [] })).toBe("0/0");
});

test("trackerText: tags are counted", () => {
  expect(trackerText(truths)).toBe("2");
  expect(trackerText({ id: "truths", name: "Truths", kind: "tags", tags: [] })).toBe("0");
});

test("trackerText: a number the sheet does not have is a dash", () => {
  const dash = "–";
  expect(trackerText(noLifeblood)).toBe(dash);
  expect(trackerText(noHeroPoints)).toBe(dash);
  expect(trackerText({ ...noLifeblood, written: "lots" })).toBe(dash);
  for (const of of ["pool", "counter", "boxes", "slots", "tags"] as const) expect(trackerText({ id: "x", name: "X", kind: "none", of })).toBe(dash);
});

// ---- penalties ----
test("shownPenalties: only those that are not 0", () => {
  const hurt: SheetPenalty = { name: "Hurt", value: -2 };
  const tired: SheetPenalty = { name: "Tired", value: -1 };
  expect(shownPenalties([hurt, { name: "Shaken", value: 0 }, tired])).toEqual([hurt, tired]);
  expect(shownPenalties([{ name: "Hurt", value: 0 }])).toEqual([]);
  expect(shownPenalties([])).toEqual([]);
  expect(shownPenalties(undefined)).toEqual([]);
});

test("penaltyText: the name and the number with a real minus sign", () => {
  const text = penaltyText({ name: "Hurt", value: -2 });
  expect(text).toBe("Hurt −2");
  // U+2212, not the hyphen of the keyboard.
  expect(text.codePointAt(5)).toBe(0x2212);
  expect(text).not.toContain("-");
  expect(penaltyText({ name: "Wound", value: -10 })).toBe("Wound −10");
  expect(penaltyText({ name: "Hurt", value: 0 })).toBe("Hurt 0");
});

// ---- isCrowded ----
test("isCrowded: false for Lemuria's two pools, also when they are dashes", () => {
  expect(isCrowded([lifeblood, heroPoints], [])).toBe(false);
  expect(isCrowded([lifeblood, heroPoints], undefined)).toBe(false);
  expect(isCrowded([noLifeblood, noHeroPoints], [])).toBe(false);
  expect(isCrowded([noLifeblood, heroPoints], undefined)).toBe(false);
  expect(isCrowded([lifeblood], [])).toBe(false);
  expect(isCrowded([], undefined)).toBe(false);
  // A penalty of 0 is not shown, so it crowds nothing.
  expect(isCrowded([lifeblood, heroPoints], [{ name: "Hurt", value: 0 }])).toBe(false);
});

test("isCrowded: true for three trackers", () => {
  const third: Tracker = { id: "arcanePower", name: "Arcane Power", short: "AP", onBox: true, kind: "pool", current: 11, max: 12 };
  expect(isCrowded([lifeblood, heroPoints, third], [])).toBe(true);
  const noThird: Tracker = { id: "arcanePower", name: "Arcane Power", short: "AP", onBox: true, kind: "none", of: "pool" };
  expect(isCrowded([noLifeblood, noHeroPoints, noThird], undefined)).toBe(true);
});

test("isCrowded: true for a ticked track", () => {
  expect(isCrowded([lifeblood, dread], [])).toBe(true);
  expect(isCrowded([dread], undefined)).toBe(true);
  // Also while its line is missing: the boxes come back with the line.
  expect(isCrowded([lifeblood, { id: "dread", name: "Dread", short: "D", onBox: true, kind: "none", of: "boxes" }], [])).toBe(true);
});

test("isCrowded: true for a counter", () => {
  expect(isCrowded([lifeblood, luck], [])).toBe(true);
  expect(isCrowded([luck], undefined)).toBe(true);
  expect(isCrowded([heat], [])).toBe(true);
});

test("isCrowded: true for a penalty that is not 0", () => {
  expect(isCrowded([lifeblood, heroPoints], [{ name: "Hurt", value: -2 }])).toBe(true);
  expect(isCrowded([noLifeblood, noHeroPoints], [{ name: "Shaken", value: 0 }, { name: "Hurt", value: -1 }])).toBe(true);
  expect(isCrowded([], [{ name: "Hurt", value: -1 }])).toBe(true);
});

// ---- signed ----
test("signed: a plus before a number above 0, nothing before 0, the minus as it is", () => {
  expect(signed(2)).toBe("+2");
  expect(signed(1)).toBe("+1");
  expect(signed(12)).toBe("+12");
  expect(signed(0)).toBe("0");
  expect(signed(-1)).toBe("-1");
  expect(signed(-10)).toBe("-10");
  expect(signed(1.5)).toBe("+1.5");
  expect(signed(-0.5)).toBe("-0.5");
});

// ---- writtenSheet ----
test("writtenSheet: the character's block as written, without its heading", () => {
  expect(writtenSheet(hero({ raw: "## Odd Two\njust some prose" }))).toBe("just some prose");
  expect(writtenSheet(hero({ raw: "## Odd One\nLifeblood: lots\nsome free text" }))).toBe("Lifeblood: lots\nsome free text");
  // Blank lines around the text go, those inside it stay.
  expect(writtenSheet(hero({ raw: "## New of Here (player: Cem)\n\n  Still being made.\n\nAsk Cem.\n\n" }))).toBe("Still being made.\n\nAsk Cem.");
});

test("writtenSheet: only the first line's heading goes; a block of nothing but its heading is empty", () => {
  expect(writtenSheet(hero({ raw: "## Odd Two" }))).toBe("");
  expect(writtenSheet(hero({ raw: "## Odd Two\n" }))).toBe("");
  expect(writtenSheet(hero({ raw: "" }))).toBe("");
  expect(writtenSheet(hero({ raw: "## Odd Two\nShe wrote ## in her notes.\nAnd more." }))).toBe("She wrote ## in her notes.\nAnd more.");
  // Text without a heading is kept whole.
  expect(writtenSheet(hero({ raw: "just some prose" }))).toBe("just some prose");
});
