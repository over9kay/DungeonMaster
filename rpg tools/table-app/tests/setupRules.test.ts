// What the start page offers for the picked campaign: Start, Resume, and whose characters may come along.
import { expect, test } from "vitest";
import type { CampaignInfo, SystemInfo } from "../shared/protocol.ts";
import { campaignReason, filterGames, firstCampaign, gameOf, lookOf, playedText, setupOffer, shownCampaigns, somethingToPutRight } from "../web/setupRules.ts";

const PACK_PROBLEM = 'The rules pack "bol" cannot be used: its table.md has nothing under the heading "Fights".';
const good: CampaignInfo = { folder: "Good", saga: "Good", heroes: ["Bear"], hasSavedEvening: true, system: "bol", systemName: "Barbarians of Lemuria" };
const damaged: CampaignInfo = { folder: "Damaged", saga: "Damaged", heroes: ["Wolf"], hasSavedEvening: true, problem: "Its campaign.json is damaged (not valid JSON), so the Table does not know which game this is." };
const fate: CampaignInfo = { folder: "Fate", saga: "Fate", heroes: [], hasSavedEvening: false, system: "fate", problem: 'The rules pack "fate" is not on this PC.' };
const SYSTEMS: SystemInfo[] = [{ id: "bol", name: "Barbarians of Lemuria", campaign: "saga", character: "hero", characters: "heroes", look: "torchlit", badge: "Lemuria", box: ["LB", "HP"] }];
const offer = (choice: string | null, over: Partial<Parameters<typeof setupOffer>[0]> = {}) => setupOffer({ campaigns: [damaged, good, fate], systems: SYSTEMS, choice, seats: 1, newName: "", system: "bol", ...over });

test("a campaign that can be played offers Start, and Resume when it has a saved evening", () => {
  expect(offer("Good")).toMatchObject({ problem: null, unplayable: false, canResume: true });
  expect(setupOffer({ campaigns: [{ ...good, hasSavedEvening: false }], systems: SYSTEMS, choice: "Good", seats: 1, newName: "" }).canResume).toBe(false);
});

test("a campaign that cannot be played has Start off and no Resume, and says why before anything else", () => {
  for (const c of [damaged, fate]) {
    // Not even an empty table or too many players is said first: nothing the players do here would help.
    for (const seats of [0, 1, 9]) {
      expect(offer(c.folder, { seats }), `${c.folder} ${seats}`).toEqual({
        problem: `This campaign cannot be started. ${c.problem}`,
        unplayable: true,
        canResume: false,
        bringFrom: [good],
      });
    }
  }
});

test("the seats and the new campaign's name are checked as before", () => {
  expect(offer("Good", { seats: 7 }).problem).toBe("The table seats at most 6 players.");
  expect(offer("Good", { seats: 0 }).problem).toBe("Pick at least one hero or add a player.");
  expect(offer(null, { newName: "  " }).problem).toBe("Give the new saga a name.");
  expect(offer(null, { newName: "Red Sands" })).toMatchObject({ problem: null, unplayable: false, canResume: false });
});

test("characters can be brought along only from campaigns that can be played", () => {
  expect(offer(null).bringFrom).toEqual([good]);
});

test("the page opens on the campaign played last that can be played, and on an unplayable one only when there is no other", () => {
  expect(firstCampaign([damaged, good, fate])).toBe(good);
  expect(firstCampaign([damaged, fate])).toBe(damaged);
  expect(firstCampaign([])).toBeUndefined();
});

test("a pack's mistake stands once at the top: its campaigns only point to it", () => {
  const systems: SystemInfo[] = [{ id: "bol", problem: PACK_PROBLEM }];
  const broken = { ...good, systemName: undefined, problem: PACK_PROBLEM };
  expect(campaignReason(broken, systems)).toBe("Its rules pack cannot be used (see above).");
  expect(setupOffer({ campaigns: [broken], systems, choice: "Good", seats: 1, newName: "" }).problem).toBe("This campaign cannot be started. Its rules pack cannot be used (see above).");
  // A campaign's own trouble, and a pack that is simply not on this PC (no line at the top), are said in full.
  expect(campaignReason(damaged, systems)).toBe(damaged.problem);
  expect(campaignReason(fate, systems)).toBe(fate.problem);
  expect(campaignReason(good, SYSTEMS)).toBeUndefined();
});

test("the page offers to look again exactly when something on it could have been put right", () => {
  expect(somethingToPutRight([good], SYSTEMS)).toBe(false);
  expect(somethingToPutRight([good, damaged], SYSTEMS)).toBe(true);
  expect(somethingToPutRight([good], [{ id: "tales", problem: "The rules pack \"tales\" cannot be used: it has no system.json." }])).toBe(true);
  // A game with no pack on this PC stays that way however often the page looks: nothing to offer.
  expect(somethingToPutRight([good, fate], SYSTEMS)).toBe(false);
});

// ---- the start page as cards ----
const TALES: SystemInfo = { id: "tales", name: "Tales of the Loop Road", campaign: "mystery", character: "kid", characters: "kids", look: "lantern", badge: "Loop Road", box: ["GR", "LK"] };
const loop: CampaignInfo = { folder: "Loop", saga: "Loop", heroes: ["Mirela"], hasSavedEvening: false, system: "tales", systemName: "Tales of the Loop Road" };

test("a new campaign needs its game, and speaks that game's words", () => {
  const two = [...SYSTEMS, TALES];
  const fresh = (over: Partial<Parameters<typeof setupOffer>[0]>) => setupOffer({ campaigns: [good, loop], systems: two, choice: null, seats: 1, newName: "Summer", system: "tales", ...over });
  expect(fresh({}).problem).toBeNull();
  expect(fresh({ system: null }).problem).toBe("Choose the rule system for the new campaign.");
  // A game this Table has no pack for (or a broken one) is no choice.
  expect(fresh({ system: "shadowrun" }).problem).toBe("Choose the rule system for the new campaign.");
  expect(fresh({ systems: [...SYSTEMS, { id: "tales", problem: "broken" }] }).problem).toBe("Choose the rule system for the new campaign.");
  expect(fresh({ seats: 0 }).problem).toBe("Pick at least one kid or add a player.");
  expect(fresh({ newName: "" }).problem).toBe("Give the new mystery a name.");
  // Before a game is chosen the plain words stand in.
  expect(fresh({ system: null, newName: "" }).problem).toBe("Give the new campaign a name.");
  expect(setupOffer({ campaigns: [good, loop], systems: two, choice: "Loop", seats: 0, newName: "" }).problem).toBe("Pick at least one kid or add a player.");
});

test("characters come along into a new campaign only from a campaign of the same game", () => {
  const two = [...SYSTEMS, TALES];
  const from = (system: string | null) => setupOffer({ campaigns: [good, loop, damaged, fate], systems: two, choice: null, seats: 1, newName: "x", system }).bringFrom;
  expect(from("tales")).toEqual([loop]);
  expect(from("bol")).toEqual([good]);
  // No game chosen yet: every playable campaign (the choice is made before the seats are).
  expect(from(null)).toEqual([good, loop]);
});

test("a card wears its campaign's look: its own choice, else its game's, else the plain one", () => {
  const two = [...SYSTEMS, TALES];
  expect(lookOf(good, two)).toBe("torchlit");
  expect(lookOf(loop, two)).toBe("lantern");
  expect(lookOf({ ...loop, look: "neon" }, two)).toBe("neon");
  expect(lookOf(fate, two)).toBe("torchlit");
  expect(lookOf(damaged, two)).toBe("torchlit");
  expect(lookOf(undefined, two)).toBe("torchlit");
  expect(gameOf(loop, two)?.badge).toBe("Loop Road");
  expect(gameOf(loop, [{ id: "tales", problem: "broken" }])).toBeUndefined();
});

test("a card says when its campaign was last played, counted in calendar days", () => {
  const now = new Date(2026, 11, 6, 9, 0);
  const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).getTime();
  expect(playedText(undefined, now)).toBe("Not played yet");
  expect(playedText(0, now)).toBe("Not played yet");
  expect(playedText(at(2026, 11, 6, 1), now)).toBe("Played today");
  // Late last night is yesterday, though it is less than a day ago.
  expect(playedText(at(2026, 11, 5, 23), now)).toBe("Played yesterday");
  expect(playedText(at(2026, 11, 4), now)).toBe("Played 2 days ago");
  expect(playedText(at(2026, 10, 30), now)).toBe("Played 6 days ago");
  expect(playedText(at(2026, 10, 29), now)).toBe("Played last week");
  expect(playedText(at(2026, 10, 22), now)).toBe("Played 2 weeks ago");
  expect(playedText(at(2026, 8, 6), now)).toBe("Played 3 months ago");
  expect(playedText(at(2025, 0, 1), now)).toBe("Played over a year ago");
  // A clock set back: never "in the future".
  expect(playedText(at(2026, 11, 9), now)).toBe("Played today");
});

test("the filter above the cards is there only when there is more than one game, and shows that game's campaigns", () => {
  expect(filterGames([good], SYSTEMS)).toEqual([]);
  expect(filterGames([good, loop], [...SYSTEMS, TALES])).toEqual([{ id: "bol", badge: "Lemuria" }, { id: "tales", badge: "Loop Road" }]);
  // A campaign of a game with no pack here still has its game in the filter, by the pack's name.
  expect(filterGames([good, fate], SYSTEMS)).toEqual([{ id: "bol", badge: "Lemuria" }, { id: "fate", badge: "fate" }]);
  expect(shownCampaigns([good, loop, damaged], null)).toEqual([good, loop, damaged]);
  expect(shownCampaigns([good, loop, damaged], "tales")).toEqual([loop]);
});
