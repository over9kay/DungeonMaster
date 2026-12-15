import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { GUIDE, MAX_TEXT_LENGTH, guideKeys, guideTexts, keyExists, splitGuideText, unknownControls } from "../web/guide.ts";

// Every label a player can see in the window, taken from the components themselves, so the
// guide can never name a button that does not exist (or no longer exists).
const componentsDir = path.join(import.meta.dirname,"..", "web", "components");
// (The parts of a screen lie in a folder of their own, such as setup\.)
const componentSource = readdirSync(componentsDir, { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => readFileSync(path.join(componentsDir, f), "utf8"))
  .join("\n");

test("every section has a heading and some text", () => {
  expect(GUIDE.length).toBeGreaterThanOrEqual(8);
  for (const section of GUIDE) {
    expect(section.heading.trim(), section.id).not.toBe("");
    expect(section.blocks.length, section.id).toBeGreaterThan(0);
    for (const block of section.blocks) {
      if (block.kind === "text") expect(block.text.trim()).not.toBe("");
      else {
        expect(block.items.length).toBeGreaterThan(0);
        for (const item of block.items) expect(item.trim()).not.toBe("");
      }
    }
  }
});

test("section ids and headings are unique", () => {
  expect(new Set(GUIDE.map((s) => s.id)).size).toBe(GUIDE.length);
  expect(new Set(GUIDE.map((s) => s.heading)).size).toBe(GUIDE.length);
});

test("the guide covers what a first evening needs", () => {
  const ids = GUIDE.map((s) => s.id);
  for (const id of ["what", "start", "boxes", "talking", "pictures", "goBack", "sheets", "stop", "ending", "sagas", "accounts", "limits"]) {
    expect(ids).toContain(id);
  }
});

test("no paragraph or list line is too long to read at a glance", () => {
  for (const text of guideTexts()) expect(text.length, text).toBeLessThanOrEqual(MAX_TEXT_LENGTH);
});

test("marks are closed, so nothing shows a stray ** or [", () => {
  for (const text of guideTexts()) {
    const plain = splitGuideText(text)
      .filter((p) => p.kind === "text")
      .map((p) => p.text)
      .join("");
    expect(plain, text).not.toMatch(/\*\*|\[|\]/);
  }
});

test("splitGuideText finds buttons and keys", () => {
  expect(splitGuideText("Press **Stop** or hold [Space].")).toEqual([
    { kind: "text", text: "Press " },
    { kind: "control", text: "Stop" },
    { kind: "text", text: " or hold " },
    { kind: "key", text: "Space" },
    { kind: "text", text: "." },
  ]);
});

test("every key the guide names really does what the Table says (checked against talkKeys)", () => {
  const keys = guideKeys();
  for (const k of ["Space", "1", "6", "Enter", "Shift+Enter", "Esc"]) expect(keys).toContain(k);
  for (const k of keys) expect(keyExists(k), k).toBe(true);
});

test("the key check refuses keys the Table does not have", () => {
  for (const k of ["7", "0", "F5", "Alt+Enter","Alt", "Q"]) expect(keyExists(k), k).toBe(false);
});

test("every button the guide names is a real label in the window", () => {
  expect(unknownControls(componentSource)).toEqual([]);
});

test("the control check refuses made-up buttons and half words", () => {
  const source = `<button>Leave table</button> <button>Accounts &amp; keys</button> title="GM voice"`;
  expect(unknownControls(source, ["Leave table", "Accounts & keys", "Save game", "Leave"])).toEqual(["Save game", "Leave"]);
});

test("nothing points players to the README, the black window or a web address", () => {
  for (const text of guideTexts()) expect(text).not.toMatch(/README|black window|localhost|\.cmd|%APPDATA%|settings\.json/i);
});
