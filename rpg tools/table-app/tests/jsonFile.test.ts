import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { mergeJsonObject, readJsonObject } from "../server/jsonFile.ts";

let dir: string;
let file: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-json-"));
  file = path.join(dir, "settings.json");
});

test("a missing file is missing", () => {
  expect(readJsonObject(file)).toEqual({ status: "missing" });
});

test("an object is read, also with Notepad's mark at the start", () => {
  fs.writeFileSync(file, '{"a":1}');
  expect(readJsonObject(file)).toEqual({ status: "ok", value: { a: 1 } });
  fs.writeFileSync(file, '\uFEFF{"b":"x"}');
  expect(readJsonObject(file)).toEqual({ status: "ok", value: { b: "x" } });
});

test("broken JSON, something other than an object, or a folder is damaged", () => {
  for (const text of ["{oops", "[1,2]", "null", "5", '"text"', ""]) {
    fs.writeFileSync(file, text);
    expect(readJsonObject(file)).toEqual({ status: "damaged" });
  }
  fs.rmSync(file);
  fs.mkdirSync(file);
  expect(readJsonObject(file)).toEqual({ status: "damaged" });
});

test("merging makes the file and its folder when they are missing", () => {
  const deep = path.join(dir, "a", "b", "config.json");
  expect(mergeJsonObject(deep, { x: 1 })).toBe(true);
  expect(fs.readFileSync(deep, "utf8")).toBe('{\n  "x": 1\n}\n');
  expect(fs.existsSync(`${deep}.tmp`)).toBe(false);
});

test("merging changes only the given keys and keeps the rest", () => {
  fs.writeFileSync(file, '\uFEFF{"keep":"yes","x":1}');
  expect(mergeJsonObject(file, { x: 2, y: undefined, z: "new" })).toBe(true);
  expect(JSON.parse(fs.readFileSync(file, "utf8"))).toEqual({ keep: "yes", x: 2, z: "new" });
  expect(fs.existsSync(`${file}.tmp`)).toBe(false);
});

test("a damaged file is never overwritten", () => {
  for (const text of ["{oops", "[1]"]) {
    fs.writeFileSync(file, text);
    expect(mergeJsonObject(file, { x: 1 })).toBe(false);
    expect(fs.readFileSync(file, "utf8")).toBe(text);
    expect(fs.existsSync(`${file}.tmp`)).toBe(false);
  }
});

test("a write that fails throws, so the caller can say so", () => {
  // The folder the file should go into is a file: it cannot be made.
  const blocker = path.join(dir, "blocker");
  fs.writeFileSync(blocker, "");
  expect(() => mergeJsonObject(path.join(blocker, "config.json"), { x: 1 })).toThrow();
});
