import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, expect, test } from "vitest";
import { loadSettings, saveSettings } from "../server/config.ts";

let file: string;
beforeEach(() => {
  file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "table-settings-")), "settings.json");
});

test("a setting is changed and the others are kept", () => {
  fs.writeFileSync(file, JSON.stringify({ model: "claude-haiku-5-5", sendImmediately: true, somethingElse: 7 }));
  saveSettings({ pictures: "local" }, file);
  expect(JSON.parse(fs.readFileSync(file, "utf8"))).toEqual({ model: "claude-haiku-5-5", sendImmediately: true, somethingElse: 7, pictures: "local" });
  expect(loadSettings(file)).toEqual({ model: "claude-haiku-5-5", sendImmediately: true, pictures: "local" });
});

test("a missing settings file is created", () => {
  saveSettings({ pictures: "cloudflare" }, file);
  expect(loadSettings(file).pictures).toBe("cloudflare");
});

test("a settings file that cannot be read is left exactly as it is", () => {
  const broken = '{ "model": "claude-haiku-5-5", oops';
  fs.writeFileSync(file, broken);
  saveSettings({ pictures: "local" }, file);
  expect(fs.readFileSync(file, "utf8")).toBe(broken);
});

test("a settings file saved by Notepad with a byte-order mark still reads", () => {
  fs.writeFileSync(file, "﻿" + JSON.stringify({ model: "claude-haiku-5-5", pictures: "local" }));
  expect(loadSettings(file)).toEqual({ model: "claude-haiku-5-5", sendImmediately: false, pictures: "local" });
  saveSettings({ pictures: "auto" }, file);
  expect(loadSettings(file)).toEqual({ model: "claude-haiku-5-5", sendImmediately: false, pictures: "auto" });
});

test("unknown values fall back to automatic", () => {
  fs.writeFileSync(file, JSON.stringify({ pictures: "moon" }));
  expect(loadSettings(file).pictures).toBe("auto");
});
