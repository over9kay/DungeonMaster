import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { copyLog, readLogTail } from "../server/logTail.ts";

let dir: string;
let file: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-logtail-"));
  file = path.join(dir, "table.log");
});

test("no log file: null", () => {
  expect(readLogTail(file)).toBeNull();
});

test("an empty log is still a log", () => {
  fs.writeFileSync(file, "");
  expect(readLogTail(file)).toBe("");
});

test("a small log comes back whole", () => {
  fs.writeFileSync(file, "line one\nline two\n");
  expect(readLogTail(file)).toBe("line one\nline two\n");
});

test("a big log: only its end, starting at a whole line", () => {
  const lines = Array.from({ length: 200 }, (_, i) => `2026-11-28 info line number ${i}`);
  fs.writeFileSync(file, lines.join("\n") + "\n");
  const tail = readLogTail(file, 500)!;
  expect(Buffer.byteLength(tail)).toBeLessThanOrEqual(500);
  expect(tail.startsWith("2026-11-28 info line number ")).toBe(true);
  expect(tail.endsWith("line number 199\n")).toBe(true);
  // Every line in it is a complete line of the file.
  for (const l of tail.trimEnd().split("\n")) expect(lines).toContain(l);
});

test("a letter like ä cut in half at the start is never shown broken", () => {
  // Each "ä" is two bytes; a cut in the middle of one would show a replacement sign.
  const lines = Array.from({ length: 100 }, () => "äääääääääää");
  fs.writeFileSync(file, lines.join("\n") + "\n");
  for (const max of [101, 102, 103, 104]) {
    const tail = readLogTail(file, max)!;
    expect(tail).not.toContain("�");
    expect(tail.startsWith("ä")).toBe(true);
  }
});

test("a tail with no line break at all: nothing rather than half a line", () => {
  fs.writeFileSync(file, "x".repeat(1000));
  expect(readLogTail(file, 100)).toBe("");
});

test("Copy log in the window: the log goes to the clipboard", () => {
  fs.writeFileSync(file, "hello\n");
  const copied: string[] = [];
  expect(copyLog(file, (t) => copied.push(t))).toBe("The Table's log is copied. Paste it into an e-mail or message to whoever helps you.");
  expect(copied).toEqual(["hello\n"]);
});

test("Copy log in the window without a log file", () => {
  const copied: string[] = [];
  expect(copyLog(file, (t) => copied.push(t))).toBe("There is no log yet.");
  expect(copied).toEqual([]);
});

test("Copy log in the browser: the black window is the log", () => {
  fs.writeFileSync(file, "hello\n");
  expect(copyLog(file, undefined)).toBe("In the browser, the Table's log is what the black window shows.");
});

test("a clipboard that fails says so instead of stopping the Table", () => {
  fs.writeFileSync(file, "hello\n");
  const said = copyLog(file, () => {
    throw new Error("busy");
  });
  expect(said).toBe("The log could not be copied. Please try again.");
});
