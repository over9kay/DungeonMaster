// What a game like Shadowrun asks of the dice (stage 5), tried with the made-up game (tests\fixtures\packs\tales):
// a pool's dice modifier filled from the sheet's penalties, a limit read off the sheet, a paid Push the Limit before
// the roll, the follow-ups "pushAfter" and "closeCall", one payment per roll from a tracker (`once`), and the game's
// own word for a character in what the Game Master reads.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, test } from "vitest";
import { EveningStore } from "../server/saga/eveningStore.ts";
import { applyGmFight, describeBoard, emptyBoard } from "../server/table/fightBoard.ts";
import type { GmSession } from "../server/gm/gm.ts";
import { parseParty } from "../server/saga/party.ts";
import { rollLine } from "../server/table/round.ts";
import { loadPack } from "../server/systems/registry.ts";
import { Table } from "../server/table.ts";
import { AFTER_FAILED, CANNOT_PAY, unpaidAgain } from "../server/table/dice.ts";
import { WAIT_FOR_GM } from "../server/table/fight.ts";
import { followUp, playerRoll } from "../server/tools/dice.ts";
import { makeTableToolServer } from "../server/tools/tableTools.ts";
import { mainRoll, onceBarred, paidTrackers, type DiceDef } from "../shared/dice.ts";
import type { ClientMsg, Hero, TableRoll } from "../shared/protocol.ts";
import { systemSchema } from "../shared/system.ts";
import { DiceTrayBody } from "../web/components/DiceTray.tsx";
import {
  afterChoices,
  afterTitle,
  canTakeBack,
  chooseLimit,
  chooseSheetValue,
  clearAdjust,
  clearLimit,
  crossChoice,
  defaultDice,
  explodeCost,
  isSet,
  limitChoices,
  mainRequest,
  rollSummary,
  setText,
  stepAdjust,
  stepLimit,
  paidRollCame,
  payable,
  toggleWaive,
  withPenalties,
  withSheet,
  withSheetLimit,
} from "../web/dice.ts";
import { markup } from "./helpers/render.ts";
import { dice as tableDice, FakeGm, gms, resetTable, root, SAGA, sent, start, SYSTEMS_DIR } from "./helpers/tableHelpers.ts";
import { TALES_PARTY, TALES_SHEET } from "./helpers/talesSheet.ts";

const TALES_PACK = path.join(import.meta.dirname, "fixtures", "packs", "tales");
const pack = loadPack(TALES_PACK);
if (!pack.ok) throw new Error(pack.problem);
const TALES: DiceDef = pack.pack.system.dice;
const MAIN = mainRoll(TALES);
const at = () => new Date("2026-12-06T20:00:00.000Z");
const fixed = (faces: number[]) => {
  let i = 0;
  return () => faces[i++ % faces.length];
};

/** The crew with limits on two sheets: Mirela "Body 4 Mind 3", Tobin "Body 2 Mind 5". */
const PARTY = TALES_PARTY.replace("Grit: 7/9  Wounds: 4/9", "Limits: Body 4 Mind 3\nGrit: 7/9  Wounds: 4/9").replace("Grit: 5/5   Luck: 0", "Limits: Body 2 Mind 5\nGrit: 5/5   Luck: 0");
const kids = parseParty(PARTY, TALES_SHEET).heroes;
const mirela = kids.find((h) => h.name === "Mirela")!;
const tobin = kids.find((h) => h.name === "Tobin")!;
/** Mirela with her wounds left out, for what is not about the sheet's penalties. */
const calm: Hero = { ...mirela, penalties: [] };
const roll = (request: unknown, faces: number[], hero: Hero | null = calm, paid?: { text: string; since: string | null; max?: number }) =>
  playerRoll(TALES, request, hero?.name ?? "Sam", 1, fixed(faces), at, hero, paid);
const GRIT = { text: "1 Grit", since: null, max: 2 };

// ---- what a pack may say ----
describe("the pack's new fields are checked when it is read", () => {
  const raw = () => JSON.parse(fs.readFileSync(path.join(TALES_PACK, "system.json"), "utf8"));
  const told = (change: (s: any) => void): string => {
    const s = raw();
    change(s);
    const r = systemSchema.safeParse(s);
    return r.success ? "accepted" : `${r.error.issues[0].path.join(".")}: ${r.error.issues[0].message}`;
  };
  const trouble = (s: any) => s.dice.rolls[0];
  test("the made-up game with all of them is accepted", () => {
    expect(told(() => {})).toBe("accepted");
    expect(MAIN).toMatchObject({ modifier: { penalties: ["Hurt"] }, limit: { from: "limits" }, explode: { pays: { tracker: "grit", once: true }, dice: "trackerMax", noLimit: true } });
  });
  test.each([
    ["a penalty the sheet's boxes do not give", (s: any) => (trouble(s).modifier.penalties = ["Wounds"]), 'dice.rolls: a roll takes the penalty "Wounds", but no count boxes of the sheet give a penalty of that name'],
    ["a limit from a group the sheet lacks", (s: any) => (trouble(s).limit.from = "powers"), 'dice.rolls: a limit is read from "powers", but the sheet has no ratings with that id'],
    ["a limit from a group with decimals", (s: any) => (trouble(s).limit.from = "edges"), 'dice.rolls: a limit is read from "edges", but those may have decimals and a limit is a whole number'],
    ["a maximum in dice from a counter", (s: any) => (trouble(s).explode.pays.tracker = "luck"), 'dice: a roll adds the maximum of "luck" in dice, but only a pool has a maximum'],
    ["a paid explode from a number the GM keeps", (s: any) => (trouble(s).explode.pays.tracker = "heat"), 'dice.rolls: a roll is paid from "heat", but the Game Master keeps that number'],
    ["a paid explode from a tracker the sheet lacks", (s: any) => (trouble(s).explode.pays.tracker = "edge"), 'dice.rolls: a roll is paid from "edge", but the sheet has no tracker with that id'],
    ["a paid explode from boxes", (s: any) => ((trouble(s).explode.pays.tracker = "wounds"), delete trouble(s).explode.dice), 'dice.rolls: a roll is paid from "wounds", but only a counter or a pool can pay'],
    ["a pushAfter paid from a counter", (s: any) => (s.dice.after.find((a: any) => a.id === "shove").pays.tracker = "luck"), 'dice: a roll adds the maximum of "luck" in dice, but only a pool has a maximum'],
    ["a pushAfter nobody pays for", (s: any) => delete s.dice.after.find((a: any) => a.id === "shove").pays, 'dice.after.4.pays: "pushAfter" must be paid from a tracker of the sheet'],
    ["a closeCall on a pool without glitches", (s: any) => delete trouble(s).dice.glitch, 'dice.after.5.on: cannot follow the roll "trouble": "closeCall" takes away a glitch, and that roll has none'],
    ["a closeCall on fate dice", (s: any) => (s.dice.after.find((a: any) => a.id === "close").on = ["nerve"]), 'dice.after.5.on: cannot follow the roll "nerve": "closeCall" is for a pool'],
    ["once on a tag's count", (s: any) => s.dice.after.push({ id: "scene", name: "Use the Scene", on: ["nerve"], does: "add", amount: 1, pays: { tag: "feature", once: true } }) && (s.dice.after = s.dice.after.filter((a: any) => a.id !== "close")), "dice.after.5.pays.once: is paid from a tag's count: once is only for a tracker of the sheet"],
  ])("%s", (_what, change, message) => {
    expect(told(change as (s: any) => void)).toBe(message);
  });
});

// ---- a player's roll on the server ----
describe("the pool's dice modifier and the sheet's penalties", () => {
  test("the Table reads the penalties off the sheet itself and names them; the player's own dice are 'dice', apart from them", () => {
    // Mirela: Wounds 4 and Strain 3, so Hurt -2. The request carries only the pool; the Table takes the 2 dice off.
    const hurt = roll({ roll: "trouble", dice: 5, use: ["Brawn", "Boat Handling"] }, [6, 5, 3], mirela);
    expect(hurt).toMatchObject({ label: "Trouble Roll: Brawn + Boat Handling, hurt -2", modifier: 0, dice: [6, 5, 3], text: "3d6 (6,5,3) = 2 hits" });
    expect(rollLine(hurt)).toBe("Trouble Roll: Brawn + Boat Handling, hurt -2: 3d6 (6,5,3) = 2 hits");
    // The player's own dice on top: both are named, each with its own number, and both count.
    const both = roll({ roll: "trouble", dice: 5, modifier: 3, use: ["Brawn", "Boat Handling"], limitUse: "Body" }, [2], mirela);
    expect(both).toMatchObject({ label: "Trouble Roll: Brawn + Boat Handling, hurt -2, dice +3, limit Body 4" });
    expect(both.dice).toHaveLength(6);
    // Own dice that cancel the wounds out still name both (no longer a bare "Trouble Roll").
    expect(roll({ roll: "trouble", dice: 5, modifier: 2 }, [2], mirela)).toMatchObject({ label: "Trouble Roll, hurt -2, dice +2" });
    expect(roll({ roll: "trouble", dice: 5, modifier: 2 }, [2], mirela).dice).toHaveLength(5);
    // Tobin is at Hurt -4, whatever the window may think: the Table reads his sheet.
    expect(roll({ roll: "trouble", dice: 5, modifier: -1 }, [2], tobin).label).toBe("Trouble Roll, hurt -4, dice -1");
    // A sheet without wounds, or no character: the player's own dice alone.
    expect(roll({ roll: "trouble", dice: 5, modifier: 2 }, [2]).label).toBe("Trouble Roll, dice +2");
    expect(roll({ roll: "trouble", dice: 5, modifier: 2 }, [2]).dice).toHaveLength(7);
    expect(roll({ roll: "trouble", dice: 5, modifier: -2 }, [2], null).label).toBe("Trouble Roll, dice -2");
    // At least one die, unless Push the Limit is paid for.
    expect(roll({ roll: "trouble", dice: 2, modifier: -5 }, [5]).dice).toEqual([5]);
    expect(roll({ roll: "trouble", dice: 2, modifier: -1 }, [5], tobin).dice).toEqual([5]);
    expect(roll({ roll: "trouble", dice: 5, modifier: 0 }, [2]).label).toBe("Trouble Roll");
    for (const modifier of [11, -11, 1.5, "1"]) expect(() => roll({ roll: "trouble", dice: 5, modifier }, [2]), String(modifier)).toThrow(RangeError);
  });

  test("waived (damage resistance): the sheet's penalties are left out, and the label says so", () => {
    const r = roll({ roll: "trouble", dice: 5, waived: true, use: ["Brawn", "Boat Handling"] }, [6, 5, 3, 2, 2], mirela);
    expect(r).toMatchObject({ label: "Trouble Roll: Brawn + Boat Handling, hurt waived", dice: [6, 5, 3, 2, 2], total: 2 });
    expect(roll({ roll: "trouble", dice: 5, modifier: 2, waived: true }, [2], mirela)).toMatchObject({ label: "Trouble Roll, hurt waived, dice +2" });
    expect(roll({ roll: "trouble", dice: 5, modifier: 2, waived: true }, [2], mirela).dice).toHaveLength(7);
    // Nothing to waive: nothing said.
    expect(roll({ roll: "trouble", dice: 5, waived: true }, [2]).label).toBe("Trouble Roll");
    expect(roll({ roll: "trouble", dice: 5, waived: false }, [2], mirela).label).toBe("Trouble Roll, hurt -2");
    // Only true or false, and only on a roll that takes penalties.
    expect(() => roll({ roll: "trouble", dice: 5, waived: "yes" }, [2], mirela)).toThrow(RangeError);
    expect(() => roll({ roll: "d6", modifier: 0, waived: true }, [2], mirela)).toThrow("this roll takes no penalties");
  });

  test("the pair's note (\"resist\", \"defence\") is the tray's, never the label's", () => {
    // The pack's notes stand only in the tray's button titles; the GM reads the two names alone.
    const SR = loadPack(path.join(SYSTEMS_DIR, "shadowrun-5"));
    if (!SR.ok) throw new Error(SR.problem);
    const test = mainRoll(SR.pack.system.dice);
    const notes = test.adds!.flatMap((a) => a.pairs ?? []).map((p) => p.note).filter(Boolean) as string[];
    expect(notes.length).toBeGreaterThan(0);
    const runner = parseParty(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "shadowrun-party.md"), "utf8"), SR.pack.system.sheet).heroes[0];
    for (const use of [["Body", "Willpower"], ["Reaction", "Intuition"]]) {
      const r = playerRoll(SR.pack.system.dice, { roll: "test", dice: 9, use }, "Juno", 1, fixed([2]), at, runner);
      expect(r.label).toBe(`Test: ${use.join(" + ")}`);
      for (const note of notes) expect(r.label).not.toContain(note);
    }
  });
});

describe("a limit read off the sheet", () => {
  test("the request names the value; the number comes from the sheet, and the label names both", () => {
    const r = roll({ roll: "trouble", dice: 4, limitUse: "body" }, [6, 6, 5, 5, 6]);
    expect(r).toMatchObject({ label: "Trouble Roll, limit Body 4", limit: 4, total: 4, text: "4d6 (6,6,5,5) = 4 hits" });
    const capped = roll({ roll: "trouble", dice: 5, limitUse: "Mind" }, [6, 6, 5, 5, 6]);
    expect(capped).toMatchObject({ label: "Trouble Roll, limit Mind 3", limit: 3, total: 3, text: "5d6 (6,6,5,5,6) = 5 hits, limit 3 = 3 hits" });
    // Tobin's own sheet: the same name, his number.
    expect(roll({ roll: "trouble", dice: 5, limitUse: "Mind" }, [6], tobin)).toMatchObject({ label: "Trouble Roll, hurt -4, limit Mind 5", limit: 5 });
    // A limit stepped by hand stays as it was: in the text when it takes hits away, not in the label.
    expect(roll({ roll: "trouble", dice: 3, limit: 1 }, [6, 6, 2])).toMatchObject({ label: "Trouble Roll", text: "3d6 (6,6,2) = 2 hits, limit 1 = 1 hit" });
    // A value not on the sheet, no sheet at all, or both kinds of limit: refused.
    for (const [request, hero] of [
      [{ roll: "trouble", dice: 3, limitUse: "Soul" }, mirela],
      [{ roll: "trouble", dice: 3, limitUse: "Body" }, null],
      [{ roll: "trouble", dice: 3, limitUse: 4 }, mirela],
      [{ roll: "trouble", dice: 3, limitUse: "Body", limit: 2 }, mirela],
      [{ roll: "nerve", modifier: 0, limitUse: "Body" }, mirela],
    ] as const) expect(() => roll(request, [2], hero), JSON.stringify(request)).toThrow(RangeError);
    // A sheet without a Limits line has no such value.
    const bare = parseParty(TALES_PARTY, TALES_SHEET).heroes.find((h) => h.name === "Mirela")!;
    expect(() => roll({ roll: "trouble", dice: 3, limitUse: "Body" }, [2], bare)).toThrow(RangeError);
  });
});

describe("Push the Limit before the roll, paid for", () => {
  test("the paying tracker's maximum in more dice, sixes explode, the limit is ignored, and the roll says so", () => {
    const r = roll({ roll: "trouble", dice: 3, explode: true, limitUse: "Mind", use: ["Wits", "Night-Walking"] }, [6, 5, 2, 1, 6, 6, 3, 5], calm, GRIT);
    expect(r).toMatchObject({
      label: "Trouble Roll: Wits + Night-Walking, Lucky Sixes (+2 dice, sixes explode, no limit)",
      dice: [6, 5, 2, 1, 6, 6, 3, 5],
      total: 5,
      paid: "1 Grit",
      since: null,
      text: "5d6 (6,5,2,1,6) + 3 more (6,3,5) = 5 hits",
    });
    expect(r).not.toHaveProperty("limit");
    // The dice modifier still counts; a pool of nothing rolls the pushed dice alone.
    expect(roll({ roll: "trouble", dice: 1, modifier: -3, explode: true }, [2, 3], calm, GRIT).dice).toEqual([2, 3]);
    // The pushed dice are part of the dice first rolled: they count toward a glitch.
    expect(roll({ roll: "trouble", dice: 1, explode: true }, [1, 1, 5], calm, GRIT)).toMatchObject({ glitch: "glitch", text: "3d6 (1,1,5) = 1 hit, glitch" });
    // Never without the payment, and no payment for a roll that is not paid for.
    expect(() => roll({ roll: "trouble", dice: 3, explode: true }, [2])).toThrow("this roll must be paid for first");
    expect(() => roll({ roll: "trouble", dice: 3 }, [2], calm, GRIT)).toThrow("this roll is not paid for");
    // With nothing to add and no dice of its own there is nothing to roll.
    expect(() => roll({ roll: "trouble", dice: 1, modifier: -3, explode: true }, [2], calm, { ...GRIT, max: 0 })).toThrow(RangeError);
  });
});

// ---- the follow-ups ----
describe("pushAfter and closeCall", () => {
  test("pushAfter: more dice, only those explode, the limit is lifted, a glitch stays", () => {
    const first = roll({ roll: "trouble", dice: 4, limit: 1 }, [6, 5, 1, 2]);
    expect(first).toMatchObject({ total: 1, limit: 1 });
    const pushed = followUp(TALES, first, "shove", fixed([6, 2, 5, 4]), { text: "1 Grit", since: null, max: 3 });
    expect(pushed).toMatchObject({ dice: [6, 5, 1, 2, 6, 2, 5, 4], kept: [6, 5, 6, 5], total: 4, text: "4d6 (6,5,1,2) = 2 hits, limit 1 = 1 hit, Shove Harder: +3d6 (6,2,5) + 1 more (4) = 4 hits, no limit", after: { id: "shove", paid: "1 Grit" } });
    expect(pushed).not.toHaveProperty("limit");
    const crit = roll({ roll: "trouble", dice: 3 }, [1, 1, 2]);
    expect(followUp(TALES, crit, "shove", fixed([5, 1]), { text: "1 Grit", since: null, max: 2 })).toMatchObject({ glitch: "glitch", total: 1, text: "3d6 (1,1,2) = 0 hits, critical glitch, Shove Harder: +2d6 (5,1) = 1 hit, no longer critical" });
    expect(followUp(TALES, crit, "shove", fixed([2, 1]), { text: "1 Grit", since: null, max: 2 })).toMatchObject({ glitch: "critical" });
    // Nothing to add: refused.
    expect(() => followUp(TALES, crit, "shove", fixed([2]), { text: "1 Grit", since: null, max: 0 })).toThrow(RangeError);
  });

  test("closeCall: a glitch is taken away, a critical one becomes plain; a roll without one is refused", () => {
    const glitch = roll({ roll: "trouble", dice: 3, limit: 2 }, [1, 1, 5]);
    const saved = followUp(TALES, glitch, "close", fixed([1]), { text: "1 Grit", since: null });
    expect(saved).toMatchObject({ total: 1, limit: 2, text: "3d6 (1,1,5) = 1 hit, glitch, Close Shave: glitch removed" });
    expect(saved).not.toHaveProperty("glitch");
    const crit = roll({ roll: "trouble", dice: 3 }, [1, 1, 2]);
    expect(followUp(TALES, crit, "close", fixed([1]), { text: "1 Grit", since: null })).toMatchObject({ glitch: "glitch", text: "3d6 (1,1,2) = 0 hits, critical glitch, Close Shave: critical glitch now a plain glitch" });
    expect(() => followUp(TALES, roll({ roll: "trouble", dice: 2 }, [5, 2]), "close", fixed([1]), { text: "1 Grit", since: null })).toThrow("this roll did not glitch");
  });
});

describe("one payment per roll from a tracker (once)", () => {
  const paidG = { text: "1 Grit", since: null, max: 2 };
  test("after Push the Limit before the roll, nothing more from Grit; a payment from another tracker still is", () => {
    const pushed = roll({ roll: "trouble", dice: 2, explode: true }, [1, 1, 2, 2], calm, GRIT);
    expect(paidTrackers(TALES, pushed)).toEqual([{ tracker: "grit", once: true }]);
    expect(() => followUp(TALES, pushed, "shove", fixed([5]), paidG)).toThrow("this roll was paid for from that already");
    expect(() => followUp(TALES, pushed, "close", fixed([5]), paidG)).toThrow("this roll was paid for from that already");
    // Second Wind is paid from Luck.
    expect(followUp(TALES, pushed, "wind", fixed([5]), { text: "2 Luck", since: null }).after).toMatchObject({ id: "wind" });
  });
  test("after one follow-up paid from Grit, no other; the order does not matter", () => {
    const glitch = roll({ roll: "trouble", dice: 3 }, [1, 1, 5]);
    const shoved = followUp(TALES, glitch, "shove", fixed([2, 2]), paidG);
    expect(() => followUp(TALES, shoved, "close", fixed([5]), paidG)).toThrow(RangeError);
    const closed = followUp(TALES, glitch, "close", fixed([5]), paidG);
    expect(() => followUp(TALES, closed, "shove", fixed([5]), paidG)).toThrow(RangeError);
    // A step that was not paid (a file somebody edited) did not use the payment up.
    const { paid: _p, ...unpaidStep } = closed.after!;
    expect(onceBarred(TALES, { ...closed, after: unpaidStep }, TALES.after!.find((a) => a.id === "shove")!)).toBe(false);
    // Either payment marked once is enough: a follow-up without once after a payment with once is barred too.
    const without = { ...TALES.after!.find((a) => a.id === "shove")!, pays: { tracker: "grit" } };
    expect(onceBarred(TALES, closed, without)).toBe(true);
  });
});

// ---- the window ----
describe("the dice tray and the waiting rolls", () => {
  test("the tray shows the sheet's penalties apart from the player's own dice, and sends only the player's own", () => {
    const picked = chooseSheetValue(defaultDice(MAIN), crossChoice(mirela, MAIN.adds![0], "Brawn", "Boat Handling")!, MAIN);
    const s = withPenalties(picked, MAIN, mirela);
    expect(s).toMatchObject({ modifier: 5, penalty: -2, penaltyWhy: "hurt −2" });
    expect(s).not.toHaveProperty("adjust");
    expect(rollSummary(s, MAIN)).toBe("Brawn + Boat Handling, hurt −2, 3 dice");
    expect(setText(s, MAIN)).toBe(" Brawn + Boat Handling 3d");
    expect(isSet(s, MAIN)).toBe(true);
    // The penalty is never sent: the Table reads it off the sheet.
    expect(mainRequest(s, MAIN)).toEqual({ roll: "trouble", dice: 5, use: ["Brawn", "Boat Handling"] });
    // It follows the sheet: Tobin's -4 when he is the one rolling, nothing on a sheet without wounds.
    expect(withPenalties(picked, MAIN, tobin)).toMatchObject({ penalty: -4, penaltyWhy: "hurt −4" });
    expect(withPenalties(s, MAIN, calm)).not.toHaveProperty("penalty");
    // The player's own dice are stepped apart from it, and both stay named.
    const smartlink = stepAdjust(stepAdjust(s, 1, MAIN), 1, MAIN);
    expect(smartlink).toMatchObject({ adjust: 2, penalty: -2 });
    expect(rollSummary(smartlink, MAIN)).toBe("Brawn + Boat Handling, hurt −2, dice +2, 5 dice");
    expect(mainRequest(smartlink, MAIN)).toEqual({ roll: "trouble", dice: 5, modifier: 2, use: ["Brawn", "Boat Handling"] });
    // A wound taken after stepping is still counted: the sheet's part follows the sheet, the player's part stays.
    expect(withPenalties(smartlink, MAIN, tobin)).toMatchObject({ adjust: 2, penalty: -4 });
    // Clear takes the player's own dice away, not the wounds.
    const cleared = clearAdjust(smartlink);
    expect(rollSummary(withPenalties(cleared, MAIN, mirela), MAIN)).toBe("Brawn + Boat Handling, hurt −2, 3 dice");
    expect(mainRequest(cleared, MAIN)).toEqual({ roll: "trouble", dice: 5, use: ["Brawn", "Boat Handling"] });
    // Waived (damage resistance): the wounds are left out, the tray says so, and the request says only that.
    const waived = toggleWaive(smartlink);
    expect(rollSummary(waived, MAIN)).toBe("Brawn + Boat Handling, hurt waived, dice +2, 7 dice");
    expect(mainRequest(waived, MAIN)).toEqual({ roll: "trouble", dice: 5, modifier: 2, waived: true, use: ["Brawn", "Boat Handling"] });
    expect(toggleWaive(waived)).not.toHaveProperty("waive");
    // The window's request and the Table's label agree.
    expect(roll(mainRequest(smartlink, MAIN), [2], mirela).label).toBe("Trouble Roll: Brawn + Boat Handling, hurt -2, dice +2");
    expect(roll(mainRequest(waived, MAIN), [2], mirela).label).toBe("Trouble Roll: Brawn + Boat Handling, hurt waived, dice +2");
  });

  test("penalties on fate dice (any engine): the Table adds the sheet's penalty to the player's number, and the tray shows it", () => {
    const nerve = TALES.rolls.find((r) => r.id === "nerve")!;
    const def = { ...nerve, modifier: { min: -4, max: 8, penalties: ["Hurt"] }, adds: [{ from: ["skills"], names: ["Skill"] }] } as typeof nerve;
    const FATE: DiceDef = { rolls: [def], ladder: TALES.ladder, gm: TALES.gm };
    const s = withPenalties(chooseSheetValue(defaultDice(def), { names: ["Boat Handling"], value: 3 }, def), def, mirela);
    expect(s).toMatchObject({ modifier: 3, penalty: -2, penaltyWhy: "hurt −2" });
    expect(rollSummary(s, def)).toBe("Boat Handling, hurt −2, +1");
    // The player's own number only.
    expect(mainRequest(s, def)).toEqual({ roll: "nerve", modifier: 3, use: ["Boat Handling"] });
    expect(mainRequest(toggleWaive(s), def)).toEqual({ roll: "nerve", modifier: 3, waived: true, use: ["Boat Handling"] });
    const lane = { id: 1, label: "Mirela", heroName: "Mirela", playerName: null };
    const html = markup(DiceTrayBody({ dice: FATE, lane, hero: mirela, settings: s, firsts: {}, change: () => {}, setFirst: () => {}, roll: () => {} }));
    expect(html).toContain('<span class="dice-row-name">Hurt</span><span class="dice-value is-penalty">hurt −2</span>');
    // The modifier row keeps the player's own number; the penalty stands in its own row, and the summary adds them up.
    expect(html).toContain('<span class="dice-value">Boat Handling, +3</span>');
    // The Table adds the sheet's penalty itself, kept inside the pack's range, and names it.
    expect(playerRoll(FATE, mainRequest(s, def), "Mirela", 1, fixed([2, 2, 2, 2]), at, mirela)).toMatchObject({ label: "Nerve Roll: Boat Handling, hurt -2, +3", modifier: 1, total: 1 });
    expect(playerRoll(FATE, { roll: "nerve", modifier: -3 }, "Tobin", 1, fixed([2, 2, 2, 2]), at, tobin)).toMatchObject({ label: "Nerve Roll, hurt -4", modifier: -4 });
    expect(playerRoll(FATE, mainRequest(toggleWaive(s), def), "Mirela", 1, fixed([2, 2, 2, 2]), at, mirela)).toMatchObject({ label: "Nerve Roll: Boat Handling, hurt waived, +3", modifier: 3 });
  });

  test("limit buttons from the sheet, the stepper and None", () => {
    expect(limitChoices(mirela, MAIN)).toEqual([{ name: "Body", value: 4 }, { name: "Mind", value: 3 }]);
    expect(limitChoices(null, MAIN)).toEqual([]);
    const body = chooseLimit(defaultDice(MAIN), { name: "Body", value: 4 });
    expect(body).toMatchObject({ limit: 4, limitUse: "Body" });
    expect(mainRequest(body, MAIN)).toEqual({ roll: "trouble", dice: 1, limitUse: "Body" });
    expect(rollSummary(body, MAIN)).toBe("1 die, limit Body 4");
    // Stepped from there, it is a limit set by hand.
    const hand = stepLimit(body, 1, MAIN);
    expect(hand).toMatchObject({ limit: 5, limitUse: null });
    expect(mainRequest(hand, MAIN)).toEqual({ roll: "trouble", dice: 1, limit: 5 });
    // Chosen again, or None: no limit.
    expect(chooseLimit(body, { name: "Body", value: 4 })).toMatchObject({ limit: null, limitUse: null });
    expect(clearLimit(body)).toMatchObject({ limit: null, limitUse: null });
  });

  test("a limit chosen from the sheet follows the sheet: a new number is taken, a limit gone from it is let go", () => {
    const body = chooseLimit(defaultDice(MAIN), { name: "Body", value: 4 });
    expect(withSheetLimit(body, MAIN, mirela)).toBe(body);
    // The sheet now says Body 6: the tray shows and sends what the Table will use.
    const stronger = { ...mirela, ratings: mirela.ratings.map((g) => (g.id === "limits" ? { ...g, values: [{ name: "Body", value: 6 }, { name: "Mind", value: 3 }] } : g)) };
    expect(withSheetLimit(body, MAIN, stronger)).toMatchObject({ limit: 6, limitUse: "Body" });
    expect(rollSummary(withSheet(body, MAIN, stronger), MAIN)).toBe("hurt −2, 1 die, limit Body 6");
    // The GM wrote the Limits line without Body: no limit, and the request names none (the Table would refuse it).
    const without = { ...mirela, ratings: mirela.ratings.map((g) => (g.id === "limits" ? { ...g, values: [{ name: "Mind", value: 3 }] } : g)) };
    const gone = withSheet(body, MAIN, without);
    expect(gone).toMatchObject({ limit: null, limitUse: null });
    expect(mainRequest(gone, MAIN)).toEqual({ roll: "trouble", dice: 1 });
    // A limit stepped by hand is the player's and stays.
    const hand = stepLimit(body, 1, MAIN);
    expect(withSheet(hand, MAIN, without)).toMatchObject({ limit: 5, limitUse: null });
  });

  test("Push the Limit shows its cost and is off when the sheet cannot pay; the tray draws it all", () => {
    expect(explodeCost(MAIN, mirela)).toEqual({ amount: 1, what: "Grit", dice: 9, can: true });
    const spent = { ...mirela, trackers: mirela.trackers.map((t) => (t.kind === "pool" && t.id === "grit" ? { ...t, current: 0 } : t)) };
    expect(explodeCost(MAIN, spent)).toMatchObject({ can: false });
    expect(explodeCost(MAIN, null, () => "Grit")).toEqual({ amount: 1, what: "Grit", dice: 0, can: false });
    const lane = { id: 1, label: "Mirela", heroName: "Mirela", playerName: null };
    const nothing = () => {};
    const settings = chooseLimit(withPenalties(defaultDice(MAIN), MAIN, mirela), { name: "Mind", value: 3 });
    const html = markup(DiceTrayBody({ dice: TALES, lane, hero: mirela, settings, firsts: {}, change: nothing, setFirst: nothing, roll: nothing }));
    // The wounds in a row of their own, with Waive; the player's own dice in theirs.
    expect(html).toContain('<span class="dice-row-name">Hurt</span><span class="dice-value is-penalty">hurt −2</span><button type="button" class="dice-pick " aria-pressed="false" title="Leave the sheet\'s hurt out of this roll (damage resistance)">Waive</button>');
    expect(html).toContain('<span class="dice-row-name">Dice</span><button type="button" class="dice-step" title="One die fewer" aria-label="Dice modifier minus 1">−</button><span class="dice-value ">+0</span>');
    expect(html).not.toContain(">Clear</button>");
    const own = markup(DiceTrayBody({ dice: TALES, lane, hero: mirela, settings: toggleWaive(stepAdjust(settings, 1, MAIN)), firsts: {}, change: nothing, setFirst: nothing, roll: nothing }));
    expect(own).toContain('<span class="dice-value ">hurt waived</span><button type="button" class="dice-pick is-on" aria-pressed="true"');
    expect(own).toContain('<span class="dice-value is-bonus">dice +1</span>');
    expect(own).toContain('<button type="button" class="dice-pick" title="Clear: no dice of your own">Clear</button>');
    expect(html).toContain('<span class="dice-row-name">Limit</span><button type="button" class="dice-pick " aria-pressed="false" title="Limit: Body 4">Body <b>4</b></button><button type="button" class="dice-pick is-on" aria-pressed="true" title="Limit: Mind 3">Mind <b>3</b></button><button type="button" class="dice-pick " aria-pressed="false" title="No limit">None</button>');
    expect(html).toContain('<span class="dice-value">Mind 3</span>');
    expect(html).toContain('<button type="button" class="dice-pick " aria-pressed="false" title="Lucky Sixes: costs 1 Grit, 9 more dice, every die showing 6 is rolled again, no limit">Lucky Sixes <b>1 Grit</b></button>');
    const broke = markup(DiceTrayBody({ dice: TALES, lane, hero: spent, settings, firsts: {}, change: nothing, setFirst: nothing, roll: nothing }));
    expect(broke).toContain('disabled="" title="Lucky Sixes: costs 1 Grit, 9 more dice, every die showing 6 is rolled again, no limit (not enough Grit)"');
    // Switched on, then the sheet cannot pay: it is drawn off and never sent as on; the choice comes back with the Grit.
    const on = { ...settings, explode: true };
    expect(markup(DiceTrayBody({ dice: TALES, lane, hero: spent, settings: on, firsts: {}, change: nothing, setFirst: nothing, roll: nothing }))).toContain('<button type="button" class="dice-pick " aria-pressed="false" disabled=""');
    expect(mainRequest(payable(on, MAIN, spent), MAIN)).not.toHaveProperty("explode");
    expect(mainRequest(payable(on, MAIN, mirela), MAIN)).toMatchObject({ explode: true });
    expect(payable(on, MAIN, mirela)).toBe(on);
  });

  test("Push the Limit is off again only when a paid roll of this lane has come, not when the Table refused it", () => {
    const paid = roll({ roll: "trouble", dice: 2, explode: true }, [5, 2, 2], calm, GRIT);
    const plain = roll({ roll: "trouble", dice: 2 }, [5, 2]);
    // Refused: nothing new came. A plain roll came: not paid. Another lane's paid roll: not this lane's.
    expect(paidRollCame([], [], 1)).toBe(false);
    expect(paidRollCame([], [plain], 1)).toBe(false);
    expect(paidRollCame([], [{ ...paid, laneId: 2 }], 1)).toBe(false);
    // The paid roll came (sent with a round at once or still waiting): off.
    expect(paidRollCame([plain.id], [plain, paid], 1)).toBe(true);
    expect(paidRollCame([plain.id], [plain, { ...paid, sent: 1 }], 1)).toBe(true);
    // One seen before does not count again.
    expect(paidRollCame([paid.id], [paid], 1)).toBe(false);
  });

  test("a waiting roll offers only what the once rule and its glitch allow, and a roll paid for when made cannot be taken back", () => {
    const ids = (r: TableRoll) => afterChoices(r, TALES).map((a) => a.id);
    expect(ids(roll({ roll: "trouble", dice: 2 }, [5, 2]))).toEqual(["wind", "shove"]);
    const glitch = roll({ roll: "trouble", dice: 3 }, [1, 1, 5]);
    expect(ids(glitch)).toEqual(["wind", "shove", "close"]);
    expect(ids(followUp(TALES, glitch, "shove", fixed([2, 2]), { text: "1 Grit", since: null, max: 2 }))).toEqual(["wind"]);
    const pushed = roll({ roll: "trouble", dice: 1, explode: true }, [1, 1, 5], calm, GRIT);
    expect(ids(pushed)).toEqual(["wind"]);
    expect(canTakeBack(pushed, TALES)).toBe(false);
    expect(canTakeBack(glitch, TALES)).toBe(true);
    expect(afterTitle(TALES.after!.find((a) => a.id === "shove")!, () => "Grit")).toBe("Shove Harder: roll more dice, the highest faces again and again, with no limit (costs 1 Grit)");
    expect(afterTitle(TALES.after!.find((a) => a.id === "close")!, () => "Grit")).toBe("Close Shave: take the glitch away (a critical one becomes a plain one) (costs 1 Grit)");
  });
});

// ---- on the whole Table ----
beforeEach(() => {
  resetTable();
  fs.writeFileSync(path.join(root, SAGA, "party.md"), PARTY);
  fs.writeFileSync(path.join(root, SAGA, "campaign.json"), '{ "system": "tales" }');
});

function talesTable() {
  const systemsDir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-systems-"));
  fs.cpSync(SYSTEMS_DIR, systemsDir, { recursive: true });
  fs.cpSync(TALES_PACK, path.join(systemsDir, "tales"), { recursive: true });
  return new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir,
    settings: { model: null, sendImmediately: false },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    rng: () => (tableDice.length ? tableDice.shift()! : 2),
    broadcast: (msg) => sent.push(structuredClone(msg)),
    gmSkill: () => ({ from: "core", text: "# Game Master\n\nRun the game the pack describes." }),
  });
}
const party = () => fs.readFileSync(path.join(root, SAGA, "party.md"), "utf8");
const ask = (laneId: number, request: unknown): ClientMsg => ({ type: "roll", laneId, request } as ClientMsg);
const then = (laneId: number, rollId: string, after: string): ClientMsg => ({ type: "rollAfter", laneId, rollId, after });
const waiting = (table: Table) => (table.snapshot() as any).pendingRolls as TableRoll[];
const lastError = () => sent.map((m) => (m.type === "notice" && m.item.kind === "notice" && m.item.level === "error" ? m.item.text : null)).filter(Boolean).at(-1);
const begin = async (table: Table) => table.handle(start({ heroes: ["Mirela", "Tobin"], newPlayers: ["Sam"] }));

test("Push the Limit is paid from the sheet when the roll is made, its dice are the sheet's maximum, and the GM reads both", async () => {
  const table = talesTable();
  await begin(table);
  tableDice.push(6, 5, 2, 1, 1, 1, 1, 1, 1, 1, 3);
  // Mirela is at Hurt -2: the Table takes those 2 dice off by itself.
  await table.handle(ask(1, { roll: "trouble", dice: 4, explode: true, limitUse: "Body" }));
  expect(lastError()).toBeUndefined();
  // One point of Grit, and nothing else, changed in party.md.
  expect(party()).toBe(PARTY.replace("Grit: 7/9  Wounds: 4/9", "Grit: 6/9  Wounds: 4/9"));
  const r = waiting(table)[0];
  // 2 dice and Grit's maximum of 9; the six is rolled again.
  expect(r).toMatchObject({ label: "Trouble Roll, hurt -2, Lucky Sixes (+9 dice, sixes explode, no limit)", paid: "1 Grit", since: null, total: 2, text: "11d6 (6,5,2,1,1,1,1,1,1,1,3) + 1 more (2) = 2 hits, glitch" });
  // It cannot be taken back, and Grit pays nothing more for it.
  await table.handle({ type: "dropRoll", laneId: 1, rollId: r.id });
  expect(waiting(table)).toHaveLength(1);
  sent.length = 0;
  await table.handle(then(1, r.id, "close"));
  expect(lastError()).toBe(AFTER_FAILED);
  expect(party()).toContain("Grit: 6/9");
  // It is saved with the evening, payment and all.
  expect(JSON.parse(fs.readFileSync(path.join(root, SAGA, "table-state.json"), "utf8")).pendingRolls).toEqual(waiting(table));
  gms[0].turn("The barge drifts.", "aaaaaaaa-1111-2222-3333-444444444444");
  await table.handle({ type: "sendRound", entries: [{ laneId: 1, label: "Mirela", text: "I shove off." }] });
  const told = gms[0].sent.at(-1) ?? "";
  expect(told).toContain("Mirela Grit 7/9 → 6/9");
  expect(told).toContain("[Table dice: Trouble Roll, hurt -2, Lucky Sixes (+9 dice, sixes explode, no limit): 11d6");
});

test("what cannot be paid rolls nothing: the GM busy, no character, no Grit left", async () => {
  const table = talesTable();
  await begin(table);
  gms[0].busy = true;
  await table.handle(ask(1, { roll: "trouble", dice: 2, explode: true }));
  expect(lastError()).toBe(WAIT_FOR_GM);
  gms[0].busy = false;
  sent.length = 0;
  await table.handle(ask(3, { roll: "trouble", dice: 2, explode: true }));
  expect(lastError()).toBe(CANNOT_PAY);
  fs.writeFileSync(path.join(root, SAGA, "party.md"), PARTY.replace("Grit: 7/9", "Grit: 0/9"));
  sent.length = 0;
  await table.handle(ask(1, { roll: "trouble", dice: 2, explode: true }));
  expect(lastError()).toBe(CANNOT_PAY);
  expect(waiting(table)).toEqual([]);
  expect(party()).toContain("Grit: 0/9");
  // A free roll is still made while the GM answers.
  gms[0].busy = true;
  await table.handle(ask(1, { roll: "trouble", dice: 4, limitUse: "Mind", modifier: -1 }));
  expect(waiting(table)[0]).toMatchObject({ label: "Trouble Roll, hurt -2, dice -1, limit Mind 3", dice: [2] });
});

test("pushAfter on the Table: paid from Grit, Grit's maximum in dice; then nothing more from Grit", async () => {
  const table = talesTable();
  await begin(table);
  tableDice.push(1, 1, 5);
  // Mirela's Hurt -2 is taken off by the Table: 5 dice sent, 3 rolled.
  await table.handle(ask(1, { roll: "trouble", dice: 5, limit: 1 }));
  const r = waiting(table)[0];
  tableDice.push(6, 5, 2, 2, 2, 2, 2, 2, 2, 3);
  await table.handle(then(1, r.id, "shove"));
  expect(party()).toContain("Grit: 6/9");
  expect(waiting(table)[0]).toMatchObject({ total: 3, glitch: "glitch", text: "3d6 (1,1,5) = 1 hit, glitch, Shove Harder: +9d6 (6,5,2,2,2,2,2,2,2) + 1 more (3) = 3 hits, no limit", after: { id: "shove", paid: "1 Grit" } });
  sent.length = 0;
  await table.handle(then(1, r.id, "close"));
  expect(lastError()).toBe(AFTER_FAILED);
  expect(party()).toContain("Grit: 6/9");
  // Close Shave on another roll that glitched.
  tableDice.push(1, 1, 5);
  await table.handle(ask(1, { roll: "trouble", dice: 5 }));
  await table.handle(then(1, waiting(table)[1].id, "close"));
  expect(party()).toContain("Grit: 5/9");
  expect(waiting(table)[1].text).toBe("3d6 (1,1,5) = 1 hit, glitch, Close Shave: glitch removed");
});

test("going back to before a roll paid for when it was made: the point is back, and the roll is gone", async () => {
  const table = talesTable();
  await begin(table);
  gms[0].turn("The lock gates groan.", "aaaaaaaa-0001");
  await table.handle({ type: "sendRound", entries: [{ laneId: 2, label: "Tobin", text: "I wait." }] });
  gms[0].turn("Nothing stirs.", "aaaaaaaa-0002");
  tableDice.push(5, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2);
  await table.handle(ask(1, { roll: "trouble", dice: 2, explode: true }));
  // A free roll made after the same point stays.
  await table.handle(ask(2, { roll: "trouble", dice: 2 }));
  expect(party()).toContain("Grit: 6/9");
  expect(waiting(table)[0].since).toEqual(expect.any(String));
  const chat = (table.snapshot() as any).chat as { id: string; kind: string }[];
  const tobinsRound = chat.filter((c) => c.kind === "players")[0];
  await table.handle({ type: "goBack", itemId: tobinsRound.id });
  expect(party()).toBe(PARTY);
  expect(waiting(table).filter((r) => r.laneId === 1)).toEqual([]);
  expect(waiting(table).filter((r) => r.laneId === 2)).toHaveLength(1);
});

test("which rolls going back takes: one paid for since that point is gone, one paid before it stays", () => {
  const points = ["p1", "p2", "p3"];
  const r = roll({ roll: "trouble", dice: 1, explode: true }, [5, 2, 2], mirela, { ...GRIT, since: "p2" });
  expect(unpaidAgain(r, points, "p2")).toBeNull();
  expect(unpaidAgain(r, points, "p1")).toBeNull();
  expect(unpaidAgain(r, points, "p3")).toBe(r);
  // Paid before there was any point: it stays.
  expect(unpaidAgain({ ...r, since: null }, points, "p1")).toEqual({ ...r, since: null });
  // A saved evening keeps the payment; a payment that is not text is dropped.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tales-paid-"));
  const store = new EveningStore(dir, at);
  store.begin([{ id: 1, label: "Mirela", heroName: "Mirela", playerName: null }], null);
  store.setPendingRolls([r, { ...r, id: "other", paid: 5 as unknown as string }]);
  const back = new EveningStore(dir, at).load()!.pendingRolls;
  expect(back[0]).toEqual(r);
  expect(back[1]).not.toHaveProperty("paid");
});

// ---- the game's word for a character ----
test("what the GM reads about characters takes the game's word; Lemuria's stays 'hero'", () => {
  const S = pack.pack.system.scene!;
  const words = { character: "kid", characters: "kids" };
  const b = applyGmFight(S, emptyBoard(S), { op: "update", args: { marks_on: [{ who: "Mirela", mark: "Dazed" }] } }, ["Mirela"], words);
  expect(b.ok).toBe(true);
  if (!b.ok) return;
  expect(describeBoard(S, b.board, words)).toBe("No clash on screen. Kids: Mirela Dazed.");
  expect(describeBoard(S, b.board)).toBe("No clash on screen. Heroes: Mirela Dazed.");
  const owned = applyGmFight(S, emptyBoard(S), { op: "start", args: { others: [{ name: "Robo", kind: "drone", side: "owned", grit: 3 }] } }, ["Mirela"], { character: "investigator", characters: "investigators" });
  expect(owned).toMatchObject({ ok: false, error: expect.stringContaining("needs owner, the name of an investigator or companion") });
  const tools = (words?: { character: string; characters: string }) =>
    (makeTableToolServer({ sceneDef: S, fight: async () => ({ ok: true, text: "" }), paint: async () => ({ ok: true, caption: "" }), describeHero: async () => ({ ok: true, caption: "" }), drawInventory: async () => ({ ok: true, caption: "" }), ...(words ? { words } : {}) }) as any).instance._registeredTools;
  const runner = tools({ character: "runner", characters: "runners" });
  expect(runner.describe_hero.description).toContain("Stores how a runner looks");
  expect(runner.draw_inventory.description).toContain("what the runners carry");
  expect(runner.paint.description).toContain("You may use the runners' names");
  expect(tools().describe_hero.description).toContain("Stores how a hero looks and paints their reference portrait, so the hero looks the same in every later picture.");
});
