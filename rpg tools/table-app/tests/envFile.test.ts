import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { readEnv, writeEnv } from "../server/envFile.ts";

let dir: string;
let file: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-env-"));
  file = path.join(dir, "keys.env");
});

test("a missing or unreadable file gives null", () => {
  expect(readEnv(file)).toBeNull();
  fs.mkdirSync(file);
  expect(readEnv(file)).toBeNull();
});

test("KEY=value lines are read; explanations and blank lines are skipped", () => {
  fs.writeFileSync(file, "# Put your key below\r\n\r\nFIRST_KEY = one \r\n  SECOND=two=2\nlower=no\nDIGIT1=no\n# NOT_A_KEY=x\n");
  expect(readEnv(file)).toEqual({ FIRST_KEY: "one", SECOND: "two=2" });
});

test("Notepad's mark at the start does not hide the first key", () => {
  fs.writeFileSync(file, "\uFEFFFIRST=1\nSECOND=2\n");
  expect(readEnv(file)).toEqual({ FIRST: "1", SECOND: "2" });
});

test("quotes around a value are dropped, each end on its own; a later line wins", () => {
  fs.writeFileSync(file, `A="quoted"\nB='single'\nC="half\nD=it's\nE=1\nE=2\nF=\n`);
  expect(readEnv(file)).toEqual({ A: "quoted", B: "single", C: "half", D: "it's", E: "2", F: "" });
});

test("writing sets the given keys, keeps every other line and adds new keys at the end", () => {
  fs.writeFileSync(file, "\uFEFF# explanation\r\nA=old\r\nB=keep\r\n\r\n");
  writeEnv(file, { A: "new", C: "added" });
  expect(fs.readFileSync(file, "utf8")).toBe("# explanation\nA=new\nB=keep\nC=added\n");
  expect(fs.existsSync(`${file}.tmp`)).toBe(false);
  expect(readEnv(file)).toEqual({ A: "new", B: "keep", C: "added" });
});

test("writing makes the file when it is missing", () => {
  writeEnv(file, { A: "1" });
  expect(fs.readFileSync(file, "utf8")).toBe("A=1\n");
});
