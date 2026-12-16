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
  expect(loadSettings(file)).toEqual({ model: "claude-haiku-5-5", sendImmediately: true, pictures: "local", voices: { de: "piper:de_DE-karlsson-low", en: "piper:en_GB-alan-medium" }, characterVoices: true, books: {}, inviteEmails: [] });
});

test("a missing settings file is created", () => {
  saveSettings({ pictures: "cloudflare" }, file);
  expect(loadSettings(file).pictures).toBe("cloudflare");
});

test("a settings file that cannot be read is left exactly as it is", () => {
  const broken = '{ "model": "claude-haiku-5-5", oops';
  fs.writeFileSync(file, broken);
  // Whoever asked is told that nothing was written.
  expect(saveSettings({ pictures: "local" }, file)).toBe(false);
  expect(fs.readFileSync(file, "utf8")).toBe(broken);
  fs.writeFileSync(file, "{}");
  expect(saveSettings({ pictures: "local" }, file)).toBe(true);
});

test("a settings file saved by Notepad with a byte-order mark still reads", () => {
  fs.writeFileSync(file, "﻿" + JSON.stringify({ model: "claude-haiku-5-5", pictures: "local" }));
  expect(loadSettings(file)).toEqual({ model: "claude-haiku-5-5", sendImmediately: false, pictures: "local", voices: { de: "piper:de_DE-karlsson-low", en: "piper:en_GB-alan-medium" }, characterVoices: true, books: {}, inviteEmails: [] });
  saveSettings({ pictures: "auto" }, file);
  expect(loadSettings(file)).toEqual({ model: "claude-haiku-5-5", sendImmediately: false, pictures: "auto", voices: { de: "piper:de_DE-karlsson-low", en: "piper:en_GB-alan-medium" }, characterVoices: true, books: {}, inviteEmails: [] });
});

test("the chosen voices are remembered", () => {
  saveSettings({ voices: { de: "piper:de_DE-thorsten-high", en: "piper:en_US-ryan-high" } }, file);
  expect(loadSettings(file).voices).toEqual({ de: "piper:de_DE-thorsten-high", en: "piper:en_US-ryan-high" });
  fs.writeFileSync(file, JSON.stringify({ voices: { de: 7 } }));
  expect(loadSettings(file).voices).toEqual({ de: "piper:de_DE-karlsson-low", en: "piper:en_GB-alan-medium" });
});

test("unknown values fall back to automatic", () => {
  fs.writeFileSync(file, JSON.stringify({ pictures: "moon" }));
  expect(loadSettings(file).pictures).toBe("auto");
});

test("the switch for the characters' own voices is on unless it was switched off", () => {
  expect(loadSettings(file).characterVoices).toBe(true);
  saveSettings({ characterVoices: false }, file);
  expect(loadSettings(file).characterVoices).toBe(false);
  fs.writeFileSync(file, JSON.stringify({ characterVoices: "no" }));
  expect(loadSettings(file).characterVoices).toBe(true);
});
