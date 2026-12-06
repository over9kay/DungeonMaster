// What the start page offers for the picked campaign: Start, Resume, and whose characters may come along.
import { expect, test } from "vitest";
import type { CampaignInfo, SystemInfo } from "../shared/protocol.ts";
import { campaignReason, firstCampaign, setupOffer, somethingToPutRight } from "../web/setupRules.ts";

const PACK_PROBLEM = 'The rules pack "bol" cannot be used: its table.md has nothing under the heading "Fights".';
const good: CampaignInfo = { folder: "Good", saga: "Good", heroes: ["Bear"], hasSavedEvening: true, system: "bol", systemName: "Barbarians of Lemuria" };
const damaged: CampaignInfo = { folder: "Damaged", saga: "Damaged", heroes: ["Wolf"], hasSavedEvening: true, problem: "Its campaign.json is damaged (not valid JSON), so the Table does not know which game this is." };
const fate: CampaignInfo = { folder: "Fate", saga: "Fate", heroes: [], hasSavedEvening: false, system: "fate", problem: 'The rules pack "fate" is not on this PC.' };
const SYSTEMS: SystemInfo[] = [{ id: "bol", name: "Barbarians of Lemuria", campaign: "saga", character: "hero", characters: "heroes", look: "torchlit", badge: "Lemuria", box: ["LB", "HP"] }];
const offer = (choice: string | null, over: Partial<Parameters<typeof setupOffer>[0]> = {}) => setupOffer({ campaigns: [damaged, good, fate], systems: SYSTEMS, choice, seats: 1, newName: "", ...over });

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
