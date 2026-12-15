import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { writeWholeFile } from "../server/wholeFile.ts";

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), "whole-file-"));

test("a file is written whole and no .tmp stays beside it", () => {
  const dir = tmpDir();
  const file = path.join(dir, "a.json");
  fs.writeFileSync(file, "old");
  writeWholeFile(file, "new");
  expect(fs.readFileSync(file, "utf8")).toBe("new");
  expect(fs.readdirSync(dir)).toEqual(["a.json"]);
});

test("when it cannot be written it throws, keeps what was there and leaves no .tmp", () => {
  const dir = tmpDir();
  const file = path.join(dir, "taken");
  fs.mkdirSync(file); // a folder of that name: the rename over it fails
  fs.writeFileSync(path.join(file, "kept.txt"), "kept");
  expect(() => writeWholeFile(file, "new")).toThrow();
  expect(fs.readdirSync(dir)).toEqual(["taken"]);
  expect(fs.readFileSync(path.join(file, "kept.txt"), "utf8")).toBe("kept");
});
