// Lemuria's fight, held to the record made before fights became scenes of the pack
// (fixtures\lemuria-fight.golden.json, written by the code of stage 2b): 70 calls and clicks on one board with the
// board, the GM's answer and what the GM is told after each, the three fight tools as the GM sees them, and the
// markup of the fight panel, the strip and the condition chips. What is meant to differ is named below, each once.
import fs from "node:fs";
import path from "node:path";
import { expect, test, vi } from "vitest";
import { z } from "zod";

// The condition editor keeps state; for a still picture its hooks answer with what the test hands them.
const hook = vi.hoisted(() => ({ states: [] as unknown[] }));
vi.mock("preact/hooks", () => ({
  useState: (initial: unknown) => [hook.states.length ? hook.states.shift() : initial, () => {}],
  useEffect: () => {},
  useRef: () => ({ current: null }),
}));

import { scenePage } from "../shared/scene.ts";
import { makeTableToolServer } from "../server/tools/tableTools.ts";
import { FightPanel, FightStrip } from "../web/components/FightPanel.tsx";
import { LaneConditions, LaneTurn, TagEditor } from "../web/components/LaneStats.tsx";
import { foeLine, stripText } from "../web/fight.ts";
import { initialState } from "../web/store.ts";
import { applyClick, applyGmFight, describeBoard, describeHeroConditions, emptyBoard, fromOld, LEMURIA_SCENE, type OldBoard } from "./helpers/lemuriaFight.ts";
import { NAMES, SHOWN, STEPS } from "./helpers/lemuriaFightScript.ts";
import { markup } from "./helpers/render.ts";

const golden = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures", "lemuria-fight.golden.json"), "utf8"));
const PAGE = scenePage(LEMURIA_SCENE);

/**
 * Meant differences in what is refused. Both are clicks the page never sends (Lifeblood on rabble, a head count on
 * a tough): the Table used to answer with a sentence of its own and now says what it says to any click it does not know.
 */
const MEANT: Record<string, string> = {
  "Chief has Lifeblood, not a count.": "Not a click.",
  "Goblins are counted, not wounded.": "Not a click.",
};

test("70 calls and clicks on Lemuria's fight give the boards, answers and lines for the GM they gave before", () => {
  let board: OldBoard = emptyBoard();
  STEPS.forEach((s, i) => {
    const was = golden.steps[i];
    if ("gm" in s) {
      const r = applyGmFight(board, { op: s.gm, args: s.args } as never, NAMES);
      if (!r.ok) return expect({ ok: false, error: r.error }, `step ${i}`).toEqual(was);
      board = r.board;
      return expect({ ok: true, board, text: describeBoard(board), heroes: describeHeroConditions(board) }, `step ${i}`).toEqual(was);
    }
    const r = applyClick(board, s.click as never, NAMES);
    if (!r.ok) return expect({ ok: false, error: r.error }, `step ${i}`).toEqual({ ok: false, error: MEANT[was.error] ?? was.error });
    board = r.board;
    expect({ ok: true, board, untold: r.untold }, `step ${i}`).toEqual(was);
  });
});

test("the GM's three fight tools say and take what they did", () => {
  const tools = (makeTableToolServer({ sceneDef: LEMURIA_SCENE, fight: async () => ({ ok: true, text: "" }) }) as any).instance._registeredTools;
  for (const name of ["start_fight", "update_fight", "end_fight"]) {
    const t = tools[name];
    const schema = t.inputSchema;
    expect(t.description, name).toBe(golden.tools[name].description);
    expect(z.toJSONSchema(typeof schema?.safeParse === "function" ? schema : z.object(schema)), name).toEqual(golden.tools[name].schema);
  }
});

const hero = (name: string) => ({ name, title: name, player: null, trackers: [], ratings: [], lists: [], rest: [], penalties: [], raw: "" });
const lanes = [
  { id: 1, label: "Anna", heroName: "Bear", playerName: "Anna" },
  { id: 2, label: "Ben", heroName: "Wolf", playerName: "Ben" },
  { id: 3, label: "Cara", heroName: null, playerName: null },
];
const party = { heroes: [hero("Bear"), hero("Wolf")], companions: [], notes: "" } as any;
const state = (b: unknown, busy = false) => ({ ...initialState, screen: "table", game: { id: "bol", name: "Barbarians of Lemuria", badge: "Lemuria", character: "hero", characters: "heroes", campaign: "saga", look: "torchlit" }, lanes, party, sceneDef: PAGE, board: fromOld(b as OldBoard), busy }) as any;
const send = () => true;

/**
 * Meant difference on the strip of a narrow window: during a fight the line now sits in a head with an "Open"
 * button beside it (the strip opens into the whole panel). Without that head the strip is as it was.
 */
const stripAsBefore = (html: string) =>
  html.replace('<div class="fight-strip-head">', "").replace(/<button type="button" class="btn btn-small fight-strip-toggle"[^>]*>Open ▾<\/button><\/div>/, "");

test("the fight panel, the strip and the boxes' conditions are drawn as they were", () => {
  for (const [name, b] of Object.entries(SHOWN)) {
    const was = golden.shown[name];
    expect(markup(FightPanel({ state: state(b), send })), `${name} panel`).toBe(was.panel);
    expect(markup(FightPanel({ state: state(b, true), send })), `${name} panel, busy`).toBe(was.panelBusy);
    expect(stripAsBefore(markup(FightStrip({ state: state(b), send }))), `${name} strip`).toBe(was.strip);
    // Without `send` (nothing can be clicked) the strip has no button, only its head.
    expect(markup(FightStrip({ state: state(b) })).replace('<div class="fight-strip-head">', "").replace("</div></div></div>", "</div></div>"), `${name} bare strip`).toBe(was.stripBare);
    expect(lanes.map((lane, i) => markup(LaneConditions({ lane, hero: party.heroes[i] ?? null, state: state(b), send })) + "|" + markup(LaneTurn({ lane, hero: party.heroes[i] ?? null, state: state(b) }))), `${name} lanes`).toEqual(was.lanes);
    const board = fromOld(b as unknown as OldBoard);
    expect(stripText(PAGE, board), `${name} strip text`).toBe(was.stripText);
    expect(board.fight?.who.map((f) => foeLine(PAGE, f)) ?? [], `${name} lines`).toEqual(was.foeLines);
    expect(describeBoard(b as unknown as OldBoard), `${name} for the GM`).toBe(was.gm);
  }
});

test("the condition chips and their list are drawn as they were: closed, on a box, open, typing, while the GM answers", () => {
  const editor = (states: unknown[], compact: boolean, busy = false) => {
    hook.states = [...states];
    const out = markup(TagEditor({ kind: PAGE.tags[0], tags: [{ kind: "condition", text: "Prone", on: { hero: "Bear" } }], busy, onChange: () => {}, label: "Bear", compact }));
    hook.states = [];
    return out;
  };
  expect({ closed: editor([], false), compact: editor([], true), open: editor([true], false), typing: editor([true, true, "Daz"], true), busy: editor([], false, true) }).toEqual(golden.editors);
});
