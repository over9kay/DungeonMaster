import { LEMURIA_DICE } from "./helpers/lemuriaSheets.ts";
import { expect, test } from "vitest";
import type { ServerMsg } from "../shared/protocol.ts";
import { applyServer, initialState } from "../web/store.ts";

const lanes = [{ id: 1, label: "Bear", heroName: "Bear", playerName: null }];
const party = { tableRules: "", heroes: [], companions: [] };
const evening = { type: "evening", folder: "Saga", saga: "Saga", lanes, chat: [], party, blankTrackers: [], dice: LEMURIA_DICE, busy: false, speech: { status: "ready", reason: "" }, pictures: null, voices: null, model: null } as ServerMsg;
const campaigns: ServerMsg = { type: "campaigns", campaigns: [], systems: [], settings: { sendImmediately: false }, speech: { status: "off", reason: "" }, pictures: null, voices: null, model: null };

test("no background sound at first", () => {
  expect(initialState.scene).toBeNull();
});

test("the evening snapshot brings the scene; unknown or missing means silence", () => {
  expect(applyServer(initialState, { ...evening, scene: "tavern" } as ServerMsg).scene).toBe("tavern");
  expect(applyServer(initialState, evening).scene).toBeNull();
  expect(applyServer(initialState, { ...evening, scene: "disco" } as unknown as ServerMsg).scene).toBeNull();
  // A later snapshot without a scene replaces the old one.
  const s = applyServer(initialState, { ...evening, scene: "rain" } as ServerMsg);
  expect(applyServer(s, evening).scene).toBeNull();
});

test("a scene message changes the sound at the table", () => {
  let s = applyServer(initialState, evening);
  s = applyServer(s, { type: "scene", scene: "forest" });
  expect(s.scene).toBe("forest");
  s = applyServer(s, { type: "scene", scene: null });
  expect(s.scene).toBeNull();
  s = applyServer(s, { type: "scene", scene: "nonsense" } as unknown as ServerMsg);
  expect(s.scene).toBeNull();
});

test("a scene message off the table is ignored", () => {
  const setup = applyServer(initialState, campaigns);
  expect(applyServer(setup, { type: "scene", scene: "forest" }).scene).toBeNull();
});

test("leaving the table or closing it clears the scene", () => {
  const s = applyServer(applyServer(initialState, evening), { type: "scene", scene: "storm" });
  expect(applyServer(s, campaigns).scene).toBeNull();
  expect(applyServer(s, { type: "bye" }).scene).toBeNull();
});
