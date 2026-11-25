import { expect, test } from "vitest";
import { endsRecording, laneForKeyDown, laneOfCode, type KeyInfo } from "../web/talkKeys.ts";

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
