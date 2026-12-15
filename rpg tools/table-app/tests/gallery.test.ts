import { LEMURIA_DICE } from "./helpers/lemuriaSheets.ts";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { listGallery } from "../server/pictures/gallery.ts";
import { applyServer, choosePicture, historyIdFor, initialState, pictureHistory } from "../web/store.ts";
import type { ServerMsg } from "../shared/protocol.ts";

function campaign(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gallery-"));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

test("a campaign without pictures has an empty history", () => {
  expect(listGallery(campaign({ "party.md": "x" }))).toEqual([]);
});

test("the gallery lists portraits first, then day by day, each with its caption", () => {
  const dir = campaign({
    "pictures/2026-11-26/210509-the-vault.jpg": "jpg",
    "pictures/2026-11-26/210509-the-vault.prompt.txt": "Caption: Die Schatzkammer\nQuality asked for: normal\n\nPrompt:\nCaption: not this one\n",
    "pictures/2026-11-26/203000-map-the-kennels.svg": "<svg/>",
    "pictures/2026-11-26/203000-map-the-kennels.json": JSON.stringify({ title: "The Kennels" }),
    "pictures/2026-11-25/220000-inventory-gear.svg": '<svg><rect/><text x="1">Bear &amp; Wolf: gear</text></svg>',
    "pictures/2026-11-27/090000-drawing-the-gate.svg": "<svg><title>The Gate</title><text>other</text></svg>",
    "pictures/2026-11-27/091500-a-nameless-thing-2.png": "png",
    "pictures/heroes/Bear.jpg": "jpg",
    "pictures/heroes/notes.txt": "no",
    "pictures/2026-11-26/evil name;.jpg": "no",
    "pictures/loose.jpg": "not in a folder",
  });
  const items = listGallery(dir);
  expect(items.map((i) => i.caption)).toEqual(["Bear", "Bear & Wolf: gear", "The Kennels", "Die Schatzkammer", "The Gate", "A nameless thing"]);
  expect(items[0].url).toMatch(/^\/pictures\/heroes\/Bear\.jpg\?v=\d+$/);
  expect(items[3].url).toMatch(/^\/pictures\/2026-11-26\/210509-the-vault\.jpg\?v=\d+$/);
});

const base: ServerMsg = { type: "evening", folder: "S", saga: "S", lanes: [], chat: [], party: { tableRules: "", heroes: [], companions: [] }, blankTrackers: [], dice: LEMURIA_DICE, busy: false, speech: { status: "off", reason: "" }, pictures: null, voices: null, model: null };

test("the history is earlier evenings and then tonight, with nothing twice", () => {
  const state = applyServer(initialState, {
    ...base,
    gallery: [
      { url: "/pictures/heroes/Bear.jpg?v=1", caption: "Bear" },
      { url: "/pictures/2026-11-25/1-old.jpg?v=1", caption: "Old" },
      { url: "/pictures/2026-11-26/2-map.svg?v=1", caption: "Map" },
    ],
    chat: [
      { kind: "gm", id: "g", text: "hi", done: true },
      { kind: "picture", id: "m", url: "/pictures/2026-11-26/2-map.svg?v=99", caption: "Map, moved" },
      { kind: "picture", id: "p", url: "/pictures/2026-11-26/3-new.png", caption: "New" },
    ],
  } as ServerMsg);
  const history = pictureHistory(state);
  expect(history.map((h) => [h.id, h.caption, h.group])).toEqual([
    ["file:/pictures/heroes/Bear.jpg", "Bear", "heroes"],
    ["file:/pictures/2026-11-25/1-old.jpg", "Old", "2026-11-25"],
    ["m", "Map, moved", "2026-11-26"],
    ["p", "New", "2026-11-26"],
  ]);
  expect(history[2].url).toBe("/pictures/2026-11-26/2-map.svg?v=99");
});

test("looking at an older picture is not interrupted by a map that moves, but by a new picture", () => {
  let state = applyServer(initialState, {
    ...base,
    gallery: [{ url: "/pictures/2026-11-25/1-old.jpg?v=1", caption: "Old" }],
    chat: [{ kind: "picture", id: "m", url: "/pictures/2026-11-26/2-map.svg?v=1", caption: "Map" }],
  } as ServerMsg);
  expect(state.focusPicture).toBe("m");
  state = choosePicture(state, "file:/pictures/2026-11-25/1-old.jpg");
  expect(state.browsing).toBe(true);
  state = applyServer(state, { type: "itemUpdate", item: { kind: "picture", id: "m", url: "/pictures/2026-11-26/2-map.svg?v=2", caption: "Map" } });
  expect(state.focusPicture).toBe("file:/pictures/2026-11-25/1-old.jpg");
  state = applyServer(state, { type: "notice", item: { kind: "picture", id: "n", url: "/pictures/2026-11-26/3-new.jpg", caption: "New" } });
  expect(state.focusPicture).toBe("n");
  expect(state.browsing).toBe(false);
  // Choosing the newest again, or something that is not there, ends the browsing.
  expect(choosePicture(choosePicture(state, "m"), "nonsense")).toMatchObject({ focusPicture: "n", browsing: false });
  // Back on the newest, a moving map is followed again.
  state = applyServer(state, { type: "itemUpdate", item: { kind: "picture", id: "m", url: "/pictures/2026-11-26/2-map.svg?v=3", caption: "Map" } });
  expect(state.focusPicture).toBe("m");
});

test("on the start page only a refusal is shown as a problem", () => {
  const setup = applyServer(initialState, { type: "campaigns", campaigns: [], systems: [], settings: { sendImmediately: false }, speech: { status: "off", reason: "" }, pictures: null, voices: null, model: null });
  const info = applyServer(setup, { type: "notice", item: { kind: "notice", id: "1", level: "info", text: "The online voice is resting." } });
  expect(info.setupError).toBeNull();
  expect(info.setupNote).toBe("The online voice is resting.");
  const refused = applyServer(setup, { type: "notice", item: { kind: "notice", id: "2", level: "error", text: "No." } });
  expect(refused.setupError).toBe("No.");
});

test("a portrait painted twice is one entry, and a click on either copy in the chat finds it", () => {
  const state = applyServer(initialState, {
    ...base,
    chat: [
      { kind: "picture", id: "first", url: "/pictures/heroes/Bear.jpg?v=1", caption: "Bear" },
      { kind: "picture", id: "second", url: "/pictures/heroes/Bear.jpg?v=2", caption: "Bear" },
      { kind: "gm", id: "g", text: "x", done: true },
    ],
  } as ServerMsg);
  expect(pictureHistory(state).map((h) => h.id)).toEqual(["second"]);
  expect(historyIdFor(state, "second")).toBe("second");
  expect(historyIdFor(state, "first")).toBe("second");
  expect(historyIdFor(state, "g")).toBeNull();
  expect(historyIdFor(state, "gone")).toBeNull();
});
