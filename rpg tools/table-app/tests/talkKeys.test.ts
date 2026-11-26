import { expect, test } from "vitest";
import { endsRecording, laneForKeyDown, laneOfCode, sendsRound, type KeyInfo } from "../web/talkKeys.ts";

const key = (code: string, over: Partial<KeyInfo> = {}): KeyInfo => ({
  code,
  repeat: false,
  ctrl: false,
  alt: false,
  meta: false,
  targetTag: "BODY",
  targetType: "",
  targetEditable: false,
  ...over,
});
const ctx = { micOn: true, laneIds: [1, 2, 3], activeLane: null as number | null };

test("digit and numpad keys map to lanes", () => {
  expect(laneOfCode("Digit2")).toBe(2);
  expect(laneOfCode("Numpad6")).toBe(6);
  expect(laneOfCode("Digit7")).toBeNull();
  expect(laneOfCode("Digit0")).toBeNull();
  expect(laneOfCode("KeyA")).toBeNull();
});

test("a lane key starts that lane", () => {
  expect(laneForKeyDown(key("Digit2"), ctx)).toBe(2);
  expect(laneForKeyDown(key("Numpad3"), ctx)).toBe(3);
});

test("no lane, no start", () => {
  expect(laneForKeyDown(key("Digit5"), ctx)).toBeNull();
});

test("typing in a text box is never a talk key", () => {
  for (const targetTag of ["TEXTAREA", "INPUT", "SELECT", "textarea"]) {
    expect(laneForKeyDown(key("Digit1", { targetTag }), ctx)).toBeNull();
  }
  expect(laneForKeyDown(key("Digit1", { targetEditable: true }), ctx)).toBeNull();
});

test("the speed slider keeping the focus does not block the talk keys", () => {
  expect(laneForKeyDown(key("Digit2", { targetTag: "INPUT", targetType: "range" }), ctx)).toBe(2);
  expect(laneForKeyDown(key("Digit2", { targetTag: "INPUT", targetType: "checkbox" }), ctx)).toBe(2);
  expect(laneForKeyDown(key("Digit2", { targetTag: "INPUT", targetType: "text" }), ctx)).toBeNull();
  expect(laneForKeyDown(key("Digit2", { targetTag: "INPUT", targetType: "number" }), ctx)).toBeNull();
});

test("Space is the whole table's talk key", () => {
  const group = { micOn: true, laneIds: [0, 1, 2], activeLane: null as number | null };
  expect(laneOfCode("Space")).toBe(0);
  expect(laneForKeyDown(key("Space"), group)).toBe(0);
  expect(laneForKeyDown(key("Space", { targetTag: "BUTTON" }), group)).toBe(0);
  // Typing a space in a text box stays a space.
  expect(laneForKeyDown(key("Space", { targetTag: "TEXTAREA" }), group)).toBeNull();
  expect(laneForKeyDown(key("Space"), { ...group, micOn: false })).toBeNull();
  expect(laneForKeyDown(key("Space", { repeat: true }), group)).toBeNull();
  // Only one voice at a time: Space does nothing while a hero's key is held, and the other way round.
  expect(laneForKeyDown(key("Space"), { ...group, activeLane: 1 })).toBeNull();
  expect(laneForKeyDown(key("Digit1"), { ...group, activeLane: 0 })).toBeNull();
  expect(endsRecording("Space", 0)).toBe(true);
  expect(endsRecording("Digit1", 0)).toBe(false);
  expect(endsRecording("Space", 1)).toBe(false);
});

test("which keys send the round", () => {
  const k = (over: Partial<Parameters<typeof sendsRound>[0]>) =>
    sendsRound({ key: "Enter", shift: false, ctrl: false, alt: false, composing: false, repeat: false, targetTag: "BODY", targetType: "", ...over });
  expect(k({})).toBe(true);
  expect(k({ targetTag: "TEXTAREA" })).toBe(true);
  expect(k({ ctrl: true, targetTag: "TEXTAREA" })).toBe(true);
  // Shift+Enter is a new line; a held key must not send twice; other keys do nothing.
  expect(k({ shift: true, targetTag: "TEXTAREA" })).toBe(false);
  expect(k({ repeat: true })).toBe(false);
  expect(k({ composing: true, targetTag: "TEXTAREA" })).toBe(false);
  expect(k({ key: "a" })).toBe(false);
  expect(k({ alt: true })).toBe(false);
  // Enter on a button presses that button, and Enter in other fields belongs to them.
  expect(k({ targetTag: "BUTTON" })).toBe(false);
  expect(k({ targetTag: "INPUT", targetType: "text" })).toBe(false);
  expect(k({ targetTag: "SELECT" })).toBe(false);
  expect(k({ targetTag: "INPUT", targetType: "range" })).toBe(true);
});

test("a button that still has the focus (e.g. Send to GM) does not block the talk keys", () => {
  expect(laneForKeyDown(key("Digit1", { targetTag: "BUTTON" }), ctx)).toBe(1);
});

test("mic off, key repeat and modifiers are ignored", () => {
  expect(laneForKeyDown(key("Digit1"), { ...ctx, micOn: false })).toBeNull();
  expect(laneForKeyDown(key("Digit1", { repeat: true }), ctx)).toBeNull();
  expect(laneForKeyDown(key("Digit1", { ctrl: true }), ctx)).toBeNull();
  expect(laneForKeyDown(key("Digit1", { alt: true }), ctx)).toBeNull();
  expect(laneForKeyDown(key("Digit1", { meta: true }), ctx)).toBeNull();
});

test("a second key while someone is talking is ignored", () => {
  expect(laneForKeyDown(key("Digit2"), { ...ctx, activeLane: 1 })).toBeNull();
});

test("only the talking lane's key ends the recording, top row or numpad", () => {
  expect(endsRecording("Digit1", 1)).toBe(true);
  expect(endsRecording("Numpad1", 1)).toBe(true);
  expect(endsRecording("Digit2", 1)).toBe(false);
  expect(endsRecording("Digit1", null)).toBe(false);
});
